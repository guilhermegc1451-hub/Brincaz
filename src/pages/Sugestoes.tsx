import { useCallback, useEffect, useMemo, useState } from 'react';
import { mensagemErro, supabase } from '../lib/supabase';
import { fData, linkWhatsApp } from '../lib/formato';
import { TIPOS_SUGESTAO } from '../components/Sugestao';
import { Ilustracao } from '../components/Ilustracao';
import { Ic } from '../components/Icones';
import { Vazio, useAviso } from '../components/UI';

interface Sug {
  id: string; tipo: string; nota: number | null; mensagem: string; pagina: string | null; status: 'nova' | 'lida' | 'feita';
  criado_em: string; loja: string; cidade: string | null; whatsapp: string | null; email: string | null;
}
const FILTROS = [['nova', 'Novas'], ['lida', 'Lidas'], ['feita', 'Feitas'], ['todas', 'Todas']] as const;
type Filtro = (typeof FILTROS)[number][0];

/** Painel do dono do BRINCAZ com as sugestões de todas as locadoras. */
export function Sugestoes() {
  const avisar = useAviso();
  const [lista, setLista] = useState<Sug[] | null>(null);
  const [semAcesso, setSemAcesso] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('nova');

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_sugestoes');
    if (error) { setSemAcesso(true); setLista([]); return; }
    setLista((data ?? []) as Sug[]);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function marcar(id: string, status: Sug['status']) {
    const { error } = await supabase.from('sugestoes').update({ status }).eq('id', id);
    if (error) { avisar(mensagemErro(error), true); return; }
    setLista((l) => l?.map((s) => (s.id === id ? { ...s, status } : s)) ?? null);
  }

  const contagem = useMemo(() => {
    const c: Record<Filtro, number> = { nova: 0, lida: 0, feita: 0, todas: lista?.length ?? 0 };
    lista?.forEach((s) => { c[s.status]++; });
    return c;
  }, [lista]);
  const comNota = (lista ?? []).filter((s) => s.nota);
  const media = comNota.length ? comNota.reduce((t, s) => t + (s.nota ?? 0), 0) / comNota.length : null;
  const vis = (lista ?? []).filter((s) => filtro === 'todas' || s.status === filtro);

  if (semAcesso) return <Vazio ilustracao={<Ilustracao c="outro" />} titulo="Sem acesso" texto="Esta área é só da equipe do BRINCAZ." />;

  return (
    <>
      <p className="muted b sm mb">
        {lista ? `${lista.length} no total${media ? ` · nota média ${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de 5 (${comNota.length} notas)` : ''}` : 'Carregando…'}
      </p>
      <div className="chips" role="tablist" aria-label="Filtro">
        {FILTROS.map(([v, r]) => (
          <button key={v} role="tab" aria-selected={filtro === v} className={`chip${filtro === v ? ' on' : ''}`} onClick={() => setFiltro(v)}>{r}<span className="n">{contagem[v]}</span></button>
        ))}
      </div>
      {lista === null ? [0, 1].map((i) => <div key={i} className="esqueleto" />)
        : vis.length === 0 ? <Vazio ilustracao={<Ilustracao c="piscina" />} titulo="Nada por aqui" texto="Quando as locadoras mandarem sugestões, elas aparecem aqui." />
        : vis.map((s) => (
          <article key={s.id} className="card sug">
            <div className="flex wrap">
              <span className={`pill ${s.tipo === 'problema' ? 'p-canc' : s.tipo === 'elogio' ? 'p-ok' : 'p-pre'}`}>{TIPOS_SUGESTAO[s.tipo] ?? s.tipo}</span>
              {s.nota && <span className="sug-nota" aria-label={`Nota ${s.nota} de 5`}>{'★'.repeat(s.nota)}<span>{'★'.repeat(5 - s.nota)}</span></span>}
              <span className="xs muted b" style={{ marginLeft: 'auto' }}>{fData(s.criado_em)}</span>
            </div>
            <p className="sug-msg">{s.mensagem}</p>
            <p className="xs muted b">{s.loja}{s.cidade ? ` · ${s.cidade}` : ''}{s.pagina ? ` · tela ${s.pagina}` : ''}</p>
            <div className="flex wrap mt">
              {s.whatsapp && <a className="btn sm soft" href={linkWhatsApp(s.whatsapp, `Oi! Aqui é do BRINCAZ. Recebi sua mensagem: "${s.mensagem.slice(0, 80)}"`)} target="_blank" rel="noopener noreferrer"><Ic n="wa" />WhatsApp</a>}
              {s.email && <a className="btn sm soft" href={`mailto:${s.email}?subject=${encodeURIComponent('Sua mensagem para o BRINCAZ')}`}><Ic n="msg" />E-mail</a>}
              {s.status !== 'lida' && <button className="btn sm ghost" onClick={() => marcar(s.id, 'lida')}>Marcar como lida</button>}
              {s.status !== 'feita' && <button className="btn sm ghost" onClick={() => marcar(s.id, 'feita')}><Ic n="check" />Feita</button>}
            </div>
          </article>
        ))}
    </>
  );
}
