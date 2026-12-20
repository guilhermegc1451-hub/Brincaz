import { useEffect } from 'react';
import { Link, WHATSAPP_SUPORTE } from '../App';
import { Ic, type NomeIcone } from '../components/Icones';
import { Ilustracao } from '../components/Ilustracao';
import { Logo } from '../components/Marca';
import { MENSAGENS_PADRAO } from '../lib/mensagens';
import { DIAS_C, linkWhatsApp } from '../lib/formato';

const RECURSOS: [NomeIcone, string, string][] = [
  ['agenda', 'Agenda que trava a data', 'Brinquedo alugado não aparece como livre. Acabou o “aluguei duas vezes”.'],
  ['link', 'Seu link de reservas', 'O cliente escolhe a data e vê só o que está livre. Você recebe o pedido pronto.'],
  ['clock', 'Vários horários no mesmo dia', 'Manhã numa festa, tarde em outra. O sistema confere o horário, não só o dia.'],
  ['combo', 'Combos', 'Monte pacotes como “pula-pula + piscina” com preço especial.'],
  ['tag', 'Preço de fim de semana e datas', 'Ajuste automático para sábado, domingo ou datas de alta procura.'],
  ['pix', 'Desconto no Pix', 'Defina um desconto para quem paga no Pix. O cálculo é automático.'],
  ['msg', 'Mensagens prontas', 'Confirmação, sinal, lembrete, cobrança e agradecimento em um toque no WhatsApp.'],
  ['truck', 'Roteiro do dia', 'Entregas e retiradas em ordem de horário, com o endereço no mapa.'],
  ['money', 'Sinal e restante', 'Saiba quem pagou o sinal e quanto falta receber em cada festa.'],
  ['doc', 'Contrato pronto', 'Gere o termo de locação com os dados da festa para imprimir ou salvar em PDF.'],
  ['users', 'Seus clientes', 'Histórico de cada cliente para chamar de novo na próxima festa.'],
  ['wrench', 'Manutenção', 'Brinquedo furou? Marque em manutenção e ele sai da agenda até voltar.'],
];

