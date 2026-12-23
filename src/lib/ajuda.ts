// Conteúdo da Central de Ajuda. Usado no painel (botão "?") e nas perguntas da página inicial.

export interface ItemOnde { titulo: string; caminho: string; passos: string; href: string; termos: string }
export interface Pergunta { p: string; r: string; publica?: boolean }

/** "Onde fica...?" — atalhos para as telas do painel. */
export const ONDE: ItemOnde[] = [
  { titulo: 'Fazer uma reserva', caminho: 'Botão laranja + Nova reserva', passos: 'Escolha o cliente, a data e o horário, depois os brinquedos. O sistema mostra o que está livre.', href: '/reservas/nova', termos: 'nova reserva criar agendar alugar festa' },
  { titulo: 'Confirmar um pedido do link', caminho: 'Hoje › Pedidos para confirmar', passos: 'Abra o pedido e toque em Confirmar. Depois mande a mensagem de confirmação no WhatsApp.', href: '/hoje', termos: 'pedido pre reserva confirmar aprovar recusar link' },
  { titulo: 'Entregas e retiradas do dia', caminho: 'Hoje', passos: 'A tela Hoje mostra as festas do dia em ordem de horário, com endereço e botão do WhatsApp.', href: '/hoje', termos: 'roteiro entrega retirada hoje endereco mapa dia' },
  { titulo: 'Ver se um brinquedo está livre', caminho: 'Agenda › toque no dia', passos: 'Toque no dia para ver as reservas e quais brinquedos ainda estão livres.', href: '/agenda', termos: 'livre disponivel agenda calendario data ocupado' },
  { titulo: 'Cadastrar brinquedo e foto', caminho: 'Brinquedos › Adicionar brinquedo', passos: 'Coloque nome, preço, quantos iguais você tem e uma foto.', href: '/brinquedos', termos: 'brinquedo cadastrar foto preco quantidade inflavel' },
  { titulo: 'Tirar brinquedo da agenda (manutenção)', caminho: 'Brinquedos › abra o brinquedo › Em manutenção', passos: 'Ligue "Em manutenção". Ele some do link de reservas até você desligar.', href: '/brinquedos', termos: 'manutencao furou conserto quebrado esconder' },
  { titulo: 'Esconder brinquedo do link', caminho: 'Brinquedos › abra o brinquedo › Aparece no link de reservas', passos: 'Desligue a opção. Você ainda pode usar o brinquedo nas reservas feitas por você.', href: '/brinquedos', termos: 'esconder ocultar link vitrine aparece' },
  { titulo: 'Criar um combo', caminho: 'Mais › Combos › Novo combo', passos: 'Junte brinquedos num pacote com preço próprio.', href: '/combos', termos: 'combo pacote kit promocao' },
  { titulo: 'Preço de fim de semana ou data especial', caminho: 'Mais › Preços especiais › Novo preço especial', passos: 'Escolha os dias ou as datas e quanto o preço sobe ou desce em %.', href: '/precos', termos: 'preco fim de semana sabado domingo feriado natal data especial aumento' },
  { titulo: 'Copiar meu link de reservas', caminho: 'Mais › Meu link de reservas › Copiar link', passos: 'Cole o link na bio do Instagram, no status e nas respostas do WhatsApp.', href: '/link', termos: 'link copiar compartilhar instagram bio vitrine' },
  { titulo: 'Colocar minha logo no link', caminho: 'Mais › Meu link de reservas › Aparência do link', passos: 'Toque em Enviar logo e escolha a imagem. PNG com fundo transparente fica melhor. A logo aparece no topo do link e na prévia do WhatsApp.', href: '/link', termos: 'logo logomarca marca imagem foto perfil link whatsapp previa' },
  { titulo: 'Mudar cores e botões do link', caminho: 'Mais › Meu link de reservas › Aparência do link', passos: 'Escolha a cor do topo, a cor e o formato dos botões e o texto do botão de pedido. A prévia mostra como fica antes de salvar.', href: '/link', termos: 'cor cores botao botoes personalizar aparencia estilo tema visual jeito instagram' },
  { titulo: 'Escolher os dados que o cliente preenche', caminho: 'Mais › Meu link de reservas › Dados que o cliente preenche', passos: 'Escolha se pede CEP, complemento, ponto de referência, tipo de evento, pagamento e observações, e se cada um é obrigatório. Dá para criar uma pergunta sua.', href: '/link', termos: 'campos dados cliente formulario cep endereco referencia complemento pergunta obrigatorio personalizar' },
  { titulo: 'Mudar o final do meu link', caminho: 'Mais › Meu link de reservas › Personalizar', passos: 'Troque o final do link pelo nome da sua locadora.', href: '/link', termos: 'personalizar endereco nome link final slug' },
  { titulo: 'Editar as mensagens prontas', caminho: 'Mais › Mensagens prontas', passos: 'Edite os textos ou crie novos. Os campos como nome e data são preenchidos sozinhos.', href: '/mensagens', termos: 'mensagem pronta whatsapp texto modelo editar' },
  { titulo: 'Marcar sinal ou pagamento', caminho: 'Reservas › abra a reserva › Sinal pago / Pago total', passos: 'Ligue a opção quando o cliente pagar. O valor que falta aparece na reserva.', href: '/reservas', termos: 'sinal pago pagamento restante falta receber pix' },
  { titulo: 'Mandar o contrato para o cliente assinar', caminho: 'Reservas › abra a reserva › Página do cliente', passos: 'Toque em Mandar no WhatsApp. O cliente abre a página, confere a festa, paga o sinal no Pix e assina com o dedo. Quando ele assinar, aparece na reserva.', href: '/reservas', termos: 'assinar assinatura digital contrato cliente pagina link' },
  { titulo: 'Receber o sinal no Pix com QR Code', caminho: 'Mais › Ajustes › Pagamento', passos: 'Cadastre a chave Pix e o tipo dela. A página do cliente passa a mostrar o QR Code e o copia e cola com o valor certo. O dinheiro cai direto na sua conta. Depois marque “Sinal pago” na reserva.', href: '/ajustes', termos: 'qr code copia cola pix sinal receber' },
  { titulo: 'Cobrar taxa de entrega', caminho: 'Mais › Ajustes › Entrega', passos: 'Cadastre as regiões e o valor de cada uma. O cliente escolhe a região dele no link e a taxa entra no total. Você também pode dar entrega grátis a partir de um valor.', href: '/ajustes', termos: 'frete taxa entrega bairro cidade regiao gratis' },
  { titulo: 'Ver quanto entrou e quanto sobrou no mês', caminho: 'Mais › Dinheiro', passos: 'Veja o recebido, o que falta receber, quem está devendo e os brinquedos que mais rendem. Nos planos Completo e Vitalício você anota os gastos e vê quanto sobrou.', href: '/dinheiro', termos: 'dinheiro financeiro lucro gasto despesa relatorio faturamento recebido' },
  { titulo: 'Dar um recibo', caminho: 'Reservas › abra a reserva › Recibo', passos: 'O botão aparece quando você marca o sinal ou o total como pago. O cliente também vê o recibo na página dele.', href: '/reservas', termos: 'recibo comprovante pagamento' },
  { titulo: 'Instalar o BRINCAZ no celular', caminho: 'Mais › Instalar no celular', passos: 'Siga o passo a passo do seu aparelho. O ícone aparece na tela inicial, como um aplicativo.', href: '/instalar', termos: 'aplicativo app instalar icone baixar celular' },
  { titulo: 'Imprimir o contrato', caminho: 'Reservas › abra a reserva › Contrato', passos: 'O contrato sai com os dados da festa e a assinatura do cliente, se ele já assinou. Imprima ou salve em PDF.', href: '/reservas', termos: 'contrato termo imprimir pdf assinatura' },
  { titulo: 'Chave Pix, desconto e sinal', caminho: 'Mais › Ajustes › Pagamento', passos: 'Cadastre a chave Pix, o desconto para quem paga no Pix e o sinal padrão.', href: '/ajustes', termos: 'pix chave desconto sinal porcentagem pagamento' },
  { titulo: 'Horários de festa e intervalo', caminho: 'Mais › Ajustes › Horários', passos: 'Ajuste as faixas (manhã, tarde, noite) e o tempo entre uma festa e outra.', href: '/ajustes', termos: 'horario faixa manha tarde noite intervalo montagem' },
  { titulo: 'Texto do contrato', caminho: 'Mais › Ajustes › Contrato', passos: 'Escreva as regras da sua locadora. Elas entram em todo contrato.', href: '/ajustes', termos: 'regras clausula contrato texto' },
  { titulo: 'Cadastrar minha equipe', caminho: 'Mais › Equipe › Adicionar', passos: 'Coloque o nome, o WhatsApp e a função de quem monta e entrega. Disponível nos planos Completo e Vitalício.', href: '/equipe', termos: 'equipe funcionario funcionarios montador motorista ajudante cadastrar pessoa' },
  { titulo: 'Escalar quem vai em cada festa', caminho: 'Reservas › abra a reserva › Quem vai', passos: 'Ligue as pessoas que vão na festa. O BRINCAZ avisa se alguém está de folga ou já está em outra festa no mesmo horário.', href: '/reservas', termos: 'escala escalar quem vai funcionario disponivel livre ocupado conflito horario' },
  { titulo: 'Dar folga e mandar a escala', caminho: 'Mais › Equipe › escolha o dia', passos: 'Toque em Dar folga para tirar a pessoa do dia. Em Mandar escala, a lista de festas dela vai pronta para o WhatsApp, com endereço e link do mapa.', href: '/equipe', termos: 'folga escala whatsapp mandar enviar funcionario dia' },
  { titulo: 'Abrir o endereço no mapa', caminho: 'Reserva, Hoje ou Clientes › Abrir no mapa', passos: 'Toque no endereço da festa para abrir no Google Maps e chegar certo.', href: '/hoje', termos: 'mapa endereco gps waze google maps chegar rota local' },
  { titulo: 'Ver histórico de um cliente', caminho: 'Mais › Clientes', passos: 'Abra o cliente para ver as festas dele e fazer uma nova reserva.', href: '/clientes', termos: 'cliente historico contato telefone' },
  { titulo: 'Assinar, ver meu plano ou cancelar', caminho: 'Mais › Planos', passos: 'Veja quanto já usou do Grátis, assine o Essencial, o Completo ou o Vitalício, troque de plano ou cancele.', href: '/planos', termos: 'plano assinar assinatura pagar pagamento cancelar mensal essencial completo vitalicio limite gratis' },
  { titulo: 'Trocar senha ou sair', caminho: 'Mais › Ajustes › Conta', passos: 'Troque a senha, saia de todos os aparelhos ou exclua a conta.', href: '/ajustes', termos: 'senha trocar sair conta excluir' },
];

