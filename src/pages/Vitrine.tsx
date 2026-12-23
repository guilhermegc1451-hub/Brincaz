import { useEffect, useState, type FormEvent } from 'react';
import { supabase, mensagemErro, urlFoto, type Brinquedo, type Combo, type Faixa, type FormaPagamento, type Regra, type Taxa } from '../lib/supabase';
import { addDias, dt, fDataL, hm, hojeISO, linkWhatsApp, maiuscula, moeda, soDigitos, telefoneValido, toMin } from '../lib/formato';
import { expandir, linhasDe, livres, precoNaData, taxaDaRegiao, totais, usoNoHorario, type Escolha } from '../lib/regras';
import { FotoBrinquedo, Ilustracao } from '../components/Ilustracao';
import { varsAparencia, type FormaBotao } from '../lib/aparencia';
import { Logo } from '../components/Marca';
import { Splash } from '../components/Splash';
import { Botao, Contador, useAviso } from '../components/UI';
import { Ic } from '../components/Icones';
import { TIPOS_EVENTO } from './ReservaEditor';
import { buscarCep, formatarCep, juntarEndereco, lerCampos, type Modo } from '../lib/campos';

interface LojaPublica { nome: string; slug: string; whatsapp: string | null; cidade: string | null; pix_desconto: number; sinal_pct: number; intervalo_min: number; faixas: Faixa[]; boas_vindas: string | null; pedido_whatsapp?: boolean; campos?: unknown;
  logo_path?: string | null; cor_principal?: string; cor_botao?: string; botao_forma?: FormaBotao; texto_botao?: string | null; instagram?: string | null; taxas_entrega?: Taxa[]; frete_gratis_acima?: number | null }
interface DadosVitrine { loja: LojaPublica; brinquedos: Brinquedo[]; combos: Combo[]; regras: Regra[] }
interface Pedido { nome: string; data: string; ini: string; fim: string; itens: string; endereco: string; total: number; porWhats?: boolean; extra?: string }

