import { message, readMessage } from '/shared/protocol.mjs';
import { shellOrigin } from './config.mjs';

const channel = location.hash.slice(1);
const finish = document.querySelector('#finish');
const hitCount = document.querySelector('#hits');
const send = (type, payload) => parent.postMessage(message(channel, type, payload), shellOrigin);
let state = 'waiting';
let game;
let scene;
let cancelEngine;

function dispose(onDisposed) {
  if (state === 'disposed') {
    onDisposed?.();
    return;
  }
  state = 'disposed';
  cancelEngine?.();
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

    const helperUrl = new URL(`/runtimes/ruckus/${release.runtimeVersion}/hello-scene.mjs`, location.origin).href;
    download('scene', release.entryUrl);
    download('helper', helperUrl);
    const module = await import(release.entryUrl);
    if (state === 'disposed') return;
    loaded('scene', release.entryUrl);
    loaded('helper', helperUrl);
    if (module.releaseId !== release.releaseId || typeof module.createScene !== 'function') {
      throw new Error('Scene does not match the pinned release.');
    }

    const bridge = Object.freeze({
      ready() {
        state = 'ready';
        hitCount.value = 'Ready to start';
        send('READY');
      },
      hit(count) { hitCount.value = `${count} / ${release.rules.maxHits} hits`; },
      requestExit() { send('EXIT_REQUESTED'); },
      complete(score, evidence) {
        if (state !== 'playing') return;
        state = 'finished';
        finish.disabled = true;
        send('COMPLETE', { score, evidence });
      }
    });
    scene = module.createScene(Phaser, bridge, release.rules);
    game = new Phaser.Game({
      type: Phaser.CANVAS, parent: 'stage', width: 480, height: 270, scene,
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }
    });
  } catch (error) {
    if (state === 'disposed') return;
    dispose();
    send('ERROR', String(error.message || error).slice(0, 240));
  }
}

addEventListener('message', event => {
  const data = readMessage(event, parent, shellOrigin, channel);
  if (!data) return;
  if (data.type === 'INIT' && state === 'waiting') void init(data.payload.release);
  if (data.type === 'START' && state === 'ready') {
    state = 'playing';
    finish.disabled = false;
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
finish.addEventListener('click', () => scene?.finishRun());
addEventListener('pagehide', () => dispose());
if (parent !== window && /^[a-f0-9-]{36}$/.test(channel)) send('PLAYER_READY');
