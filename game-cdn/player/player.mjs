import { message, readMessage } from '/shared/protocol.mjs';
import { shellOrigin } from './config.mjs';
import { createSurface } from './surface.mjs';

const channel = location.hash.slice(1);
const finish = document.querySelector('#finish');
const status = document.querySelector('#game-status');
const stage = document.querySelector('#stage');
const send = (type, payload) => parent.postMessage(message(channel, type, payload), shellOrigin);
let state = 'waiting';
let game;
let scene;
let cancelEngine;
let surface;

function fail(error) {
  if (state === 'disposed') return;
  dispose();
  send('ERROR', String(error?.message ?? error).slice(0, 240));
}

function onError(event) {
  if (state !== 'waiting') fail(event.error ?? event.message ?? 'The game raised an error.');
}

function dispose(onDisposed) {
  if (state === 'disposed') {
    onDisposed?.();
    return;
  }
  state = 'disposed';
  cancelEngine?.();
  surface?.stop();
  removeEventListener('error', onError);
  finish.disabled = true;
  if (game?.isBooted) {
    if (onDisposed) game.events.once('destroy', () => queueMicrotask(onDisposed));
    game.destroy(true);
  } else {
    onDisposed?.();
  }
  game = undefined;
  scene = undefined;
}

function download(asset, url) {
  send('DOWNLOAD', { asset, url });
}

function loaded(asset, url) {
  const entry = performance.getEntriesByName(url, 'resource').at(-1);
  send('LOADED', { asset, transfer: entry?.transferSize ?? null, encoded: entry?.encodedBodySize ?? null });
}

function loadEngine(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    cancelEngine = () => {
      script.remove();
      reject(new Error('Player disposed.'));
    };
    script.onload = resolve;
    script.onerror = () => reject(new Error('Phaser download failed.'));
    script.src = url;
    document.head.append(script);
  }).finally(() => { cancelEngine = undefined; });
}

async function init(release) {
  state = 'loading';
  try {
    for (const url of [release.playerUrl, release.engineUrl, release.entryUrl]) {
      if (new URL(url).origin !== location.origin) throw new Error('Release URL does not match the game origin.');
    }
    download('engine', release.engineUrl);
    await loadEngine(release.engineUrl);
    if (state === 'disposed') return;
    loaded('engine', release.engineUrl);
    const Phaser = globalThis.Phaser;
    if (Phaser?.VERSION !== release.engineVersion) throw new Error('Unexpected Phaser version.');

    const helperUrl = release.runtimeVersion ? new URL(`/runtimes/ruckus/${release.runtimeVersion}/hello-scene.mjs`, location.origin).href : null;
    download('scene', release.entryUrl);
    if (helperUrl) download('helper', helperUrl);
    const module = await import(release.entryUrl);
    if (state === 'disposed') return;
    loaded('scene', release.entryUrl);
    if (helperUrl) loaded('helper', helperUrl);
    if (module.releaseId !== release.releaseId || typeof module.createScene !== 'function') {
      throw new Error('Scene does not match the pinned release.');
    }

    let readyRequested = false;
    let rendered = false;
    function publishReady() {
      if (state !== 'loading' || !readyRequested || !rendered) return;
      state = 'ready';
      status.value = 'Ready to start';
      send('READY');
    }

    const bridge = Object.freeze({
      ready() {
        readyRequested = true;
        publishReady();
      },
      status(text) { status.value = text; },
      hit(count) { status.value = `${count} / ${release.rules.maxHits} hits`; },
      requestExit() { send('EXIT_REQUESTED'); },
      complete(score, evidence) {
        if (state !== 'playing') return;
        state = 'finished';
        finish.disabled = true;
        send('COMPLETE', { score, evidence });
      }
    });
    scene = module.createScene(Phaser, bridge, release.rules);
    finish.hidden = typeof scene.finishRun !== 'function';
    surface = createSurface({ Phaser, stage, scene, onFrame: info => {
      rendered = true;
      send('SURFACE', info);
      publishReady();
    } });
    const { canvas, width, height, scale, attach } = surface;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', `${release.title} play area`);
    game = new Phaser.Game({
      type: Phaser.CANVAS, canvas, parent: stage, width, height, scene, scale,
      audio: { noAudio: true }, callbacks: { postBoot: attach }
    });
  } catch (error) {
    fail(error);
  }
}

addEventListener('error', onError);
addEventListener('message', event => {
  const data = readMessage(event, parent, shellOrigin, channel);
  if (!data) return;
  if (data.type === 'INIT' && state === 'waiting') void init(data.payload.release);
  if (data.type === 'START' && state === 'ready') {
    state = 'playing';
    finish.disabled = finish.hidden;
    scene.startRun();
  }
  if (data.type === 'DISPOSE') dispose(() => send('DISPOSED'));
});
addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.repeat && state !== 'disposed') {
    event.preventDefault();
    send('EXIT_REQUESTED');
  }
});
finish.addEventListener('click', () => scene?.finishRun?.());
addEventListener('pagehide', () => dispose());
if (parent !== window && /^[a-f0-9-]{36}$/.test(channel)) send('PLAYER_READY');
