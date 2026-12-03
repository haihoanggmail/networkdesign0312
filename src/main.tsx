import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { tryReloadOnceForStaleChunk } from './utils/chunkRecovery';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', event => {
    const reloaded = tryReloadOnceForStaleChunk();
    if (reloaded) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
