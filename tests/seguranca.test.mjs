// Testa as migrations num Postgres real (PGlite) simulando o Supabase:
// papéis anon/authenticated, auth.uid() e RLS.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let falhas = 0, total = 0;
const ok = (c, msg) => { total++; console.log((c ? '✔ ' : '✘ ') + msg); if (!c) falhas++; };

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}', email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
for (const f of ['001_brincaz_schema.sql', '002_vitrine.sql', '004_sugestoes.sql', '005_limites_conexao.sql', '006_planos.sql', '007_personalizar.sql', '008_cadastro_unico.sql', '009_equipe.sql', '010_campos_link.sql', '011_cliente_financeiro.sql', '012_visitas.sql'])
  await db.exec(readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'));
// roda de novo: as migrations podem ser executadas mais de uma vez
for (const f of ['001_brincaz_schema.sql', '002_vitrine.sql', '004_sugestoes.sql', '005_limites_conexao.sql', '006_planos.sql', '007_personalizar.sql', '008_cadastro_unico.sql', '009_equipe.sql', '010_campos_link.sql', '011_cliente_financeiro.sql', '012_visitas.sql'])
  await db.exec(readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'));
ok(true, 'Migrations rodam duas vezes sem erro');

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"loja":"Pula Festa A","whatsapp":"(11) 99999-0000"}'), ($2, '{"loja":"Locações B"}')`, [A, B]);

async function como(user, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user ?? ''}', false); set role ${user ? 'authenticated' : 'anon'};`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
async function erro(fn) { try { await fn(); return ''; } catch (e) { return String(e.message || e); } }
const q = (sql, p) => db.query(sql, p);
const tenta = (u, sql, p) => como(u, () => erro(() => q(sql, p)));
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const sabado = (() => { const d = new Date(); d.setDate(d.getDate() + 7 + ((6 - d.getDay() + 7) % 7)); return d.toISOString().slice(0, 10); })();
const quarta = (() => { const d = new Date(); d.setDate(d.getDate() + 7 + ((3 - d.getDay() + 7) % 7)); return d.toISOString().slice(0, 10); })();

// ---------- Cadastro ----------
const lojaA = (await como(A, () => q('select id, nome, slug, whatsapp from lojas'))).rows;
ok(lojaA.length === 1 && lojaA[0].nome === 'Pula Festa A' && lojaA[0].whatsapp === '11999990000', 'Cadastro cria a locadora e o usuário só vê a dele');
ok(/^pula-festa-a-[0-9a-f]{4}$/.test(lojaA[0].slug), `Link gerado no servidor (${lojaA[0].slug})`);
const idA = lojaA[0].id, slugA = lojaA[0].slug;
const lojaB = (await como(B, () => q('select id, slug from lojas'))).rows[0];
const idB = lojaB.id;
ok((await como(A, () => q('select count(*)::int n from mensagens'))).rows[0].n === 7, 'Cadastro já cria as 7 mensagens prontas');

// ---------- Visitante sem login ----------
for (const t of ['lojas', 'brinquedos', 'reservas', 'clientes', 'mensagens', 'reserva_ocupa'])
  ok(!!(await tenta(null, `select * from ${t}`)), `Visitante sem login não lê ${t}`);
ok(!!(await tenta(null, `select salvar_reserva('{}'::jsonb)`)), 'Visitante não chama salvar_reserva');

// ---------- Cadastros da A ----------
const pula = (await como(A, () => q(`insert into brinquedos (loja_id, nome, categoria, preco, quantidade) values ($1, 'Pula-pula', 'inflavel', 200, 1) returning id`, [idA]))).rows[0].id;
const cama = (await como(A, () => q(`insert into brinquedos (loja_id, nome, categoria, preco, quantidade) values ($1, 'Cama elástica', 'cama', 150, 2) returning id`, [idA]))).rows[0].id;
const combo = (await como(A, () => q(`insert into combos (loja_id, nome, preco) values ($1, 'Festa completa', 300) returning id`, [idA]))).rows[0].id;
await como(A, () => q(`insert into combo_itens (combo_id, loja_id, brinquedo_id, qtd) values ($1, $2, $3, 1), ($1, $2, $4, 1)`, [combo, idA, pula, cama]));

// ---------- Isolamento entre locadoras ----------
ok((await como(B, () => q('select * from brinquedos'))).rows.length === 0, 'Locadora B não vê os brinquedos da A');
ok((await como(B, () => q(`update brinquedos set preco = 1 where id = $1 returning id`, [pula]))).rows.length === 0, 'B não altera preço da A');
ok(!!(await tenta(B, `insert into brinquedos (loja_id, nome, preco) values ($1, 'invasão', 1)`, [idA])), 'B não insere brinquedo na A');
const comboB = (await como(B, () => q(`insert into combos (loja_id, nome, preco) values ($1, 'Combo B', 10) returning id`, [idB]))).rows[0].id;
ok(!!(await tenta(B, `insert into combo_itens (combo_id, loja_id, brinquedo_id) values ($1, $2, $3)`, [comboB, idB, pula])), 'B não coloca brinquedo da A no combo dela');
ok(!!(await tenta(B, `insert into membros (loja_id, user_id, papel) values ($1, $2, 'dono')`, [idA, B])), 'Ninguém se adiciona como membro de outra locadora');
ok(!!(await tenta(A, `update lojas set plano = 'ativo' where id = $1`, [idA])), 'Usuário não muda o próprio plano');
ok(!!(await tenta(A, `update lojas set slug = 'X Y' where id = $1`, [idA])), 'Link com caracteres inválidos é recusado');
ok(!!(await tenta(A, `update lojas set slug = $2 where id = $1`, [idA, lojaB.slug])), 'Link de outra locadora não pode ser copiado');
ok(!!(await tenta(A, `update lojas set faixas = '[{"nome":"x","inicio":"18:00","fim":"10:00"}]' where id = $1`, [idA])), 'Faixa de horário inválida é recusada');
ok(!!(await tenta(A, `update brinquedos set foto_path = $2 where id = $1`, [pula, `${idB}/${pula}.jpg`])), 'Foto não pode apontar para a pasta de outra locadora');

// ---------- Reserva no painel: preço calculado no servidor ----------
const base = { cliente_nome: 'Maria', cliente_whatsapp: '(11) 98888-7777', endereco: 'Rua A, 10', data: quarta, hora_inicio: '13:00', hora_fim: '18:00', forma_pagamento: 'dinheiro', status: 'confirmada' };
const r1 = (await como(A, () => q('select salvar_reserva($1::jsonb) id', [JSON.stringify({ ...base, itens: [{ tipo: 'brinquedo', id: pula, qtd: 1, preco: 1 }], total: 1, subtotal: 1 })]))).rows[0].id;
const v1 = (await como(A, () => q('select subtotal, total from reservas where id = $1', [r1]))).rows[0];
ok(Number(v1.total) === 200 && Number(v1.subtotal) === 200, `Preço vem do cadastro, não do navegador (total ${v1.total})`);
ok(!!(await tenta(A, 'update reservas set total = 1 where id = $1', [r1])), 'Navegador não altera o total direto');
ok((await como(B, () => q('select * from reservas'))).rows.length === 0, 'B não vê as reservas da A');
ok((await como(B, () => q('select * from clientes'))).rows.length === 0, 'B não vê os clientes da A');
ok(/NAO_ENCONTRADO/.test(await tenta(B, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, id: r1, itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })])), 'B não edita reserva da A');
ok(/ITENS_INVALIDOS/.test(await tenta(B, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })])), 'B não usa brinquedo da A na reserva dela');

