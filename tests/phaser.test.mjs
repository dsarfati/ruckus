import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createSurface, fitSurface, gameSize, surfaceBudget } from '../game-cdn/player/surface.mjs';
import { message, readMessage } from '../shared/protocol.mjs';

test('backing matches usable display density within the render budget', () => {
  assert.deepEqual(fitSurface(960, 540, 1), {
    cssWidth: 960, cssHeight: 540, pixelWidth: 960, pixelHeight: 540, dpr: 1, capped: false
  });
  assert.deepEqual(fitSurface(390, 750, 3), {
    cssWidth: 390, cssHeight: 219, pixelWidth: 780, pixelHeight: 438, dpr: 3, capped: true
  });
  const fractional = fitSurface(1000, 620, 1.25);
  assert.ok(Math.abs(fractional.pixelHeight - fractional.cssHeight * 1.25) <= 1);
  assert.equal(fractional.pixelWidth, 1250);
  assert.deepEqual(fitSurface(4000, 2400, 2), {
    cssWidth: 4000, cssHeight: 2250, pixelWidth: surfaceBudget.width, pixelHeight: surfaceBudget.height,
    dpr: 2, capped: true
  });
  assert.equal(fitSurface(0, 600, 2), null);
});

function playerFixture() {
  let dimensions = { width: 960, height: 720 };
  let active = false;
  let connected = false;
  let observed;
  let dprChanged;
  const reports = [];
  const events = new EventEmitter();
  const sizeCalls = [];
  const poses = {};
  const canvas = {
    style: {},
    getBoundingClientRect() {
      return connected ? { width: parseFloat(this.style.width), height: parseFloat(this.style.height) }
        : { width: 0, height: 0 };
    }
  };
  const stage = { ownerDocument: { createElement: () => canvas }, getBoundingClientRect: () => dimensions };
  class Text {
    frame = { source: { resolution: 1 } };
    resolutions = [];
    setResolution(value) {
      assert.equal(this.frame.source.resolution, value);
      this.resolutions.push(value);
    }
  }
  const text = new Text();
  const camera = {
    setViewport(...viewport) { poses.viewport = viewport; return this; },
    setZoom(...zoom) { poses.zoom = zoom; return this; },
    centerOn(...center) { poses.center = center; return this; }
  };
  const scene = {
    cameras: { main: camera }, children: { getChildren: () => [{}, text] },
    sys: { isActive: () => active }
  };
  const browser = {
    devicePixelRatio: 2,
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target) { assert.equal(target, stage); observed = this.callback; }
      disconnect() { observed = undefined; }
    },
    matchMedia(query) {
      assert.equal(query, `(resolution: ${this.devicePixelRatio}dppx)`);
      return {
        addEventListener: (_type, callback) => { dprChanged = callback; },
        removeEventListener: () => { dprChanged = undefined; }
      };
    }
  };
  const Phaser = { Core: { Events: { PRE_STEP: 'prestep', POST_RENDER: 'postrender' } },
    GameObjects: { Text }, Scale: { NONE: 0 } };
  const surface = createSurface({ Phaser, stage, scene, browser, onFrame: view => reports.push(view) });
  Object.assign(canvas, { width: surface.width, height: surface.height });
  surface.attach({ events, scale: {
    refresh: () => sizeCalls.push(['refresh', canvas.style.width, canvas.style.height]),
    resize(width, height) {
      Object.assign(canvas, { width, height });
      sizeCalls.push(['resize', canvas.style.width, canvas.style.height]);
    }
  } });
  return {
    events, surface, poses, reports, sizeCalls, text, canvas,
    activate() { active = true; },
    connect() { connected = true; },
    resize(width, height) { dimensions = { width, height }; observed(); },
    setDpr(value) { browser.devicePixelRatio = value; dprChanged(); },
    listening: () => ({ observing: !!observed, watchingDpr: !!dprChanged })
  };
}

test('the surface preserves logical coordinates and reports only after a visible frame', () => {
  const { events, poses, text, reports, canvas, activate, connect } = playerFixture();
  events.emit('prestep');
  events.emit('postrender');
  assert.deepEqual(reports, []);
  activate();
  events.emit('prestep');
  assert.deepEqual(poses.viewport, [0, 0, 1920, 1080]);
  assert.deepEqual(poses.zoom, [4, 4]);
  assert.deepEqual(poses.center, [gameSize.width / 2, gameSize.height / 2]);
  assert.deepEqual(text.resolutions, [4]);
  assert.equal(text.frame.source.resolution, 4);
  events.emit('postrender');
  assert.deepEqual(reports, []);
  connect();
  events.emit('postrender');
  assert.equal(reports[0].pixelWidth, canvas.width);
  assert.equal(reports[0].cssWidth, 960);
  events.emit('postrender');
  assert.equal(reports.length, 1);
});

test('resizing and DPR changes refresh input bounds, and teardown stops all observers', () => {
  const fixture = playerFixture();
  const { activate, connect, events, reports, sizeCalls, resize, setDpr, surface } = fixture;
  const frame = () => { events.emit('prestep'); events.emit('postrender'); };
  activate();
  connect();
  frame();

  resize(390, 750);
  frame();
  assert.deepEqual(sizeCalls.at(-1), ['resize', '390px', '219px']);
  assert.equal(reports.at(-1).pixelWidth, 780);
  setDpr(1);
  frame();
  assert.equal(reports.at(-1).pixelWidth, 390);

  setDpr(2);
  resize(3000, 1700);
  frame();
  assert.equal(reports.at(-1).pixelWidth, surfaceBudget.width);
  resize(4000, 2300);
  frame();
  assert.deepEqual(sizeCalls.at(-1), ['refresh', '4000px', '2250px']);
  assert.equal(reports.at(-1).pixelWidth, surfaceBudget.width);
  const count = reports.length;
  surface.stop();
  assert.deepEqual(fixture.listening(), { observing: false, watchingDpr: false });
  assert.equal(events.listenerCount('prestep'), 0);
  assert.equal(events.listenerCount('postrender'), 0);
  frame();
  assert.equal(reports.length, count);
});

test('surface diagnostics accept measured dimensions only from the active iframe', () => {
  const source = {};
  const origin = 'http://127.0.0.1:4175';
  const payload = fitSurface(390, 750, 2);
  const event = { source, origin, data: message('channel', 'SURFACE', payload) };
  assert.deepEqual(readMessage(event, source, origin, 'channel')?.payload, payload);
  assert.equal(readMessage(event, {}, origin, 'channel'), null);
  const invalid = { ...event, data: message('channel', 'SURFACE', { ...payload, pixelHeight: 0 }) };
  assert.equal(readMessage(invalid, source, origin, 'channel'), null);
});
