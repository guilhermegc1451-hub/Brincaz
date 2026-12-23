import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { ouvirInstalacao } from './lib/instalar';
import { Avisos } from './components/UI';

ouvirInstalacao();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Avisos>
      <App />
    </Avisos>
  </StrictMode>,
);
