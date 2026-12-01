import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initScramjetProxy} from './utils/scramjet';

void initScramjetProxy().catch(() => {
  // Retried automatically when opening a proxied tab
});

createRoot(document.getElementById('root')!).render(<App />);