const DIA_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const rotuloRapido = (iso: string) => {
  if (iso === hojeISO()) return 'Hoje';
  if (iso === addDias(hojeISO(), 1)) return 'Amanhã';
  const d = dt(iso);
  return `${DIA_C[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
/** Hoje, amanhã e os próximos fins de semana. */
function datasRapidas() {
  const h = hojeISO();
  const lista = [h, addDias(h, 1)];
  for (let i = 2; lista.length < 7 && i < 30; i++) { const d = addDias(h, i); const w = dt(d).getDay(); if (w === 5 || w === 6 || w === 0) lista.push(d); }
  return lista;
}

export function Vitrine({ slug }: { slug: string }) {
  const proximos = datasRapidas();
  const avisar = useAviso();
  const [v, setV] = useState<DadosVitrine | null | 'carregando'>('carregando');
  const [data, setData] = useState('');
  const [ini, setIni] = useState('');
  const [fim, setFim] = useState('');
  const [livre, setLivre] = useState<Record<string, number> | null>(null);
  const [escolha, setEscolha] = useState<Escolha>({});
  const [etapa, setEtapa] = useState<'escolher' | 'dados' | 'ok'>('escolher');
  const [forma, setForma] = useState<FormaPagamento>('pix');
  const [nome, setNome] = useState(''); const [whats, setWhats] = useState('');
  const [cep, setCep] = useState(''); const [rua, setRua] = useState(''); const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState(''); const [bairro, setBairro] = useState(''); const [cidade, setCidade] = useState('');
  const [referencia, setReferencia] = useState(''); const [extraResp, setExtraResp] = useState(''); const [buscandoCep, setBuscandoCep] = useState(false);
  const [regiao, setRegiao] = useState('');
  const [tipo, setTipo] = useState(''); const [obs, setObs] = useState(''); const [isca, setIsca] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pedido, setPedido] = useState<Pedido | null>(null);

  useEffect(() => {
    if (!slug) { setV(null); return; }
    supabase.rpc('vitrine_loja', { p_slug: slug }).then(({ data: d, error }) => {
      if (error || !d) { setV(null); return; }
      const x = d as DadosVitrine;
      if (x.loja.cidade) setCidade((c) => c || x.loja.cidade!);
      setV({
        loja: { ...x.loja, pix_desconto: Number(x.loja.pix_desconto), sinal_pct: Number(x.loja.sinal_pct), intervalo_min: Number(x.loja.intervalo_min), taxas_entrega: (x.loja.taxas_entrega ?? []).map((t) => ({ nome: t.nome, valor: Number(t.valor) })), frete_gratis_acima: x.loja.frete_gratis_acima == null ? null : Number(x.loja.frete_gratis_acima) },
        brinquedos: x.brinquedos.map((b) => ({ ...b, preco: Number(b.preco), quantidade: Number(b.quantidade), ativo: true })),
        combos: x.combos.map((c) => ({ ...c, preco: Number(c.preco), combo_itens: c.combo_itens.map((i) => ({ ...i, qtd: Number(i.qtd) })) })),
        regras: x.regras.map((r) => ({ ...r, ajuste_pct: Number(r.ajuste_pct), dias_semana: (r.dias_semana ?? []).map(Number) })),
      });
      document.title = `${x.loja.nome} · Reservas`;
    });
  }, [slug]);

  // Aplica as cores e o formato de botão escolhidos pela locadora (só nesta página).
  const lojaV = v && v !== 'carregando' ? v.loja : null;
  useEffect(() => {
    if (!lojaV) return;
    const raiz = document.documentElement.style;
    const vars = varsAparencia(lojaV);
    Object.entries(vars).forEach(([k, val]) => raiz.setProperty(k, val));
    const tema = document.querySelector('meta[name="theme-color"]');
    const antes = tema?.getAttribute('content');
    tema?.setAttribute('content', vars['--vt-cor']);
    return () => { Object.keys(vars).forEach((k) => raiz.removeProperty(k)); if (tema && antes) tema.setAttribute('content', antes); };
  }, [lojaV]);

  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(data) && data >= hojeISO() && data <= addDias(hojeISO(), 365);
  const horaOk = !!(ini && fim && toMin(fim) > toMin(ini));
  const horarioOk = dataOk && horaOk;
  useEffect(() => {
    if (!horarioOk || v === 'carregando' || !v) { setLivre(null); return; }
    let vivo = true;
    setLivre(null);
    supabase.rpc('vitrine_ocupacao', { p_slug: slug, p_data: data }).then(({ data: oc, error }) => {
      if (!vivo) return;
      if (error) { avisar(mensagemErro(error), true); return; }
      const lista = ((oc ?? []) as { brinquedo_id: string; qtd: number; hora_inicio: string; hora_fim: string }[])
        .map((o) => ({ hora_inicio: o.hora_inicio, hora_fim: o.hora_fim, itens: [{ brinquedo_id: o.brinquedo_id, qtd: Number(o.qtd) }] }));
      const l = livres(v.brinquedos, usoNoHorario(lista, data, ini, fim, v.loja.intervalo_min), true);
      setLivre(l);
      setEscolha((e) => {
        const sel = expandir(e, v.combos);
        if (Object.entries(sel).some(([id, q]) => q > (l[id] ?? 0))) { avisar('Alguns itens não estão livres nesse horário e foram tirados.'); return {}; }
        return e;
      });
    });
    return () => { vivo = false; };
  }, [horarioOk, data, ini, fim, v, slug, avisar]);

  if (v === 'carregando') return <Splash texto="Abrindo" />;
  if (!v) return (
    <>
      <div className="vt-head"><div className="av">?</div><h1>Link não encontrado</h1><p>Confira o endereço com a locadora.</p></div>
      <div className="vt-wrap"><div className="card" style={{ textAlign: 'center' }}>
        <div style={{ width: 160, height: 120, margin: '0 auto' }}><Ilustracao c="cama" /></div>
        <p className="b mt">Esse link de reservas não existe ou mudou.</p><a className="btn mt" href="/">Conhecer o BRINCAZ</a>
      </div></div>
    </>
  );

  const L = v.loja;
  const faixas = L.faixas?.length ? L.faixas : [];
  const sel = expandir(escolha, v.combos);
  const linhas = linhasDe(escolha, v.brinquedos, v.combos, data, v.regras);
  const CF = lerCampos(L.campos);
  const rot = (m: Modo) => (m === 'opcional' ? <span className="opc"> (opcional)</span> : null);
  const formaUsada = CF.pagamento === 'nao' ? 'combinar' : forma;
  const semTaxa = totais(linhas, formaUsada, L.pix_desconto);
  const taxas = L.taxas_entrega ?? [], gratisAcima = L.frete_gratis_acima ?? null;
  const taxa = taxaDaRegiao(taxas, regiao, semTaxa.total, gratisAcima);
  const T = totais(linhas, formaUsada, L.pix_desconto, 0, taxa);
  const nItens = linhas.reduce((s, l) => s + l.qtd, 0);
  const mudar = (k: string, q: number) => setEscolha((e) => ({ ...e, [k]: q }));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2) return avisar('Digite seu nome.', true);
    if (!telefoneValido(whats)) return avisar('Digite seu WhatsApp com DDD.', true);
    const C = lerCampos(L.campos);
    const precisa = (m: Modo, v: string) => m === 'obrigatorio' && !v.trim();
    if (precisa(C.cep, cep) || (cep && cep.replace(/\D/g, '').length !== 8)) return avisar('Digite o CEP com 8 números.', true);
    if (rua.trim().length < 3) return avisar('Digite a rua da festa.', true);
    if (!numero.trim()) return avisar('Digite o número. Se não tiver, escreva "s/n".', true);
    if (bairro.trim().length < 2) return avisar('Digite o bairro.', true);
    if (cidade.trim().length < 2) return avisar('Digite a cidade.', true);
    if (taxas.length && !regiao) return avisar('Escolha a região da entrega.', true);
    if (precisa(C.complemento, complemento)) return avisar('Preencha o complemento.', true);
    if (precisa(C.referencia, referencia)) return avisar('Digite um ponto de referência.', true);
    if (precisa(C.tipo_evento, tipo)) return avisar('Escolha o tipo de evento.', true);
    if (C.extra !== 'nao' && precisa(C.extra, extraResp)) return avisar(`Responda: ${C.extra_titulo}`, true);
    if (precisa(C.obs, obs)) return avisar('Preencha as observações.', true);
    if (!linhas.length) return avisar('Escolha pelo menos um brinquedo.', true);
    const endereco = juntarEndereco({ rua, numero, complemento: C.complemento === 'nao' ? '' : complemento, bairro, cidade, cep: C.cep === 'nao' ? '' : cep });
    const obsFinal = [
      C.referencia !== 'nao' && referencia.trim() && `Ponto de referência: ${referencia.trim()}`,
      C.extra !== 'nao' && C.extra_titulo && extraResp.trim() && `${C.extra_titulo} ${extraResp.trim()}`,
      C.obs !== 'nao' && obs.trim(),
    ].filter(Boolean).join('\n').slice(0, 500);
    const base: Pedido = { nome: nome.trim(), data, ini, fim, itens: linhas.map((l) => `${l.qtd}x ${l.nome}`).join(', '), endereco, total: T.total };
    const extra = [regiao && `Região da entrega: ${regiao}`, tipo && `Evento: ${tipo}`, C.pagamento !== 'nao' && `Pagamento: ${({ pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', combinar: 'Combinar' } as Record<string, string>)[forma] ?? forma}`, obsFinal && `Obs.: ${obsFinal}`].filter(Boolean).join('\n');
    const porWhats = () => { setPedido({ ...base, porWhats: true, extra }); setEtapa('ok'); window.scrollTo(0, 0); };
    // Locadora no limite do plano Grátis: o pedido segue pelo WhatsApp dela.
    if (L.pedido_whatsapp) return porWhats();
    setEnviando(true);
    const { data: res, error } = await supabase.rpc('vitrine_reservar', {
      p_slug: slug,
      dados: {
        cliente_nome: nome.trim(), cliente_whatsapp: soDigitos(whats), endereco, tipo_evento: tipo, obs: obsFinal,
        regiao, data, hora_inicio: ini, hora_fim: fim, forma_pagamento: C.pagamento === 'nao' ? 'combinar' : forma, site: isca,
        itens: linhas.map((l) => ({ tipo: l.tipo, id: l.id, qtd: l.qtd })),
      },
    });
    setEnviando(false);
    if (error) return avisar(mensagemErro(error), true);
    const r = (res ?? {}) as { total?: number; whatsapp?: boolean };
    if (r.whatsapp) return porWhats();
    setPedido({ ...base, total: Number(r.total ?? T.total) });
    setEtapa('ok');
    window.scrollTo(0, 0);
  }

  const Cabecalho = ({ curto }: { curto?: boolean }) => (
    <div className="vt-head">
      <span className="ball" style={{ width: 120, height: 120, right: -34, top: -34 }} />
      {!curto && <span className="ball" style={{ width: 26, height: 26, left: '6%', top: 22, opacity: 0.9 }} />}
      {!curto && (L.logo_path
        ? <img className="vt-logo" src={urlFoto(L.logo_path) ?? undefined} alt={`Logo da ${L.nome}`} />
        : <div className="av">{(L.nome || '?')[0].toUpperCase()}</div>)}
      <h1>{L.nome}</h1>
      {!curto && L.instagram && <a className="vt-insta" href={`https://instagram.com/${encodeURIComponent(L.instagram)}`} target="_blank" rel="noopener noreferrer"><Ic n="insta" />@{L.instagram}</a>}
      {!curto && <p>{L.boas_vindas || 'Escolha a data da sua festa e veja na hora os brinquedos livres.'}{L.cidade && <><br /><span className="xs">{L.cidade}</span></>}</p>}
    </div>
  );
  const Rodape = () => <div className="vt-foot"><a href="/" target="_blank" rel="noopener">Feito com <Logo altura={16} /></a></div>;

  if (etapa === 'ok' && pedido) {
    const msg = pedido.porWhats
      ? `Oi! Quero fazer um pedido de reserva 🎈\n\nNome: ${pedido.nome}\nData: ${fDataL(pedido.data)}\nHorário: ${pedido.ini} às ${pedido.fim}\nItens: ${pedido.itens}\nEndereço: ${pedido.endereco}\n${pedido.extra ? pedido.extra + '\n' : ''}Total: ${moeda(pedido.total)}`
      : `Oi! Acabei de fazer um pedido de reserva pelo link 🎈\n\nNome: ${pedido.nome}\nData: ${fDataL(pedido.data)}\nHorário: ${pedido.ini} às ${pedido.fim}\nItens: ${pedido.itens}\nEndereço: ${pedido.endereco}\nTotal: ${moeda(pedido.total)}`;
    return (
      <>
        <Cabecalho curto />
        <div className="vt-wrap"><div className="card sucesso">
          <div className="selo"><Ic n={pedido.porWhats ? 'wa' : 'check'} /></div>
          {pedido.porWhats ? (
            <>
              <h3 style={{ justifyContent: 'center', fontSize: 24 }}>Falta só enviar</h3>
              <p className="muted b">Toque no botão abaixo para mandar o pedido para {L.nome} no WhatsApp. A locadora confirma a data com você por lá.</p>
            </>
          ) : (
            <>
              <h3 style={{ justifyContent: 'center', fontSize: 24 }}>Pedido enviado! 🎉</h3>
              <p className="muted b">Os brinquedos ficaram guardados para {fDataL(pedido.data)}. A {L.nome} vai confirmar com você pelo WhatsApp.</p>
            </>
          )}
          <div className="tot big" style={{ maxWidth: 300, margin: '16px auto 0' }}><span>Total</span><span>{moeda(pedido.total)}</span></div>
          {L.whatsapp
            ? <a className="btn tang block mt2" href={linkWhatsApp(L.whatsapp, msg)} target="_blank" rel="noopener noreferrer"><Ic n="wa" />{pedido.porWhats ? 'Enviar pedido no WhatsApp' : 'Avisar a locadora no WhatsApp'}</a>
            : pedido.porWhats && <p className="hint mt2">Esta locadora não cadastrou WhatsApp. Entre em contato com ela diretamente.</p>}
          <button className="btn ghost block mt" onClick={() => { setEscolha({}); setEtapa('escolher'); setPedido(null); }}>Fazer outro pedido</button>
        </div><Rodape /></div>
      </>
    );
  }

  const cartao = (k: string, titulo: string, desc: string | null, preco: number, foto: React.ReactNode, disponivel: boolean, max: number | undefined, combo?: boolean) => {
    const q = escolha[k] || 0;
    let acao: React.ReactNode;
    if (!horarioOk) acao = <span className="xs muted b">{!dataOk && !horaOk ? 'Escolha a data e o horário' : !dataOk ? 'Escolha a data' : 'Escolha o horário'}</span>;
    else if (!livre) acao = <span className="xs muted b">Verificando...</span>;
    else if (!disponivel && !q) acao = <span className="pill p-canc" style={{ textDecoration: 'none' }}>Indisponível nessa data</span>;
    else if (!q) acao = <button className="btn sm tang" onClick={() => mudar(k, 1)}>Adicionar</button>;
    else acao = <Contador rotulo={titulo} valor={q} mudar={(n) => mudar(k, n)} max={max} />;
    return (
      <div className={`toy${horarioOk && livre && !disponivel && !q ? ' off' : ''}`} style={{ cursor: 'default' }} key={k}>
        <div className="ph" style={combo ? { background: 'var(--tangbg)' } : undefined}>{foto}</div>
        {combo && <span className="pill p-warn tag">combo</span>}
        <div className="tx"><b>{titulo}</b>{desc && <span className="xs muted b">{desc}</span>}<span className="pr">{moeda(preco)}</span><div className="add">{acao}</div></div>
      </div>
    );
  };

  return (
    <>
      <Cabecalho />
      <div className="vt-wrap">
        {etapa === 'escolher' ? (
          <>
            <div className="card">
              <h3><span className="n">1</span>Quando é a festa?</h3>
              <div className="f" style={{ marginBottom: 6 }}><label htmlFor="vt_d">Data</label><input id="vt_d" className="in" type="date" min={hojeISO()} max={addDias(hojeISO(), 365)} value={data} onChange={(e) => setData(e.target.value)} />
                {dataOk && <span className="hint b">{maiuscula(fDataL(data))}</span>}
                {data && !dataOk && data.length === 10 && Number(data.slice(0, 4)) >= 2000 && <span className="hint erro">{data < hojeISO() ? 'Essa data já passou. Escolha a partir de hoje.' : 'Escolha uma data até daqui a um ano.'}</span>}</div>
              <div className="vt-dias" aria-label="Datas rápidas">{proximos.map((d) => <button type="button" key={d} className={data === d ? 'on' : ''} onClick={() => setData(d)}>{rotuloRapido(d)}</button>)}</div>
              <div className="lbl mt">Horário</div>
              {faixas.length > 0 && <div className="fxs">{faixas.map((f) => <button key={f.nome + f.inicio} className={ini === f.inicio && fim === f.fim ? 'on' : ''} onClick={() => { setIni(f.inicio); setFim(f.fim); }}>{f.nome}<small>{f.inicio} às {f.fim}</small></button>)}</div>}
              <div className="row2 mt">
                <div className="f" style={{ margin: 0 }}><label htmlFor="vt_i">Início</label><input id="vt_i" className="in" type="time" value={ini} onChange={(e) => setIni(e.target.value)} /></div>
                <div className="f" style={{ margin: 0 }}><label htmlFor="vt_f">Fim</label><input id="vt_f" className="in" type="time" value={fim} onChange={(e) => setFim(e.target.value)} /></div>
              </div>
              {ini && fim && toMin(fim) <= toMin(ini) && <div className="aviso mt">O fim precisa ser depois do início.</div>}
            </div>
            <div className="card">
              <h3><span className="n">2</span>Escolha os brinquedos</h3>
              {v.brinquedos.length ? (
                <div className="toys">
                  {v.brinquedos.map((b) => {
                    const lv = livre?.[b.id] ?? 0, sobra = lv - (sel[b.id] || 0);
                    return cartao('b:' + b.id, b.nome, b.descricao, precoNaData(b.preco, data, v.regras), <FotoBrinquedo b={b} />, lv > 0, (escolha['b:' + b.id] || 0) + Math.max(0, sobra));
                  })}
                </div>
              ) : <p className="muted b">A locadora ainda está cadastrando os brinquedos. Volte em breve!</p>}
              {!nItens && <p className="hint mt">{horarioOk ? 'Toque em Adicionar nos brinquedos que quiser.' : 'Escolha a data e o horário para ver o que está livre.'}</p>}
              {v.combos.length > 0 && (
                <>
                  <div className="lbl mt2" style={{ marginBottom: 10 }}>Combos</div>
                  <div className="toys">
                    {v.combos.map((c) => {
                      const cabe = !!livre && c.combo_itens.every((it) => (livre[it.brinquedo_id] ?? 0) - (sel[it.brinquedo_id] || 0) >= it.qtd);
                      const desc = c.combo_itens.map((it) => `${it.qtd}x ${v.brinquedos.find((b) => b.id === it.brinquedo_id)?.nome ?? ''}`).join(', ');
                      return cartao('c:' + c.id, c.nome, desc, precoNaData(c.preco, data, v.regras), <Ilustracao c="outro" />, cabe || (escolha['c:' + c.id] || 0) > 0, cabe ? undefined : escolha['c:' + c.id] || 0, true);
                    })}
                  </div>
                </>
              )}
            </div>
            <div className="card vt-prox">
              <h3><span className="n">3</span>Seus dados</h3>
              <p className="sm muted b">Depois de escolher os brinquedos, toque em <b>Continuar</b> para colocar seu nome, WhatsApp e o endereço da festa.</p>
              {nItens > 0 && <button type="button" className="btn tang block mt" onClick={() => { setEtapa('dados'); window.scrollTo(0, 0); }}>Continuar</button>}
            </div>
          </>
        ) : (
          <form className="card" onSubmit={enviar} noValidate>
            <h3><span className="n">3</span>Seus dados</h3>
            <div className="card" style={{ background: 'var(--soft)', boxShadow: 'none', marginBottom: 16 }}>
              <div className="b">{maiuscula(fDataL(data))} · {hm(ini)} às {hm(fim)}</div>
              {linhas.map((l) => <div className="tot sm" key={l.tipo + l.id}><span>{l.qtd}x {l.nome}</span><span>{moeda(l.preco * l.qtd)}</span></div>)}
              <button type="button" className="link sm mt" onClick={() => setEtapa('escolher')}>Alterar</button>
            </div>
            <div className="f"><label htmlFor="vt_n">Seu nome</label><input id="vt_n" className="in" maxLength={80} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} /></div>
            <div className="f"><label htmlFor="vt_w">Seu WhatsApp</label><input id="vt_w" className="in" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="(11) 99999-9999" value={whats} onChange={(e) => setWhats(e.target.value)} /></div>
            <fieldset className="vt-end">
              <legend>Endereço da festa</legend>
              {CF.cep !== 'nao' && <div className="f"><label htmlFor="vt_cep">CEP{rot(CF.cep)}</label>
                <input id="vt_cep" className="in" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" value={cep} maxLength={9}
                  onChange={async (e) => {
                    const v = formatarCep(e.target.value); setCep(v);
                    if (v.length === 9) {
                      setBuscandoCep(true); const r = await buscarCep(v); setBuscandoCep(false);
                      if (r) { if (r.rua) setRua(r.rua); if (r.bairro) setBairro(r.bairro); if (r.cidade) setCidade(r.cidade); document.getElementById('vt_num')?.focus(); }
                    }
                  }} />
                <span className="hint">{buscandoCep ? 'Buscando endereço…' : 'A rua, o bairro e a cidade aparecem sozinhos.'}</span></div>}
              <div className="f"><label htmlFor="vt_rua">Rua</label><input id="vt_rua" className="in" maxLength={100} autoComplete="address-line1" value={rua} onChange={(e) => setRua(e.target.value)} /></div>
              <div className="vt-end-2">
                <div className="f"><label htmlFor="vt_num">Número</label><input id="vt_num" className="in" maxLength={10} value={numero} onChange={(e) => setNumero(e.target.value)} /></div>
                {CF.complemento !== 'nao' && <div className="f"><label htmlFor="vt_comp">Complemento{rot(CF.complemento)}</label><input id="vt_comp" className="in" maxLength={40} autoComplete="address-line2" placeholder="Casa 2, bloco B" value={complemento} onChange={(e) => setComplemento(e.target.value)} /></div>}
              </div>
              <div className="vt-end-2">
                <div className="f"><label htmlFor="vt_bai">Bairro</label><input id="vt_bai" className="in" maxLength={60} value={bairro} onChange={(e) => setBairro(e.target.value)} /></div>
                <div className="f"><label htmlFor="vt_cid">Cidade</label><input id="vt_cid" className="in" maxLength={60} autoComplete="address-level2" value={cidade} onChange={(e) => setCidade(e.target.value)} /></div>
              </div>
              {CF.referencia !== 'nao' && <div className="f"><label htmlFor="vt_ref">Ponto de referência{rot(CF.referencia)}</label><input id="vt_ref" className="in" maxLength={100} placeholder="Ex.: ao lado da padaria, portão azul" value={referencia} onChange={(e) => setReferencia(e.target.value)} /></div>}
            </fieldset>
            {taxas.length > 0 && <div className="f"><label htmlFor="vt_reg">Região da entrega</label>
              <select id="vt_reg" className="in" value={regiao} onChange={(e) => setRegiao(e.target.value)}>
                <option value="">Escolha</option>
                {taxas.map((t) => { const v = taxaDaRegiao(taxas, t.nome, semTaxa.total, gratisAcima); return <option key={t.nome} value={t.nome}>{t.nome} · {v > 0 ? moeda(v) : 'grátis'}</option>; })}
              </select>
              {gratisAcima != null && semTaxa.total < gratisAcima && <span className="hint">Entrega grátis a partir de {moeda(gratisAcima)} em brinquedos.</span>}
            </div>}
            {CF.tipo_evento !== 'nao' && <div className="f"><label htmlFor="vt_t">Tipo de evento{rot(CF.tipo_evento)}</label><select id="vt_t" className="in" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">—</option>{TIPOS_EVENTO.map((t) => <option key={t}>{t}</option>)}</select></div>}
            {CF.extra !== 'nao' && CF.extra_titulo && <div className="f"><label htmlFor="vt_x">{CF.extra_titulo}{rot(CF.extra)}</label><input id="vt_x" className="in" maxLength={150} value={extraResp} onChange={(e) => setExtraResp(e.target.value)} /></div>}
            {CF.pagamento !== 'nao' && <div className="f"><label htmlFor="vt_p">Como prefere pagar?</label>
              <select id="vt_p" className="in" value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)}>
                <option value="pix">Pix{L.pix_desconto ? ` (${String(L.pix_desconto).replace('.', ',')}% de desconto)` : ''}</option>
                <option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="combinar">Combinar com a locadora</option>
              </select></div>}
            {CF.obs !== 'nao' && <div className="f"><label htmlFor="vt_o">Observações{rot(CF.obs)}</label><textarea id="vt_o" className="in" maxLength={300} placeholder="Ex.: festa no salão do condomínio, tem tomada perto" value={obs} onChange={(e) => setObs(e.target.value)} /></div>}
            <div className="hp" aria-hidden="true"><label htmlFor="vt_site">Site</label><input id="vt_site" tabIndex={-1} autoComplete="off" value={isca} onChange={(e) => setIsca(e.target.value)} /></div>
            {T.desconto_pix > 0 && <><div className="tot muted"><span>Subtotal</span><span>{moeda(T.subtotal)}</span></div><div className="tot muted"><span>Desconto Pix</span><span>− {moeda(T.desconto_pix)}</span></div></>}
            {regiao && <div className="tot muted"><span>Entrega ({regiao})</span><span>{taxa > 0 ? moeda(taxa) : 'Grátis'}</span></div>}
            <div className="tot big"><span>Total</span><span>{moeda(T.total)}</span></div>
            <p className="hint mt">{L.pedido_whatsapp ? 'O pedido vai pelo WhatsApp da locadora, que confirma a data com você' : 'É um pedido de reserva: os brinquedos ficam guardados para você e a locadora confirma pelo WhatsApp'}{L.sinal_pct ? `, junto com o sinal de ${String(L.sinal_pct).replace('.', ',')}%` : ''}.</p>
            <Botao type="submit" carregando={enviando} className="btn tang block mt">{L.pedido_whatsapp ? 'Continuar no WhatsApp' : L.texto_botao || 'Enviar pedido de reserva'}</Botao>
          </form>
        )}
        <Rodape />
      </div>
      {etapa === 'escolher' && nItens > 0 && (
        <div className="vt-bar"><div className="in3">
          <div><span className="xs muted b">{nItens} ite{nItens > 1 ? 'ns' : 'm'}</span><b>{moeda(T.subtotal)}</b></div>
          <button className="btn tang" onClick={() => { setEtapa('dados'); window.scrollTo(0, 0); }}>Continuar</button>
        </div></div>
      )}
    </>
  );
}
