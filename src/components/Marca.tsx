// Símbolo do BRINCAZ: o B de blocos (a agenda) e a bola tangerina que acabou de quicar (a festa).
export function Simbolo({ branco, quicando, className }: { branco?: boolean; quicando?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" role="img" aria-label="BRINCAZ">
      <path fill={branco ? '#FFFFFF' : '#16224A'} d="M83.66 52.44L106.77 52.44L106.77 136.3L143.34 136.3C165.67 136.3 183.77 154.4 183.77 176.73L183.77 177.57C183.77 199.9 165.67 218 143.34 218L83.66 218C77.28 218 72.11 212.83 72.11 206.45L72.11 63.99C72.11 57.61 77.28 52.44 83.66 52.44ZM115.43 163.25C110.64 163.25 106.77 167.13 106.77 171.91L106.77 182.39C106.77 187.17 110.64 191.05 115.43 191.05L137.57 191.05C145.57 191.05 152.14 184.95 152.9 177.15C152.94 177.64 152.97 178.14 152.97 178.65L152.97 175.65C152.97 176.15 152.94 176.65 152.9 177.15C152.14 169.35 145.57 163.25 137.57 163.25Z" />
      <path className={quicando ? 'ball' : undefined} fill="#FF6A2B" d="M183.89 71.27C183.89 89.64 168.99 104.53 150.62 104.53C132.25 104.53 117.35 89.64 117.35 71.27C117.35 52.89 132.25 38 150.62 38C168.99 38 183.89 52.89 183.89 71.27Z" />
    </svg>
  );
}

export function Logo({ branco, altura = 34 }: { branco?: boolean; altura?: number }) {
  return <img className="logo-img" src={branco ? '/logo-branca.svg' : '/logo.svg'} alt="BRINCAZ" height={altura} width={Math.round(altura * 3.11)} style={{ height: altura }} />;
}
