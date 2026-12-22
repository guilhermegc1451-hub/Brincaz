import { useEffect, useRef, useState } from 'react';
import { Link } from '../App';
import { WHATSAPP_SUPORTE } from '../lib/config';
import { Ic, type NomeIcone } from '../components/Icones';
import { Ilustracao } from '../components/Ilustracao';
import { Logo } from '../components/Marca';
import { MENSAGENS_PADRAO } from '../lib/mensagens';
import { PERGUNTAS } from '../lib/ajuda';
import { linkWhatsApp } from '../lib/formato';
import { LIMITE, PRECO, precoTexto } from '../lib/planos';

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
    ['link', 'Link de reservas', 'O cliente escolhe a data e só vê o que está livre. O pedido chega pronto.'],
    ['combo', 'Combos', 'Pacotes como “pula-pula + piscina” com preço próprio.'],
    ['tag', 'Preço de fim de semana', 'Ajuste automático em sábados, domingos e datas de alta procura.'],
    ['pix', 'Desconto no Pix', 'Você define a porcentagem e o total já sai calculado.'],
  ] },
  { titulo: 'No dia', itens: [
    ['truck', 'Entregas e retiradas', 'As festas do dia em ordem de horário, com o endereço no mapa.'],
    ['clock', 'Equipe', 'Escale quem vai em cada festa e mande a escala do dia pelo WhatsApp. Nos planos pagos.'],
    ['msg', 'Mensagens prontas', 'Lembrete, confirmação e cobrança em um toque no WhatsApp.'],
    ['doc', 'Contrato pronto', 'O termo de locação sai com os dados da festa para imprimir ou salvar em PDF.'],
  ] },
  { titulo: 'Depois', itens: [
    ['money', 'Sinal e restante', 'Saiba quem pagou o sinal e quanto falta receber.'],
    ['users', 'Clientes', 'O histórico de cada cliente para chamar de novo na próxima festa.'],
    ['wrench', 'Manutenção', 'Brinquedo furou? Ele sai da agenda até você liberar.'],
  ] },
];

export function Site({ logado }: { logado: boolean }) {
  useEffect(() => { document.title = 'BRINCAZ — Agenda e reservas para locadora de brinquedos'; }, []);
  const cta = logado ? '/hoje' : '/criar-conta';
  const ctaTexto = logado ? 'Abrir meu painel' : 'Criar minha conta';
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
          <Link className="btn sm tang" href={cta}>{logado ? 'Abrir painel' : 'Criar conta'}</Link>
        </div>
      </div></nav>

      <header className="lp-hero" ref={heroRef}>
        <div className="lp-hero-txt">
          <p className="lp-para">Para locadoras de brinquedos e infláveis</p>
          <h1>Nunca mais alugue o mesmo brinquedo duas vezes.</h1>
          <p className="lp-lead">Agenda, link de reservas e as entregas do dia da sua locadora, tudo no celular.</p>
          <div className="lp-ctas">
            <Link className="btn tang lp-btn" href={cta}>{ctaTexto}</Link>
            {!logado && <Link className="lp-link" href="/entrar">Já tenho conta</Link>}
          </div>
          <p className="lp-nota">Grátis para começar, sem cartão. Funciona no navegador: você e seus clientes não precisam baixar nada.</p>
        </div>
        <div className="lp-hero-demo">
          <p className="lp-teste">Teste agora, sem cadastro</p>
          <Demo />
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

      <section className="lp-sec" id="como">
        <h2>Comece em três passos</h2>
        <ol className="passos2" data-revela>
          <li><span className="nb">1</span><div><h3>Cadastre seus brinquedos</h3><p>Foto, preço e quantos iguais você tem.</p></div></li>
          <li><span className="nb">2</span><div><h3>Mande seu link</h3><p>Coloque na bio do Instagram e no WhatsApp. O cliente escolhe a data e faz o pedido.</p></div></li>
          <li><span className="nb">3</span><div><h3>Confirme e entregue</h3><p>Confirme com uma mensagem pronta e siga a lista de entregas do dia.</p></div></li>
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
        <div className="lp-planos" data-revela>
          <article>
            <h3>Grátis</h3>
            <p className="lp-preco">R$ 0<span>para sempre</span></p>
            <ul>
              <li>Até {LIMITE.brinquedos} brinquedos</li>
              <li>Até {LIMITE.reservas} reservas por mês</li>
              <li>Link de reservas e mensagens prontas</li>
              <li>No limite, os pedidos chegam pelo seu WhatsApp</li>
            </ul>
            <Link className="btn ghost block" href={cta}>{logado ? 'Abrir painel' : 'Começar grátis'}</Link>
          </article>
          <article>
            <h3>Mensal</h3>
            <p className="lp-preco">{precoTexto(PRECO.mensal)}<span>por mês</span></p>
            <ul>
              <li>Brinquedos sem limite</li>
              <li>Reservas sem limite</li>
              <li>Equipe e escala das festas</li>
              <li>Cancele quando quiser</li>
            </ul>
            <Link className="btn block" href={cta}>{logado ? 'Abrir painel' : 'Criar conta'}</Link>
          </article>
          <article className="lp-plano-vit">
            <h3>Vitalício</h3>
            <p className="lp-preco">{precoTexto(PRECO.vitalicio)}<span>uma vez só</span></p>
            <ul>
              <li>Tudo do Mensal</li>
              <li>Sem mensalidade</li>
              <li>Custa menos que 10 meses do Mensal</li>
            </ul>
            <Link className="btn tang block" href={cta}>{logado ? 'Abrir painel' : 'Criar conta'}</Link>
          </article>
        </div>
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
        <p>Cadastre os brinquedos, mande seu link e pare de perder tempo com confusão de agenda.</p>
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
