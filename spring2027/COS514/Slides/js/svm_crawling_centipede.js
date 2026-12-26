(() => {
  const N = 21;
  const GAP = 4.5;
  const SIZE = 1.1;

  function initCentipede(container) {
    if (container.dataset.centipedeInitialized) return;
    container.dataset.centipedeInitialized = "true";

    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }

    const canvas = document.createElement("canvas");

    canvas.style.cssText = `
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 9999;
    `;

    container.appendChild(canvas);

    const ctx = canvas.getContext("2d");

    let W = 0;
    let H = 0;
    let angle = 0;
    let targetAngle = angle;
    let speed = 0;
    let nextTurn = 0;
    let lastTime = 0;
    let phase = 0;
    let resting = false;
    let initialized = false;

    const body = Array.from(
      { length: N + 1 },
      () => ({ x: 0, y: 0 })
    );

    function resize() {
      const dpr = Math.min(
        window.devicePixelRatio || 1, 3
      );

      W = container.clientWidth;
      H = container.clientHeight;

      if (!W || !H) return;

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!initialized) {
        body.forEach((p, i) => {
          p.x = W / 2 + (N / 2 - i) * GAP * SIZE;
          p.y = H / 2;
        });

        initialized = true;
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    // ==========================================
    // BASIC DRAWING FUNCTIONS
    // ==========================================

    function line(points, color, width) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);

      points.slice(1).forEach(p => {
        ctx.lineTo(...p);
      });

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    function ellipse(x, y, rx, ry, fill) {
      ctx.beginPath();

      ctx.ellipse(
        x, y, rx, ry,
        0, 0, Math.PI * 2
      );

      ctx.fillStyle = fill;
      ctx.fill();
    }

    function segmentAngle(i) {
      const front = body[Math.max(0, i - 1)];
      const back = body[Math.min(N, i + 1)];

      return Math.atan2(
        front.y - back.y,
        front.x - back.x
      );
    }

    // ==========================================
    // REALISTIC ARTICULATED LEGS
    // ==========================================

    function drawLeg(i, side) {
      const p = body[i];
      const a = segmentAngle(i);

      // Metachronal walking gait.
      const cycle =
        phase - i * 0.72 +
        (side > 0 ? Math.PI : 0);

      const progress =
        ((cycle / (2 * Math.PI)) % 1 + 1) % 1;

      const stanceRatio = 0.68;

      let stride;
      let lift;

      if (progress < stanceRatio) {
        // Ground contact: push backward.
        const t = progress / stanceRatio;

        stride = 1 - 2 * t;
        lift = 0;

      } else {
        // Lift the foot and reach forward.
        const t =
          (progress - stanceRatio) /
          (1 - stanceRatio);

        stride = -Math.cos(Math.PI * t);
        lift = Math.sin(Math.PI * t);
      }

      const taper =
        0.85 + 0.15 * Math.sin(Math.PI * i / N);

      const rear = i === N;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      ctx.scale(SIZE, SIZE);

      // Leg root remains attached to the body.
      const root = [
        0,
        side * 2.7
      ];

      // Natural stepping trajectory.
      const foot = [
        -5.5 + stride * 4.5,
        side * (13.2 - lift * 2.8) * taper
      ];

      // Longer final pair of sensory legs.
      if (rear) {
        foot[0] = -15 + stride * 0.8;
        foot[1] = side * 7.5;
      }

      // Articulated knee.
      const knee = [
        1.8 + stride * 1.6,
        side * (6.5 - lift * 0.8) * taper
      ];

      // Articulated ankle.
      const ankle = [
        foot[0] + 2.6,
        foot[1] - side * 3.2
      ];

      if (rear) {
        knee[0] = -3.5;
        ankle[0] = -10;
      }

      // Natural shadow changes when the foot lifts.
      ctx.save();

      ctx.translate(
        0.5 + lift * 0.6,
        0.7 + lift * 0.9
      );

      line(
        [root, knee, ankle, foot],
        `rgba(0,0,0,${0.19 - lift * 0.08})`,
        1.15
      );

      ctx.restore();

      // Upper leg: dark outline.
      line(
        [root, knee],
        "#4b2b17",
        1.55
      );

      // Upper leg: natural golden highlight.
      line(
        [root, knee],
        "#a6753c",
        0.95
      );

      // Middle leg.
      line(
        [knee, ankle],
        "#67401f",
        1.05
      );

      line(
        [knee, ankle],
        "#bf904d",
        0.55
      );

      // Thin terminal segment.
      line(
        [ankle, foot],
        "#815329",
        0.65
      );

      // Dark articulated joints.
      ellipse(
        knee[0], knee[1],
        0.58, 0.52,
        "#56351c"
      );

      ellipse(
        ankle[0], ankle[1],
        0.38, 0.38,
        "#684422"
      );

      // Fine sensory hairs.
      for (let j = 1; j <= 4; j++) {
        const f = j / 5;

        const hx =
          knee[0] + (ankle[0] - knee[0]) * f;

        const hy =
          knee[1] + (ankle[1] - knee[1]) * f;

        line(
          [
            [hx, hy],
            [hx - 1.1, hy + side * 0.65]
          ],
          "rgba(65,38,19,.65)",
          0.25
        );
      }

      // Small curved terminal claw.
      ctx.beginPath();

      ctx.moveTo(
        foot[0],
        foot[1]
      );

      ctx.quadraticCurveTo(
        foot[0] - 0.8,
        foot[1] + side * 0.2,
        foot[0] - 1.3,
        foot[1] - side * 0.6
      );

      ctx.strokeStyle = "#342116";
      ctx.lineWidth = 0.4;
      ctx.stroke();

      ctx.restore();
    }

    // ==========================================
    // REALISTIC SEGMENTED EXOSKELETON
    // ==========================================

    function drawSegment(i) {
      const p = body[i];
      const a = segmentAngle(i);

      const taper =
        (0.88 + 0.12 * Math.sin(Math.PI * i / N)) *
        (1 - 0.35 * Math.pow(i / N, 4));

      const rx = i % 2 === 0 ? 3.1 : 2.8;
      const ry = 3.9 * taper;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      ctx.scale(SIZE, SIZE);

      // Dark flexible membrane.
      ellipse(
        -0.8, 0,
        3.5, ry,
        "#28170e"
      );

      // Copper-brown chitin shading.
      const gradient = ctx.createLinearGradient(
        0, -ry, 0, ry
      );

      gradient.addColorStop(0, "#30170d");
      gradient.addColorStop(0.16, "#65331b");
      gradient.addColorStop(0.35, "#a76b38");
      gradient.addColorStop(0.44, "#c08b51");
      gradient.addColorStop(0.58, "#94572b");
      gradient.addColorStop(0.82, "#66341a");
      gradient.addColorStop(1, "#321a10");

      // Flattened armored body plate.
      ctx.beginPath();

      ctx.moveTo(-rx, -ry * 0.72);

      ctx.bezierCurveTo(
        -rx * 0.5, -ry * 1.05,
        rx * 0.7, -ry * 1.05,
        rx, -ry * 0.65
      );

      ctx.quadraticCurveTo(
        rx + 0.45, 0,
        rx, ry * 0.65
      );

      ctx.bezierCurveTo(
        rx * 0.7, ry * 1.05,
        -rx * 0.5, ry * 1.05,
        -rx, ry * 0.72
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#472619";
      ctx.lineWidth = 0.55;
      ctx.stroke();

      // Dark rear edge.
      ctx.beginPath();

      ctx.moveTo(
        -rx + 0.3,
        -ry * 0.7
      );

      ctx.quadraticCurveTo(
        -rx - 0.3, 0,
        -rx + 0.3, ry * 0.7
      );

      ctx.strokeStyle = "rgba(32,15,8,.65)";
      ctx.lineWidth = 0.65;
      ctx.stroke();

      // Glossy natural reflection.
      ellipse(
        0.2,
        -ry * 0.38,
        1.9,
        0.5,
        "rgba(255,215,150,.19)"
      );

      // Fine surface texture.
      for (let j = 0; j < 18; j++) {
        const xx =
          Math.sin(i * 17.3 + j * 7.1) * 2.2;

        const yy =
          Math.cos(i * 9.7 + j * 3.8) *
          ry * 0.7;

        ellipse(
          xx, yy,
          0.15, 0.12,
          "rgba(45,22,10,.28)"
        );
      }

      // Tiny sensory hairs along body edges.
      [-1, 1].forEach(side => {
        for (let j = 0; j < 3; j++) {
          const xx = -1.5 + j * 1.5;

          line(
            [
              [xx, side * ry * 0.9],
              [xx - 0.5, side * (ry + 0.9)]
            ],
            "rgba(65,36,18,.55)",
            0.25
          );
        }
      });

      ctx.restore();
    }

    // ==========================================
    // HEAD, EYES AND MOVING ANTENNAE
    // ==========================================

    function drawHead(time) {
      const p = body[0];

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.scale(SIZE, SIZE);

      const gradient = ctx.createRadialGradient(
        1, -1.8, 0.3,
        0, 0, 5.5
      );

      gradient.addColorStop(0, "#d08b50");
      gradient.addColorStop(0.25, "#ad6534");
      gradient.addColorStop(0.55, "#854323");
      gradient.addColorStop(1, "#32190f");

      ellipse(
        0, 0,
        4.8, 4.2,
        gradient
      );

      // Fine head texture.
      for (let i = 0; i < 24; i++) {
        const xx = Math.sin(i * 7.3) * 3.2;
        const yy = Math.cos(i * 4.1) * 2.8;

        ellipse(
          xx, yy,
          0.16, 0.13,
          "rgba(45,22,10,.30)"
        );
      }

      // Glossy reflection.
      ellipse(
        0.5, -1.7,
        2.3, 0.65,
        "rgba(255,220,165,.15)"
      );

      // Small clusters of simple eyes.
      [-1, 1].forEach(side => {
        for (let j = 0; j < 4; j++) {
          ellipse(
            1.5 + (j % 2) * 0.8,
            side * (2.3 + Math.floor(j / 2) * 0.6),
            0.38, 0.35,
            "#15110e"
          );
        }
      });

      // Slightly moving mouthparts.
      const mouthMovement =
        Math.sin(time * 0.008) * 0.25;

      [-1, 1].forEach(side => {
        line(
          [
            [3, side * 1.8],
            [5, side * (1.1 + mouthMovement)],
            [4.4, side * 0.3]
          ],
          "#402316",
          0.8
        );
      });

      // Two independently moving antennae.
      [-1, 1].forEach(side => {
        let ax = 3.4;
        let ay = side * 2.2;

        const segments = 19;

        for (let j = 0; j < segments; j++) {
          const bend =
            side * (0.25 + j * 0.035) +

            Math.sin(
              time * 0.004 +
              j * 0.22 +
              side * 2
            ) * 0.32 +

            Math.sin(
              time * 0.009 -
              j * 0.18
            ) * 0.12;

          const length = 1.35;

          const nx =
            ax + Math.cos(bend) * length;

          const ny =
            ay + Math.sin(bend) * length;

          const thickness =
            Math.max(0.22, 0.9 - j * 0.035);

          // Dark antenna outline.
          line(
            [[ax, ay], [nx, ny]],
            "#4a2b17",
            thickness + 0.2
          );

          // Natural antenna color.
          line(
            [[ax, ay], [nx, ny]],
            j % 2 === 0
              ? "#805025"
              : "#aa733b",
            thickness
          );

          ax = nx;
          ay = ny;
        }
      });

      ctx.restore();
    }

    // ==========================================
    // NATURAL CRAWLING ANIMATION
    // ==========================================

    function animate(time) {
      if (!container.isConnected) {
        observer.disconnect();
        return;
      }

      requestAnimationFrame(animate);

      if (
        !W ||
        !H ||
        !container.getClientRects().length
      ) {
        lastTime = time;
        return;
      }

      const dt = Math.min(
        (time - (lastTime || time)) / 16.67,
        2
      );

      lastTime = time;

      const head = body[0];

      const margin = Math.min(
        30 * SIZE,
        W / 3,
        H / 3
      );

      // Random direction changes and occasional stops.
      if (time > nextTurn) {
        resting = Math.random() < 0.14;

        targetAngle =
          angle + (Math.random() - 0.5) * 2.5;

        nextTurn =
          time + 700 + Math.random() * 2200;
      }

      // Turn naturally away from slide edges.
      if (
        head.x < margin ||
        head.x > W - margin ||
        head.y < margin ||
        head.y > H - margin
      ) {
        targetAngle = Math.atan2(
          H / 2 - head.y,
          W / 2 - head.x
        );

        resting = false;
      }

      // Smooth turning.
      const difference = Math.atan2(
        Math.sin(targetAngle - angle),
        Math.cos(targetAngle - angle)
      );

      angle += difference * 0.055 * dt;

      // Natural changes in crawling speed.
      const desiredSpeed = resting
        ? 0
        : (
            1.05 +
            Math.sin(time * 0.002) * 0.45 +
            Math.sin(time * 0.008) * 0.18
          ) * SIZE;

      speed +=
        (desiredSpeed - speed) * 0.09 * dt;

      // Advance the head.
      head.x +=
        Math.cos(angle) * speed * dt;

      head.y +=
        Math.sin(angle) * speed * dt;

      head.x = Math.max(
        8,
        Math.min(W - 8, head.x)
      );

      head.y = Math.max(
        8,
        Math.min(H - 8, head.y)
      );

      // Flexible body: each segment follows
      // the preceding segment.
      for (let i = 1; i <= N; i++) {
        const previous = body[i - 1];
        const current = body[i];

        const dx = previous.x - current.x;
        const dy = previous.y - current.y;

        const distance =
          Math.hypot(dx, dy) || 0.001;

        const gap = GAP * SIZE;

        current.x =
          previous.x - dx / distance * gap;

        current.y =
          previous.y - dy / distance * gap;
      }

      // Synchronize the leg cycle with crawling speed.
      phase += speed * 0.47 * dt / SIZE;

      ctx.clearRect(0, 0, W, H);

      // ========================================
      // NATURAL BODY SHADOW
      // ========================================

      ctx.save();
      ctx.translate(0.8, 1.4);

      ctx.beginPath();

      ctx.moveTo(
        body[0].x,
        body[0].y
      );

      body.slice(1).forEach(p => {
        ctx.lineTo(p.x, p.y);
      });

      ctx.strokeStyle = "rgba(0,0,0,.17)";
      ctx.lineWidth = 7 * SIZE;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.shadowColor = "rgba(0,0,0,.18)";
      ctx.shadowBlur = 2.5;

      ctx.stroke();
      ctx.restore();

      // Draw all 42 articulated legs.
      for (let i = N; i >= 1; i--) {
        drawLeg(i, -1);
        drawLeg(i, 1);
      }

      // Draw armored body from tail to head.
      for (let i = N; i >= 1; i--) {
        drawSegment(i);
      }

      // Draw head and moving antennae.
      drawHead(time);
    }

    requestAnimationFrame(animate);
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  function init() {
    document
      .querySelectorAll(".svm-crawling-centipede")
      .forEach(initCentipede);
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      init
    );
  } else {
    init();
  }
})();