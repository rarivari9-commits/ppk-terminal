(() => {
  'use strict';

  const WIDTH = 477;
  const HEIGHT = 632;
  const HAIR_TOP = 88;
  const HAIR_HEIGHT = 341;
  const PAD = 10;
  const ROOT = 169;
  const PINNED_ROWS = 38;
  const STRIP = 4;

  function place(element, x, y, width, height) {
    Object.assign(element.style, {
      position: 'absolute', left: x + 'px', top: y + 'px',
      width: width + 'px', height: height + 'px', pointerEvents: 'none'
    });
  }

  function mount(parent, assetURL) {
    function loadPart(part, y, height) {
      const image = new Image();
      image.alt = '';
      image.decoding = 'async';
      image.draggable = false;
      image.dataset.figurePart = part;
      place(image, 0, y, WIDTH, height);
      parent.append(image);
      const ready = new Promise(resolve => {
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = assetURL('media/intro-depth-figure-' + part + '.webp');
      });
      return {image, ready};
    }

    const body = loadPart('body', 0, HEIGHT);
    const hair = loadPart('hair', HAIR_TOP, HAIR_HEIGHT);
    const surface = document.createElement('canvas');
    surface.width = WIDTH + 2 * PAD;
    surface.height = HAIR_HEIGHT;
    surface.dataset.figurePart = 'moving-hair';
    surface.hidden = true;
    place(surface, -PAD, HAIR_TOP, surface.width, surface.height);
    parent.append(surface);
    const ctx = surface.getContext('2d');

    let loaded = false, disposed = false, lastTime = -Infinity;
    function render(pose) {
      if (!loaded || disposed || !ctx) return;
      if (pose.reduced) {
        surface.hidden = true;
        hair.image.hidden = false;
        lastTime = -Infinity;
        return;
      }
      const t = pose.t;
      if (t >= lastTime && t - lastTime < 1 / 30) return;
      lastTime = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, surface.width, surface.height);
      ctx.drawImage(hair.image, 0, 0, WIDTH, PINNED_ROWS, PAD, 0, WIDTH, PINNED_ROWS);

      // Layers are registered at the hat brim. The swing travels down the locks
      // and opens the windward side slightly; the garment is its own static cel.
      let upperOffset = 0;
      for (let top = PINNED_ROWS; top < HAIR_HEIGHT; top += STRIP) {
        const height = Math.min(STRIP, HAIR_HEIGHT - top);
        const u = (top + height - PINNED_ROWS) / (HAIR_HEIGHT - PINNED_ROWS);
        const weight = u * u * (2 - u);
        const swing = Math.sin(t * 1.21 - u * 2.8);
        const ripple = Math.sin(t * 1.77 - u * 4.6 + 0.8);
        const bottomOffset = weight * (4.1 * swing + 1.45 * ripple + 0.85 * (pose.x || 0));
        const scale = 1 + weight * 0.006 * Math.sin(t * 1.08 - u * 3.25);
        const shear = (bottomOffset - upperOffset) / height;
        ctx.setTransform(scale, 0, shear, 1, PAD + upperOffset - shear * top + ROOT * (1 - scale), 0);
        ctx.drawImage(hair.image, 0, top, WIDTH, height, 0, top, WIDTH, height);
        upperOffset = bottomOffset;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      surface.hidden = false;
      hair.image.hidden = true;
    }

    const ready = Promise.all([body.ready, hair.ready]).then(parts => {
      loaded = !disposed && parts.every(Boolean);
      return loaded;
    });
    return {
      ready, render,
      destroy() {
        disposed = true;
        body.image.remove();
        hair.image.remove();
        surface.remove();
        surface.width = surface.height = 1;
      }
    };
  }

  window.PPKIntroFigure = {mount};
})();