export function Site({ logado }: { logado: boolean }) {
  useEffect(() => { document.title = 'BRINCAZ — Sua locadora de brinquedos organizada'; }, []);
  const cta = logado ? '/hoje' : '/criar-conta';
  const ctaTexto = logado ? 'Abrir meu painel' : 'Criar minha conta';
  const como = () => document.getElementById('como')?.scrollIntoView({ behavior: 'smooth' });
  return (
    <>
      <nav className="lp-nav"><div className="in2">
        <Link href="/" aria-label="BRINCAZ"><Logo /></Link>
        <div className="flex">
          {!logado && <Link className="btn sm ghost hide-m" href="/entrar">Entrar</Link>}
          <Link className="btn sm tang" href={cta}>{logado ? 'Abrir meu painel' : 'Criar conta'}</Link>
        </div>
      </div></nav>

      <header className="hero">
        <div>
          <span className="eyebrow"><i />Para locadoras de brinquedos e infláveis</span>
          <h1>Sua locadora organizada. <span>Nenhum brinquedo alugado duas vezes.</span></h1>
          <p className="lead">O jeito fácil de organizar sua locadora de brinquedos. Agenda que não deixa alugar duas vezes, link de reservas pro cliente e as entregas do dia na palma da mão.</p>
          <div className="ctas">
            <Link className="btn tang" href={cta}>{ctaTexto}</Link>
            <button className="btn ghost" onClick={como}>Ver como funciona</button>
          </div>
          <p className="hint mt">Funciona no celular, direto no navegador. Seus clientes não precisam baixar nada.</p>
        </div>
        <div className="vis" aria-hidden="true">
          <span className="float f1" /><span className="float f2" /><span className="float f3" />
          <div className="sticker s1"><span className="dot"><Ic n="check" /></span>Data travada</div>
          <div className="sticker s2"><span className="dot"><Ic n="wa" /></span>Pedido no WhatsApp</div>
          <div className="phone"><div className="screen">
            <Logo altura={22} />
            <h5>Reserve seu brinquedo</h5>
            <div className="muted xs b">Pula-pula médio · exemplo</div>
            <div className="tl"><span style={{ width: 150, height: 110, display: 'block' }}><Ilustracao c="inflavel" /></span></div>
            <div className="mini-cal">
              {DIAS_C.map((d, i) => <span key={i}>{d}</span>)}
              <b>8</b><b className="x2">9</b><b>10</b><b>11</b><b className="x2">12</b><b className="sel">13</b><b className="x2">14</b>
            </div>
            <div className="muted xs b" style={{ margin: '-6px 0 12px' }}>Datas riscadas já estão alugadas.</div>
            <div className="btn tang block" style={{ height: 44 }}>Reservar</div>
          </div></div>
        </div>
      </header>

      <section className="sec">
        <span className="kick">Soa familiar?</span>
        <h2>A locadora cresce, e o caderno não dá mais conta.</h2>
        <div className="dores">
          <div className="dor"><q>Tem o tobogã pro dia 14?</q><p>E lá vai você procurar no caderno, no print e no áudio antigo para responder.</p></div>
          <div className="dor"><q>Aluguei o mesmo pula-pula duas vezes.</q><p>Dois clientes, mesma data. Alguém vai ficar sem brinquedo e a reputação vai junto.</p></div>
          <div className="dor"><q>Esse cliente já pagou o sinal?</q><p>Endereço num print, Pix em outro, horário no áudio. No sábado de manhã vira correria.</p></div>
        </div>
      </section>

      <section className="sec" id="como">
        <span className="kick">Como funciona</span>
        <h2>Três passos e sua locadora entra no automático.</h2>
        <div className="passos">
          <div className="passo"><div className="nb">1</div><h3>Cadastre seus brinquedos</h3><p>Foto, preço e quantos iguais você tem. Leva poucos minutos.</p></div>
          <div className="passo"><div className="nb">2</div><h3>Mande seu link</h3><p>O cliente escolhe a data e o horário e só vê o que está livre. O pedido chega pronto.</p></div>
          <div className="passo"><div className="nb">3</div><h3>Confirme e entregue</h3><p>Confirme com mensagem pronta no WhatsApp e siga o roteiro de entregas do dia.</p></div>
        </div>
      </section>

      <section className="sec">
        <span className="kick">Tudo em um lugar</span>
        <h2>Feito para quem aluga brinquedo, não para qualquer empresa.</h2>
        <div className="feats">{RECURSOS.map(([i, t, p]) => <div className="feat" key={t}><div className="fi"><Ic n={i} /></div><h4>{t}</h4><p>{p}</p></div>)}</div>
      </section>

      <section className="sec">
        <div className="msgs">
          <div>
            <span className="kick">Mensagens prontas</span>
            <h2>Você não precisa digitar a mesma coisa toda vez.</h2>
            <p className="sub">Escolha a mensagem e ela já sai com o nome do cliente, a data, os brinquedos e os valores. É só tocar e enviar no WhatsApp.</p>
            <div className="tpl-list">{MENSAGENS_PADRAO.map((m) => <span key={m.titulo}>{m.titulo}</span>)}</div>
          </div>
          <div className="chat" aria-label="Exemplo de mensagem">
            <div className="bolha eu">{'Oi, Ana! Sua reserva está confirmada 🎉\n\n📅 sábado, 13/12\n⏰ 13:00 às 18:00\n🎈 1x Pula-pula médio, 1x Piscina de bolinhas'}<small>exemplo · 10:42</small></div>
            <div className="bolha">Perfeito! Obrigada 😍<small>10:43</small></div>
            <div className="bolha eu">Passando para lembrar: amanhã a gente leva os brinquedos. Vai ter alguém para receber a equipe?<small>exemplo · sexta 18:00</small></div>
          </div>
        </div>
      </section>

      <section className="sec">
        <span className="kick">Segurança</span>
        <h2>Seus dados protegidos de verdade.</h2>
        <div className="feats">
          {([['shield', 'Cada locadora só vê os próprios dados', 'A separação é feita no banco de dados, não só na tela.'],
            ['money', 'Preço calculado no servidor', 'Ninguém consegue mandar um valor falso pelo link de reservas.'],
            ['agenda', 'Agenda conferida no servidor', 'Mesmo se dois clientes pedirem juntos, o mesmo brinquedo não sai duas vezes.']] as [NomeIcone, string, string][])
            .map(([i, t, p]) => <div className="feat" key={t}><div className="fi"><Ic n={i} /></div><h4>{t}</h4><p>{p}</p></div>)}
        </div>
      </section>

      <section className="sec">
        <span className="kick">Dúvidas</span>
        <h2>Perguntas frequentes</h2>
        <div className="faq">
          <details><summary>Preciso instalar alguma coisa?</summary><p>Não. O BRINCAZ funciona no navegador do celular ou do computador. No celular, você pode adicionar o atalho na tela inicial para abrir como um aplicativo.</p></details>
          <details><summary>Meus clientes precisam baixar app?</summary><p>Não. Eles abrem o seu link, escolhem a data, os brinquedos e mandam o pedido. Você confirma pelo painel.</p></details>
          <details><summary>Dá para alugar o mesmo brinquedo duas vezes no mesmo dia?</summary><p>Dá, desde que os horários não se cruzem. Você pode até definir um intervalo para montagem e desmontagem entre uma festa e outra.</p></details>
          <details><summary>E se eu tiver dois pula-pulas iguais?</summary><p>Você informa a quantidade no cadastro. O sistema só trava quando todos estiverem alugados naquele horário.</p></details>
          <details><summary>O pedido que chega pelo link já é reserva confirmada?</summary><p>Chega como pré-reserva, já segurando o brinquedo. Você confere, combina o sinal e confirma com um toque.</p></details>
        </div>
      </section>

      <section className="sec">
        <div className="band">
          <span className="ball" style={{ width: 120, height: 120, right: -30, top: -30 }} />
          <span className="ball" style={{ width: 40, height: 40, left: '8%', bottom: '16%', opacity: 0.9 }} />
          <div style={{ display: 'flex', justifyContent: 'center' }}><Logo branco altura={60} /></div>
          <h2>Organize sua locadora ainda hoje.</h2>
          <p>Cadastre seus brinquedos, mande seu link e pare de perder tempo e cliente com confusão de agenda.</p>
          <div className="ctas" style={{ justifyContent: 'center', display: 'flex', marginTop: 24 }}><Link className="btn tang" href={cta} style={{ height: 54, padding: '0 26px' }}>{ctaTexto}</Link></div>
        </div>
      </section>

      <footer className="foot">
        <div><Logo altura={26} /><div className="mt">© {new Date().getFullYear()} BRINCAZ</div></div>
        <div className="flex wrap" style={{ gap: 18 }}>
          <Link className="link" href="/entrar">Entrar</Link>
          <Link className="link" href="/criar-conta">Criar conta</Link>
          <Link className="link" href="/privacidade">Privacidade</Link>
          <Link className="link" href="/termos">Termos</Link>
          {WHATSAPP_SUPORTE && <a className="link" href={linkWhatsApp(WHATSAPP_SUPORTE, 'Oi! Quero saber mais sobre o BRINCAZ.')} target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a>}
        </div>
      </footer>
    </>
  );
}
