const shellOrigin = 'http://127.0.0.1:4173';
const channel = new URL(location.href).searchParams.get('channel');
const phaserUrl = new URL('/runtimes/phaser/3.90.0/phaser.min.js', location.origin).href;
let state = 'waiting';
let game;

function send(type, payload = {}) {
  parent.postMessage({version: 1, channel, type, ...payload}, shellOrigin);
}

function validManifest(manifest) {
  return manifest && /^[a-z0-9-]+$/.test(manifest.id)
    && /^\d+\.\d+\.\d+$/.test(manifest.version)
    && manifest.scene === new URL('/games/' + manifest.id + '/' + manifest.version + '/game.mjs', location.origin).href
    && manifest.phaser === phaserUrl
    && typeof manifest.title === 'string' && Number.isSafeInteger(manifest.points);
}

function loadPhaser() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = phaserUrl;
    script.onload = resolve;
    script.onerror = () => reject(Error('Runtime download failed'));
    document.head.append(script);
  });
}

window.addEventListener('message', async event => {
  const message = event.data;
  if (event.source !== parent || event.origin !== shellOrigin ||
      !message || message.version !== 1 || message.channel !== channel) return;

  if (message.type === 'DISPOSE' && state !== 'disposed') {
    state = 'disposed';
    if (game) {
      game.events.once('destroy', () => send('DISPOSED'));
      game.destroy(true);
    } else send('DISPOSED');
  } else if (message.type === 'START' && state === 'ready') {
    state = 'playing';
    game.events.emit('ruckus-start');
  } else if (message.type === 'INIT' && state === 'waiting') {
    state = 'loading';
    try {
      const {manifest} = message;
      if (!validManifest(manifest)) throw Error('Invalid release manifest');
      send('DOWNLOAD');
      await loadPhaser();
      if (state !== 'loading') return;
      const url = new URL(manifest.scene);
      url.searchParams.set('module', '1');
      if (message.failDownload === true) url.searchParams.set('lab-fail', channel);
      const module = await import(url.href);
      if (state !== 'loading') return;
      send('LOADED');
      const scene = module.createScene(window.Phaser, (score, hits) => {
        if (state !== 'playing') return;
        state = 'complete';
        send('COMPLETE', {score, evidence: {hits}});
      }, () => {
        if (state !== 'loading') return;
        state = 'ready';
        send('READY');
      });
      game = new window.Phaser.Game({
        type: window.Phaser.AUTO, width: 640, height: 400, parent: 'game',
        backgroundColor: module.background, scene,
        callbacks: {postBoot: instance => {
          instance.canvas.tabIndex = 0;
          instance.canvas.setAttribute('aria-label', 'Game canvas. Space hits the target. Enter finishes early.');
        }},
        scale: {mode: window.Phaser.Scale.FIT, autoCenter: window.Phaser.Scale.CENTER_BOTH},
      });
    } catch (error) {
      if (state !== 'loading') return;
      state = 'failed';
      send('ERROR', {message: String(error.message || error).slice(0, 300)});
    }
  }
});

if (/^[\da-f-]{36}$/i.test(channel ?? '') && parent !== window) send('PLAYER_READY');
