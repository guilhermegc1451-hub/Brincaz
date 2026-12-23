import { useMemo, useState, type FormEvent } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { irPara, param } from '../lib/rota';
import { supabase, mensagemErro, type FormaPagamento, type StatusReserva } from '../lib/supabase';
import { hm, hojeISO, lerNumero, moeda, r2, soDigitos, telefoneValido, toMin } from '../lib/formato';
import { expandir, linhasDe, livres, ocupacaoDe, taxaDaRegiao, totais, usoNoHorario, type Escolha } from '../lib/regras';
import { Botao, Contador, Interruptor, STATUS, useAviso, Vazio } from '../components/UI';
import { FotoBrinquedo, Ilustracao } from '../components/Ilustracao';
import { Ic } from '../components/Icones';

export const TIPOS_EVENTO = ['Aniversário', 'Festa na escola', 'Evento de empresa', 'Igreja', 'Condomínio', 'Outro'];
const FAIXAS_PADRAO = [{ nome: 'Tarde', inicio: '13:00', fim: '18:00' }];

export function ReservaEditor({ id }: { id?: string }) {
  const { loja, brinquedos, combos, regras, clientes, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const original = id ? reservas.find((r) => r.id === id) : undefined;
  const faixas = loja?.faixas?.length ? loja.faixas : FAIXAS_PADRAO;
  const clientePre = param('cliente') ? clientes.find((c) => c.id === param('cliente')) : undefined;
  const dataPre = param('data');

  const [nome, setNome] = useState(original?.cliente_nome ?? clientePre?.nome ?? '');
  const [whats, setWhats] = useState(original?.cliente_whatsapp ?? clientePre?.whatsapp ?? '');
  const [endereco, setEndereco] = useState(original?.endereco ?? clientePre?.endereco ?? '');
  const [tipo, setTipo] = useState(original?.tipo_evento ?? '');
  const [data, setData] = useState(original?.data ?? (dataPre && /^\d{4}-\d{2}-\d{2}$/.test(dataPre) ? dataPre : hojeISO()));
  const [ini, setIni] = useState(hm(original?.hora_inicio) || faixas[0].inicio);
  const [fim, setFim] = useState(hm(original?.hora_fim) || faixas[0].fim);
  const [forma, setForma] = useState<FormaPagamento>(original?.forma_pagamento ?? 'pix');
  const [desconto, setDesconto] = useState(original?.desconto ? String(original.desconto).replace('.', ',') : '');
  const [sinal, setSinal] = useState(original ? String(original.sinal).replace('.', ',') : '');
  const [sinalManual, setSinalManual] = useState(!!original);
  const [sinalPago, setSinalPago] = useState(original?.sinal_pago ?? false);
  const [pagoTotal, setPagoTotal] = useState(original?.pago_total ?? false);
  const [status, setStatus] = useState<StatusReserva>(original?.status ?? 'confirmada');
  const [regiao, setRegiao] = useState(original?.regiao ?? '');
  const [taxaManual, setTaxaManual] = useState<string | null>(original ? String(original.taxa_entrega || '').replace('.', ',') : null);
  const [obs, setObs] = useState(original?.obs ?? '');
  const [salvando, setSalvando] = useState(false);

  // Escolha inicial e preços já combinados (na edição, o servidor mantém o preço de cada linha)
  const [escolha, setEscolha] = useState<Escolha>(() => {
    const e: Escolha = {};
    for (const l of original?.reserva_linhas ?? []) { const k = l.tipo === 'combo' ? 'c:' + l.combo_id : 'b:' + l.brinquedo_id; if (l.brinquedo_id || l.combo_id) e[k] = (e[k] || 0) + l.qtd; }
    return e;
  });
  const precoFixo = useMemo(() => {
    const p: Record<string, number> = {};
    for (const l of original?.reserva_linhas ?? []) p[l.tipo === 'combo' ? 'c:' + l.combo_id : 'b:' + l.brinquedo_id] = l.preco_unit;
    return p;
  }, [original]);

  if (!loja) return null;
  if (id && !original) return <Vazio ilustracao={<Ilustracao c="cama" />} titulo="Reserva não encontrada" texto="Ela pode ter sido excluída." acao={<Link className="btn" href="/reservas">Ver reservas</Link>} />;
  if (!brinquedos.length) return <Vazio ilustracao={<Ilustracao c="inflavel" />} titulo="Cadastre um brinquedo primeiro" texto="Depois disso você já pode reservar." acao={<Link className="btn tang" href="/brinquedos">Ir para brinquedos</Link>} />;

  const horarioOk = !!(data && ini && fim && toMin(fim) > toMin(ini));
  const uso = horarioOk ? usoNoHorario(reservas.map(ocupacaoDe), data, ini, fim, loja.intervalo_min, id) : {};
  const livre = livres(brinquedos, uso);
  const sel = expandir(escolha, combos);
  const linhas = linhasDe(escolha, brinquedos, combos, data, regras, precoFixo);
  const descNum = lerNumero(desconto);
  const semTaxa = totais(linhas, forma, loja.pix_desconto);
  const taxaAuto = taxaDaRegiao(loja.taxas_entrega, regiao, r2(semTaxa.subtotal - semTaxa.desconto_pix), loja.frete_gratis_acima);
  const taxaTxt = taxaManual ?? (taxaAuto ? String(taxaAuto).replace('.', ',') : '');
  const taxaNum = taxaTxt ? lerNumero(taxaTxt) : 0;
  const T = totais(linhas, forma, loja.pix_desconto, Number.isNaN(descNum) ? 0 : descNum, Number.isNaN(taxaNum) ? 0 : taxaNum);
  const sinalSugerido = r2(T.total * loja.sinal_pct / 100);
  const sinalValor = sinalManual ? sinal : (sinalSugerido ? String(sinalSugerido).replace('.', ',') : '');
  const mudar = (k: string, q: number) => setEscolha((e) => ({ ...e, [k]: q }));

  function autoCliente(v: string) {
    setNome(v);
    const c = clientes.find((x) => x.nome.toLowerCase() === v.trim().toLowerCase());
    if (c) { if (!whats) setWhats(c.whatsapp ?? ''); if (!endereco) setEndereco(c.endereco ?? ''); }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2) return avisar('Digite o nome do cliente.', true);
    if (whats && !telefoneValido(whats)) return avisar('Confira o WhatsApp: precisa ter DDD e número.', true);
    if (!horarioOk) return avisar('Confira data e horário: o fim precisa ser depois do início.', true);
    if (!linhas.length) return avisar('Escolha pelo menos um brinquedo.', true);
    if (Number.isNaN(taxaNum) || taxaNum < 0 || taxaNum > 10000) return avisar('Confira a taxa de entrega.', true);
    const sinalNum = lerNumero(sinalValor || '0');
    setSalvando(true);
    const dados = {
      id: id ?? null, cliente_nome: nome.trim(), cliente_whatsapp: soDigitos(whats), endereco: endereco.trim(), tipo_evento: tipo,
      data, hora_inicio: ini, hora_fim: fim, forma_pagamento: forma, status, obs: obs.trim(),
      regiao, taxa_entrega: taxaNum,
      desconto: Number.isNaN(descNum) ? 0 : descNum, sinal: Number.isNaN(sinalNum) ? null : sinalNum, sinal_pago: sinalPago || pagoTotal, pago_total: pagoTotal,
      itens: linhas.map((l) => ({ tipo: l.tipo, id: l.id, qtd: l.qtd })),
    };
    const { data: novoId, error } = await supabase.rpc('salvar_reserva', { dados });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Reserva salva!');
    await recarregar();
    irPara(`/reservas/${novoId}${!id && status === 'confirmada' && soDigitos(whats) ? '?avisar=1' : ''}`, true);
  }

  return (
    <form onSubmit={salvar} noValidate>
      <div className="card">
        <h4>Cliente</h4>
        <div className="f"><label htmlFor="rf_nome">Nome</label>
          <input id="rf_nome" className="in" list="rf_cl" required maxLength={80} value={nome} onChange={(e) => autoCliente(e.target.value)} placeholder="Nome do cliente" autoComplete="off" />
          <datalist id="rf_cl">{clientes.map((c) => <option key={c.id} value={c.nome} />)}</datalist>
        </div>
        <div className="row2">
          <div className="f"><label htmlFor="rf_wa">WhatsApp</label><input id="rf_wa" className="in" type="tel" inputMode="tel" maxLength={20} value={whats} onChange={(e) => setWhats(e.target.value)} placeholder="(11) 99999-9999" /></div>
          <div className="f"><label htmlFor="rf_tipo">Evento</label><select id="rf_tipo" className="in" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">—</option>{TIPOS_EVENTO.map((t) => <option key={t}>{t}</option>)}</select></div>
        </div>
        <div className="f" style={{ margin: 0 }}><label htmlFor="rf_end">Endereço da festa</label><input id="rf_end" className="in" maxLength={200} value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" /></div>
      </div>

      <div className="card">
        <h4>Quando</h4>
        <div className="f"><label htmlFor="rf_data">Data</label><input id="rf_data" className="in" type="date" required value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div className="fxs" style={{ margin: '-2px 0 12px' }}>
          {faixas.map((f) => <button type="button" key={f.nome + f.inicio} className={f.inicio === ini && f.fim === fim ? 'on' : ''} onClick={() => { setIni(f.inicio); setFim(f.fim); }}>{f.nome}<small>{f.inicio} às {f.fim}</small></button>)}
        </div>
        <div className="row2">
          <div className="f" style={{ margin: 0 }}><label htmlFor="rf_ini">Início</label><input id="rf_ini" className="in" type="time" required value={ini} onChange={(e) => setIni(e.target.value)} /></div>
          <div className="f" style={{ margin: 0 }}><label htmlFor="rf_fim">Fim</label><input id="rf_fim" className="in" type="time" required value={fim} onChange={(e) => setFim(e.target.value)} /></div>
        </div>
        {ini && fim && !horarioOk && <div className="aviso mt">O fim precisa ser depois do início.</div>}
      </div>

      <div className="card">
        <h4>Brinquedos</h4>
        {brinquedos.map((b) => {
          const k = 'b:' + b.id, q = escolha[k] || 0, lv = livre[b.id] ?? 0, sobra = lv - (sel[b.id] || 0);
          const st = b.manutencao ? 'Em manutenção' : lv === 0 ? 'Ocupado nesse horário' : `${lv} livre${lv > 1 ? 's' : ''}`;
          return (
            <div className={`linha${lv === 0 && !q ? ' off' : ''}`} key={b.id}>
              <div className="ph"><FotoBrinquedo b={b} /></div>
              <div className="grow"><div className="b ell">{b.nome}</div>
                <div className="xs muted b">{moeda(linhasDe({ [k]: 1 }, brinquedos, combos, data, regras, precoFixo)[0].preco)} · <span style={{ color: lv === 0 || sobra < 0 ? '#c2362b' : undefined }}>{st}</span></div></div>
              <Contador rotulo={b.nome} valor={q} mudar={(v) => mudar(k, v)} max={q + Math.max(0, sobra)} />
            </div>
          );
        })}
        {combos.length > 0 && <div className="lbl mt" style={{ marginBottom: 4 }}>Combos</div>}
        {combos.map((c) => {
          const k = 'c:' + c.id, q = escolha[k] || 0;
          const cabe = c.combo_itens.length > 0 && c.combo_itens.every((it) => (livre[it.brinquedo_id] ?? 0) - (sel[it.brinquedo_id] || 0) >= it.qtd);
          return (
            <div className={`linha${!cabe && !q ? ' off' : ''}`} key={c.id}>
              <div className="ph"><Ic n="combo" /></div>
              <div className="grow"><div className="b ell">{c.nome} <span className="pill p-warn" style={{ height: 20 }}>combo</span></div>
                <div className="xs muted b ell">{moeda(linhasDe({ [k]: 1 }, brinquedos, combos, data, regras, precoFixo)[0].preco)} · {c.combo_itens.map((it) => `${it.qtd}x ${brinquedos.find((b) => b.id === it.brinquedo_id)?.nome ?? '?'}`).join(', ')}</div></div>
              <Contador rotulo={c.nome} valor={q} mudar={(v) => mudar(k, v)} max={cabe ? undefined : q} />
            </div>
          );
        })}
      </div>

      <div className="card">
        <h4>Pagamento</h4>
        <div className="row2">
          <div className="f"><label htmlFor="rf_forma">Forma</label>
            <select id="rf_forma" className="in" value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)}>
              <option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="combinar">A combinar</option>
            </select></div>
          <div className="f"><label htmlFor="rf_desc">Desconto (R$)</label><input id="rf_desc" className="in" inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" /></div>
        </div>
        <div className="row2">
          {loja.taxas_entrega.length > 0 && <div className="f"><label htmlFor="rf_reg">Região da entrega</label>
            <select id="rf_reg" className="in" value={regiao} onChange={(e) => { setRegiao(e.target.value); setTaxaManual(null); }}>
              <option value="">—</option>{[...new Set([...loja.taxas_entrega.map((t) => t.nome), ...(regiao ? [regiao] : [])])].map((n) => <option key={n}>{n}</option>)}
            </select></div>}
          <div className="f"><label htmlFor="rf_taxa">Taxa de entrega (R$)</label><input id="rf_taxa" className="in" inputMode="decimal" value={taxaTxt} onChange={(e) => setTaxaManual(e.target.value)} placeholder="0,00" /></div>
        </div>
        <div className="f"><label htmlFor="rf_sinal">Sinal (R$)</label>
          <input id="rf_sinal" className="in" inputMode="decimal" value={sinalValor} onChange={(e) => { setSinalManual(true); setSinal(e.target.value); }} placeholder="0,00" />
          <span className="hint">{loja.sinal_pct ? `Padrão: ${loja.sinal_pct}% do total. Você pode mudar.` : 'Você pode definir um sinal padrão nos Ajustes.'}</span></div>
        <Interruptor titulo="Sinal já foi pago" marcado={sinalPago || pagoTotal} mudar={setSinalPago} />
        <Interruptor titulo="Tudo pago" marcado={pagoTotal} mudar={setPagoTotal} />
        <div className="mt">
          <div className="tot"><span>Subtotal</span><span>{moeda(T.subtotal)}</span></div>
          {T.desconto_pix > 0 && <div className="tot muted"><span>Desconto Pix ({loja.pix_desconto}%)</span><span>− {moeda(T.desconto_pix)}</span></div>}
          {T.desconto > 0 && <div className="tot muted"><span>Desconto</span><span>− {moeda(T.desconto)}</span></div>}
          {T.taxa > 0 && <div className="tot muted"><span>Entrega</span><span>{moeda(T.taxa)}</span></div>}
          <div className="tot big"><span>Total</span><span>{moeda(T.total)}</span></div>
          <p className="hint">O valor final é conferido e calculado pelo servidor ao salvar.</p>
        </div>
      </div>

      <div className="card">
        <div className="f"><label htmlFor="rf_st">Situação</label>
          <select id="rf_st" className="in" value={status} onChange={(e) => setStatus(e.target.value as StatusReserva)}>
            {(Object.keys(STATUS) as StatusReserva[]).map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}
          </select></div>
        <div className="f" style={{ margin: 0 }}><label htmlFor="rf_obs">Observações</label><textarea id="rf_obs" className="in" maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: portão azul, montar no quintal, tomada a 10 m" /></div>
      </div>

      <div className="flex mt" style={{ gap: 10 }}>
        <Link className="btn ghost" href={id ? `/reservas/${id}` : '/reservas'}>Cancelar</Link>
        <Botao type="submit" carregando={salvando} className="btn tang grow">{id ? 'Salvar alterações' : 'Salvar reserva'}</Botao>
      </div>
    </form>
  );
}
