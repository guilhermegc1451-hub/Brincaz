import { useEffect, useRef, useState } from 'react';
import { Link } from '../App';
import { WHATSAPP_SUPORTE } from '../lib/config';
import { Ic, type NomeIcone } from '../components/Icones';
import { Ilustracao } from '../components/Ilustracao';
import { Logo } from '../components/Marca';
import { MENSAGENS_PADRAO } from '../lib/mensagens';
import { PERGUNTAS } from '../lib/ajuda';
import { linkWhatsApp } from '../lib/formato';
import { ITENS_PLANO, LIMITE, PRECO, precoTexto } from '../lib/planos';

/* ---------- Demonstração: tente alugar o mesmo brinquedo duas vezes ---------- */
type Bloco = { quem: string; ini: number; fim: number; novo?: boolean };
const INICIO = 8, FIM = 23, INTERVALO = 1;
const OPCOES: { rotulo: string; ini: number; fim: number }[] = [
  { rotulo: 'Manhã', ini: 8, fim: 12 },
  { rotulo: 'Tarde', ini: 14, fim: 17 },
  { rotulo: 'Noite', ini: 19, fim: 22 },
];
const h = (n: number) => `${n}h`;
const pos = (n: number) => `${((n - INICIO) / (FIM - INICIO)) * 100}%`;

function Demo() {
  const [blocos, setBlocos] = useState<Bloco[]>([{ quem: 'Ana', ini: 13, fim: 18 }]);
  const [resp, setResp] = useState<{ ok: boolean; texto: string } | null>(null);
  const [tremer, setTremer] = useState<string | null>(null);
  const [tocou, setTocou] = useState(false);

  function tentar(o: (typeof OPCOES)[number]) {
    setTocou(true);
    const choque = blocos.find((b) => o.ini < b.fim + INTERVALO && b.ini < o.fim + INTERVALO);
    if (choque) {
      setResp({ ok: false, texto: `Bloqueado. O pula-pula está com ${choque.quem === 'Bruno' ? 'o' : 'a'} ${choque.quem} das ${h(choque.ini)} às ${h(choque.fim)}${o.ini >= choque.fim ? ', e precisa de 1h para desmontar' : ''}.` });
      setTremer(choque.quem + choque.ini);
      setTimeout(() => setTremer(null), 450);
      return;
    }
    setBlocos((b) => [...b, { quem: 'Bruno', ini: o.ini, fim: o.fim, novo: true }]);
    setResp({ ok: true, texto: `Livre. Reserva do Bruno guardada das ${h(o.ini)} às ${h(o.fim)}.` });
  }
  const livres = OPCOES.filter((o) => !blocos.some((b) => b.quem === 'Bruno' && b.ini === o.ini));

  return (
    <div className="demo-card" aria-label="Demonstração da agenda">
      <div className="demo-top">
        <span className="demo-ill" aria-hidden="true"><Ilustracao c="inflavel" /></span>
        <div>
          <b>Pula-pula castelo</b>
          <span>Sábado · você tem 1 igual a este</span>
        </div>
      </div>

      <div className="linha" aria-hidden="true">
        {[8, 12, 16, 20].map((n) => <span key={n} className="marca" style={{ left: pos(n) }}>{h(n)}</span>)}
        {blocos.map((b) => (
          <span key={b.quem + b.ini} className={`bloco${b.novo ? ' novo' : ''}${tremer === b.quem + b.ini ? ' treme' : ''}`}
            style={{ left: pos(b.ini), width: `calc(${pos(b.fim)} - ${pos(b.ini)})` }}>
            {b.quem}
          </span>
        ))}
      </div>
      <ul className="sr">{blocos.map((b) => <li key={b.quem + b.ini}>{b.quem}: {h(b.ini)} às {h(b.fim)}</li>)}</ul>

      <p className="demo-pede">O Bruno quer o mesmo pula-pula. Em qual horário você tenta?</p>
      <div className="demo-opcoes">
        {OPCOES.map((o) => (
          <button key={o.rotulo} type="button" className={!tocou && o.rotulo === 'Tarde' ? 'dica' : undefined} onClick={() => tentar(o)} disabled={!livres.includes(o)}>
            <b>{o.rotulo}</b><span>{h(o.ini)} às {h(o.fim)}</span>
          </button>
        ))}
      </div>
      <div className={`demo-resp${resp ? (resp.ok ? ' ok' : ' nao') : ''}`} role="status" aria-live="polite">
        {resp ? <><Ic n={resp.ok ? 'check' : 'shield'} />{resp.texto}</> : 'O BRINCAZ confere o horário e o tempo de montagem antes de aceitar.'}
      </div>
      {blocos.length > 1 && (
        <button type="button" className="demo-zera" onClick={() => { setBlocos([{ quem: 'Ana', ini: 13, fim: 18 }]); setResp(null); }}>Recomeçar</button>
      )}
    </div>
  );
}

