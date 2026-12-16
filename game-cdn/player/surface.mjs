export const gameSize = Object.freeze({ width: 480, height: 270 });
export const surfaceBudget = Object.freeze({ dpr: 2, width: 2560, height: 1440 });

export function fitSurface(width, height, dpr = 1) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  const scale = Math.min(width / gameSize.width, height / gameSize.height);
  const cssWidth = Math.max(1, Math.floor(gameSize.width * scale));
  const cssHeight = Math.max(1, Math.floor(gameSize.height * scale));
  const deviceDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const density = Math.min(deviceDpr, surfaceBudget.dpr, surfaceBudget.width / cssWidth, surfaceBudget.height / cssHeight);

  // Even backing dimensions keep Phaser's centered camera origin aligned to whole pixels.
  return {
    cssWidth, cssHeight,
    pixelWidth: Math.max(2, 2 * Math.round(cssWidth * density / 2)),
    pixelHeight: Math.max(2, 2 * Math.round(cssHeight * density / 2)),
    dpr: deviceDpr, capped: density < deviceDpr
  };
}

export function createSurface({ Phaser, stage, scene, onFrame, browser = window }) {
  const canvas = stage.ownerDocument.createElement('canvas');
  const { PRE_STEP, POST_RENDER } = Phaser.Core.Events;
  let view = measure() ?? fitSurface(gameSize.width, gameSize.height);
  let game;
  let observer;
  let resolution;
  let dirty = true;
  let needsReport = false;
  let hasSizedScene = false;
  let stopped = false;
  sizeCanvas();
  const { pixelWidth: width, pixelHeight: height } = view;

  function measure() {
    const { width, height } = stage.getBoundingClientRect();
    return fitSurface(width, height, browser.devicePixelRatio);
  }

  function sizeCanvas() {
    canvas.style.width = `${view.cssWidth}px`;
    canvas.style.height = `${view.cssHeight}px`;
  }

  function markDirty() {
    dirty = true;
  }

  function watchResolution() {
    resolution?.removeEventListener('change', watchResolution);
    resolution = browser.matchMedia(`(resolution: ${browser.devicePixelRatio || 1}dppx)`);
    resolution.addEventListener('change', watchResolution);
    markDirty();
  }

  function resize() {
    if (!dirty || !scene.sys.isActive()) return;
    dirty = false;
    const next = measure();
    if (!next) return;
    const backingChanged = next.pixelWidth !== view.pixelWidth || next.pixelHeight !== view.pixelHeight;
    const cssChanged = next.cssWidth !== view.cssWidth || next.cssHeight !== view.cssHeight;
    const changed = !hasSizedScene || backingChanged || cssChanged;
    const densityChanged = next.dpr !== view.dpr || next.capped !== view.capped;
    view = next;
    if (!changed && !densityChanged) return;

    if (changed) {
      // Phaser reads the styled canvas bounds when it refreshes pointer transforms.
      sizeCanvas();
      if (backingChanged) game.scale.resize(view.pixelWidth, view.pixelHeight);
      else game.scale.refresh();
    }
    if (!hasSizedScene || backingChanged) {
      const zoomX = view.pixelWidth / gameSize.width;
      const zoomY = view.pixelHeight / gameSize.height;
      scene.cameras.main.setViewport(0, 0, view.pixelWidth, view.pixelHeight)
        .setZoom(zoomX, zoomY).centerOn(gameSize.width / 2, gameSize.height / 2);
      const textResolution = Math.ceil(Math.max(1, zoomX, zoomY));
      for (const child of scene.children.getChildren()) {
        if (child instanceof Phaser.GameObjects.Text && child.frame.source.resolution !== textResolution) {
          // Phaser 3.90 updates the text bitmap but the Canvas renderer reads its scale from the texture source.
          child.frame.source.resolution = textResolution;
          child.setResolution(textResolution);
        }
      }
    }
    hasSizedScene = true;
    needsReport = true;
  }

  function report() {
    if (!needsReport) return;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1 || !canvas.width || !canvas.height) return;
    needsReport = false;
    onFrame({
      ...view, cssWidth: Math.round(bounds.width), cssHeight: Math.round(bounds.height),
      pixelWidth: canvas.width, pixelHeight: canvas.height
    });
  }

  return {
    canvas, width, height, scale: { mode: Phaser.Scale.NONE },
    attach(activeGame) {
      if (stopped) return;
      game = activeGame;
      observer = new browser.ResizeObserver(markDirty);
      observer.observe(stage);
      watchResolution();
      game.events.on(PRE_STEP, resize);
      game.events.on(POST_RENDER, report);
    },
    stop() {
      stopped = true;
      observer?.disconnect();
      resolution?.removeEventListener('change', watchResolution);
      game?.events.off(PRE_STEP, resize);
      game?.events.off(POST_RENDER, report);
    }
  };
}
