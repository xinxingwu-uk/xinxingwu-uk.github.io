(() => {
  "use strict";

  // ==========================================
  // SETTINGS
  // ==========================================

  const SIZE = 1.0;
  const COUNT = 1;

  const WALK_SPEED = 10; // Pixels per second
  const STEP_LENGTH = 9;
  const STEP_DURATION = 0.42;

  const REST_MIN = 2000;
  const REST_MAX = 5000;

  const TAU = Math.PI * 2;

  const random = (a, b) =>
    a + Math.random() * (b - a);

  const clamp = (v, a, b) =>
    Math.max(a, Math.min(b, v));

  const mix = (a, b, t) =>
    a + (b - a) * t;

  const smooth = t =>
    t * t * (3 - 2 * t);

  function initSpider(container) {

    if (container.dataset.spiderInitialized) return;

    container.dataset.spiderInitialized = "true";

    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }

    const canvas = document.createElement("canvas");

    canvas.style.cssText = `
      position:absolute;
      inset:0;
      width:100%;
      height:100%;
      pointer-events:none;
      z-index:9999;
    `;

    container.appendChild(canvas);

    const ctx = canvas.getContext("2d");

    let W = 0;
    let H = 0;
    let lastTime = 0;
    let clock = 0;

    // ==========================================
    // ANATOMICAL LEG GEOMETRY
    // ==========================================

    // Positive X points toward the head.
    // Negative X points toward the abdomen.
    // Z represents height above the ground.

    const anatomy = [
      {
        root: [5.5, 3.2, 4.5],
        knee: [18, 11, 12],
        foot: [32, 18, 0]
      },
      {
        root: [2.5, 4.5, 4.5],
        knee: [9, 22, 14],
        foot: [17, 35, 0]
      },
      {
        root: [-1, 4.5, 4.2],
        knee: [-10, 22, 13],
        foot: [-18, 33, 0]
      },
      {
        root: [-4, 3.5, 4],
        knee: [-22, 12, 11],
        foot: [-36, 20, 0]
      }
    ];

    // ==========================================
    // CREATE SPIDERS
    // ==========================================

    const spiders = Array.from(
      { length: COUNT },
      () => ({
        x: 0,
        y: 0,
        angle: random(0, TAU),
        targetAngle: random(0, TAU),
        speed: 0,
        seed: random(0, 100),
        state: "walking",
        nextChange: random(6000, 12000),
        legs: [],
        initialized: false,
        nextGroup: 0,
        bodyBob: 0
      })
    );

    // ==========================================
    // COORDINATE TRANSFORMATIONS
    // ==========================================

    function localToWorld(s, x, y) {

      const c = Math.cos(s.angle);
      const q = Math.sin(s.angle);

      return [
        s.x + (x * c - y * q) * SIZE,
        s.y + (x * q + y * c) * SIZE
      ];
    }

    function worldToLocal(s, x, y) {

      const dx = (x - s.x) / SIZE;
      const dy = (y - s.y) / SIZE;

      const c = Math.cos(s.angle);
      const q = Math.sin(s.angle);

      return [
        dx * c + dy * q,
        -dx * q + dy * c
      ];
    }

    // Project raised anatomical joints
    // onto the two-dimensional canvas.

    function project(p) {
      return [
        p[0],
        p[1] - p[2] * 0.38
      ];
    }

    // ==========================================
    // INITIALIZE EIGHT FEET
    // ==========================================

    function initializeLegs(s) {

      s.legs = [];

      for (let index = 0; index < 4; index++) {

        for (const side of [-1, 1]) {

          const a = anatomy[index];

          const foot = localToWorld(
            s,
            a.foot[0],
            side * a.foot[1]
          );

          s.legs.push({
            index,
            side,

            group:
              (index + (side > 0 ? 1 : 0)) % 2,

            x: foot[0],
            y: foot[1],

            startX: foot[0],
            startY: foot[1],

            targetX: foot[0],
            targetY: foot[1],

            progress: 0,
            height: 0,
            stepping: false,

            femurLength: Math.hypot(
              a.knee[0] - a.root[0],
              a.knee[1] - a.root[1],
              a.knee[2] - a.root[2]
            ),

            distalLength: Math.hypot(
              a.foot[0] - a.knee[0],
              a.foot[1] - a.knee[1],
              a.foot[2] - a.knee[2]
            )
          });
        }
      }
    }

    // ==========================================
    // RESPONSIVE CANVAS
    // ==========================================

    function resize() {

      W = container.clientWidth;
      H = container.clientHeight;

      if (!W || !H) return;

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        3
      );

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      ctx.setTransform(
        dpr, 0, 0, dpr, 0, 0
      );

      spiders.forEach(s => {

        if (!s.initialized) {

          s.x = W * random(0.3, 0.7);
          s.y = H * random(0.3, 0.7);

          s.initialized = true;

          initializeLegs(s);

        } else {

          s.x = clamp(s.x, 0, W);
          s.y = clamp(s.y, 0, H);

          initializeLegs(s);
        }
      });
    }

    const observer = new ResizeObserver(resize);

    observer.observe(container);

    resize();

    // ==========================================
    // BASIC DRAWING
    // ==========================================

    function line(points, color, width) {

      ctx.beginPath();

      ctx.moveTo(
        points[0][0],
        points[0][1]
      );

      for (let i = 1; i < points.length; i++) {

        ctx.lineTo(
          points[i][0],
          points[i][1]
        );
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.stroke();
    }

    function ellipse(x, y, rx, ry, color) {

      ctx.beginPath();

      ctx.ellipse(
        x, y, rx, ry,
        0, 0, TAU
      );

      ctx.fillStyle = color;
      ctx.fill();
    }

    // ==========================================
    // REALISTIC TAPERED LEG SEGMENTS
    // ==========================================

    function drawSegment(a, b, w1, w2, seed) {

      const dx = b[0] - a[0];
      const dy = b[1] - a[1];

      const length = Math.hypot(dx, dy);

      if (length < 0.01) return;

      ctx.save();

      ctx.translate(a[0], a[1]);
      ctx.rotate(Math.atan2(dy, dx));

      const gradient =
        ctx.createLinearGradient(
          0, -w1, 0, w1
        );

      gradient.addColorStop(0, "#080706");
      gradient.addColorStop(0.20, "#211b17");
      gradient.addColorStop(0.40, "#55483c");
      gradient.addColorStop(0.55, "#40362c");
      gradient.addColorStop(0.80, "#201914");
      gradient.addColorStop(1, "#090706");

      ctx.beginPath();

      ctx.moveTo(0, -w1);

      ctx.bezierCurveTo(
        length * 0.25, -w1 * 1.06,
        length * 0.75, -w2 * 1.15,
        length, -w2
      );

      ctx.lineTo(length, w2);

      ctx.bezierCurveTo(
        length * 0.75, w2 * 1.15,
        length * 0.25, w1 * 1.06,
        0, w1
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#120e0b";
      ctx.lineWidth = 0.25;
      ctx.stroke();

      // Subtle longitudinal highlights.

      line(
        [
          [length * 0.08, -w1 * 0.35],
          [length * 0.48, -w1 * 0.25],
          [length * 0.90, -w2 * 0.25]
        ],
        "rgba(180,160,130,.18)",
        0.28
      );

      // Fine leg hairs.

      const hairs = Math.ceil(length * 2.5);

      for (let i = 0; i < hairs; i++) {

        const t = (i + 0.5) / hairs;
        const x = length * t;

        const width = mix(w1, w2, t);

        const side = i % 2 ? 1 : -1;

        const h =
          0.45 +
          Math.abs(
            Math.sin(i * 7.31 + seed)
          ) * 1.15;

        line(
          [
            [x, side * width],
            [
              x - h * 0.65,
              side * (width + h)
            ]
          ],
          "rgba(35,27,20,.75)",
          0.19
        );
      }

      ctx.restore();
    }

    // ==========================================
    // 3D VECTOR OPERATIONS
    // ==========================================

    function subtract(a, b) {

      return [
        a[0] - b[0],
        a[1] - b[1],
        a[2] - b[2]
      ];
    }

    function magnitude(v) {

      return Math.hypot(
        v[0], v[1], v[2]
      );
    }

    function normalize(v) {

      const d = magnitude(v) || 1;

      return [
        v[0] / d,
        v[1] / d,
        v[2] / d
      ];
    }

    function dot(a, b) {

      return (
        a[0] * b[0] +
        a[1] * b[1] +
        a[2] * b[2]
      );
    }

    function interpolate3D(a, b, t) {

      return [
        mix(a[0], b[0], t),
        mix(a[1], b[1], t),
        mix(a[2], b[2], t)
      ];
    }

    // ==========================================
    // 3D-INSPIRED INVERSE KINEMATICS
    // ==========================================

    function solveLeg(root, foot, preferred, L1, L2) {

      const delta = subtract(foot, root);

      const distance = magnitude(delta);

      const direction = normalize(delta);

      // Preserve segment lengths whenever
      // the target is within reach.

      const d = clamp(
        distance,
        Math.abs(L1 - L2) + 0.01,
        L1 + L2 - 0.01
      );

      const end = [
        root[0] + direction[0] * d,
        root[1] + direction[1] * d,
        root[2] + direction[2] * d
      ];

      const a =
        (L1 * L1 - L2 * L2 + d * d) /
        (2 * d);

      const h = Math.sqrt(
        Math.max(0, L1 * L1 - a * a)
      );

      // Keep the knee raised and oriented
      // toward its natural anatomical position.

      const preference =
        subtract(preferred, root);

      const parallel =
        dot(preference, direction);

      let bend = [
        preference[0] - direction[0] * parallel,
        preference[1] - direction[1] * parallel,
        preference[2] - direction[2] * parallel
      ];

      if (magnitude(bend) < 0.001) {

        bend = [
          -direction[0] * direction[2],
          -direction[1] * direction[2],
          1 - direction[2] * direction[2]
        ];
      }

      bend = normalize(bend);

      const knee = [
        root[0] + direction[0] * a + bend[0] * h,
        root[1] + direction[1] * a + bend[1] * h,
        root[2] + direction[2] * a + bend[2] * h
      ];

      return {
        knee,
        foot: end
      };
    }

    // ==========================================
    // DRAW EIGHT ANATOMICAL LEGS
    // ==========================================

    function drawLeg(s, leg) {

      const a = anatomy[leg.index];
      const side = leg.side;

      const localFoot = worldToLocal(
        s,
        leg.x,
        leg.y
      );

      const root = [
        a.root[0],
        side * a.root[1],
        a.root[2] + s.bodyBob
      ];

      const preferredKnee = [
        a.knee[0],
        side * a.knee[1],
        a.knee[2]
      ];

      const targetFoot = [
        localFoot[0],
        localFoot[1],
        leg.height
      ];

      const solution = solveLeg(
        root,
        targetFoot,
        preferredKnee,
        leg.femurLength,
        leg.distalLength
      );

      const knee = solution.knee;
      const foot = solution.foot;

      // Anatomical subdivisions.

      const hip =
        interpolate3D(root, knee, 0.18);

      const patella =
        interpolate3D(knee, foot, 0.10);

      const ankle =
        interpolate3D(knee, foot, 0.58);

      const tarsus =
        interpolate3D(ankle, foot, 0.72);

      // Ground shadow follows the leg.

      line(
        [
          [root[0], root[1]],
          [knee[0], knee[1]],
          [foot[0], foot[1]]
        ],
        "rgba(0,0,0,.10)",
        1.8
      );

      const p0 = project(root);
      const p1 = project(hip);
      const p2 = project(knee);
      const p3 = project(patella);
      const p4 = project(ankle);
      const p5 = project(tarsus);
      const p6 = project(foot);

      const seed =
        s.seed + leg.index * 3 + side;

      // Coxa and trochanter.

      drawSegment(
        p0, p1,
        1.25, 1.05,
        seed
      );

      // Femur.

      drawSegment(
        p1, p2,
        1.18, 0.85,
        seed
      );

      // Patella.

      drawSegment(
        p2, p3,
        0.90, 0.72,
        seed
      );

      // Tibia.

      drawSegment(
        p3, p4,
        0.76, 0.47,
        seed
      );

      // Metatarsus.

      drawSegment(
        p4, p5,
        0.47, 0.28,
        seed
      );

      // Tarsus.

      drawSegment(
        p5, p6,
        0.28, 0.12,
        seed
      );

      // Dark articulated knee joint.

      ellipse(
        p2[0], p2[1],
        0.82, 0.76,
        "#1c1713"
      );

      ellipse(
        p2[0] - 0.15,
        p2[1] - 0.18,
        0.37, 0.29,
        "#514438"
      );

      // Tiny claws.

      const angle = Math.atan2(
        p6[1] - p5[1],
        p6[0] - p5[0]
      );

      for (const k of [-1, 1]) {

        line(
          [
            p6,
            [
              p6[0] +
              Math.cos(angle + k * 0.4) * 0.9,

              p6[1] +
              Math.sin(angle + k * 0.4) * 0.9
            ]
          ],
          "#100d0a",
          0.20
        );
      }
    }

    // ==========================================
    // NATURAL BODY HAIRS
    // ==========================================

    function bodyHair(cx, cy, rx, ry, seed) {

      for (let i = 0; i < 160; i++) {

        const angle = i / 160 * TAU;

        const x =
          cx + Math.cos(angle) * rx;

        const y =
          cy + Math.sin(angle) * ry;

        const length =
          0.4 +
          Math.abs(
            Math.sin(i * 5.71 + seed)
          ) * 1.3;

        line(
          [
            [x, y],
            [
              x + Math.cos(angle) * length,
              y + Math.sin(angle) * length
            ]
          ],
          "rgba(40,30,23,.72)",
          0.22
        );
      }
    }

    // ==========================================
    // LARGE ROUNDED ABDOMEN
    // ==========================================

    function drawAbdomen(s, time) {

      ctx.save();

      ctx.translate(
        -14,
        -2.1 - s.bodyBob * 0.38
      );

      const breathing =
        1 +
        Math.sin(time * 0.002 + s.seed) *
        0.008;

      ctx.scale(1, breathing);

      const gradient =
        ctx.createRadialGradient(
          -3, -4, 0.6,
          0, 0, 15
        );

      gradient.addColorStop(0, "#62574c");
      gradient.addColorStop(0.15, "#494039");
      gradient.addColorStop(0.40, "#332c27");
      gradient.addColorStop(0.65, "#211c18");
      gradient.addColorStop(0.85, "#14110f");
      gradient.addColorStop(1, "#090807");

      ctx.beginPath();

      ctx.moveTo(11, 0);

      ctx.bezierCurveTo(
        11, -6,
        5, -11,
        -3, -11
      );

      ctx.bezierCurveTo(
        -12, -11,
        -16, -6,
        -16, 0
      );

      ctx.bezierCurveTo(
        -16, 7,
        -11, 11,
        -3, 11
      );

      ctx.bezierCurveTo(
        5, 11,
        11, 6,
        11, 0
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#100d0b";
      ctx.lineWidth = 0.65;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      // Subtle mottled abdominal markings.

      for (let i = 0; i < 7; i++) {

        const x = 6 - i * 2.8;

        for (const side of [-1, 1]) {

          ctx.beginPath();

          ctx.moveTo(
            x + 2,
            side * 1.2
          );

          ctx.quadraticCurveTo(
            x - 1,
            side * 4.8,
            x - 3,
            side * 6.5
          );

          ctx.strokeStyle =
            "rgba(145,125,100,.13)";

          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // Fine irregular body texture.

      for (let i = 0; i < 400; i++) {

        const x =
          Math.sin(i * 7.31) * 16;

        const y =
          Math.cos(i * 5.17) * 11;

        const length =
          0.35 +
          Math.abs(Math.sin(i * 3.7)) * 0.65;

        line(
          [
            [x, y],
            [x - length, y + 0.18]
          ],
          i % 2
            ? "rgba(160,140,115,.17)"
            : "rgba(0,0,0,.28)",

          0.22
        );
      }

      ctx.restore();

      bodyHair(
        -2, 0,
        13.3, 10.5,
        s.seed
      );

      ctx.restore();

      // Small rear spinnerets.

      for (const side of [-1, 1]) {

        ellipse(
          -29.2,
          side * 1.3 - 1.5,
          1.7, 0.9,
          "#28201a"
        );

        ellipse(
          -30.2,
          side * 1.3 - 1.5,
          0.65, 0.55,
          "#100d0a"
        );
      }
    }

    // ==========================================
    // DISTINCT NARROW WAIST
    // ==========================================

    function drawWaist(s) {

      ellipse(
        -5.3,
        -1.7 - s.bodyBob * 0.38,
        4.0, 2.1,
        "#1b1612"
      );
    }

    // ==========================================
    // CEPHALOTHORAX
    // ==========================================

    function drawCephalothorax(s) {

      ctx.save();

      ctx.translate(
        1.5,
        -1.8 - s.bodyBob * 0.38
      );

      const gradient =
        ctx.createRadialGradient(
          2.5, -2.5, 0.3,
          0, 0, 9
        );

      gradient.addColorStop(0, "#6a594a");
      gradient.addColorStop(0.20, "#493b31");
      gradient.addColorStop(0.45, "#322820");
      gradient.addColorStop(0.75, "#1b1612");
      gradient.addColorStop(1, "#0b0908");

      ctx.beginPath();

      ctx.moveTo(8, -3.0);

      ctx.bezierCurveTo(
        4, -6.8,
        -5, -7.2,
        -7, -3.0
      );

      ctx.quadraticCurveTo(
        -8, 0,
        -7, 3.0
      );

      ctx.bezierCurveTo(
        -5, 7.2,
        4, 6.8,
        8, 3.0
      );

      ctx.quadraticCurveTo(
        9, 0,
        8, -3.0
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#100c09";
      ctx.lineWidth = 0.5;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      // Central thoracic groove.

      line(
        [
          [-5, 0],
          [-2, 0],
          [0, 0]
        ],
        "rgba(0,0,0,.45)",
        0.85
      );

      // Radial markings.

      for (let i = 0; i < 5; i++) {

        for (const side of [-1, 1]) {

          line(
            [
              [-3 + i * 1.8, side * 0.8],
              [-5 + i * 2.0, side * 5.7]
            ],
            "rgba(0,0,0,.22)",
            0.55
          );
        }
      }

      for (let i = 0; i < 180; i++) {

        ellipse(
          Math.sin(i * 7.3) * 8,
          Math.cos(i * 4.7) * 6,

          0.13, 0.10,

          i % 2
            ? "rgba(180,160,130,.18)"
            : "rgba(0,0,0,.25)"
        );
      }

      ctx.restore();

      bodyHair(
        0, 0,
        7.6, 5.8,
        s.seed
      );

      ctx.restore();
    }

    // ==========================================
    // EIGHT SMALL EYES
    // ==========================================

    function drawEyes(s) {

      ctx.save();

      ctx.translate(
        0,
        -1.8 - s.bodyBob * 0.38
      );

      const eyes = [
        [8.8, -2.4, 0.43],
        [9.0, -0.8, 0.48],
        [9.0,  0.8, 0.48],
        [8.8,  2.4, 0.43],

        [7.3, -2.8, 0.40],
        [7.5, -0.9, 0.42],
        [7.5,  0.9, 0.42],
        [7.3,  2.8, 0.40]
      ];

      eyes.forEach(([x, y, r]) => {

        const gradient =
          ctx.createRadialGradient(
            x + r * 0.2,
            y - r * 0.3,
            0.02,
            x, y, r
          );

        gradient.addColorStop(0, "#77736a");
        gradient.addColorStop(0.25, "#292724");
        gradient.addColorStop(1, "#020202");

        ellipse(
          x, y,
          r, r * 0.92,
          gradient
        );

        ellipse(
          x + r * 0.15,
          y - r * 0.25,
          r * 0.18,
          r * 0.14,
          "rgba(255,255,245,.5)"
        );
      });

      ctx.restore();
    }

    // ==========================================
    // CHELICERAE AND PEDIPALPS
    // ==========================================

    function drawMouthparts(s, time) {

      ctx.save();

      ctx.translate(
        0,
        -1.8 - s.bodyBob * 0.38
      );

      for (const side of [-1, 1]) {

        // Chelicerae.

        ellipse(
          9.5, side * 1.2,
          1.8, 1.15,
          "#241b15"
        );

        ellipse(
          9.9, side * 1.2,
          0.85, 0.6,
          "#45362a"
        );

        // Small folded fangs.

        line(
          [
            [10.8, side * 1.2],
            [11.8, side * 0.7],
            [11.1, side * 0.25]
          ],
          "#100c09",
          0.4
        );

        const movement =
          Math.sin(
            time * 0.0025 +
            side +
            s.seed
          ) * 0.35;

        // Short pedipalps, not extra legs.

        const root = [
          7.8, side * 3.0
        ];

        const joint = [
          11.3,
          side * (4.1 + movement)
        ];

        const end = [
          13.2,
          side * (2.8 + movement)
        ];

        drawSegment(
          root, joint,
          0.65, 0.5,
          s.seed
        );

        drawSegment(
          joint, end,
          0.5, 0.35,
          s.seed
        );
      }

      ctx.restore();
    }

    // ==========================================
    // GROUND-ANCHORED FOOT MOVEMENT
    // ==========================================

    function startStep(s, leg) {

      const a = anatomy[leg.index];

      const forward =
        s.speed > 0.5
          ? STEP_LENGTH * 0.55
          : 0;

      const target = localToWorld(
        s,
        a.foot[0] + forward,
        leg.side * a.foot[1]
      );

      leg.startX = leg.x;
      leg.startY = leg.y;

      leg.targetX = target[0];
      leg.targetY = target[1];

      leg.progress = 0;
      leg.stepping = true;
    }

    function updateLegs(s, dt) {

      // Move only feet that are currently
      // taking a step. Other feet stay planted.

      s.legs.forEach(leg => {

        if (!leg.stepping) {

          leg.height = 0;
          return;
        }

        leg.progress += dt / STEP_DURATION;

        const t = clamp(
          leg.progress, 0, 1
        );

        const p = smooth(t);

        leg.x = mix(
          leg.startX,
          leg.targetX,
          p
        );

        leg.y = mix(
          leg.startY,
          leg.targetY,
          p
        );

        // Lift the foot during the swing phase.

        leg.height =
          Math.sin(Math.PI * t) * 4.5;

        if (t >= 1) {

          leg.stepping = false;
          leg.height = 0;

          leg.x = leg.targetX;
          leg.y = leg.targetY;
        }
      });

      // Wait until the current group has landed.

      if (s.legs.some(leg => leg.stepping)) {
        return;
      }

      const groups = [[], []];

      for (const leg of s.legs) {

        const a = anatomy[leg.index];

        const desired = localToWorld(
          s,
          a.foot[0],
          leg.side * a.foot[1]
        );

        const error = Math.hypot(
          leg.x - desired[0],
          leg.y - desired[1]
        );

        groups[leg.group].push({
          leg,
          error
        });
      }

      const errors = groups.map(group =>
        Math.max(...group.map(v => v.error))
      );

      let group = s.nextGroup;

      if (errors[1 - group] > STEP_LENGTH * SIZE * 1.4) {

        group = 1 - group;
      }

      const threshold =
        s.speed > 0.5
          ? STEP_LENGTH * SIZE * 0.65
          : STEP_LENGTH * SIZE * 0.85;

      if (errors[group] > threshold) {

        groups[group].forEach(({ leg }) => {

          startStep(s, leg);
        });

        s.nextGroup = 1 - group;
      }
    }

    // ==========================================
    // SLOW NATURAL BEHAVIOR
    // ==========================================

    function update(s, time, dt) {

      const mx = Math.min(
        46 * SIZE,
        W / 3
      );

      const my = Math.min(
        46 * SIZE,
        H / 3
      );

      if (time >= s.nextChange) {

        const r = Math.random();

        if (r < 0.55) {

          s.state = "walking";

          s.targetAngle =
            s.angle + random(-0.65, 0.65);

          s.nextChange =
            time + random(5000, 10000);

        } else if (r < 0.90) {

          s.state = "resting";

          s.nextChange =
            time + random(REST_MIN, REST_MAX);

        } else {

          s.state = "turning";

          s.targetAngle =
            s.angle + random(-1.5, 1.5);

          s.nextChange =
            time + random(1500, 2500);
        }
      }

      // No sudden running.

      let targetSpeed = 0;

      if (s.state === "walking") {

        targetSpeed =
          WALK_SPEED *
          (
            1 +
            Math.sin(time * 0.0015 + s.seed) *
            0.08
          );
      }

      s.speed = mix(
        s.speed,
        targetSpeed,
        1 - Math.exp(-3.5 * dt)
      );

      // Avoid the edges.

      const lookAhead = 15 * SIZE;

      const nextX =
        s.x + Math.cos(s.angle) * lookAhead;

      const nextY =
        s.y + Math.sin(s.angle) * lookAhead;

      if (
        nextX < mx ||
        nextX > W - mx ||
        nextY < my ||
        nextY > H - my
      ) {

        s.targetAngle = Math.atan2(
          H / 2 - s.y,
          W / 2 - s.x
        );
      }

      // Gentle direction changes.

      const difference = Math.atan2(
        Math.sin(s.targetAngle - s.angle),
        Math.cos(s.targetAngle - s.angle)
      );

      const turn = clamp(
        difference,
        -0.45 * dt,
        0.45 * dt
      );

      s.angle += turn;

      // Slow translation.

      s.x +=
        Math.cos(s.angle) *
        s.speed * SIZE * dt;

      s.y +=
        Math.sin(s.angle) *
        s.speed * SIZE * dt;

      s.x = clamp(s.x, mx, W - mx);
      s.y = clamp(s.y, my, H - my);

      // Very subtle body movement.

      const walking = clamp(
        s.speed / WALK_SPEED,
        0, 1
      );

      s.bodyBob =
        Math.sin(time * 0.006) *
        0.18 * walking;

      updateLegs(s, dt);
    }

    // ==========================================
    // SOFT REALISTIC BODY SHADOW
    // ==========================================

    function drawShadow(s) {

      ctx.save();

      ctx.translate(
        s.x + 1,
        s.y + 2
      );

      ctx.rotate(s.angle);
      ctx.scale(SIZE, SIZE);

      const gradient =
        ctx.createRadialGradient(
          -9, 0, 1,
          -9, 0, 22
        );

      gradient.addColorStop(
        0, "rgba(0,0,0,.20)"
      );

      gradient.addColorStop(
        0.5, "rgba(0,0,0,.10)"
      );

      gradient.addColorStop(
        1, "rgba(0,0,0,0)"
      );

      ellipse(
        -9, 0,
        23, 12,
        gradient
      );

      ctx.restore();
    }

    // ==========================================
    // DRAW COMPLETE SPIDER
    // ==========================================

    function drawSpider(s, time) {

      drawShadow(s);

      ctx.save();

      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.scale(SIZE, SIZE);

      // Eight legs attach only to
      // the cephalothorax.

      const orderedLegs = [...s.legs].sort(
        (a, b) =>
          a.side - b.side ||
          b.index - a.index
      );

      orderedLegs.forEach(leg => {

        drawLeg(s, leg);
      });

      // Distinct anatomical body sections.

      drawWaist(s);
      drawAbdomen(s, time);
      drawCephalothorax(s);

      drawMouthparts(s, time);
      drawEyes(s);

      ctx.restore();
    }

    // ==========================================
    // ANIMATION LOOP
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
        !container.getClientRects().length ||
        document.hidden
      ) {

        lastTime = time;
        return;
      }

      const dt = Math.min(
        (time - (lastTime || time)) / 1000,
        0.04
      );

      lastTime = time;

      clock += dt * 1000;

      ctx.clearRect(0, 0, W, H);

      spiders.forEach(s => {

        update(s, clock, dt);

        drawSpider(s, clock);
      });
    }

    requestAnimationFrame(animate);
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  function init() {

    document
      .querySelectorAll(".svm-crawling-spider")
      .forEach(initSpider);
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