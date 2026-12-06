import { createRoot } from 'react-dom/client';
import { Arcade } from './Arcade';
import type { Config } from './api';
import { errorText } from './player';
import './style.css';

const root = createRoot(document.getElementById('root')!);
fetch('/config.json')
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