/* ---------- Conteúdo ---------- */
const MOMENTOS: { titulo: string; itens: [NomeIcone, string, string][] }[] = [
  { titulo: 'Antes da festa', itens: [
    ['link', 'Link de reservas', 'O cliente escolhe a data e vê na hora o que está livre. O pedido chega pronto.'],
    ['combo', 'Combos', 'Pacotes como “pula-pula + piscina” com preço próprio.'],
    ['tag', 'Preço de fim de semana', 'Ajuste automático em sábados, domingos e datas de alta procura.'],
    ['truck', 'Taxa de entrega', 'O cliente escolhe a região e o valor entra no total. Pode ser grátis a partir de um valor.'],
    ['pix', 'Sinal e desconto no Pix', 'QR Code com o valor certo, direto para a sua chave. O BRINCAZ não cobra taxa.'],
  ] },
  { titulo: 'No dia', itens: [
    ['truck', 'Entregas e retiradas', 'As festas do dia em ordem de horário, com o endereço no mapa.'],
    ['clock', 'Equipe', 'Escale quem vai em cada festa e mande a escala do dia pelo WhatsApp. Nos planos Completo e Vitalício.'],
    ['msg', 'Mensagens prontas', 'Lembrete, confirmação e cobrança em um toque no WhatsApp.'],
    ['doc', 'Contrato assinado', 'O termo sai com os dados da festa e o cliente assina com o dedo, no celular dele.'],
  ] },
  { titulo: 'Depois', itens: [
    ['money', 'Dinheiro do mês', 'O que entrou, o que falta receber e quais brinquedos rendem mais.'],
    ['doc', 'Recibo', 'Sai pronto quando você marca o pagamento, para você e para o cliente.'],
    ['users', 'Clientes', 'O histórico de cada cliente para chamar de novo na próxima festa.'],
    ['wrench', 'Manutenção', 'Brinquedo furou? Ele sai da agenda até você liberar.'],
  ] },
];

