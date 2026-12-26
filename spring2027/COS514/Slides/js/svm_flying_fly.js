(() => {
  function initFly(container) {
    if (container.dataset.flyInitialized) return;
    container.dataset.flyInitialized = "true";

    container.style.position = "relative";

    const SIZE = 50;
    const canvas = document.createElement("canvas");
    const resolution = 3;

    canvas.width = SIZE * resolution;
    canvas.height = SIZE * resolution;

    canvas.style.cssText = `
      position: absolute;
      width: ${SIZE}px;
      height: ${SIZE}px;
      left: 0;
      top: 0;
      z-index: 9999;
      pointer-events: none;
      will-change: transform;
    `;

    container.appendChild(canvas);

    const ctx = canvas.getContext("2d");

    let x = 30, y = 30;
    let vx = 0, vy = 0;
    let angle = 0;
    let tx = 100, ty = 100;
    let mode = "walking";
    let nextChange = 0;
    let lastTime = 0;

    const hairs = Array.from({ length: 100 }, () => ({
      a: Math.random() * Math.PI * 2,
      r: Math.sqrt(Math.random()),
      length: 1 + Math.random() * 3
    }));

    function ellipse(x, y, rx, ry, fill) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function line(points, color, width) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);

      points.slice(1).forEach(p => ctx.lineTo(...p));

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    function drawLeg(side, pair, time, flying) {
      const phase =
        time * 0.018 + pair * Math.PI + 
        (side === 1 ? Math.PI : 0);

      const swing = Math.sin(phase);
      const lift = Math.cos(phase);

      const rootX = side * 5;
      const rootY = -8 + pair * 6;

      let kneeX = side * (14 + swing * 2);
      let kneeY = rootY + (pair - 1) * 8;

      let ankleX = side * (22 + lift * 2);
      let ankleY = kneeY + swing * 5 + 5;

      let footX = ankleX + side * 4;
      let footY = ankleY + 4;

      // Fold legs underneath the body during flight.
      if (flying) {
        kneeX *= 0.65;
        ankleX *= 0.65;
        footX *= 0.65;
        kneeY += 3;
        ankleY += 5;
      }

      // Front-leg grooming.
      if (mode === "cleaning" && pair === 0) {
        kneeX = side * 10;
        kneeY = -20;

        ankleX = side * (2 + swing * 2);
        ankleY = -25 + lift * 2;

        footX = side * 1.5;
        footY = -28 + swing * 3;
      }

      // Dark articulated leg segments.
      line(
        [[rootX, rootY], [kneeX, kneeY]],
        "#292822", 1.9
      );

      line(
        [[kneeX, kneeY], [ankleX, ankleY]],
        "#211f1b", 1.15
      );

      line(
        [[ankleX, ankleY], [footX, footY]],
        "#171714", 0.65
      );

      ellipse(kneeX, kneeY, 0.9, 0.9, "#24231e");

      // Tiny claws.
      line(
        [[footX, footY],
         [footX + side * 1.8, footY - 1]],
        "#161613", 0.45
      );

      // Fine leg bristles.
      for (let j = 1; j <= 5; j++) {
        const f = j / 6;

        const hx = kneeX + (ankleX - kneeX) * f;
        const hy = kneeY + (ankleY - kneeY) * f;

        line(
          [[hx, hy], [hx + side * 2, hy - 1.5]],
          "rgba(35,32,25,.65)", 0.35
        );
      }
    }

    function drawWing(side, spread, opacity) {
      ctx.save();

      ctx.translate(side * 5, -7);
      ctx.scale(side, 1);
      ctx.rotate(spread);

      ctx.globalAlpha = opacity;

      const gradient = ctx.createLinearGradient(
        0, 0, 23, 28
      );

      gradient.addColorStop(0, "rgba(150,160,157,.65)");
      gradient.addColorStop(.4, "rgba(215,226,222,.32)");
      gradient.addColorStop(.8, "rgba(245,248,241,.22)");
      gradient.addColorStop(1, "rgba(155,172,175,.45)");

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(10, -2, 25, 8, 27, 20);
      ctx.bezierCurveTo(29, 31, 19, 37, 12, 29);
      ctx.bezierCurveTo(5, 20, 2, 10, 0, 0);

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "rgba(92,105,103,.65)";
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Fine natural wing veins.
      const veins = [
        [[0,0],[10,10],[24,19]],
        [[0,0],[8,17],[18,32]],
        [[5,6],[16,7],[25,15]],
        [[8,17],[18,18],[26,24]],
        [[12,23],[20,27]],
        [[10,10],[15,18]],
        [[15,18],[13,27]]
      ];

      veins.forEach(v =>
        line(v, "rgba(105,117,111,.55)", 0.45)
      );

      ctx.restore();
    }

    function drawFly(time) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(canvas.width / 76, canvas.height / 76);

      const flying =
        mode === "flying" || mode === "hovering";

      // All six legs move independently.
      for (let pair = 0; pair < 3; pair++) {
        drawLeg(-1, pair, time, flying);
        drawLeg(1, pair, time, flying);
      }

      // Abdomen: dark, slightly metallic surface.
      const abdomen = ctx.createRadialGradient(
        -3, 5, 1, 0, 12, 16
      );

      abdomen.addColorStop(0, "#77776a");
      abdomen.addColorStop(.35, "#494b42");
      abdomen.addColorStop(.7, "#292c27");
      abdomen.addColorStop(1, "#111410");

      ellipse(0, 12, 8.2, 15, abdomen);

      // Natural abdominal segmentation.
      for (let i = 0; i < 5; i++) {
        const yy = 3 + i * 4.2;

        ctx.beginPath();
        ctx.moveTo(-7 + i * .3, yy);
        ctx.quadraticCurveTo(0, yy + 4, 7 - i * .3, yy);

        ctx.strokeStyle = "rgba(15,17,13,.65)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Thorax.
      const thorax = ctx.createRadialGradient(
        -3, -11, 1, 0, -5, 12
      );

      thorax.addColorStop(0, "#777b70");
      thorax.addColorStop(.35, "#55594f");
      thorax.addColorStop(.7, "#30342e");
      thorax.addColorStop(1, "#171a16");

      ellipse(0, -5, 9, 12, thorax);

      // Four characteristic housefly thorax stripes.
      [-5, -1.7, 1.7, 5].forEach(xx => {
        ctx.beginPath();
        ctx.moveTo(xx, -14);
        ctx.quadraticCurveTo(xx * 1.15, -5, xx, 5);

        ctx.strokeStyle = "rgba(20,23,18,.8)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // Stable, fine body hairs.
      hairs.forEach(h => {
        const hx = Math.cos(h.a) * h.r * 8;
        const hy = -5 + Math.sin(h.a) * h.r * 11;

        line(
          [[hx, hy],
           [hx + Math.cos(h.a) * h.length,
            hy + Math.sin(h.a) * h.length]],
          "rgba(25,27,21,.65)", 0.4
        );
      });

      // Wings: multiple faint positions simulate motion blur.
      if (flying) {
        for (let j = 0; j < 6; j++) {
          const flap =
            -0.3 + Math.sin(time * .13 + j * 1.1) * .8;

          drawWing(-1, flap, .13);
          drawWing(1, flap, .13);
        }
      } else {
        const twitch = Math.sin(time * .006) * .015;

        drawWing(-1, .40 + twitch, .9);
        drawWing(1, .40 - twitch, .9);
      }

      // Small head.
      ellipse(0, -18, 8.5, 7, "#30312a");

      // Dark reddish-brown compound eyes.
      [-1, 1].forEach(side => {
        const ex = side * 5;

        const eye = ctx.createRadialGradient(
          ex - 1.8, -21, .3,
          ex, -19, 6
        );

        eye.addColorStop(0, "#a05e45");
        eye.addColorStop(.3, "#743d2c");
        eye.addColorStop(.7, "#49251e");
        eye.addColorStop(1, "#241410");

        ellipse(ex, -19, 5.2, 6.3, eye);

        // Compound-eye microtexture.
        ctx.save();

        ctx.beginPath();
        ctx.ellipse(ex, -19, 5.1, 6.2, 0, 0, Math.PI * 2);
        ctx.clip();

        for (let a = -5; a <= 5; a += 1.3) {
          for (let b = -6; b <= 6; b += 1.3) {
            ellipse(
              ex + a, -19 + b,
              .3, .3,
              "rgba(20,10,5,.28)"
            );
          }
        }

        ctx.restore();

        ellipse(
          ex - 1.6, -21.5,
          1.1, 1.5,
          "rgba(255,245,225,.16)"
        );
      });

      // Short, twitching antennae.
      const twitch = Math.sin(time * .014) * .7;

      [-1, 1].forEach(side => {
        line(
          [[side * 2, -23],
           [side * 3, -27],
           [side * 4 + twitch, -29]],
          "#25241e", .8
        );
      });

      ctx.restore();
    }

    function animate(time) {
      requestAnimationFrame(animate);

      const w = container.clientWidth;
      const h = container.clientHeight;

      if (!w || !h || !container.getClientRects().length) {
        lastTime = time;
        return;
      }

      const dt = Math.min(
        (time - (lastTime || time)) / 16.67, 2
      );

      lastTime = time;

      // Natural changes in behavior.
      if (time > nextChange) {
        const r = Math.random();

        if (r < .42) {
          mode = "flying";
          nextChange = time + 250 + Math.random() * 700;

        } else if (r < .65) {
          mode = "walking";
          nextChange = time + 800 + Math.random() * 1800;

        } else if (r < .85) {
          mode = "cleaning";
          nextChange = time + 700 + Math.random() * 1600;

        } else {
          mode = "resting";
          nextChange = time + 500 + Math.random() * 1800;
        }

        tx = Math.random() * Math.max(0, w - SIZE);
        ty = Math.random() * Math.max(0, h - SIZE);
      }

      const flying = mode === "flying";

      if (flying) {
        // Fast, irregular bursts of flight.
        vx += (tx - x) * .012 * dt;
        vy += (ty - y) * .012 * dt;

        vx += Math.sin(time * .023) * 1.4;
        vy += Math.cos(time * .031) * 1.4;

        vx *= Math.pow(.88, dt);
        vy *= Math.pow(.88, dt);

        const speed = Math.hypot(vx, vy);

        if (speed > 23) {
          vx *= 23 / speed;
          vy *= 23 / speed;
        }

      } else if (mode === "walking") {
        const direction = Math.atan2(ty - y, tx - x);

        const speed =
          .7 + Math.sin(time * .018) * .15;

        vx = Math.cos(direction) * speed;
        vy = Math.sin(direction) * speed;

      } else {
        vx *= Math.pow(.55, dt);
        vy *= Math.pow(.55, dt);
      }

      x += vx * dt;
      y += vy * dt;

      x = Math.max(0, Math.min(w - SIZE, x));
      y = Math.max(0, Math.min(h - SIZE, y));

      // Rotate naturally toward movement.
      if (Math.hypot(vx, vy) > .15) {
        const desired =
          Math.atan2(vy, vx) * 180 / Math.PI + 90;

        const difference =
          ((desired - angle + 540) % 360) - 180;

        angle += difference * (flying ? .38 : .12);
      }

      // Stop leg movement when resting.
      const drawTime = mode === "resting" ? 0 : time;

      drawFly(drawTime);

      const scale = flying ? 1.08 : 1;

      canvas.style.transform = `
        translate(${x}px, ${y}px)
        rotate(${angle}deg)
        scale(${scale})
      `;

      canvas.style.filter = flying
        ? "drop-shadow(3px 5px 2px rgba(0,0,0,.18))"
        : "drop-shadow(.6px 1px .5px rgba(0,0,0,.35))";
    }

    requestAnimationFrame(animate);
  }

  function init() {
    document.querySelectorAll(".svm-flying-fly")
      .forEach(initFly);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();