// ---------- Agenda: nada de alugar duas vezes ----------
const conflito = await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'João', hora_inicio: '15:00', hora_fim: '20:00', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })]);
ok(/INDISPONIVEL/.test(conflito), 'Mesmo brinquedo no mesmo horário é recusado');
const r2 = await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'João', hora_inicio: '18:00', hora_fim: '22:00', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })]);
ok(r2 === '', 'Mesmo brinquedo em horário seguinte é aceito');
await como(A, () => q(`update lojas set intervalo_min = 60 where id = $1`, [idA]));
ok(/INDISPONIVEL/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'Ana', hora_inicio: '08:00', hora_fim: '12:30', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })])), 'Respeita o intervalo de montagem entre festas');
await como(A, () => q(`update lojas set intervalo_min = 0 where id = $1`, [idA]));
ok(/INDISPONIVEL/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'Ana', itens: [{ tipo: 'combo', id: combo, qtd: 1 }] })])), 'Combo com brinquedo ocupado é recusado');
ok((await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'Ana', itens: [{ tipo: 'brinquedo', id: cama, qtd: 2 }] })])) === '', 'Brinquedo com 2 unidades aceita 2 na mesma hora');
ok(/INDISPONIVEL/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, cliente_nome: 'Bia', itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })])), 'Terceira cama no mesmo horário é recusada');

// ---------- Status ----------
await como(A, () => q(`select mudar_status_reserva($1, 'cancelada')`, [r1]));
const r3 = (await como(A, () => q('select salvar_reserva($1::jsonb) id', [JSON.stringify({ ...base, cliente_nome: 'Carla', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })]))).rows[0].id;
ok(!!r3, 'Reserva cancelada libera o brinquedo');
ok(/INDISPONIVEL/.test(await tenta(A, `select mudar_status_reserva($1, 'confirmada')`, [r1])), 'Reabrir reserva confere a agenda de novo');
ok(/NAO_ENCONTRADO/.test(await tenta(B, `select mudar_status_reserva($1, 'cancelada')`, [r3])), 'B não muda status de reserva da A');

// ---------- Manutenção ----------
await como(A, () => q(`update brinquedos set manutencao = true where id = $1`, [cama]));
ok(/INDISPONIVEL/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, data: sabado, itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })])), 'Brinquedo em manutenção não pode ser reservado');
await como(A, () => q(`update brinquedos set manutencao = false where id = $1`, [cama]));

// ---------- Preço especial e desconto Pix ----------
await como(A, () => q(`insert into regras_preco (loja_id, nome, dias_semana, ajuste_pct) values ($1, 'Fim de semana', '{0,6}', 20)`, [idA]));
await como(A, () => q(`update lojas set pix_desconto = 5, sinal_pct = 30 where id = $1`, [idA]));
const r4 = (await como(A, () => q('select salvar_reserva($1::jsonb) id', [JSON.stringify({ ...base, data: sabado, forma_pagamento: 'pix', itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })]))).rows[0].id;
const v4 = (await como(A, () => q('select subtotal, desconto_pix, total, sinal from reservas where id = $1', [r4]))).rows[0];
// 150 + 20% = 180; Pix 5% = 9; total 171; sinal 30% = 51,30
ok(Number(v4.subtotal) === 180 && Number(v4.desconto_pix) === 9 && Number(v4.total) === 171 && Number(v4.sinal) === 51.3, `Fim de semana +20%, Pix -5% e sinal 30% calculados no servidor (${v4.subtotal} → ${v4.total}, sinal ${v4.sinal})`);
const v4b = (await como(A, () => q('select salvar_reserva($1::jsonb) id', [JSON.stringify({ ...base, id: r4, data: sabado, forma_pagamento: 'dinheiro', desconto: 99999, sinal: 99999, itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })]))).rows[0].id;
const v4c = (await como(A, () => q('select total, sinal from reservas where id = $1', [v4b]))).rows[0];
ok(Number(v4c.total) === 0 && Number(v4c.sinal) === 0, 'Desconto e sinal nunca passam do total');

