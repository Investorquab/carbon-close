import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import App from './App';
import './styles.css';

view.theme?.enable?.().catch(() => undefined);
createRoot(document.getElementById('root')!).render(<App />);
