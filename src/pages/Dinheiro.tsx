import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Gasto } from '../lib/supabase';
import { addDias, dt, fData, hojeISO, isoDe, lerNumero, maiuscula, moeda } from '../lib/formato';
import { restante } from '../lib/regras';
import { planoCompleto } from '../lib/equipe';
import { Botao, Campo, Folha, useAviso } from '../components/UI';
import { Ic } from '../components/Icones';

const CATS: [string, string][] = [['combustivel', 'Combustível'], ['equipe', 'Equipe'], ['manutencao', 'Conserto e limpeza'], ['compra', 'Compra de brinquedo'], ['divulgacao', 'Divulgação'], ['outro', 'Outro']];
const nomeCat = (c: string) => CATS.find((x) => x[0] === c)?.[1] ?? 'Outro';

/** Dinheiro do mês. As festas contam no mês em que acontecem, não no dia em que o Pix caiu. */
export function Dinheiro() {
  const { loja, reservas } = useDados();
  const avisar = useAviso();
  const completo = planoCompleto(loja);
  const [mes, setMes] = useState(() => hojeISO().slice(0, 7));
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [novo, setNovo] = useState(false);
  const ini = `${mes}-01`;
  const prox = addDias(`${mes}-28`, 4).slice(0, 7);
  const ant = addDias(ini, -1).slice(0, 7);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('gastos').select('id, data, descricao, categoria, valor').gte('data', ini).lt('data', `${prox}-01`).order('data', { ascending: false }).limit(1000);
    if (error) return avisar(mensagemErro(error), true);
    setGastos((data ?? []).map((g) => ({ ...g, valor: Number(g.valor) })) as Gasto[]);
  }, [ini, prox, avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  const { festas, total, receber, porItem } = useMemo(() => {
    const festas = reservas.filter((r) => r.data.startsWith(mes) && (r.status === 'confirmada' || r.status === 'concluida'));
    const soma: Record<string, { valor: number; vezes: number }> = {};
    for (const r of festas) for (const l of r.reserva_linhas) { const x = (soma[l.nome] ||= { valor: 0, vezes: 0 }); x.valor += l.subtotal; x.vezes += l.qtd; }
    return {
      festas, total: festas.reduce((s, r) => s + r.total, 0), receber: festas.reduce((s, r) => s + restante(r), 0),
      porItem: Object.entries(soma).sort((a, b) => b[1].valor - a[1].valor).slice(0, 8),
    };
  }, [reservas, mes]);
  const recebido = total - receber;
  const gasto = gastos.reduce((s, g) => s + g.valor, 0);
  const maior = porItem[0]?.[1].valor || 1;
  const devendo = festas.filter((r) => restante(r) > 0);

  async function apagar(g: Gasto) {
    if (!confirm(`Apagar “${g.descricao}” (${moeda(g.valor)})?`)) return;
    const { error } = await supabase.from('gastos').delete().eq('id', g.id);
    if (error) return avisar(mensagemErro(error), true);
    carregar();
  }

  return (
    <div className="din">
      <div className="cal-h din-mes">
        <button onClick={() => setMes(ant)} aria-label="Mês anterior" disabled={ini < addDias(hojeISO(), -365)}><Ic n="chevL" /></button>
        <b>{maiuscula(dt(`${mes}-15`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))}</b>
        <button onClick={() => setMes(prox)} aria-label="Próximo mês"><Ic n="chevR" /></button>
      </div>
      <section className="resumo din-resumo">
        <p className="resumo-saud">{festas.length ? `Recebido de ${festas.length} ${festas.length === 1 ? 'festa' : 'festas'} do mês` : 'Recebido das festas do mês'}</p>
        <p className="din-grande">{moeda(recebido)}</p>
        <div className="uso-barra" role="img" aria-label={`Recebido ${moeda(recebido)} de ${moeda(total)}`}><span style={{ width: `${total ? (recebido / total) * 100 : 0}%` }} /></div>
        <div className="resumo-nums">
          <div><b>{moeda(receber)}</b><span>a receber</span></div>
          <div><b>{completo ? moeda(recebido - gasto) : '—'}</b><span>sobrou depois dos gastos</span></div>
        </div>
      </section>

      <div className="din-grade">
        <section className="card">
          <h4>Brinquedos que mais rendem</h4>
          {porItem.length ? <ol className="din-rank">{porItem.map(([nome, x]) => (
            <li key={nome}><div className="flex between"><b className="ell">{nome}</b><span>{moeda(x.valor)}</span></div>
              <div className="din-b"><i style={{ width: `${(x.valor / maior) * 100}%` }} /></div><span className="xs muted">{x.vezes} {x.vezes === 1 ? 'locação' : 'locações'}</span></li>
          ))}</ol> : <p className="sm muted">Quando houver festas confirmadas neste mês, a lista aparece aqui.</p>}
        </section>

        <div>
          <section className="card">
            <div className="flex between"><h4>Gastos {completo && gasto > 0 && <span className="muted">{moeda(gasto)}</span>}</h4>{completo && <button className="btn sm soft" onClick={() => setNovo(true)}><Ic n="plus" />Anotar gasto</button>}</div>
            {!completo ? <><p className="sm muted">Anote combustível, equipe e consertos para ver quanto sobrou no mês. Disponível nos planos Completo e Vitalício.</p><Link className="btn sm soft mt" href="/planos"><Ic n="star" />Ver planos</Link></>
              : gastos.length ? <ul className="din-gastos">{gastos.map((g) => <li key={g.id}><div className="grow"><b>{g.descricao}</b><span>{nomeCat(g.categoria)}, {fData(g.data)}</span></div><b>{moeda(g.valor)}</b><button className="x" onClick={() => apagar(g)} aria-label={`Apagar ${g.descricao}`}>×</button></li>)}</ul>
              : <p className="sm muted">Nenhum gasto anotado neste mês.</p>}
          </section>
          {devendo.length > 0 && <section className="card">
            <h4>Quem falta pagar</h4>
            <ul className="din-gastos">{devendo.slice(0, 12).map((r) => <li key={r.id}><Link className="grow" href={`/reservas/${r.id}`}><b>{r.cliente_nome}</b><span>Festa em {fData(r.data)}</span></Link><b>{moeda(restante(r))}</b><Ic n="chevR" /></li>)}</ul>
          </section>}
        </div>
      </div>
      <p className="hint">As festas entram no mês em que acontecem. O recebido vem do que você marcou como “Sinal pago” e “Pago total”.</p>
      {novo && loja && <FolhaGasto lojaId={loja.id} dia={mes === hojeISO().slice(0, 7) ? isoDe(new Date()) : ini} fechar={() => setNovo(false)} aoSalvar={carregar} />}
    </div>
  );
}