const TOUR: { img: string; alt: string; t: string; p: string; itens: string[] }[] = [
  { img: 'link', alt: 'Link de reservas com os brinquedos livres na data escolhida', t: 'O cliente vê o que está livre e faz o pedido', p: 'Um link com a sua logo e as suas cores, para a bio do Instagram e o WhatsApp.',
    itens: ['Ele vê na hora o que está livre na data e no horário dele', 'Preço, desconto do Pix e entrega já somados', 'O pedido chega com nome, endereço e telefone'] },
  { img: 'cliente', alt: 'Página da reserva com QR Code do Pix para pagar o sinal', t: 'Ele paga o sinal e assina o contrato no celular', p: 'Você manda a página da reserva pelo WhatsApp. O cliente não baixa nada.',
    itens: ['Pix com QR Code e o valor certo, direto na sua conta', 'Contrato assinado com o dedo, com data e hora', 'Recibo pronto quando você marca o pagamento'] },
  { img: 'hoje', alt: 'Tela Hoje com as entregas e retiradas em ordem de horário', t: 'No dia, é só seguir a lista', p: 'Entregas e retiradas em ordem de horário, com endereço no mapa e quanto falta receber.',
    itens: ['Um toque para marcar que entregou ou retirou', 'Mensagem pronta para avisar que está chegando', 'Escala da equipe para mandar no WhatsApp'] },
  { img: 'dinheiro', alt: 'Tela Dinheiro com o recebido do mês e os brinquedos que mais rendem', t: 'No fim do mês, você sabe quanto sobrou', p: 'O que entrou, quem ainda deve e qual brinquedo vale a pena comprar mais um.',
    itens: ['Recebido e a receber, festa por festa', 'Gastos com gasolina, equipe e conserto', 'Os brinquedos que mais rendem'] },
];
const Fone = ({ img, alt, prioridade }: { img: string; alt: string; prioridade?: boolean }) => (
  <figure className="fone"><img src={`/telas/${img}.webp`} width={585} height={1266} alt={alt} loading={prioridade ? 'eager' : 'lazy'} decoding="async" /></figure>
);

