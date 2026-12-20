import { useEffect, type ReactNode } from 'react';
import { Link, WHATSAPP_SUPORTE } from '../App';
import { Logo } from '../components/Marca';

function Pagina({ titulo, children }: { titulo: string; children: ReactNode }) {
  useEffect(() => { document.title = `${titulo} · BRINCAZ`; window.scrollTo(0, 0); }, [titulo]);
  return (
    <main className="legal">
      <Link href="/" aria-label="BRINCAZ"><Logo /></Link>
      <h1>{titulo}</h1>
      {children}
      <p className="mt2"><Link className="link" href="/">Voltar para o início</Link></p>
    </main>
  );
}

const contato = WHATSAPP_SUPORTE ? `pelo WhatsApp (${WHATSAPP_SUPORTE})` : 'pelos canais de atendimento do BRINCAZ';

export function Privacidade() {
  return (
    <Pagina titulo="Política de privacidade">
      <p>Esta política explica quais dados o BRINCAZ usa e por quê, de acordo com a Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>Dados da locadora</h2>
      <p>Para criar a conta usamos nome da locadora, WhatsApp, e-mail e senha. A senha é guardada de forma criptografada pelo provedor de login e ninguém do BRINCAZ consegue vê-la.</p>
      <h2>Dados dos clientes da locadora</h2>
      <p>As reservas guardam nome, WhatsApp, endereço da festa e os brinquedos escolhidos. Esses dados pertencem à locadora, são usados só para organizar as reservas e ficam separados de qualquer outra locadora.</p>
      <h2>O que aparece no link de reservas</h2>
      <p>O link público mostra só o nome da locadora, os brinquedos, os preços e os horários ocupados. Nunca mostra nome, telefone ou endereço de outros clientes.</p>
      <h2>Cookies</h2>
      <p>Usamos apenas armazenamento essencial: manter você conectado e lembrar suas preferências. Não usamos propaganda nem rastreamento.</p>
      <h2>Seus direitos</h2>
      <ul>
        <li>Ver e corrigir seus dados a qualquer momento no painel.</li>
        <li>Excluir a conta em Ajustes: a locadora, as reservas e o login são apagados.</li>
        <li>Tirar dúvidas {contato}.</li>
      </ul>
    </Pagina>
  );
}

export function Termos() {
  return (
    <Pagina titulo="Termos de uso">
      <p>Ao usar o BRINCAZ você concorda com estes termos.</p>
      <h2>O serviço</h2>
      <p>O BRINCAZ é um sistema online para organizar reservas de locadoras de brinquedos: agenda, link de reservas, clientes, mensagens e contrato.</p>
      <h2>Responsabilidades</h2>
      <ul>
        <li>A locadora é responsável pelas informações que cadastra, pelos preços, pelas condições do contrato e pelo atendimento aos seus clientes.</li>
        <li>O contrato gerado é um modelo editável; a locadora deve ajustá-lo à sua realidade.</li>
        <li>Pedidos feitos pelo link chegam como pré-reserva; a confirmação é feita pela locadora.</li>
      </ul>
      <h2>Uso correto</h2>
      <p>Não é permitido usar o sistema para spam, fraude ou para acessar dados de outras locadoras. Contas com uso indevido podem ser bloqueadas.</p>
      <h2>Contato</h2>
      <p>Dúvidas {contato}.</p>
    </Pagina>
  );
}