function FolhaGasto({ lojaId, dia, fechar, aoSalvar }: { lojaId: string; dia: string; fechar: () => void; aoSalvar: () => void }) {
  const avisar = useAviso();
  const [desc, setDesc] = useState(''); const [cat, setCat] = useState('combustivel'); const [valor, setValor] = useState(''); const [data, setData] = useState(dia);
  const [indo, setIndo] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const v = lerNumero(valor);
    if (Number.isNaN(v) || v <= 0 || v > 1000000) return avisar('Digite o valor do gasto.', true);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return avisar('Escolha o dia.', true);
    setIndo(true);
    const { error } = await supabase.from('gastos').insert({ loja_id: lojaId, descricao: desc.trim() || nomeCat(cat), categoria: cat, valor: v, data });
    setIndo(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Gasto anotado!'); aoSalvar(); fechar();
  }
  return (
    <Folha titulo="Anotar gasto" fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Valor (R$)" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          <div className="f"><label htmlFor="gs_c">Tipo</label><select id="gs_c" className="in" value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          <Campo rotulo="Descrição (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={80} placeholder="Ex.: Gasolina das entregas de sábado" />
          <Campo rotulo="Dia" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className="mfoot"><Botao type="submit" carregando={indo} className="btn tang grow">Salvar gasto</Botao></div>
      </form>
    </Folha>
  );
}
