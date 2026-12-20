import { Simbolo } from './Marca';

// Tela de carregamento: o símbolo com a bola quicando.
export function Splash({ saindo, texto = 'Carregando' }: { saindo?: boolean; texto?: string }) {
  return (
    <div className={`splash${saindo ? ' saindo' : ''}`} role="status" aria-label="Carregando o BRINCAZ">
      <Simbolo branco quicando className="sym" />
      <div className="sombra" aria-hidden="true" />
      <div className="lt">{texto}</div>
    </div>
  );
}