// ---------- Link público (vitrine) ----------
const vit = (await como(null, () => q('select vitrine_loja($1) j', [slugA]))).rows[0].j;
ok(vit && vit.loja.nome === 'Pula Festa A' && vit.brinquedos.length === 2, 'Visitante vê a vitrine da locadora');
ok(!('pix_chave' in vit.loja) && !('contrato' in vit.loja) && !('id' in vit.loja), 'Vitrine não mostra chave Pix, contrato nem id interno');
const oc = (await como(null, () => q('select * from vitrine_ocupacao($1, $2)', [slugA, quarta]))).rows;
ok(oc.length > 0 && Object.keys(oc[0]).sort().join() === 'brinquedo_id,hora_fim,hora_inicio,qtd', 'Ocupação mostra só brinquedo e horário (sem dados de cliente)');
const pedido = { cliente_nome: 'Joana', cliente_whatsapp: '11977776666', endereco: 'Rua B, 20', data: sabado, hora_inicio: '09:00', hora_fim: '12:00', forma_pagamento: 'pix', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] };
const pv = (await como(null, () => q('select vitrine_reservar($1, $2::jsonb) j', [slugA, JSON.stringify({ ...pedido, desconto: 500, status: 'confirmada', sinal_pago: true })]))).rows[0].j;
const rv = (await q(`select status, origem, total, desconto, sinal_pago from reservas where cliente_whatsapp = '11977776666'`)).rows[0];
ok(rv.status === 'pre_reserva' && rv.origem === 'link' && Number(rv.desconto) === 0 && !rv.sinal_pago && Number(rv.total) === Number(pv.total), `Pedido pelo link vira pré-reserva com preço do servidor (total ${rv.total})`);
ok(/INDISPONIVEL/.test(await tenta(null, 'select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, cliente_whatsapp: '11966665555' })])), 'Link não deixa reservar brinquedo já ocupado');
ok(/DATA_INVALIDA/.test(await tenta(null, 'select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, data: dia(-2) })])), 'Link não aceita data passada');
await como(A, () => q(`update brinquedos set ativo = false where id = $1`, [cama]));
ok(/INDISPONIVEL|ITENS/.test(await tenta(null, 'select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, hora_inicio: '19:00', hora_fim: '21:00', itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })])), 'Brinquedo escondido do link não pode ser pedido');
await como(A, () => q(`update brinquedos set ativo = true where id = $1`, [cama]));
const n0 = (await q(`select count(*)::int n from reservas`)).rows[0].n;
await como(null, () => q('select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, site: 'http://spam', hora_inicio: '19:00', hora_fim: '21:00' })]));
ok((await q(`select count(*)::int n from reservas`)).rows[0].n === n0, 'Robô que preenche o campo isca não cria reserva');
for (let i = 0; i < 2; i++) await como(null, () => q('select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, data: dia(30 + i), itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })]));
ok(/MUITOS_PEDIDOS/.test(await tenta(null, 'select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...pedido, data: dia(40), itens: [{ tipo: 'brinquedo', id: cama, qtd: 1 }] })])), 'Mesmo WhatsApp não faz mais de 3 pedidos por dia');
ok(!!(await tenta(null, `select * from reservas`)), 'Mesmo depois de pedir, visitante não lê reservas');
ok((await como(null, () => q('select vitrine_loja($1) j', ["'; drop table lojas; --"]))).rows[0].j === null, 'Link malicioso não quebra nada');

// ---------- Sugestões ----------
ok(!!(await tenta(null, `insert into sugestoes (loja_id, mensagem) values ($1, 'olá mundo')`, [idA])), 'Visitante não manda sugestão');
ok(!!(await tenta(B, `insert into sugestoes (loja_id, mensagem) values ($1, 'mensagem falsa')`, [idA])), 'Ninguém manda sugestão em nome de outra locadora');
await como(A, () => q(`insert into sugestoes (loja_id, tipo, nota, mensagem) values ($1, 'elogio', 5, '  Muito bom o link!  ')`, [idA]));
const sg = (await q(`select user_id, status, mensagem from sugestoes`)).rows[0];
ok(sg.user_id === A && sg.status === 'nova' && sg.mensagem === 'Muito bom o link!', 'Sugestão fica no nome de quem mandou');
ok(!!(await tenta(A, `insert into sugestoes (loja_id, mensagem, status) values ($1, 'tentando status', 'feita')`, [idA])), 'Cliente não escolhe o status da sugestão');
ok(!!(await tenta(A, `insert into sugestoes (loja_id, mensagem, user_id) values ($1, 'outro dono', $2)`, [idA, B])), 'Cliente não escolhe o autor da sugestão');
ok((await como(B, () => q(`select count(*)::int n from sugestoes`))).rows[0].n === 0, 'Uma locadora não lê a sugestão da outra');
await como(A, () => q(`update sugestoes set status = 'feita'`));
ok((await q(`select status from sugestoes`)).rows[0].status === 'nova', 'Cliente não muda o status da sugestão');
ok(/permiss/i.test(await tenta(A, `select admin_sugestoes()`)), 'Só o admin vê o painel de sugestões');
ok((await como(A, () => q(`select sou_admin() a`))).rows[0].a === false, 'Cliente comum não é admin');
for (let i = 0; i < 9; i++) await como(A, () => q(`insert into sugestoes (loja_id, mensagem) values ($1, 'sugestão número ' || $2)`, [idA, String(i)]));
ok(/MUITAS_SUGESTOES/.test(await tenta(A, `insert into sugestoes (loja_id, mensagem) values ($1, 'a décima primeira')`, [idA])), 'Limite de 10 sugestões por dia');
ok(!!(await tenta(A, `select * from privado.admins`)), 'Ninguém lê a lista de admins');
await q(`insert into privado.admins (user_id) values ($1)`, [B]);
const adm = (await como(B, () => q(`select admin_sugestoes() j`))).rows[0].j;
ok(adm.length === 10 && adm[0].loja === 'Pula Festa A', 'Admin vê as sugestões com o nome da locadora');
await como(B, () => q(`update sugestoes set status = 'lida' where id = $1`, [adm[0].id]));
ok((await q(`select count(*)::int n from sugestoes where status = 'lida'`)).rows[0].n === 1, 'Admin marca sugestão como lida');
await q(`delete from privado.admins`);

// ---------- Limites de conexão ----------
const cfg = (await q(`select rolname, rolconfig from pg_roles where rolname in ('anon','authenticated')`)).rows;
ok(cfg.every((r) => (r.rolconfig || []).some((c) => c.startsWith('statement_timeout')) && (r.rolconfig || []).some((c) => c.startsWith('lock_timeout'))), 'API tem limite de tempo por consulta e por trava');

// ---------- Planos ----------
const C = '33333333-3333-3333-3333-333333333333';
await q(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"loja":"Festa C"}')`, [C]);
const lojaC = (await como(C, () => q('select id, slug from lojas'))).rows[0];
const idC = lojaC.id;
const novoBrinq = (n) => tenta(C, `insert into brinquedos (loja_id, nome, categoria, preco, quantidade) values ($1, $2, 'inflavel', 100, 1)`, [idC, n]);
for (let i = 1; i <= 4; i++) await novoBrinq('Brinquedo ' + i);
ok(/LIMITE_BRINQUEDOS/.test(await novoBrinq('Brinquedo 5')), 'Grátis: no máximo 4 brinquedos');
const bC = (await q(`select id from brinquedos where loja_id = $1 order by nome limit 1`, [idC])).rows[0].id;
for (let i = 0; i < 10; i++)
  await como(C, () => q('select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, data: dia(50 + i), itens: [{ tipo: 'brinquedo', id: bC, qtd: 1 }] })]));
ok(/LIMITE_RESERVAS/.test(await tenta(C, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, data: dia(70), itens: [{ tipo: 'brinquedo', id: bC, qtd: 1 }] })])), 'Grátis: no máximo 10 reservas por mês');
const plC = (await como(C, () => q('select meu_plano() j'))).rows[0].j;
ok(plC.plano === 'gratis' && plC.brinquedos === 4 && plC.reservas_mes === 10 && !plC.sem_limite, 'Painel mostra o uso do plano');
const vC = (await como(null, () => q('select vitrine_loja($1) j', [lojaC.slug]))).rows[0].j;
ok(vC.loja.pedido_whatsapp === true && vC.brinquedos.length === 4, 'Link continua mostrando os brinquedos e manda o pedido pro WhatsApp');
const nAntes = (await q(`select count(*)::int n from reservas where loja_id = $1`, [idC])).rows[0].n;
const pvC = (await como(null, () => q('select vitrine_reservar($1, $2::jsonb) j', [lojaC.slug, JSON.stringify({ ...pedido, cliente_whatsapp: '11955554444', data: dia(80), itens: [{ tipo: 'brinquedo', id: bC, qtd: 1 }] })]))).rows[0].j;
ok(pvC.ok === false && pvC.whatsapp === true && (await q(`select count(*)::int n from reservas where loja_id = $1`, [idC])).rows[0].n === nAntes, 'No limite, pedido do link não grava e vai pro WhatsApp');
ok(!!(await tenta(C, `update lojas set plano = 'vitalicio' where id = $1`, [idC])) || (await q(`select plano from lojas where id = $1`, [idC])).rows[0].plano === 'gratis', 'Locadora não muda o próprio plano');
ok(!!(await tenta(C, `update lojas set plano_ate = now() + interval '1 year', stripe_subscription_id = 'x' where id = $1`, [idC])), 'Locadora não mexe na data nem na assinatura');
ok(!!(await tenta(C, `select stripe_processar('evt_x', 'checkout.session.completed', '{}'::jsonb)`)), 'Locadora não chama o processador de pagamento');
ok(!!(await tenta(null, `select stripe_processar('evt_x', 'checkout.session.completed', '{}'::jsonb)`)), 'Visitante não chama o processador de pagamento');

// Processador da Stripe (chamado só pelo webhook, com chave de serviço)
const sp = async (id, tipo, obj, teste = false) => (await q('select stripe_processar($1, $2, $3::jsonb, $4) r', [id, tipo, JSON.stringify(obj), teste])).rows[0].r;
const ck = (o) => ({ payment_status: 'paid', client_reference_id: idC, currency: 'brl', customer: 'cus_C', ...o });
ok(await sp('evt_1', 'checkout.session.completed', ck({ mode: 'subscription', payment_link: 'plink_outro', amount_total: 2990, subscription: 'sub_C' })) === 'produto_desconhecido', 'Pagamento de outro produto da conta Stripe não libera plano');
await q(`insert into privado.stripe_produtos values ('plink_mensal', 'mensal', 2990, 'brl'), ('plink_vit', 'vitalicio', 29700, 'brl') on conflict do nothing`);
ok(await sp('evt_2', 'checkout.session.completed', ck({ mode: 'subscription', payment_link: 'plink_mensal', amount_total: 100, subscription: 'sub_C' })) === 'valor_incorreto', 'Valor menor que o do plano não libera');
ok(await sp('evt_3', 'checkout.session.completed', ck({ mode: 'payment', payment_link: 'plink_mensal', amount_total: 2990 })) === 'produto_desconhecido', 'Modo de pagamento errado não libera');
ok(await sp('evt_4', 'checkout.session.completed', ck({ mode: 'subscription', payment_link: 'plink_mensal', amount_total: 2990, subscription: 'sub_C', payment_status: 'unpaid' })) === 'aguardando_pagamento', 'Pagamento pendente não libera');
ok(await sp('evt_5', 'checkout.session.completed', ck({ mode: 'subscription', payment_link: 'plink_mensal', amount_total: 2990, subscription: 'sub_C' })) === 'mensal', 'Mensal pago libera o plano');
ok(await sp('evt_5', 'checkout.session.completed', ck({ mode: 'subscription', payment_link: 'plink_mensal', amount_total: 2990, subscription: 'sub_C' })) === 'repetido', 'Evento repetido é ignorado');
ok((await novoBrinq('Brinquedo 5')) === '', 'Com Mensal, cadastra brinquedo sem limite');
ok((await tenta(C, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, data: dia(70), itens: [{ tipo: 'brinquedo', id: bC, qtd: 1 }] })])) === '', 'Com Mensal, reserva sem limite');
ok((await como(null, () => q('select vitrine_loja($1) j', [lojaC.slug]))).rows[0].j.loja.pedido_whatsapp === false, 'Com Mensal, link volta a gravar pedidos');
await q(`update lojas set plano_ate = now() - interval '1 day' where id = $1`, [idC]);
ok(/LIMITE_BRINQUEDOS/.test(await novoBrinq('Brinquedo 6')), 'Mensal vencido volta aos limites do Grátis');
const fim = Math.floor(Date.now() / 1000) + 30 * 86400;
ok(await sp('evt_6', 'invoice.paid', { subscription: 'sub_C', lines: { data: [{ period: { end: fim } }] } }) === 'renovado', 'Renovação do Mensal estende o plano');
ok((await novoBrinq('Brinquedo 6')) === '', 'Depois da renovação, volta a ser sem limite');
ok(await sp('evt_7', 'customer.subscription.deleted', { id: 'sub_C' }) === 'cancelado' && (await q(`select plano from lojas where id = $1`, [idC])).rows[0].plano === 'gratis', 'Assinatura cancelada volta pro Grátis');
ok((await q(`select count(*)::int n from brinquedos where loja_id = $1`, [idC])).rows[0].n === 6, 'Voltar pro Grátis não apaga nenhum dado');
ok(await sp('evt_8', 'checkout.session.completed', ck({ mode: 'payment', payment_link: 'plink_vit', amount_total: 29700 })) === 'vitalicio', 'Vitalício pago libera o plano');
ok(await sp('evt_9', 'charge.refunded', { refunded: true, customer: 'cus_C', invoice: null }) === 'reembolsado' && (await q(`select plano from lojas where id = $1`, [idC])).rows[0].plano === 'gratis', 'Reembolso do Vitalício volta pro Grátis');
ok(await sp('evt_10', 'checkout.session.completed', ck({ mode: 'payment', payment_link: 'qualquer', amount_total: 29700 }), true) === 'teste_recusado', 'Pagamento de teste não vale para locadora comum');
ok(await sp('evt_11', 'checkout.session.completed', ck({ mode: 'payment', payment_link: 'plink_vit', amount_total: 29700, client_reference_id: 'nao-e-uuid' })) === 'sem_loja', 'Pagamento sem locadora válida não libera nada');
ok(!!(await tenta(C, `select * from privado.stripe_eventos`)) && !!(await tenta(C, `select * from privado.stripe_produtos`)), 'Ninguém lê os registros de pagamento');

// ---------- Aparência do link ----------
await como(A, () => q(`update lojas set logo_path = $1 || '/logo-1.png', cor_principal = '#0A7A5A', cor_botao = '#F2B705', botao_forma = 'pilula', texto_botao = 'Quero reservar', instagram = 'pula.festa' where id = $1`, [idA]));
const apA = (await como(null, () => q('select vitrine_loja($1) j', [slugA]))).rows[0].j.loja;
ok(apA.cor_principal === '#0A7A5A' && apA.botao_forma === 'pilula' && apA.texto_botao === 'Quero reservar' && apA.instagram === 'pula.festa' && apA.logo_path.startsWith(idA), 'Link mostra logo, cores e botões escolhidos');
ok(!!(await tenta(A, `update lojas set logo_path = $2 || '/logo.png' where id = $1`, [idA, idB])), 'Logo só pode ser arquivo da própria locadora');
ok(!!(await tenta(A, `update lojas set logo_path = $1 || '/../x.png' where id = $1`, [idA])), 'Caminho da logo não escapa da pasta');
ok(!!(await tenta(A, `update lojas set cor_principal = 'red; background:url(x)' where id = $1`, [idA])), 'Cor só aceita código #RRGGBB');
ok(!!(await tenta(A, `update lojas set botao_forma = 'estranho' where id = $1`, [idA])), 'Formato de botão só das opções');
ok(!!(await tenta(A, `update lojas set texto_botao = $2 where id = $1`, [idA, 'x'.repeat(40)])), 'Texto do botão tem limite');
ok(!!(await tenta(A, `update lojas set instagram = '<script>' where id = $1`, [idA])), 'Instagram só aceita @ válido');
await como(B, () => q(`update lojas set cor_principal = '#000000' where id = $1`, [idA]));
ok((await q(`select cor_principal from lojas where id = $1`, [idA])).rows[0].cor_principal === '#0A7A5A', 'Uma locadora não muda a aparência da outra');

// ---------- Conta bloqueada ----------
await q(`update lojas set plano = 'bloqueado' where id = $1`, [idA]);
ok((await como(null, () => q('select vitrine_loja($1) j', [slugA]))).rows[0].j === null, 'Locadora bloqueada some do link');
ok(/CONTA_BLOQUEADA/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...base, data: dia(60), itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] })])), 'Conta bloqueada não cria reserva');
await q(`update lojas set plano = 'gratis' where id = $1`, [idA]);

// ---------- Excluir conta ----------
ok(/CONFIRMACAO/.test(await tenta(B, `select excluir_conta('sim')`)), 'Excluir conta exige digitar EXCLUIR');
await como(B, () => q(`select excluir_conta('EXCLUIR')`));
ok((await q(`select count(*)::int n from lojas where id = $1`, [idB])).rows[0].n === 0 && (await q(`select count(*)::int n from auth.users where id = $1`, [B])).rows[0].n === 0, 'Excluir conta apaga a locadora e o login');
ok((await q(`select count(*)::int n from lojas where id = $1`, [idA])).rows[0].n === 1, 'Excluir uma conta não mexe nas outras');

// ---------- Campos do link ----------
await como(A, () => q(`update lojas set campos = '{"cep":"obrigatorio","complemento":"nao","referencia":"obrigatorio","tipo_evento":"opcional","pagamento":"nao","obs":"opcional","extra":"opcional","extra_titulo":"Tem tomada perto?"}' where id = $1`, [idA]));
ok((await q(`select vitrine_loja($1) v`, [slugA])).rows[0].v.loja.campos.extra_titulo === 'Tem tomada perto?', 'Locadora escolhe os campos e o link recebe');
ok(!!(await tenta(A, `update lojas set campos = '{"cep":"talvez"}' where id = $1`, [idA])), 'Valor de campo inválido é recusado');
ok(!!(await tenta(A, `update lojas set campos = '{"hack":"opcional"}' where id = $1`, [idA])), 'Campo desconhecido é recusado');
ok(!!(await tenta(A, `update lojas set campos = '{"extra":"obrigatorio"}' where id = $1`, [idA])), 'Pergunta extra precisa de título');
ok((await como(C, () => q(`update lojas set campos = '{}' where id = $1 returning id`, [idA]))).rows.length === 0, 'Outra locadora não muda os campos da A');

// ---------- Equipe (só planos pagos) ----------
ok(/EQUIPE_PLANO_PAGO/.test(await tenta(A, `insert into equipe (loja_id, nome) values ($1, 'Carlos')`, [idA])), 'Grátis não cadastra funcionário');
await q(`update lojas set plano = 'vitalicio' where id = $1`, [idA]);
const carlos = (await como(A, () => q(`insert into equipe (loja_id, nome, whatsapp, funcao) values ($1, 'Carlos', '11977776666', 'Montador') returning id`, [idA]))).rows[0].id;
ok(!!carlos, 'Plano pago cadastra funcionário');
ok((await como(C, () => q('select * from equipe'))).rows.length === 0, 'Outra locadora não vê a equipe da A');
ok(!!(await tenta(C, `insert into equipe (loja_id, nome) values ($1, 'Invasor')`, [idA])), 'Outra locadora não cadastra funcionário na A');
ok((await como(C, () => q(`update equipe set nome = 'X' where id = $1 returning id`, [carlos]))).rows.length === 0, 'Outra locadora não altera funcionário da A');
await como(A, () => q(`update equipe set loja_id = $2 where id = $1`, [carlos, idC]));
ok((await q('select loja_id from equipe where id = $1', [carlos])).rows[0].loja_id === idA, 'Funcionário não muda de locadora');
await como(A, () => q(`insert into reserva_equipe (reserva_id, equipe_id, loja_id) values ($1, $2, $3)`, [r3, carlos, idA]));
ok((await como(A, () => q('select count(*)::int n from reserva_equipe where reserva_id = $1', [r3]))).rows[0].n === 1, 'Dono escala funcionário na festa');
ok(!!(await tenta(C, `insert into reserva_equipe (reserva_id, equipe_id, loja_id) values ($1, $2, $3)`, [r3, carlos, idC])), 'Outra locadora não mexe na escala da A');
await q(`update lojas set plano = 'vitalicio' where id = $1`, [idC]);
const pedroB = (await como(C, () => q(`insert into equipe (loja_id, nome) values ($1, 'Pedro') returning id`, [idC]))).rows[0].id;
ok(!!(await tenta(A, `insert into reserva_equipe (reserva_id, equipe_id, loja_id) values ($1, $2, $3)`, [r3, pedroB, idA])), 'Funcionário de outra locadora não entra na festa da A');
await como(A, () => q(`insert into equipe_folgas (equipe_id, loja_id, data) values ($1, $2, $3)`, [carlos, idA, sabado]));
ok((await como(C, () => q('select * from equipe_folgas'))).rows.length === 0, 'Outra locadora não vê as folgas da A');
ok(!!(await tenta(null, 'select * from equipe')), 'Visitante sem login não lê a equipe');
await q(`update lojas set plano = 'gratis' where id in ($1, $2)`, [idA, idC]);
ok(/EQUIPE_PLANO_PAGO/.test(await tenta(A, `insert into reserva_equipe (reserva_id, equipe_id, loja_id) values ($1, $2, $3)`, [r4, carlos, idA])), 'Grátis não escala equipe');

// ---------- 011: entrega, contrato assinado, gastos, Essencial ----------
const PNG = 'data:image/png;base64,' + 'A'.repeat(400);
const quinta = dia(20);
await como(A, () => q(`update lojas set taxas_entrega = '[{"nome":"Centro","valor":0},{"nome":"Zona rural","valor":80}]', contrato = 'Cuidar bem.' where id = $1`, [idA]));
ok(!!(await tenta(A, `update lojas set taxas_entrega = '[{"nome":"X","valor":-5}]' where id = $1`, [idA])), 'Taxa de entrega negativa é recusada');
ok(!!(await tenta(A, `update lojas set taxas_entrega = '[{"nome":"X","valor":1},{"nome":"x","valor":2}]' where id = $1`, [idA])), 'Região repetida é recusada');
ok(!!(await tenta(A, `update lojas set nivel = 'completo' where id = $1`, [idA])), 'Usuário não muda o nível do próprio plano');
await q(`update lojas set plano = 'vitalicio' where id = $1`, [idA]);
const ped = { cliente_nome: 'Lia', cliente_whatsapp: '11955554444', endereco: 'Rua Z, 10', data: quinta, hora_inicio: '08:00', hora_fim: '09:00', forma_pagamento: 'dinheiro', itens: [{ tipo: 'brinquedo', id: pula, qtd: 1 }] };
ok(/REGIAO_INVALIDA/.test(await tenta(null, 'select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...ped, regiao: 'Outra', taxa_entrega: 0 })])), 'Link não aceita região que não existe');
await como(null, () => q('select vitrine_reservar($1, $2::jsonb)', [slugA, JSON.stringify({ ...ped, regiao: 'Zona rural', taxa_entrega: 0 })]));
const rl = (await como(A, () => q(`select * from reservas where cliente_nome = 'Lia'`))).rows[0];
ok(Number(rl.taxa_entrega) === 80 && Number(rl.total) === Number(rl.subtotal) + 80, 'Taxa de entrega vem do cadastro, não do navegador');
ok((await como(null, () => q(`select reserva_publica('00000000-0000-4000-8000-000000000000') j`))).rows[0].j === null, 'Código errado não abre reserva nenhuma');
let pub = (await como(null, () => q('select reserva_publica($1) j', [rl.token]))).rows[0].j;
ok(pub.reserva.cliente_nome === 'Lia' && pub.assinado === null && !JSON.stringify(pub).includes(rl.id) && !JSON.stringify(pub).includes('55554444'), 'Cliente vê só a reserva dele, sem ids internos nem telefone');
ok(!!(await tenta(null, 'select * from contratos')) && !!(await tenta(null, 'select token from reservas')), 'Visitante não lista contratos nem códigos');
ok(/ASSINATURA_INVALIDA/.test(await tenta(null, 'select reserva_assinar($1, $2, $3, $4)', [rl.token, 'Lia', '', 'data:image/svg+xml;base64,' + 'A'.repeat(400)])), 'Assinatura só aceita imagem PNG');
await como(null, () => q('select reserva_assinar($1, $2, $3, $4)', [rl.token, 'Lia Souza', '123', PNG]));
pub = (await como(null, () => q('select reserva_publica($1) j', [rl.token]))).rows[0].j;
ok(pub.assinado?.nome === 'Lia Souza' && pub.assinado.texto === 'Cuidar bem.', 'Cliente assina e o texto do contrato fica guardado');
ok(/JA_ASSINADO/.test(await tenta(null, 'select reserva_assinar($1, $2, $3, $4)', [rl.token, 'Outro', '', PNG])), 'Contrato assinado não é trocado');
ok((await como(B, () => q('select * from contratos'))).rows.length === 0 && (await como(A, () => q('select * from contratos'))).rows.length === 1, 'Só a locadora dona vê o contrato');
ok(!!(await tenta(A, `update contratos set nome = 'x'`)) && !!(await tenta(A, 'delete from contratos')), 'Nem a locadora altera um contrato assinado');
await como(A, () => q('select salvar_reserva($1::jsonb)', [JSON.stringify({ ...ped, id: rl.id, status: 'confirmada', taxa_entrega: 50 })]));
pub = (await como(null, () => q('select reserva_publica($1) j', [rl.token]))).rows[0].j;
ok(pub.assinado === null && pub.mudou === true && Number(pub.reserva.taxa_entrega) === 50, 'Se a reserva muda, a página pede assinatura nova');
ok(/TAXA_INVALIDA/.test(await tenta(A, 'select salvar_reserva($1::jsonb)', [JSON.stringify({ ...ped, id: rl.id, taxa_entrega: -1 })])), 'Taxa negativa no painel é recusada');
await como(A, () => q(`insert into gastos (loja_id, data, descricao, categoria, valor) values ($1, $2, 'Gasolina', 'combustivel', 90)`, [idA, quinta]));
ok((await como(B, () => q('select * from gastos'))).rows.length === 0, 'Outra locadora não vê os gastos');
ok(!!(await tenta(B, `insert into gastos (loja_id, data, descricao, valor) values ($1, $2, 'x', 1)`, [idA, quinta])), 'Outra locadora não lança gasto na A');
await q(`update lojas set plano = 'mensal', nivel = 'essencial', plano_ate = now() + interval '9 days' where id = $1`, [idA]);
ok(/GASTOS_PLANO_COMPLETO/.test(await tenta(A, `insert into gastos (loja_id, data, descricao, valor) values ($1, $2, 'x', 1)`, [idA, quinta])), 'Essencial não lança gastos');
ok(/EQUIPE_PLANO_PAGO/.test(await tenta(A, `insert into equipe (loja_id, nome) values ($1, 'Novo')`, [idA])), 'Essencial não cadastra equipe');
let ate = ''; for (let i = 0; i < 14 && !ate; i++) ate = await tenta(A, `insert into brinquedos (loja_id, nome, preco) values ($1, 'B' || ${i}, 10)`, [idA]);
ok(/LIMITE_ESSENCIAL/.test(ate) && (await q('select count(*)::int n from brinquedos where loja_id = $1', [idA])).rows[0].n === 12, 'Essencial vai até 12 brinquedos');
await q(`insert into privado.stripe_produtos (payment_link, plano, valor_centavos, nivel) values ('plink_ess', 'mensal', 2990, 'essencial') on conflict do nothing`);
await q(`update lojas set plano = 'gratis', nivel = 'completo', plano_ate = null where id = $1`, [idA]);
await q(`select stripe_processar('evt_ess', 'checkout.session.completed', $1::jsonb)`, [JSON.stringify({ payment_status: 'paid', client_reference_id: idA, payment_link: 'plink_ess', mode: 'subscription', currency: 'brl', amount_total: 2990, subscription: 'sub_ess' })]);
let lp = (await q('select plano, nivel from lojas where id = $1', [idA])).rows[0];
ok(lp.plano === 'mensal' && lp.nivel === 'essencial', 'Pagar o Essencial libera o Essencial');
await q(`select stripe_processar('evt_comp', 'checkout.session.completed', $1::jsonb)`, [JSON.stringify({ payment_status: 'paid', client_reference_id: idA, payment_link: 'plink_1UpoRpI8U0H9b25BPF8jW25e', mode: 'subscription', currency: 'brl', amount_total: 5990, subscription: 'sub_comp' })]);
await q(`update privado.stripe_produtos set price_id = 'price_ess' where payment_link = 'plink_ess'`);
await q(`select stripe_processar('evt_troca', 'customer.subscription.updated', '{"id":"sub_comp","status":"active","items":{"data":[{"price":{"id":"price_ess"}}]}}')`);
ok((await q('select nivel from lojas where id = $1', [idA])).rows[0].nivel === 'essencial', 'Trocar de plano no portal da Stripe muda o nível');
await q(`update lojas set nivel = 'completo' where id = $1`, [idA]);
await q(`select stripe_processar('evt_canc', 'customer.subscription.deleted', '{"id":"sub_ess"}')`);
lp = (await q('select plano, nivel from lojas where id = $1', [idA])).rows[0];
ok(lp.plano === 'mensal' && lp.nivel === 'completo', 'Trocar para o Completo e cancelar o Essencial mantém o Completo');
await q(`update lojas set plano = 'gratis', plano_ate = null, stripe_subscription_id = null where id = $1`, [idA]);

// ---------- Um cadastro por e-mail e WhatsApp ----------
const D = '44444444-4444-4444-4444-444444444444', E = '55555555-5555-5555-5555-555555555555';
await q(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'Maria.Silva@gmail.com', '{"loja":"Festa D","whatsapp":"(21) 98888-7777"}')`, [D]);
const novo = (email, wa) => erro(() => q(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [E, email, JSON.stringify({ loja: 'Festa E', whatsapp: wa })]));
ok(/EMAIL_EM_USO/.test(await novo('maria.silva@gmail.com', '')), 'Mesmo e-mail não cria segunda conta');
ok(/EMAIL_EM_USO/.test(await novo('mariasilva+teste@googlemail.com', '')), 'Truque do Gmail (pontos e +apelido) não cria segunda conta');
ok(/WHATSAPP_EM_USO/.test(await novo('outra@gmail.com', '+55 21 98888-7777')), 'Mesmo WhatsApp não cria segunda conta');
ok(/WHATSAPP_EM_USO/.test(await novo('outra@gmail.com', '(21) 8888-7777')), 'WhatsApp sem o 9 também é barrado');
ok(/WHATSAPP_EM_USO/.test(await novo('outra@gmail.com', '(11) 99999-0000')), 'WhatsApp já usado por outra locadora é barrado');
ok((await q(`select count(*)::int n from auth.users where id = $1`, [E])).rows[0].n === 0, 'Cadastro barrado não deixa conta pela metade');
ok((await novo('outra@gmail.com', '(31) 97777-6666')) === '', 'E-mail e WhatsApp novos cadastram normal');
const livre = (await como(null, () => q(`select cadastro_livre('MARIA.SILVA@gmail.com', '21988887777') j`))).rows[0].j;
ok(livre.email === false && livre.whatsapp === false, 'Consulta avisa antes que e-mail e WhatsApp já têm conta');
ok((await como(null, () => q(`select cadastro_livre('nova@x.com', '41 99999-1111') j`))).rows[0].j.email === true, 'Consulta libera e-mail novo');
ok(/permission denied/.test(await tenta(null, 'select * from privado.contas')), 'Lista de e-mails não é pública');
const idE = (await como(E, () => q('select id from lojas'))).rows[0].id;
ok(/WHATSAPP_EM_USO/.test(await tenta(E, `update lojas set whatsapp = '5521988887777' where id = $1`, [idE])), 'Trocar para WhatsApp de outra locadora em Ajustes é barrado');

console.log(`\n${total - falhas}/${total} testes de segurança passaram.`);
process.exit(falhas ? 1 : 0);
