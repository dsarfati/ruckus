import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const apiOrigin = 'http://127.0.0.1:4174';
const cdnOrigin = 'http://127.0.0.1:4175';
type Release = {id: string; title: string; version: string; points: number; scene: string; phaser: string};
type Edition = {id: string; release: Release; remaining: number};
type Entry = {guest: string; score: number};
type Play = {channel: string; release: Release; editionId?: string; phase: string; failDownload: boolean; attemptId?: string; timer?: number};
type Completion = {score: number; evidence: {hits: number}};
const guest = localStorage.getItem('ruckus.guest') ?? crypto.randomUUID();
localStorage.setItem('ruckus.guest', guest);

async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(apiOrigin + path, body === undefined ? undefined : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error ?? 'Request failed');
  return payload;
}

const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);

function App() {
  const [archive, setArchive] = useState<Omit<Edition, "remaining">[]>([]);
  const [catalog, setCatalog] = useState<Release[]>([]);
  const [today, setToday] = useState<Edition>();
  const [board, setBoard] = useState<Entry[]>([]);
  const [active, setActive] = useState<Play>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [trace, setTrace] = useState<string[]>([]);
  const [manifest, setManifest] = useState<Release>();
  const [changing, setChanging] = useState(false);
  const [retry, setRetry] = useState<(() => Promise<void>)>();
  const [failDownload, setFailDownload] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useRef<Play | undefined>(undefined);

  async function refresh() {
    const edition = await api<Edition>('/api/today?guest=' + encodeURIComponent(guest));
    const [rows, history] = await Promise.all([
      api<Entry[]>('/api/leaderboard?editionId=' + encodeURIComponent(edition.id)),
      api<Omit<Edition, 'remaining'>[]>('/api/archive'),
    ]);
    setArchive(history);
    setToday(edition);
    setBoard(rows);
  }

  const log = (event: string) => setTrace(events => [...events, event]);
  function send(play: Play, type: string, data = {}) {
    log(type);
    frame.current?.contentWindow?.postMessage({version: 1, channel: play.channel, type, ...data}, cdnOrigin);
  }

  function retire(play: Play) {
    clearTimeout(play.timer);
    play.phase = 'disposing';
    send(play, 'DISPOSE');
    play.timer = window.setTimeout(() => remove(play), 500);
  }

  function remove(play: Play) {
    if (current.current !== play) return;
    clearTimeout(play.timer);
    current.current = undefined;
    setActive(undefined);
  }

  async function submit(play: Play, completion: Completion) {
    setError('');
    setRetry(undefined);
    try {
      const accepted = await api<{score: number}>('/api/attempts/' + play.attemptId + '/complete', {...completion, guest});
      log('SCORE_ACCEPTED');
      setStatus('Ranked score accepted: ' + accepted.score);
      if (current.current === play) retire(play);
      await refresh();
    } catch (err) {
      setError(errorText(err));
      if (current.current === play) setRetry(() => () => submit(play, completion));
    }
  }

  async function abort(play: Play) {
    play.phase = 'finishing';
    setRetry(undefined);
    setError('');
    try {
      if (play.attemptId) {
        await api('/api/attempts/' + play.attemptId + '/abort', {guest});
        log('ATTEMPT_ABORTED');
        setStatus('Ranked attempt exited. Slot used.');
      }
      retire(play);
      if (play.attemptId) await refresh();
    } catch (err) {
      setError(errorText(err));
      if (current.current === play) setRetry(() => () => abort(play));
    }
  }

  async function receive(event: MessageEvent) {
    const play = current.current;
    const message = event.data;
    if (!play || event.origin !== cdnOrigin || event.source !== frame.current?.contentWindow
      || !message || message.version !== 1 || message.channel !== play.channel || typeof message.type !== 'string') return;
    const expected: Record<string, string> = {opening: 'PLAYER_READY', initializing: 'DOWNLOAD', downloading: 'LOADED', loaded: 'READY', playing: 'COMPLETE', disposing: 'DISPOSED'};
    if (message.type === 'ERROR' && ['opening','initializing','downloading','loaded'].includes(play.phase)
        && typeof message.message === 'string' && message.message.length <= 300) {
      log('ERROR');
      setError(message.message);
      retire(play);
      return;
    }
    if (expected[play.phase] !== message.type) return;
    if (message.type === 'COMPLETE' && (!Number.isSafeInteger(message.score) || message.score < 0
        || !Number.isInteger(message.evidence?.hits) || message.evidence.hits < 0 || message.evidence.hits > 5
        || Object.keys(message.evidence).length !== 1)) return;
    log(message.type);
    switch (message.type) {
      case 'PLAYER_READY':
        play.phase = 'initializing';
        send(play, 'INIT', {manifest: play.release, failDownload: play.failDownload});
        break;
      case 'DOWNLOAD': play.phase = 'downloading'; break;
      case 'LOADED': play.phase = 'loaded'; break;
      case 'READY':
        clearTimeout(play.timer);
        play.phase = 'reserving';
        try {
          if (play.editionId) {
            const attempt = await api<{id: string}>('/api/attempts', {guest, editionId: play.editionId, key: play.channel});
            play.attemptId = attempt.id;
            log('ATTEMPT_RESERVED');
          }
          play.phase = 'playing';
          send(play, 'START');
          setStatus(play.editionId ? 'Ranked game in progress' : 'Practice in progress');
          if (play.editionId) void refresh().catch(err => setError(errorText(err)));
        } catch (err) {
          setError(errorText(err));
          retire(play);
        }
        break;
      case 'COMPLETE':
        play.phase = 'finishing';
        if (play.attemptId) await submit(play, {score: message.score, evidence: {hits: message.evidence.hits}});
        else {
          setStatus('Practice score: ' + message.score);
          retire(play);
        }
        break;
      case 'DISPOSED': remove(play); break;
    }
  }

  useEffect(() => {
    window.addEventListener('message', receive);
    void Promise.all([api<Release[]>('/api/catalog').then(setCatalog), refresh()])
      .catch(err => setError(errorText(err)));
    return () => window.removeEventListener('message', receive);
  }, []);

  function launch(release: Release, editionId?: string) {
    if (current.current) return;
    const play = {channel: crypto.randomUUID(), release, editionId, failDownload, phase: 'opening'} as Play;
    current.current = play;
    setTrace([]);
    setError('');
    setStatus('Loading ' + release.title);
    setManifest(release);
    setActive(play);
    play.timer = window.setTimeout(() => {
      log('LOAD_TIMEOUT');
      setError('Game did not become ready. Try again.');
      retire(play);
    }, 10000);
  }

  async function select(id: string) {
    setChanging(true);
    setError('');
    try {
      await api('/api/dev/select', {id});
      await refresh();
      setStatus('');
      setManifest(undefined);
    } catch (err) { setError(errorText(err)); }
    finally { setChanging(false); }
  }

  return <main>
    <header><p className="brand">RUCKUS</p><h1>Daily arcade</h1></header>
    <section>
      <h2>Today · {today?.release.title ?? 'Loading'}</h2>
      {today && <><p>{today.remaining} of 3 ranked attempts remaining</p>
        <button className="primary" disabled={!!active || changing || today.remaining === 0} onClick={() => launch(today.release, today.id)}>Play ranked</button></>}
      {active && <><button onClick={() => {
        if (!['reserving','finishing','disposing'].includes(active.phase)) void abort(active);
      }}>Exit game</button><iframe key={active.channel} ref={frame} title={active.release.title + ' game'}
        sandbox="allow-scripts allow-same-origin" src={cdnOrigin + '/?channel=' + active.channel} /></>}
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
      {retry && <button onClick={() => void retry()}>Retry request</button>}
    </section>
    <section><h2>Leaderboard</h2>{board.length ? <ol>{board.map(row => <li key={row.guest}>{row.guest === guest ? 'You' : 'Guest ' + row.guest.slice(0,8)} · {row.score}</li>)}</ol> : <p>No accepted scores yet.</p>}</section>
    <section><h2>Practice</h2>{catalog.map(release => <button key={release.id} disabled={!!active || changing} onClick={() => launch(release)}>{release.title}</button>)}
      {archive.length > 0 && <><h3>Past lab editions</h3><ul>{archive.map(edition => <li key={edition.id}>
        <button disabled={!!active || changing} onClick={() => launch(edition.release)}>{edition.release.title} · {edition.id}</button>
      </li>)}</ul></>}
    </section>
    <section><h2>Local lab controls</h2>
      <label>Change today’s game <select value={today?.release.id ?? ''} disabled={!!active || changing} onChange={event => void select(event.target.value)}>
        {!today && <option value="">Loading</option>}
        {catalog.map(release => <option key={release.id} value={release.id}>{release.title}</option>)}
      </select></label>
      <p><label><input type="checkbox" checked={failDownload} disabled={!!active} onChange={event => setFailDownload(event.target.checked)} /> Simulate scene download failure</label></p>
      <details open><summary>Event trace</summary><pre>{trace.join(' → ')}</pre></details>
      <details><summary>Release manifest</summary><pre>{JSON.stringify(manifest ?? today?.release, null, 2)}</pre></details>
    </section>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
