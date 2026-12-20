import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase } from '../lib/supabase';
import { Ic, type NomeIcone } from '../components/Icones';

export function Mais() {
  const { clientes, email } = useDados();
  const itens: [string, NomeIcone, string, string][] = [
    ['/clientes', 'users', 'Clientes', `${clientes.length} cadastrados`],
    ['/mensagens', 'msg', 'Mensagens prontas', 'Textos para o WhatsApp'],
    ['/combos', 'combo', 'Combos', 'Pacotes com preço especial'],
    ['/precos', 'tag', 'Preços especiais', 'Fim de semana e datas'],
    ['/link', 'link', 'Meu link de reservas', 'Copiar e compartilhar'],
    ['/ajustes', 'cog', 'Ajustes', 'Pix, sinal, horários, contrato'],
  ];
  return (
    <>
      <div className="mais">{itens.map(([h, i, t, s]) => <Link key={h} href={h}><span className="fi"><Ic n={i} /></span>{t}<span>{s}</span></Link>)}</div>
      <div className="card mt2 flex between">
        <div className="grow"><b className="ell" style={{ display: 'block' }}>{email}</b><div className="xs muted b">Conta</div></div>
        <button className="btn sm ghost" onClick={() => confirm('Sair da sua conta?') && supabase.auth.signOut()}><Ic n="sair" />Sair</button>
      </div>
    </>
  );
}
