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
for (const f of ['001_brincaz_schema.sql', '002_vitrine.sql', '004_sugestoes.sql', '005_limites_conexao.sql'])
  await db.exec(readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'));
// roda de novo: as migrations podem ser executadas mais de uma vez
for (const f of ['001_brincaz_schema.sql', '002_vitrine.sql', '004_sugestoes.sql', '005_limites_conexao.sql'])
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

console.log(`\n${total - falhas}/${total} testes de segurança passaram.`);
process.exit(falhas ? 1 : 0);
