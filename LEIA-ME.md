# BRINCAZ — o jeito fácil de organizar sua locadora de brinquedos

App real (React + Vite + TypeScript) com banco e login no Supabase, publicado na Vercel.

## O que já está pronto
- Site de apresentação, tela de carregamento com a bola quicando, login, criar conta, esqueci a senha
- **Hoje:** entregas e retiradas do dia em ordem de horário, mapa, WhatsApp, quanto falta receber
- **Agenda:** calendário do mês e quais brinquedos estão ocupados em cada horário
- **Reservas:** pré-reservas, confirmadas, a receber, concluídas e canceladas; sinal, pago, entregue, retirado
- **Brinquedos** com foto (comprimida no celular antes de enviar), quantidade e modo manutenção
- **Combos**, **preços especiais** (fim de semana, datas) e **desconto no Pix**
- **Clientes** com histórico, **mensagens prontas** para o WhatsApp e **contrato** para imprimir/PDF
- **Link de reservas** para o cliente: `/l/<link-da-locadora>` — mostra só o que está livre na data e horário
- Ajustes: dados da locadora, Pix, sinal padrão, intervalo de montagem, faixas de horário, contrato, trocar senha, sair de todos os aparelhos, excluir conta
- Pode ser instalado na tela inicial do celular

## Segurança
- **RLS em todas as tabelas:** cada locadora só vê os próprios dados. Visitante sem login não lê nenhuma tabela.
- **Preço, desconto, total e agenda calculados no servidor** (`salvar_reserva`, `vitrine_reservar`): o navegador não consegue mandar preço falso nem reservar brinquedo ocupado.
- **Trava por locadora e dia:** dois pedidos ao mesmo tempo não pegam o mesmo brinquedo.
- **Chaves compostas:** uma locadora não usa brinquedo, combo ou cliente de outra.
- **Link público mostra só o necessário:** sem chave Pix, contrato, clientes ou endereços.
- **Anti-spam no link:** campo isca para robôs, até 3 pedidos por WhatsApp por dia e 20 por hora por locadora.
- **Plano controlado no servidor:** ninguém muda o próprio plano; conta bloqueada não recebe reservas.
- **Validação no banco:** nomes, telefones, valores, horários e links conferidos lá, não só na tela.
- **Login PKCE**, senha forte (8+ com letra e número), trava após 5 tentativas erradas, “não sou robô” opcional (Turnstile).
- **Fotos:** só JPG/PNG/WEBP até 3 MB, cada locadora só mexe na própria pasta.
- **Cabeçalhos de segurança** (vercel.json): CSP, HSTS, anti-iframe, nosniff, Referrer e Permissions Policy. Fontes servidas pelo próprio site.
- Funções internas no schema `privado`, fora da API pública.
- **55 testes automáticos de segurança:** `npm run test:seguranca`
- Só a chave pública do Supabase vai para o navegador. **Nunca** coloque a `service_role` na Vercel.

## Como colocar no ar
1. **Supabase** → projeto Brincaz → SQL Editor → rode os arquivos de `supabase/migrations/` em ordem (001, 002, 003).
2. **Supabase → Authentication:**
   - Sign In / Providers → Email: deixe "Confirm email" ligado.
   - Password: mínimo 8 caracteres, exigir letras e números.
   - URL Configuration: Site URL = endereço da Vercel; adicione `https://SEU-SITE/**` em Redirect URLs.
3. **Vercel** → importe o repositório → Environment Variables:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = chave anon/publishable
   - (opcional) `VITE_WHATSAPP_SUPORTE` = seu WhatsApp, só números
   - (opcional) `VITE_TURNSTILE_SITEKEY` = chave do Turnstile (e ative o captcha no Supabase)
4. Deploy.

## Planos
Ainda não definidos. O campo `plano` da tabela `lojas` aceita `gratis`, `ativo` e `bloqueado` e só pode ser mudado pelo Supabase (Table Editor), nunca pelo navegador.
