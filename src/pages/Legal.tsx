import { useEffect, type ReactNode } from 'react';
import { Link } from '../App';
import { WHATSAPP_SUPORTE } from '../lib/config';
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
      <p>As reservas guardam nome, WhatsApp, endereço da festa e os brinquedos escolhidos. Se o cliente assinar o contrato pela página da reserva, guardamos também o nome, o CPF (se ele preencher), a imagem da assinatura e a data e hora. Esses dados pertencem à locadora, são usados só para organizar as reservas e ficam separados de qualquer outra locadora.</p>
      <h2>O que aparece no link de reservas</h2>
      <p>O link público mostra só o nome da locadora, os brinquedos, os preços e os horários ocupados. Nunca mostra nome, telefone ou endereço de outros clientes.</p>
      <h2>A página da reserva</h2>
      <p>Cada reserva tem uma página com endereço secreto, que a locadora manda só para o cliente daquela festa. Quem tem esse link vê os dados da reserva e a chave Pix da locadora. Não repasse o link para outras pessoas.</p>
      <h2>Quem mais recebe dados</h2>
      <p>Usamos fornecedores para o sistema funcionar: Supabase (banco de dados e login), Vercel (hospedagem do site), Stripe (pagamentos dos planos), Resend (envio de e-mails do sistema), Cloudflare (verificação “não sou robô”) e Meta (medição dos anúncios, só com sua permissão). Eles só recebem o necessário para prestar esse serviço.</p>
      <h2>Cookies</h2>
      <p><strong>Essenciais:</strong> manter você conectado e lembrar suas preferências. Sempre ativos.</p>
      <p><strong>Marketing (opcional):</strong> se você clicar em “Aceitar” no aviso de cookies, usamos o pixel da Meta (Facebook e Instagram) apenas nas páginas de divulgação do BRINCAZ (página inicial, entrar e criar conta), para saber quantas visitas e cadastros vieram dos nossos anúncios. Ele nunca roda dentro do painel nem nos links de reserva enviados aos clientes das locadoras. Se clicar em “Só essenciais”, o pixel não é carregado. A Meta trata esses dados conforme a política de privacidade dela.</p>
      <p><strong>Contagem de visitas:</strong> somamos quantas vezes as páginas de divulgação são abertas por dia e quantas dessas visitas vieram do Instagram ou do Facebook. É só um número: não usa cookies, não guarda seu endereço IP e não identifica você.</p>
      <p><strong>Assinaturas:</strong> quando alguém assina um plano pago, informamos à Meta que houve uma compra (plano e valor), junto com o e-mail em formato codificado (hash SHA-256, que não pode ser lido de volta), para medir quais anúncios trouxeram assinantes. Nenhum outro dado da sua conta, das suas reservas ou dos seus clientes é enviado.</p>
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
      <p>O BRINCAZ é um sistema online para organizar reservas de locadoras de brinquedos: agenda, link de reservas, página do cliente com Pix e assinatura do contrato, controle do dinheiro, clientes e mensagens.</p>
      <h2>Pix e contrato com o seu cliente</h2>
      <p>O Pix do sinal e do restante vai direto do cliente para a chave que você cadastrou: o BRINCAZ não recebe, não guarda e não confere esse dinheiro. Confira no seu banco antes de marcar como pago. O texto do contrato é um modelo e é seu: revise com quem entende antes de usar. A assinatura feita na tela guarda o nome, o desenho da assinatura, a data e a hora, e o texto que foi aceito.</p>
      <h2>Planos e pagamento</h2>
      <ul>
        <li><b>Grátis:</b> para sempre, com até 4 brinquedos e até 10 reservas criadas por mês. Ao chegar no limite de reservas, o link continua no ar e os novos pedidos seguem pelo WhatsApp da locadora.</li>
        <li><b>Essencial:</b> R$ 29,90 por mês, com até 12 brinquedos e reservas sem limite, renovado automaticamente até você cancelar. Não inclui equipe nem gastos do mês.</li>
        <li><b>Completo:</b> R$ 59,90 por mês, sem limite de brinquedos e reservas, com equipe e gastos do mês, renovado automaticamente até você cancelar. Quem assinou o antigo plano Mensal tem o Completo pelo mesmo valor que já pagava.</li>
        <li>Você troca entre Essencial e Completo quando quiser. Ao subir de plano, paga só a diferença dos dias que faltam no mês; ao descer, a mudança vale a partir da próxima cobrança.</li>
        <li><b>Vitalício:</b> R$ 497 pagos uma vez só, sem limite e sem mensalidade, enquanto o BRINCAZ estiver em funcionamento.</li>
        <li>Os pagamentos são processados pela Stripe. O BRINCAZ não vê nem guarda os dados do seu cartão.</li>
        <li>Cancelamento e devolução seguem a <Link className="link" href="/reembolso">Política de reembolso</Link>, incluindo o direito de arrependimento de 7 dias.</li>
        <li>Se a assinatura acabar, a conta volta para o Grátis e nenhum dado é apagado.</li>
      </ul>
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

export function Reembolso() {
  return (
    <Pagina titulo="Política de reembolso">
      <h2>Direito de arrependimento: 7 dias</h2>
      <p>Como a contratação é feita pela internet, você pode desistir em até 7 dias corridos depois do pagamento e receber 100% do valor de volta, sem precisar explicar o motivo (art. 49 do Código de Defesa do Consumidor). Vale para o Mensal e para o Vitalício.</p>
      <h2>Depois dos 7 dias</h2>
      <ul>
        <li><b>Essencial e Completo:</b> você cancela quando quiser em Mais › Planos › Gerenciar ou cancelar assinatura. Não há nova cobrança e você continua usando até o fim do mês já pago. Não há devolução proporcional dos dias restantes.</li>
        <li><b>Vitalício:</b> por ser um pagamento único, não há reembolso depois dos 7 dias, exceto se houver falha do serviço que não seja corrigida ou quando a lei garantir.</li>
      </ul>
      <h2>Como pedir</h2>
      <p>Fale com a gente {contato}, informando o e-mail da conta. O valor volta pelo mesmo meio de pagamento, no prazo da operadora do cartão.</p>
      <h2>O que acontece com seus dados</h2>
      <p>Depois do reembolso ou do cancelamento, a conta volta para o plano Grátis. Seus brinquedos, clientes e reservas continuam salvos.</p>
    </Pagina>
  );
}
