import { message, readMessage } from '../shared/protocol.mjs';
import { retryNetwork, type Api, type Edition, type Reservation, type Score, type Stats, type Trace } from './api.ts';

type Status = 'Loading' | 'Reserving attempt' | 'Playing' | 'Submitting score' | 'Submission failed' | 'Closing';
type Callbacks = {
  status: (status: Status) => void;
  stats: (editionId: string, stats: Pick<Stats, 'remaining'> | Stats) => void;
  score: (score: number) => void;
  closed: (error?: string) => void;
};
type Options = { host: HTMLElement; cdnOrigin: string; edition: Edition; playerId: string;
  api: Api; trace: Trace; callbacks: Callbacks };

export function launchPlayer({ host, cdnOrigin, edition, playerId, api, trace, callbacks }: Options) {
  const { release } = edition;
  const url = new URL(release.playerUrl);
  if (url.origin !== cdnOrigin || url.origin === location.origin) throw new Error('Invalid player origin.');
  const channel = crypto.randomUUID();
  url.hash = channel;
  const iframe = document.createElement('iframe');
  iframe.title = release.title + ' game';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  iframe.referrerPolicy = 'no-referrer';
  let phase = 'waiting';
  let reservation: Promise<Reservation> | undefined;
  let result: Score | undefined;
  let disposeTimer: number | undefined;
  let closeError: string | undefined;
  let exitAfterSubmit = false;
  const loadTimer = window.setTimeout(() => void close('The game did not finish loading.'), 15_000);

  function send(type: string, payload?: unknown) {
    trace(`Shell → ${type}`);
    iframe.contentWindow?.postMessage(message(channel, type, payload), cdnOrigin);
  }

  function remove() {
    window.clearTimeout(disposeTimer);
    window.removeEventListener('message', receive);
    iframe.remove();
    phase = 'closed';
    callbacks.closed(closeError);
  }

  async function close(error?: string, abort = false) {
    if (phase === 'closing' || phase === 'closed') return;
    phase = 'closing';
    callbacks.status('Closing');
    window.clearTimeout(loadTimer);
    closeError = error;
    if (abort && reservation) {
      try {
        const { attemptId } = await reservation;
        const stats = await retryNetwork(() => api<Stats>(`/api/attempts/${attemptId}/abort`, { playerId }));
        callbacks.stats(edition.id, stats);
      } catch (error) {
        closeError ??= `Could not confirm exit with the API. ${errorText(error)}`;
      }
    }
    disposeTimer = window.setTimeout(remove, 350);
    send('DISPOSE');
  }

  async function start() {
    window.clearTimeout(loadTimer);
    phase = 'reserving';
    callbacks.status('Reserving attempt');
    reservation = retryNetwork(() => api<Reservation>('/api/attempts', { editionId: edition.id, playerId, requestId: channel }));
    try {
      const { remaining } = await reservation;
      callbacks.stats(edition.id, { remaining });
    } catch (error) {
      await close(errorText(error));
      return;
    }
    if (phase !== 'reserving') return;
    phase = 'playing';
    callbacks.status('Playing');
    send('START');
  }

  async function submit() {
    if (!result || !reservation || !['playing', 'retry'].includes(phase)) return;
    const score = result;
    phase = 'submitting';
    callbacks.status('Submitting score');
    try {
      const { attemptId } = await reservation;
      const stats = await retryNetwork(() => api<Stats>(`/api/attempts/${attemptId}/complete`, { playerId, ...score }));
      callbacks.stats(edition.id, stats);
    } catch (error) {
      phase = 'retry';
      const failure = `Score submission failed. ${errorText(error)}`;
      trace(failure);
      if (exitAfterSubmit) await close(failure, true);
      else callbacks.status('Submission failed');
      return;
    }
    callbacks.score(score.score);
    await close();
  }

  function exit() {
    if (phase === 'submitting') exitAfterSubmit = true;
    else void close(undefined, !!reservation);
  }

  function receive(event: MessageEvent) {
    const data = readMessage(event, iframe.contentWindow, cdnOrigin, channel);
    if (!data) return;
    const { type, payload } = data;
    let detail = '';
    if (type === 'LOADED') detail = ` · ${payload.asset} · ${payload.transfer ?? '?'} B transferred / ${payload.encoded ?? '?'} B encoded`;
    if (type === 'DOWNLOAD') detail = ` · ${payload.asset} · ${new URL(payload.url).pathname}`;
    if (type === 'SURFACE') detail = ` · ${payload.cssWidth}×${payload.cssHeight} CSS px · ${payload.pixelWidth}×${payload.pixelHeight} backing px · DPR ${payload.dpr}${payload.capped ? ' (capped)' : ''}`;
    if (type === 'COMPLETE') detail = ` · ${payload.score} pts`;
    if (type === 'ERROR') detail = ` · ${payload}`;
    trace(`Player → ${type}${detail}`);

    if (type === 'PLAYER_READY' && phase === 'waiting') {
      phase = 'loading';
      const editionWindow = { id: edition.id, opensAt: edition.opensAt, closesAt: edition.closesAt };
      send('INIT', { release, edition: editionWindow });
    }
    if (type === 'READY' && phase === 'loading') void start();
    if (type === 'EXIT_REQUESTED') exit();
    if (type === 'COMPLETE' && phase === 'playing') {
      result = payload;
      void submit();
    }
    if (type === 'ERROR' && ['waiting', 'loading', 'reserving', 'playing'].includes(phase)) {
      void close(payload, !!reservation);
    }
    if (type === 'DISPOSED' && phase === 'closing' && disposeTimer !== undefined) remove();
  }

  window.addEventListener('message', receive);
  iframe.src = url.href;
  host.replaceChildren(iframe);
  callbacks.status('Loading');
  return { exit, retry: submit };
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