export function Site({ logado }: { logado: boolean }) {
  useEffect(() => { document.title = 'BRINCAZ — Agenda e reservas para locadora de brinquedos'; }, []);
  const cta = logado ? '/hoje' : '/criar-conta';
  const ctaTexto = logado ? 'Abrir meu painel' : 'Começar grátis';
  const raiz = useRef<HTMLDivElement>(null);
  const [anima, setAnima] = useState(false);
  useEffect(() => {
    const el = raiz.current;
    if (!el || !('IntersectionObserver' in window)) return;
    setAnima(true);
    const io = new IntersectionObserver((itens) => itens.forEach((i) => {
      if (i.isIntersecting) { i.target.classList.add('vis'); io.unobserve(i.target); }
    }), { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
    el.querySelectorAll('[data-revela]').forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);
  const heroRef = useRef<HTMLElement>(null);
  const [barra, setBarra] = useState(false);
  useEffect(() => {
    const el = heroRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setBarra(!e.isIntersecting), { rootMargin: '-120px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className={`lp${anima ? ' anima' : ''}`} ref={raiz}>
      <nav className="lp-nav"><div className="in2">
        <Link href="/" aria-label="BRINCAZ, início"><Logo /></Link>
        <div className="flex">
          {!logado && <Link className="lp-entrar" href="/entrar">Entrar</Link>}
          <Link className="btn sm tang" href={cta}>{logado ? 'Abrir painel' : 'Começar grátis'}</Link>
        </div>
      </div></nav>

      <header className="lp-hero" ref={heroRef}>
        <div className="lp-hero-txt">
          <p className="lp-para">Para locadoras de brinquedos e infláveis</p>
          <h1>Seu cliente reserva pelo link. Você confirma e entrega.</h1>
          <p className="lp-lead">Ele escolhe a data, paga o sinal no Pix e assina o contrato pelo celular. E o mesmo brinquedo não sai para duas festas no mesmo horário.</p>
          <div className="lp-ctas">
            <Link className="btn tang lp-btn" href={cta}>{ctaTexto}</Link>
            <a className="lp-link" href="#telas">Ver por dentro</a>
          </div>
          <p className="lp-nota">Grátis até {LIMITE.brinquedos} brinquedos, para sempre. Sem cartão e sem baixar nada.</p>
        </div>
        <div className="lp-hero-demo lp-fones">
          <Fone img="link" alt="Link de reservas de uma locadora, com os brinquedos e os preços" prioridade />
          <Fone img="cliente" alt="Página da reserva com o Pix do sinal" prioridade />
        </div>
      </header>

      <section className="lp-sec lp-dores">
        <h2>A locadora cresce e o caderno não dá mais conta.</h2>
        <div className="dores2" data-revela>
          <figure><blockquote>Tem o tobogã pro dia 14?</blockquote><figcaption>E lá vai você procurar no caderno, no print e no áudio antigo.</figcaption></figure>
          <figure><blockquote>Esse cliente já pagou o sinal?</blockquote><figcaption>Endereço num print, Pix em outro, horário no áudio.</figcaption></figure>
          <figure><blockquote>Aluguei o pula-pula duas vezes.</blockquote><figcaption>Dois clientes na mesma data. Alguém fica sem brinquedo.</figcaption></figure>
        </div>
      </section>

      <section className="lp-sec" id="telas">
        <h2>Do pedido ao dinheiro na conta</h2>
        <div className="lp-tour">
          {TOUR.map((x) => (
            <article className="tour" key={x.img}>
              <div className="tour-t"><h3>{x.t}</h3><p>{x.p}</p><ul>{x.itens.map((i) => <li key={i}><Ic n="check" />{i}</li>)}</ul></div>
              <div className="tour-f"><Fone img={x.img} alt={x.alt} /></div>
            </article>
          ))}
        </div>
        <p className="lp-exemplo">Telas reais do BRINCAZ com dados de exemplo.</p>
      </section>

      <section className="lp-prova"><div className="in3">
        <div><h2>Tente alugar o mesmo pula-pula duas vezes.</h2><p className="lp-sub">Teste aqui, sem cadastro. O BRINCAZ confere o horário e o tempo de desmontar antes de aceitar.</p></div>
        <Demo />
      </div></section>

      <section className="lp-sec" id="como">
        <h2>Comece em três passos</h2>
        <ol className="passos2" data-revela>
          <li><span className="nb">1</span><div><h3>Cadastre seus brinquedos</h3><p>Marque numa lista os que você tem e coloque o preço. As fotos podem vir depois.</p></div></li>
          <li><span className="nb">2</span><div><h3>Mande seu link</h3><p>Coloque na bio do Instagram e no WhatsApp. O cliente escolhe a data e faz o pedido.</p></div></li>
          <li><span className="nb">3</span><div><h3>Confirme e entregue</h3><p>Mande a página da reserva para o cliente pagar o sinal e assinar, e siga a lista do dia.</p></div></li>
        </ol>
      </section>

      <section className="lp-sec">
        <h2>Da reserva à retirada do brinquedo</h2>
        <div className="momentos" data-revela>
          {MOMENTOS.map((m) => (
            <div key={m.titulo} className="momento">
              <h3>{m.titulo}</h3>
              <ul>{m.itens.map(([i, t, p]) => <li key={t}><span className="fi"><Ic n={i} /></span><div><b>{t}</b><p>{p}</p></div></li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-sec lp-msgs">
        <div>
          <h2>A mensagem sai pronta, com o nome, a data e o valor.</h2>
          <p className="lp-sub">Escolha a mensagem e ela abre no WhatsApp já preenchida. Você pode editar os textos do seu jeito.</p>
          <ul className="tpl2">{MENSAGENS_PADRAO.map((m) => <li key={m.titulo}>{m.titulo}</li>)}</ul>
        </div>
        <div className="chat" data-revela aria-label="Exemplo de mensagem pronta">
          <div className="bolha eu">{'Oi, Ana! Sua reserva está confirmada 🎉\n\n📅 sábado, 13/12\n⏰ 13:00 às 18:00\n🎈 1x Pula-pula castelo'}<small>exemplo</small></div>
          <div className="bolha">Perfeito, obrigada!<small>exemplo</small></div>
          <div className="bolha eu">Passando para lembrar: amanhã a gente leva os brinquedos. Vai ter alguém para receber a equipe?<small>exemplo</small></div>
        </div>
      </section>

      <section className="lp-sec lp-seg">
        <h2>Seus dados ficam só com você</h2>
        <ul data-revela>
          <li><Ic n="shield" /><span><b>Cada locadora só vê os próprios dados.</b> A separação é feita no banco de dados, não só na tela.</span></li>
          <li><Ic n="money" /><span><b>Preço calculado no servidor.</b> Ninguém consegue mandar um valor falso pelo link.</span></li>
          <li><Ic n="agenda" /><span><b>Agenda conferida no servidor.</b> Mesmo com dois pedidos ao mesmo tempo, o brinquedo não sai duas vezes.</span></li>
        </ul>
      </section>

      <section className="lp-sec" id="planos">
        <h2>Comece grátis. Assine quando a agenda encher.</h2>
        <div className="lp-planos quatro" data-revela>
          {([['gratis', 'Grátis', 'para sempre'], ['essencial', 'Essencial', 'por mês'], ['mensal', 'Completo', 'por mês'], ['vitalicio', 'Vitalício', 'uma vez só']] as const).map(([k, nome, per]) => (
            <article key={k} className={k === 'mensal' ? 'lp-destaque' : k === 'vitalicio' ? 'lp-plano-vit' : undefined}>
              <h3>{nome}</h3>
              <p className="lp-preco">{k === 'gratis' ? 'R$ 0' : precoTexto(PRECO[k])}<span>{per}</span></p>
              <ul>{ITENS_PLANO[k].map((i) => <li key={i}>{i}</li>)}</ul>
              <Link className={`btn block${k === 'gratis' || k === 'essencial' ? ' ghost' : ' tang'}`} href={cta}>{logado ? 'Abrir painel' : k === 'gratis' ? 'Começar grátis' : 'Criar conta'}</Link>
            </article>
          ))}
        </div>
        <p className="lp-sub">Você cria a conta no Grátis e assina por dentro, quando quiser. Se passar de {LIMITE.reservas} reservas no mês, nada trava: os pedidos do link chegam pelo seu WhatsApp.</p>
        <p className="lp-sub">Pagamento pela Stripe. Desistiu em até 7 dias? Devolvemos 100%. <Link className="link" href="/reembolso">Política de reembolso</Link></p>
      </section>

      <section className="lp-sec">
        <h2>Perguntas frequentes</h2>
        <div className="faq2">
          {PERGUNTAS.filter((p) => p.publica).map((p) => <details key={p.p}><summary>{p.p}</summary><p>{p.r}</p></details>)}
        </div>
        {WHATSAPP_SUPORTE && <p className="lp-sub mt2">Ficou alguma dúvida? <a className="link" href={linkWhatsApp(WHATSAPP_SUPORTE, 'Oi! Tenho uma dúvida sobre o BRINCAZ.')} target="_blank" rel="noopener noreferrer">Fale com a gente no WhatsApp</a>.</p>}
      </section>

      <section className="lp-fim">
        <Logo branco altura={48} />
        <h2>Organize sua locadora ainda hoje.</h2>
        <p>Cadastre os brinquedos, mande seu link e receba o primeiro pedido pronto.</p>
        <Link className="btn tang lp-btn" href={cta}>{ctaTexto}</Link>
      </section>

      <footer className="foot">
        <div><Logo altura={26} /><div className="mt">© {new Date().getFullYear()} BRINCAZ</div></div>
        <div className="flex wrap" style={{ gap: 18 }}>
          <Link className="link" href="/entrar">Entrar</Link>
          <Link className="link" href="/criar-conta">Criar conta</Link>
          <Link className="link" href="/privacidade">Privacidade</Link>
          <Link className="link" href="/termos">Termos</Link>
          <Link className="link" href="/reembolso">Reembolso</Link>
          {WHATSAPP_SUPORTE && <a className="link" href={linkWhatsApp(WHATSAPP_SUPORTE, 'Oi! Quero saber mais sobre o BRINCAZ.')} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        </div>
      </footer>

      <div className={`lp-barra${barra ? ' on' : ''}`} aria-hidden={!barra}>
        <Link className="btn tang block lp-btn" href={cta} tabIndex={barra ? 0 : -1}>{ctaTexto}</Link>
      </div>
    </div>
  );
}
