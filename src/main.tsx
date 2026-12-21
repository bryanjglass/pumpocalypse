import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/bangers';
import './styles.css';
import { App } from './app/App';

registerSW({ immediate: true });
createRoot(document.getElementById('root')!).render(<App />);
