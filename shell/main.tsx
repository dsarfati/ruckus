import { createRoot } from 'react-dom/client';
import { Arcade } from './Arcade';
import type { Config } from './api';
import { errorText } from './player';
import './style.css';

const root = createRoot(document.getElementById('root')!);
const native = !!(window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if (native) {
  root.render(<main className="native-preview">
    <h1>Ruckus Arcade</h1>
    <p>iOS shell preview</p>
    <p>The native game player is still in development. Games and scores are not available in this build.</p>
  </main>);
} else fetch('/config.json')
  .then(response => {
    if (!response.ok) throw new Error('Could not load lab configuration.');
    return response.json() as Promise<Config>;
  })
  .then(config => root.render(<Arcade config={config} />))
  .catch(error => root.render(<main>
    <h1>Ruckus Arcade</h1>
    <p role="alert">Could not load the shell configuration. {errorText(error)}</p>
    <button onClick={() => location.reload()}>Reload</button>
  </main>));
