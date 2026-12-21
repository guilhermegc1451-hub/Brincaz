import { useEffect, useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase } from '../lib/supabase';
import { abrirAjuda, abrirSugestao } from '../lib/rota';
import { Ic, type NomeIcone } from '../components/Icones';

export function Mais() {
  const { clientes, email } = useDados();
  const [admin, setAdmin] = useState(false);
  useEffect(() => { supabase.rpc('sou_admin').then(({ data }) => setAdmin(data === true)); }, []);
  const itens: [string, NomeIcone, string, string][] = [
    ['/planos', 'star', 'Planos', 'Seu plano e assinatura'],
    ['/clientes', 'users', 'Clientes', `${clientes.length} cadastrados`],
    ['/mensagens', 'msg', 'Mensagens prontas', 'Textos para o WhatsApp'],
    ['/combos', 'combo', 'Combos', 'Pacotes com preço especial'],
    ['/precos', 'tag', 'Preços especiais', 'Fim de semana e datas'],
    ['/link', 'link', 'Meu link de reservas', 'Copiar e compartilhar'],
    ['/ajustes', 'cog', 'Ajustes', 'Pix, sinal, horários, contrato'],
  ];
  return (
    <>
      <div className="mais">
        {itens.map(([h, i, t, s]) => <Link key={h} href={h}><span className="fi"><Ic n={i} /></span>{t}<span>{s}</span></Link>)}
        <button type="button" onClick={abrirAjuda}><span className="fi"><Ic n="ajuda" /></span>Ajuda<span>Onde fica cada coisa e dúvidas</span></button>
        <button type="button" onClick={abrirSugestao}><span className="fi"><Ic n="ideia" /></span>Enviar sugestão<span>Conte o que podemos melhorar</span></button>
        {admin && <Link href="/sugestoes"><span className="fi"><Ic n="star" /></span>Sugestões recebidas<span>Área da equipe BRINCAZ</span></Link>}
      </div>
      <div className="card mt2 flex between">
        <div className="grow"><b className="ell" style={{ display: 'block' }}>{email}</b><div className="xs muted b">Conta</div></div>
        <button className="btn sm ghost" onClick={() => confirm('Sair da sua conta?') && supabase.auth.signOut()}><Ic n="sair" />Sair</button>
      </div>
    </>
  );
}
