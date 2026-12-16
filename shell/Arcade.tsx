import { useCallback, useEffect, useRef, useState } from 'react';
import { client, type ArchiveEdition, type Config, type Edition, type Release, type Stats, type Today } from './api';
import { errorText, launchPlayer } from './player';
import { createTrace } from './trace';

const points = new Intl.NumberFormat('en-US');
const calendarDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
const pacific = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Los_Angeles' });

function guestId() {
  const existing = localStorage.getItem('ruckus.guest');
  if (existing) return existing;
  const id = 'guest-' + crypto.randomUUID().slice(0, 8);
  localStorage.setItem('ruckus.guest', id);
  return id;
}
const playerId = guestId();
const playRoute = '#/play';

function arcadeUrl() {
  return location.pathname + location.search;
}

export function Arcade({ config }: { config: Config }) {
  const [releases, setReleases] = useState<Release[]>([]);
  const [today, setToday] = useState<Today>();
  const [archive, setArchive] = useState<ArchiveEdition[]>([]);
  const [selection, setSelection] = useState('');
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const [playing, setPlaying] = useState<Release>();
  const [lastResult, setLastResult] = useState('');
  const [error, setError] = useState('');
  const slot = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const launchButton = useRef<HTMLElement>(null);
  const session = useRef<ReturnType<typeof launchPlayer> | null>(null);
  const [trace] = useState(() => createTrace(config.logEvents));
  const showLab = config.allowSelection && new URLSearchParams(location.search).get('lab') === '1';

  const load = useCallback(async () => {
    const api = client(config, trace);
    const [catalog, active, archived] = await Promise.all([
      showLab ? api<Release[]>('/api/catalog') : Promise.resolve([]), api<Today>(`/api/today?playerId=${playerId}`), api<ArchiveEdition[]>(`/api/archive?playerId=${playerId}`)
    ]);
    setReleases(catalog);
    setToday(active);
    setArchive(archived);
  }, [config, showLab, trace]);

  useEffect(() => {
    setPending(true);
    void load().catch(error => setError(errorText(error))).finally(() => setPending(false));
  }, [load]);

  useEffect(() => {
    // Reloading or revisiting a play URL never starts a new ranked attempt.
    if (location.hash === playRoute && !session.current) history.replaceState(null, '', arcadeUrl());
    function onBack() {
      if (location.hash !== playRoute) session.current?.exit();
      else if (!session.current) history.replaceState(null, '', arcadeUrl());
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && session.current) {
        event.preventDefault();
        session.current.exit();
      }
    }
    window.addEventListener('popstate', onBack);
    window.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('popstate', onBack);
      window.removeEventListener('keydown', onEscape);
    };
  }, []);

  useEffect(() => {
    if (playing) backButton.current?.focus();
    else if (launchButton.current?.matches(':enabled')) launchButton.current.focus();
    else if (launchButton.current) {
      (document.getElementById('daily-results-title') ?? document.getElementById('today-title'))?.focus();
    }
  }, [playing]);

  async function selectEdition(failDownload = false) {
    setPending(true);
    setError('');
    try {
      await client(config, trace)('/api/dev/select', { releaseId: selection, failDownload });
      setLastResult('');
      await load();
    } catch (error) {
      setError(errorText(error));
    } finally {
      setPending(false);
    }
  }

  function updateStats(editionId: string, stats: Pick<Stats, 'remaining'> | Stats) {
    setToday(active => {
      if (active?.edition.id !== editionId) return active;
      if ('leaderboard' in stats) {
        return { ...active, remaining: stats.remaining, best: stats.best, attempts: stats.attempts, leaderboard: stats.leaderboard };
      }
      return { ...active, remaining: stats.remaining };
    });
  }

  async function play(edition: Edition) {
    if (!slot.current || session.current || pending) return;
    setPending(true);
    setError('');
    setLastResult('');
    launchButton.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try {
      const active = await client(config, trace)<Today>(`/api/today?playerId=${playerId}`);
      setToday(active);
      if (active.edition.id !== edition.id || active.edition.release.releaseId !== edition.release.releaseId ||
          active.edition.release.entryUrl !== edition.release.entryUrl) {
        setError('Today’s game changed. Please review the new challenge before playing.');
        return;
      }
      if (!active.remaining || !slot.current) return;
      edition = active.edition;
      session.current = launchPlayer({
        host: slot.current, cdnOrigin: config.cdnOrigin, edition, playerId, api: client(config, trace), trace,
        callbacks: {
          status: setStatus,
          stats: updateStats,
          score: score => setLastResult(`Ranked score accepted · ${points.format(score)} pts`),
          closed: error => {
            session.current = null;
            setStatus('');
            setPlaying(undefined);
            if (location.hash === playRoute && history.state?.ruckusPlay) history.back();
            if (error) {
              setError(error);
              void load().catch(loadError => trace(errorText(loadError)));
            }
          }
        }
      });
      history.pushState({ ruckusPlay: true }, '', arcadeUrl() + playRoute);
      setPlaying(edition.release);
    } catch (error) {
      session.current?.exit();
      setError(errorText(error));
    } finally {
      setPending(false);
    }
  }

  const edition = today?.edition;
  const busy = !!status || pending;
  const done = today?.remaining === 0;
  const attemptResults = today?.attempts ?? [];
  const bestAttempt = today?.best != null ? attemptResults.findIndex(attempt => attempt.score === today.best) : -1;
  return (
    <>
      <main hidden={!!playing}>
        <header className="masthead"><div className="brand"><span className="brand-mark" aria-hidden="true">✳</span><span>ruckus<span className="brand-dot">.</span><small>THE DAILY PLAY CLUB</small></span></div><div className="header-note">✦ &nbsp; A little play goes a long way.</div></header><div className="welcome"><div><p className="eyebrow">YOUR DAILY DOSE OF FUN ✳</p><h1>Come on in &amp; <em>play.</em></h1><p>A little challenge, a little joy, and a fresh reason to come back tomorrow.</p></div><div className="welcome-stamp" aria-hidden="true"><span>GOOD TIMES</span><b>☺</b><span>LIVE HERE</span></div></div>
        <div className="columns">
          <div className="stack">
            <section className={done ? "panel today today-complete" : "panel today"} aria-labelledby="today-title">
              <p className="eyebrow">Daily challenge</p>
              {edition?.release.art && <span className="today-mark" aria-hidden="true">{edition.release.art.mark}</span>}
              <h2 id="today-title" tabIndex={-1}>{edition?.release.title ?? (pending ? 'Loading…' : 'Unavailable')}</h2>
              {edition && <p className="reset">Resets {pacific.format(edition.closesAt)} Pacific</p>}
              {done ? (
                <section className="daily-results" aria-labelledby="daily-results-title">
                  <p className="eyebrow">All 3 attempts used</p>
                  <h3 id="daily-results-title" tabIndex={-1}>{today.best === null ? 'Daily challenge complete' : 'Great job!'}</h3>
                  <ol className="attempt-scores" aria-label="Today’s attempt results">
                    {attemptResults.map((attempt, index) => (
                      <li className={index === bestAttempt ? 'attempt-best' : undefined} key={index}>
                        <span>Attempt {index + 1}</span>
                        <strong>{attempt.score !== null ? `${points.format(attempt.score)} pts`
                          : attempt.status === 'aborted' ? 'Exited' : 'Unfinished'}</strong>
                        {index === bestAttempt && <span className="best-label">Best score</span>}
                      </li>
                    ))}
                  </ol>
                </section>
              ) : (
                <>
                  {today && <div className="stats">
                    <span><strong>{3 - today.remaining} of 3</strong> attempts used</span>
                    <span><strong>{today.best === null ? '—' : points.format(today.best)}</strong> best score</span>
                  </div>}
                  <button className="primary" disabled={busy || !today?.remaining}
                    onClick={() => edition && void play(edition)}>
                    Let’s play <span aria-hidden="true">↗</span>
                  </button>
                  {lastResult && <p className="result" role="status">{lastResult}</p>}
                </>
              )}
              {error && <p className="error" role="alert">{error}</p>}
            </section>
            <section className="panel history" aria-labelledby="history-title">
              <div className="history-heading"><div><p className="eyebrow">A LITTLE LOOK BACK</p><h2 id="history-title">Your play calendar</h2><p className="section-copy">Every day brings something different. Here’s where you’ve been.</p></div><span className="history-spark" aria-hidden="true">✳</span></div>
              <div className="history-legend"><span><i className="legend-played" /> Played</span><span><i /> Missed</span></div>
              <div className="calendar" aria-label="Recent daily games">
                {[...archive].reverse().map(item => <div className={`calendar-day ${item.best !== null ? 'played' : 'missed'}`} key={item.id}>
                  <div className="calendar-date">{calendarDate.format(item.opensAt)}</div>
                  <div className={`game-art ${item.release.gameId}`} style={{ backgroundColor: item.release.art?.color }} aria-hidden="true">
                    <span>{item.release.art?.mark ?? '✳'}</span><b>●</b>
                  </div>
                  <strong>{item.release.title}</strong><small>{item.best !== null ? `${points.format(item.best)} pts` : 'Missed'}</small>
                </div>)}
              </div>
              {!archive.length && <p className="section-copy">Your recent games will appear here.</p>}
              <p className="history-note">New day, new chance to play <span aria-hidden="true">✦</span></p>
              {showLab && <div className="selection">
                <label htmlFor="release">Lab edition</label>
                <div className="row">
                  <select id="release" value={selection} disabled={busy} onChange={event => setSelection(event.target.value)}>
                    <option value="">Choose a release</option>
                    {releases.map(release => <option key={release.releaseId} value={release.releaseId}>{release.title} · v{release.releaseVersion}</option>)}
                  </select>
                  <button disabled={busy || !selection} onClick={() => void selectEdition()}>Set as today</button>
                  <button disabled={busy || !selection} onClick={() => void selectEdition(true)}>Test failed download</button>
                </div>
                {edition?.release.entryUrl.endsWith('/player/missing-scene.mjs') && <p className="section-copy">
                  Missing scene selected. Start a run to test the download error, then use Set as today to restore the release.
                </p>}
              </div>}
            </section>
          </div>
          <div>
            <section className="panel" aria-labelledby="leaderboard-title">
              <h2 id="leaderboard-title">Leaderboard</h2>
              {today?.leaderboard.length ? <ol className="board">
                {today.leaderboard.map(row => <li key={row.playerId}>
                  <span>{row.playerId === playerId ? 'You' : row.displayName}</span><strong>{points.format(row.score)} pts</strong>
                </li>)}
              </ol> : <p className="muted">No accepted scores for this edition.</p>}
            </section>
          </div>
        </div>
      </main>
      <section className="play-screen" hidden={!playing} aria-labelledby="play-title">
        <header className="play-nav">
          <button ref={backButton} className="back-button" disabled={status === 'Closing'}
            onClick={() => session.current?.exit()}>← Back to arcade</button>
          <h1 id="play-title">{playing?.title}</h1>
          <div className="play-actions">
            {status !== 'Playing' && <output>{status}</output>}
            {status === 'Submission failed' && <button onClick={() => void session.current?.retry()}>Retry score</button>}
          </div>
        </header>
        <div className="slot" ref={slot} />
      </section>
    </>
  );
}
