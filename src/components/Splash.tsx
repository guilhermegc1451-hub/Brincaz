// Tela de carregamento: a bola da logo quica em cima do "B" (igual à de index.html, que aparece antes do JavaScript).
// A bola é um elemento HTML (não parte do SVG) para a animação rodar na placa de vídeo, mesmo com a página ocupada carregando.
export function Splash({ saindo, texto = 'Carregando' }: { saindo?: boolean; texto?: string }) {
  return (
    <div className={`splash${saindo ? ' saindo' : ''}`} role="status" aria-label={`${texto} o BRINCAZ`}>
      <div className="splash-marca">
        <div className="sp-b"><svg viewBox="0 0 256 256" aria-hidden="true"><path fill="#FFFFFF" d="M83.66 52.44L106.77 52.44L106.77 136.3L143.34 136.3C165.67 136.3 183.77 154.4 183.77 176.73L183.77 177.57C183.77 199.9 165.67 218 143.34 218L83.66 218C77.28 218 72.11 212.83 72.11 206.45L72.11 63.99C72.11 57.61 77.28 52.44 83.66 52.44ZM115.43 163.25C110.64 163.25 106.77 167.13 106.77 171.91L106.77 182.39C106.77 187.17 110.64 191.05 115.43 191.05L137.57 191.05C145.57 191.05 152.14 184.95 152.9 177.15C152.94 177.64 152.97 178.14 152.97 178.65L152.97 175.65C152.97 176.15 152.94 176.65 152.9 177.15C152.14 169.35 145.57 163.25 137.57 163.25Z" /></svg></div>
        <span className="sp-bola" aria-hidden="true" />
      </div>
      <p className="splash-txt">{texto}<span aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></p>
    </div>
  );
}
