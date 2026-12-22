import { useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { irPara } from '../lib/rota';
import { supabase, mensagemErro, type Cliente } from '../lib/supabase';
import { fData, formatarTelefone, linkMapa, linkWhatsApp, primeiroNome, soDigitos, telefoneValido } from '../lib/formato';
import { CartaoReserva, ordenar } from '../components/Reserva';
import { Ilustracao } from '../components/Ilustracao';
import { Botao, Campo, Folha, useAviso, Vazio } from '../components/UI';
import { Ic } from '../components/Icones';

export function Clientes() {
  const { clientes, reservas } = useDados();
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<Cliente | null>(null);
  const q = busca.trim().toLowerCase();
  const lista = clientes.filter((c) => !q || [c.nome, c.whatsapp, c.endereco].join(' ').toLowerCase().includes(q));
  const info = (id: string) => {
    const rs = reservas.filter((r) => r.cliente_id === id && r.status !== 'cancelada').sort(ordenar);
    return { n: rs.length, ult: rs.length ? rs[rs.length - 1].data : null };
  };
  return (
    <>
      <input className="in mb" type="search" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar cliente" />
      {lista.length ? lista.map((c) => {
        const x = info(c.id);
        return (
          <div className="item" key={c.id} onClick={() => setAberto(c)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAberto(c)}>
            <div className="datebox"><b style={{ fontSize: 18 }}>{(c.nome || '?')[0].toUpperCase()}</b></div>
            <div className="grow"><div className="nm ell">{c.nome}</div><div className="meta ell">{x.n} festa{x.n === 1 ? '' : 's'}{x.ult ? ` · última ${fData(x.ult)}` : ''}</div></div>
            {c.whatsapp && <a className="btn sm soft" href={linkWhatsApp(c.whatsapp, `Oi, ${primeiroNome(c.nome)}! `)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`WhatsApp de ${c.nome}`}><Ic n="wa" /></a>}
          </div>
        );
      }) : <Vazio ilustracao={<Ilustracao c="piscina" />} titulo={clientes.length ? 'Ninguém encontrado' : 'Seus clientes aparecem aqui'} texto="Cada reserva salva o cliente automaticamente, com o histórico de festas." />}
      {aberto && <FolhaCliente c={aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

function FolhaCliente({ c, fechar }: { c: Cliente; fechar: () => void }) {
  const { reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(c.nome);
  const [whats, setWhats] = useState(formatarTelefone(c.whatsapp));
  const [endereco, setEndereco] = useState(c.endereco ?? '');
  const [obs, setObs] = useState(c.obs ?? '');
  const [salvando, setSalvando] = useState(false);
  const rs = reservas.filter((r) => r.cliente_id === c.id).sort(ordenar).reverse();

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return avisar('Digite o nome.', true);
    if (whats && !telefoneValido(whats)) return avisar('Confira o WhatsApp: precisa ter DDD e número.', true);
    setSalvando(true);
    const { error } = await supabase.from('clientes').update({ nome: nome.trim(), whatsapp: soDigitos(whats) || null, endereco: endereco.trim() || null, obs: obs.trim() || null }).eq('id', c.id);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Cliente salvo!'); await recarregar(); fechar();
  }
  return (
    <Folha titulo={c.nome} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
          <Campo rotulo="WhatsApp" type="tel" inputMode="tel" value={whats} onChange={(e) => setWhats(e.target.value)} maxLength={20} />
          <Campo rotulo="Endereço" value={endereco} onChange={(e) => setEndereco(e.target.value)} maxLength={200} />
          {endereco.trim() && <a className="btn sm soft mb" href={linkMapa(endereco.trim())} target="_blank" rel="noopener noreferrer"><Ic n="pin" />Abrir no mapa</a>}
          <div className="f" style={{ margin: 0 }}><label htmlFor="cl_obs">Observações</label><textarea id="cl_obs" className="in" maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} /></div>
        </div>
        <div className="acts-g mt">
          <button type="button" className="btn soft" onClick={() => { fechar(); irPara(`/reservas/nova?cliente=${c.id}`); }}><Ic n="plus" />Nova reserva</button>
          <Botao type="submit" carregando={salvando} className="btn tang">Salvar</Botao>
        </div>
      </form>
      {rs.length > 0 && <><div className="st"><h3>Festas</h3></div><div onClick={fechar}>{rs.map((r) => <CartaoReserva key={r.id} r={r} />)}</div></>}
    </Folha>
  );
}
