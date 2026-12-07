(function () {
  'use strict';
  // Load this file once; detect both existing and later-rendered slide boxes.
  if (window.__svmClimbingAntV3) return;
  window.__svmClimbingAntV3 = true;
  const selector = '[id="svmRoadWidth"], [id="learnedSummaryBox"]';
  const ants = new Map();

  function createAnt(box) {
    const speed = 12; // pixels per second
    const size = 30;
    const scale = Math.max(2, window.devicePixelRatio || 1);
    let canvas, ctx, last = null, distance = 0, time = 0;

    function makeAnt(target) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.round(size * scale);
      canvas.setAttribute('aria-hidden', 'true');
      canvas.setAttribute('data-svm-climbing-ant', '');
      const styles = {
        position: 'absolute', display: 'block', width: size + 'px',
        height: size + 'px', 'max-width': 'none', 'max-height': 'none',
        'min-width': '0', 'min-height': '0', margin: '0', padding: '0',
        border: '0', background: 'transparent', 'box-shadow': 'none',
        'pointer-events': 'none', 'z-index': '10', transform: 'none',
        visibility: 'inherit', opacity: '1', animation: 'none',
        transition: 'none', filter: 'none', 'border-radius': '0',
        right: 'auto', bottom: 'auto'
      };
      Object.entries(styles).forEach(([key, value]) =>
        canvas.style.setProperty(key, value, 'important'));
      target.appendChild(canvas);
      ctx = canvas.getContext('2d');
    }

    // Rounded path centered on either the dashed or solid border.
    function track(w, h, d, radius, border) {
      const r = Math.max(0, Math.min(radius - border / 2, w / 2, h / 2));
      const a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2;
      const lengths = [a, q, b, q, a, q, b, q];
      const total = lengths.reduce((sum, v) => sum + v, 0);
      d = ((d % total) + total) % total;
      let i = 0;
      while (i < 7 && d >= lengths[i]) d -= lengths[i++];
      let x, y, angle;
      if (i === 0) { x = r + d; y = 0; angle = 0; }
      else if (i === 2) { x = w; y = r + d; angle = Math.PI / 2; }
      else if (i === 4) { x = w - r - d; y = h; angle = Math.PI; }
      else if (i === 6) { x = 0; y = h - r - d; angle = 3 * Math.PI / 2; }
      else {
        const j = (i - 1) / 2;
        angle = j * Math.PI / 2 + d / r;
        const cx = [w - r, w - r, r, r][j];
        const cy = [r, h - r, h - r, r][j];
        x = cx + r * Math.sin(angle);
        y = cy - r * Math.cos(angle);
      }
      return { x: x - border / 2, y: y - border / 2, angle };
    }

    function line(points, width, color) {
      ctx.beginPath(); ctx.moveTo(...points[0]);
      points.slice(1).forEach(p => ctx.lineTo(...p));
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
    }

    function body(x, y, rx, ry, angle = 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      const shade = ctx.createRadialGradient(-rx * .3, -ry * .4, .1, 0, 0, rx);
      shade.addColorStop(0, '#765044');
      shade.addColorStop(.55, '#352019');
      shade.addColorStop(1, '#180e0b');
      ctx.fillStyle = shade; ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.restore();
    }

    function draw(angle, t) {
      ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save(); ctx.translate(size / 2, size / 2); ctx.rotate(angle);
      ctx.lineCap = ctx.lineJoin = 'round';

      // Alternating tripod gait: planted feet move backward relative to the body;
      // the other three feet lift and reach forward.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const phase = (t / .82 + ((j + (side === 1 ? 1 : 0)) % 2) * .5) % 1;
          const planted = phase < .62;
          const u = planted ? phase / .62 : (phase - .62) / .38;
          const stride = planted ? 3 - 6 * u : -3 + 6 * u;
          const lift = planted ? 0 : Math.sin(Math.PI * u);
          const hip = -1.8 + j * 1.8;
          const reach = [-5.7, 0, 5.7][j];
          const foot = reach + stride;
          line([[hip, side * .9], [hip + reach * .48 + stride * .32, side * (3.7 - lift * .7)],
                [foot, side * (5.9 - lift * 1.8)]], .72, '#302018');
        }
      }

      // Abdomen, petiole (waist), thorax and head.
      body(-5.6, 0, 4.3, 2.65, Math.sin(t * 2 * Math.PI / .82) * .045);
      body(-1.7, 0, 1.25, .8);
      body(.4, 0, 2.7, 1.8);
      body(4.3, 0, 2.4, 2.05);

      // Two independent, elbowed antennae explore ahead.
      for (const side of [-1, 1]) {
        const feel = Math.sin(t * (side === 1 ? 4.3 : 3.6) + side);
        line([[5.4, side * 1.1], [8.0, side * (3.3 + feel * .8)],
              [11.3, side * (3.7 + feel * 1.6)]], .68, '#24140f');
        body(5.1, side * 1.4, .42, .42);
      }
      ctx.restore();
    }

    return function tick(now) {
      const style = getComputedStyle(box);
      // Wait until the slide is visible and has real layout dimensions.
      if (!box.isConnected || !box.getClientRects().length ||
          !box.clientWidth || !box.clientHeight ||
          style.visibility !== 'visible' || style.display === 'none') {
        last = null;
        return;
      }
      if (!canvas || canvas.parentNode !== box) {
        // Remove an orphaned overlay from an earlier initialization.
        for (const old of box.querySelectorAll(':scope > canvas[data-svm-climbing-ant]')) old.remove();
        makeAnt(box);
        last = null;
      }
      const dt = last === null ? 0 : Math.min((now - last) / 1000, .05);
      last = now; time += dt; distance += speed * dt;
      const border = parseFloat(style.borderTopWidth) || 0;
      const radius = parseFloat(style.borderTopLeftRadius) || 0;
      const p = track(box.clientWidth + border, box.clientHeight + border,
                      distance, radius, border);
      canvas.style.setProperty('left', (p.x - size / 2) + 'px', 'important');
      canvas.style.setProperty('top', (p.y - size / 2) + 'px', 'important');
      if (ctx) draw(p.angle, time);
    };
  }

  function animate(now) {
    // Query all matching elements, not only the first instance of each ID.
    // A Markdown slide renderer may insert or replace slides after startup.
    for (const box of document.querySelectorAll(selector)) {
      if (!ants.has(box)) ants.set(box, createAnt(box));
    }
    for (const [box, tick] of ants) {
      if (!box.isConnected) ants.delete(box);
      else tick(now);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();