export const PERGUNTAS: Pergunta[] = [
  { p: 'Preciso instalar alguma coisa?', r: 'Não. O BRINCAZ funciona no navegador do celular ou do computador. No celular dá para instalar e abrir pelo ícone, como um aplicativo.', publica: true },
  { p: 'Meus clientes precisam baixar app?', r: 'Não. Eles abrem o seu link, escolhem a data e os brinquedos e mandam o pedido. Você confirma pelo painel.', publica: true },
  { p: 'Como o cliente assina o contrato?', r: 'Você manda a página da reserva pelo WhatsApp. O cliente confere a festa e assina com o dedo na tela, sem baixar nada. Fica guardado o nome, a data, a hora e o texto que ele aceitou. Se a reserva mudar, a página pede uma assinatura nova.', publica: true },
  { p: 'O BRINCAZ fica com alguma parte do Pix?', r: 'Não. O QR Code usa a sua chave: o dinheiro vai do cliente direto para a sua conta, sem taxa do BRINCAZ. Você confere no banco e marca como pago.', publica: true },
  { p: 'Dá para cobrar a entrega?', r: 'Sim. Você cadastra as regiões com o valor de cada uma e o cliente escolhe a dele no link. Também dá para oferecer entrega grátis a partir de um valor.', publica: true },
  { p: 'Meus funcionários precisam de conta?', r: 'Não. Só você usa o painel. Você cadastra a equipe, escala cada pessoa nas festas e manda a escala do dia pelo WhatsApp. A Equipe faz parte dos planos Completo e Vitalício.', publica: true },
  { p: 'Dá para alugar o mesmo brinquedo duas vezes no mesmo dia?', r: 'Dá, desde que os horários não se cruzem. Você também pode definir um intervalo para montagem e desmontagem entre uma festa e outra.', publica: true },
  { p: 'E se eu tiver dois pula-pulas iguais?', r: 'Informe a quantidade no cadastro do brinquedo. O sistema só trava quando todos estiverem alugados naquele horário.', publica: true },
  { p: 'O pedido do link já é reserva confirmada?', r: 'Chega como pré-reserva e já segura o brinquedo. Você confere, combina o sinal e confirma com um toque.', publica: true },
  { p: 'Consigo usar no computador e no celular ao mesmo tempo?', r: 'Sim. Entre com o mesmo e-mail e senha. As reservas são as mesmas nos dois.', publica: true },
  { p: 'Meus dados ficam seguros?', r: 'Cada locadora só enxerga os próprios dados, e essa separação é feita no banco de dados. Os preços e a agenda do link são conferidos no servidor.', publica: true },
  { p: 'Quanto custa?', r: 'O Grátis é para sempre, com até 4 brinquedos e 10 reservas por mês. O Essencial custa R$ 29,90 por mês, com até 12 brinquedos e reservas sem limite. O Completo custa R$ 59,90 por mês, sem limite, com equipe e gastos. O Vitalício custa R$ 497 pagos uma vez só.', publica: true },
  { p: 'O que acontece quando chego no limite do Grátis?', r: 'Nada é apagado. Seu link continua mostrando os brinquedos, e os novos pedidos chegam direto pelo seu WhatsApp até o mês virar ou você assinar.', publica: true },
  { p: 'Posso cancelar quando quiser?', r: 'Sim. A assinatura é cancelada em Mais › Planos › Gerenciar ou cancelar assinatura, e você usa até o fim do mês pago. Em até 7 dias depois de pagar, você pode pedir 100% do valor de volta.', publica: true },
  { p: 'Dá para deixar o link com a cara da minha locadora?', r: 'Sim. Em Mais › Meu link de reservas › Aparência do link você coloca sua logo, escolhe as cores, o formato e o texto dos botões e seu Instagram. A logo também aparece quando o link é compartilhado no WhatsApp.', publica: true },
  { p: 'Mudei a logo, mas o WhatsApp mostra a antiga.', r: 'O WhatsApp guarda a prévia do link por um tempo. Em conversas novas ela atualiza sozinha; pode levar algumas horas.' },
  { p: 'Como coloco o link na bio do Instagram?', r: 'Copie o link em Mais › Meu link de reservas. No Instagram, vá em Editar perfil › Links › Adicionar link externo e cole.' },
  { p: 'O cliente mandou um pedido errado. E agora?', r: 'Abra o pedido e toque em Editar para corrigir, ou em Recusar para liberar o brinquedo.' },
  { p: 'Cancelei uma festa. O brinquedo volta a ficar livre?', r: 'Sim. Ao cancelar a reserva, a data é liberada na hora na agenda e no link.' },
  { p: 'Como sei quanto o cliente ainda deve?', r: 'Na reserva aparece o total, o sinal e quanto falta. Marque "Sinal pago" ou "Pago total" quando receber.' },
  { p: 'Esqueci minha senha.', r: 'Na tela de entrar, toque em "Esqueci a senha" e siga o link que chega no seu e-mail.' },
];

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Busca simples: todas as palavras digitadas precisam aparecer no texto do item. */
export function buscar<T>(lista: T[], texto: (t: T) => string, q: string): T[] {
  const ps = sem(q).split(/\s+/).filter((p) => p.length > 1);
  if (!ps.length) return lista;
  return lista.filter((i) => { const t = sem(texto(i)); return ps.every((p) => t.includes(p)); });
}
