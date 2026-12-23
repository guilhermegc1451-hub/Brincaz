import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase } from '../lib/supabase';
import { abrirAjuda, abrirSugestao } from '../lib/rota';
import { nomePlano } from '../lib/planos';
import { Ic, type NomeIcone } from '../components/Icones';

type Item = { ic: NomeIcone; t: string; s?: string; href?: string; acao?: () => void; cor?: 'tang' | 'navy' };

function Grupo({ titulo, itens }: { titulo: string; itens: Item[] }) {
  return (
    <section className="grupo">
      <h3 className="grupo-t">{titulo}</h3>
      <ul className="grupo-lista">
        {itens.map((i) => {
          const dentro: ReactNode = <>
            <span className={`grupo-ic${i.cor ? ' ' + i.cor : ''}`}><Ic n={i.ic} /></span>
            <span className="grow"><b>{i.t}</b>{i.s && <span>{i.s}</span>}</span>
            <Ic n="chevR" />
          </>;
          return <li key={i.t}>{i.href ? <Link href={i.href}>{dentro}</Link> : <button type="button" onClick={i.acao}>{dentro}</button>}</li>;
        })}
      </ul>
    </section>
  );
}

export function Mais() {
  const { clientes, email, loja } = useDados();
  const [admin, setAdmin] = useState(false);
  useEffect(() => { supabase.rpc('sou_admin').then(({ data }) => setAdmin(data === true)); }, []);

  return (
    <>
      <Grupo titulo="Sua locadora" itens={[
        { ic: 'link', t: 'Meu link de reservas', s: 'Copiar e mandar para os clientes', href: '/link', cor: 'tang' },
        { ic: 'money', t: 'Dinheiro', s: 'Recebido, a receber e gastos', href: '/dinheiro', cor: 'tang' },
        { ic: 'users', t: 'Clientes', s: `${clientes.length} ${clientes.length === 1 ? 'cadastrado' : 'cadastrados'}`, href: '/clientes' },
        { ic: 'truck', t: 'Equipe', s: 'Quem vai em cada festa e folgas', href: '/equipe' },
        { ic: 'msg', t: 'Mensagens prontas', s: 'Textos para o WhatsApp', href: '/mensagens' },
        { ic: 'combo', t: 'Combos', s: 'Pacotes com preço especial', href: '/combos' },
        { ic: 'tag', t: 'Preços especiais', s: 'Fim de semana e datas', href: '/precos' },
      ]} />
      <Grupo titulo="Conta" itens={[
        { ic: 'star', t: 'Planos', s: loja ? `Plano ${nomePlano(loja)}` : '', href: '/planos', cor: 'tang' },
        { ic: 'cog', t: 'Ajustes', s: 'Pix, sinal, entrega, horários e contrato', href: '/ajustes' },
        { ic: 'baixar', t: 'Instalar no celular', s: 'O BRINCAZ com ícone na tela inicial', href: '/instalar' },
      ]} />
      <Grupo titulo="Ajuda" itens={[
        { ic: 'ajuda', t: 'Central de ajuda', s: 'Onde fica cada coisa e dúvidas', acao: abrirAjuda },
        { ic: 'ideia', t: 'Enviar sugestão', s: 'Conte o que podemos melhorar', acao: abrirSugestao },
        ...(admin ? [{ ic: 'star' as NomeIcone, t: 'Sugestões recebidas', s: 'Área da equipe BRINCAZ', href: '/sugestoes', cor: 'navy' as const }] : []),
      ]} />
      <section className="conta">
        <div className="grow"><b className="ell">{email}</b><span>Conectado</span></div>
        <button className="btn sm ghost" onClick={() => confirm('Sair da sua conta?') && supabase.auth.signOut()}><Ic n="sair" />Sair</button>
      </section>
    </>
  );
}
