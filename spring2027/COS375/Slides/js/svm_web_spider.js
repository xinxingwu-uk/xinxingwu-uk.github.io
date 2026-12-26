(() => {
  "use strict";

  // ==========================================
  // SETTINGS
  // ==========================================

  const SIZE = 0.75;
  const WALK_SPEED = 12;
  const WEB_RADIUS = 95;
  const RADIAL_COUNT = 14;
  const SPIRAL_COUNT = 6;

  // Wind settings
  const WIND_ENABLED = true;
  const WIND_STRENGTH = 3.5;
  const WIND_SPEED = 0.85;
  const GUST_STRENGTH = 2.5;
  const GUST_INTERVAL = 8;

  const TAU = Math.PI * 2;

  const clamp = (x, a, b) =>
    Math.max(a, Math.min(b, x));

  const mix = (a, b, t) =>
    a + (b - a) * t;

  const dist = (a, b) =>
    Math.hypot(a[0] - b[0], a[1] - b[1]);

  const smooth = t =>
    t * t * (3 - 2 * t);

  function init(el) {

    if (el.dataset.webSpiderInitialized) return;

    el.dataset.webSpiderInitialized = "true";

    if (getComputedStyle(el).position === "static") {
      el.style.position = "relative";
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

    el.append(canvas);

    const g = canvas.getContext("2d");

    let W = 0;
    let H = 0;
    let S = SIZE;

    let center = [0, 0];
    let radius = WEB_RADIUS;

    let outer = [];
    let anchors = [];
    let tasks = [];
    let threads = [];
    let temporary = [];

    let idx = 0;
    let pos = [0, 0];
    let angle = 0;
    let active = null;

    let last = 0;
    let clock = 0;
    let phase = 0;
    let feet = [];
    let rest = 0;
    let visible = true;

    let gust = 0;
    let gustTarget = 0;
    let nextGust = GUST_INTERVAL;

    // ==========================================
    // ANATOMICAL LEG GEOMETRY
    // ==========================================

    const roots = [
      [5, 2.5],
      [2, 4],
      [-1, 4],
      [-4, 3]
    ];

    const knees = [
      [17, 7],
      [10, 17],
      [-9, 18],
      [-19, 10]
    ];

    const tips = [
      [29, 17],
      [17, 29],
      [-17, 30],
      [-32, 19]
    ];

    // ==========================================
    // NATURAL WIND AND OCCASIONAL GUSTS
    // ==========================================

    function updateWind(dt) {

      if (!WIND_ENABLED) {
        gust = 0;
        return;
      }

      if (clock >= nextGust) {

        gustTarget =
          GUST_STRENGTH *
          (0.6 + Math.random() * 0.8);

        nextGust =
          clock +
          GUST_INTERVAL *
          (0.7 + Math.random() * 0.8);
      }

      // Gradually increase and decrease gusts.

      gust = mix(
        gust,
        gustTarget,
        1 - Math.exp(-1.5 * dt)
      );

      gustTarget *= Math.exp(-0.8 * dt);
    }

    // ==========================================
    // FLEXIBLE WEB DEFORMATION
    // ==========================================

    function windPoint(p) {

      if (!WIND_ENABLED || !radius) {
        return p.slice();
      }

      const dx = p[0] - center[0];
      const dy = p[1] - center[1];

      const r = Math.hypot(dx, dy);

      // Stronger motion near the center.

      let flexibility = clamp(
        1 - r / (radius * 1.28),
        0, 1
      );

      flexibility =
        Math.pow(flexibility, 0.75);

      // Keep supporting anchor points fixed.

      for (const anchor of anchors) {

        const d = dist(p, anchor);

        flexibility *= smooth(
          clamp(
            d / (radius * 0.22),
            0, 1
          )
        );
      }

      const t = clock * WIND_SPEED;

      const strength =
        WIND_STRENGTH + gust;

      // Large, slow horizontal sway.

      const swayX =
        Math.sin(
          t * 1.4 +
          dy / radius * 0.8
        ) * strength;

      // Smaller vertical movement.

      const swayY =
        Math.sin(
          t * 1.1 +
          dx / radius * 0.7
        ) * strength * 0.38;

      // Small traveling vibrations.

      const rippleX =
        Math.sin(
          t * 4.2 +
          r / radius * 7
        ) * strength * 0.12;

      const rippleY =
        Math.cos(
          t * 3.6 +
          dx / radius * 5
        ) * strength * 0.09;

      return [
        p[0] +
        (swayX + rippleX) * flexibility,

        p[1] +
        (swayY + rippleY) * flexibility
      ];
    }

    // ==========================================
    // COORDINATE TRANSFORMATIONS
    // ==========================================

    function world(p) {

      const c = Math.cos(angle);
      const s = Math.sin(angle);

      return [
        pos[0] + S * (p[0] * c - p[1] * s),
        pos[1] + S * (p[0] * s + p[1] * c)
      ];
    }

    function local(p) {

      const x = (p[0] - pos[0]) / S;
      const y = (p[1] - pos[1]) / S;

      const c = Math.cos(angle);
      const s = Math.sin(angle);

      return [
        x * c + y * s,
        -x * s + y * c
      ];
    }

    // Convert a wind-deformed world point
    // into the spider's displayed coordinates.

    function visualLocal(p) {

      const body = windPoint(pos);
      const foot = windPoint(p);

      const x = (foot[0] - body[0]) / S;
      const y = (foot[1] - body[1]) / S;

      const c = Math.cos(angle);
      const s = Math.sin(angle);

      return [
        x * c + y * s,
        -x * s + y * c
      ];
    }

    // Actual rear spinneret position.

    function silkEnd() {
      return world([-29, 0]);
    }

    function visualSilkEnd() {

      const body = windPoint(pos);

      return [
        body[0] - 29 * S * Math.cos(angle),
        body[1] - 29 * S * Math.sin(angle)
      ];
    }

    // ==========================================
    // BASIC DRAWING FUNCTIONS
    // ==========================================

    function line(a, b, color, width) {

      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);

      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = "round";

      g.stroke();
    }

    function oval(x, y, rx, ry, fill) {

      g.beginPath();

      g.ellipse(
        x, y, rx, ry,
        0, 0, TAU
      );

      g.fillStyle = fill;
      g.fill();
    }

    function shade(x, y, r, colors) {

      const gradient =
        g.createRadialGradient(
          x - r * 0.25,
          y - r * 0.35,
          0.1,
          x, y, r
        );

      colors.forEach((color, i) => {

        gradient.addColorStop(
          i / (colors.length - 1),
          color
        );
      });

      return gradient;
    }

    // ==========================================
    // REALISTIC BANDED LEG SEGMENTS
    // ==========================================

    function segment(a, b, w, v, seed) {

      const L = dist(a, b);

      if (L < 0.01) return;

      g.save();

      g.translate(...a);

      g.rotate(
        Math.atan2(
          b[1] - a[1],
          b[0] - a[0]
        )
      );

      const gradient =
        g.createLinearGradient(
          0, -w, 0, w
        );

      [
        "#302016",
        "#a57848",
        "#d2aa76",
        "#805432",
        "#382319"
      ].forEach((color, i) => {

        gradient.addColorStop(
          i / 4,
          color
        );
      });

      g.beginPath();
      g.moveTo(0, -w);

      g.quadraticCurveTo(
        L * 0.5, -w,
        L, -v
      );

      g.lineTo(L, v);

      g.quadraticCurveTo(
        L * 0.5, w,
        0, w
      );

      g.closePath();

      g.fillStyle = gradient;
      g.fill();

      // Dark leg bands.

      g.save();
      g.clip();

      for (const t of [0.18, 0.78]) {

        g.fillStyle =
          "rgba(43,26,16,.75)";

        g.fillRect(
          L * t,
          -w,
          L * 0.13,
          w * 2
        );
      }

      g.restore();

      // Fine sensory hairs.

      for (let i = 0; i < L * 1.3; i++) {

        const t = i / (L * 1.3);
        const x = L * t;

        const y =
          mix(w, v, t) *
          (i % 2 ? 1 : -1);

        const hair =
          0.5 +
          0.7 * Math.abs(
            Math.sin(i * 7 + seed)
          );

        line(
          [x, y],
          [
            x - 0.8,
            y + Math.sign(y) * hair
          ],
          "rgba(60,37,20,.65)",
          0.18
        );
      }

      g.restore();
    }

    // ==========================================
    // EIGHT INDEPENDENT FEET
    // ==========================================

    function resetFeet() {

      feet = [];

      for (let i = 0; i < 4; i++) {

        for (const side of [-1, 1]) {

          const p = world([
            tips[i][0],
            side * tips[i][1]
          ]);

          feet.push({
            i,
            s: side,
            p: p.slice(),
            start: p.slice(),
            end: p.slice(),
            t: 1
          });
        }
      }
    }

    // ==========================================
    // COORDINATED WALKING
    // ==========================================

    function updateFeet(dt) {

      for (const f of feet) {

        if (f.t < 1) {

          f.t = Math.min(
            1,
            f.t + dt / 0.34
          );

          const t = smooth(f.t);

          f.p = [
            mix(f.start[0], f.end[0], t),
            mix(f.start[1], f.end[1], t)
          ];
        }
      }

      const moving =
        feet.filter(f => f.t < 1);

      if (moving.length >= 3) return;

      const candidates = feet
        .filter(f => f.t === 1)
        .map(f => ({
          f,

          p: world([
            tips[f.i][0] + 2,
            f.s * tips[f.i][1]
          ])
        }))
        .sort(
          (a, b) =>
            dist(b.f.p, b.p) -
            dist(a.f.p, a.p)
        );

      for (const { f, p } of candidates) {

        if (dist(f.p, p) < 5 * S) break;

        if (
          moving.some(v =>
            v.s === f.s &&
            Math.abs(v.i - f.i) <= 1
          )
        ) {
          continue;
        }

        f.start = f.p.slice();
        f.end = p.slice();
        f.t = 0;

        break;
      }
    }

    // ==========================================
    // DRAW EIGHT ARTICULATED LEGS
    // ==========================================

    function drawLegs() {

      for (const f of feet) {

        const { i, s } = f;

        const root = [
          roots[i][0],
          s * roots[i][1]
        ];

        // Feet move with the silk in the wind.

        let foot = visualLocal(f.p);

        const lift =
          Math.sin(Math.PI * f.t) * 2;

        const knee = [
          knees[i][0] +
          (foot[0] - tips[i][0]) * 0.35,

          s * knees[i][1] +
          (foot[1] - s * tips[i][1]) *
          0.3 - lift
        ];

        const hip = [
          mix(root[0], knee[0], 0.2),
          mix(root[1], knee[1], 0.2)
        ];

        let ankle = [
          mix(knee[0], foot[0], 0.48) -
          s * 0.6,

          mix(knee[1], foot[1], 0.48)
        ];

        let toe = [
          mix(ankle[0], foot[0], 0.65),
          mix(ankle[1], foot[1], 0.65)
        ];

        // Rear leg gently guides silk.

        if (
          active &&
          i === 3 &&
          s === 1
        ) {

          const reach = Math.pow(
            Math.max(
              0,
              Math.sin(phase * 2)
            ),
            3
          ) * 0.85;

          foot = [
            mix(foot[0], -27, reach),
            mix(foot[1], 5, reach)
          ];

          ankle = [
            mix(ankle[0], -23, reach),
            mix(ankle[1], 12, reach)
          ];

          toe = [
            mix(toe[0], -25, reach),
            mix(toe[1], 8, reach)
          ];
        }

        segment(
          root, hip,
          1.3, 1.1, i
        );

        segment(
          hip, knee,
          1.45, 0.85, i
        );

        segment(
          knee, ankle,
          0.95, 0.6, i
        );

        segment(
          ankle, toe,
          0.65, 0.35, i
        );

        segment(
          toe, foot,
          0.36, 0.13, i
        );

        oval(
          knee[0],
          knee[1],
          0.72, 0.65,
          "#654328"
        );
      }
    }

    // ==========================================
    // LARGE ROUNDED ABDOMEN
    // ==========================================

    function drawAbdomen() {

      g.save();

      g.beginPath();
      g.moveTo(-2, 0);

      g.bezierCurveTo(
        -1, -10,
        -8, -15,
        -17, -13
      );

      g.bezierCurveTo(
        -31, -12,
        -32, 12,
        -17, 13
      );

      g.bezierCurveTo(
        -8, 15,
        -1, 10,
        -2, 0
      );

      g.closePath();

      g.fillStyle = shade(
        -15, 0, 17,
        [
          "#d0aa79",
          "#a47748",
          "#674329",
          "#38271e"
        ]
      );

      g.fill();
      g.clip();

      // Fine natural surface texture.

      for (let i = 0; i < 450; i++) {

        const x =
          -16 + Math.sin(i * 73.13) * 15;

        const y =
          Math.cos(i * 31.7) * 14;

        oval(
          x, y,
          0.22, 0.15,

          i % 2
            ? "#b99365"
            : "rgba(55,32,19,.3)"
        );
      }

      // Dark leaf-like markings.

      for (let i = 0; i < 6; i++) {

        for (const side of [-1, 1]) {

          const x = -7 - i * 3;

          line(
            [x, 0],
            [
              x - 3,
              side * (
                5 + Math.sin(i) * 2
              )
            ],
            "rgba(65,39,23,.45)",
            1.4
          );
        }
      }

      // Cream-colored cross markings.

      const spots = [
        [-7, 0, 1.4],
        [-10, 0, 1.8],
        [-14, 0, 1.4],
        [-18, 0, 1.0],
        [-22, 0, 0.7],

        [-10, -3, 1.4],
        [-11, 3, 1.5],

        [-11, -6, 0.8],
        [-12, 6, 0.9]
      ];

      for (const [x, y, r] of spots) {

        oval(
          x, y,
          r, r * 0.65,
          "#e6d6b4"
        );

        oval(
          x + 0.3,
          y - 0.2,
          r * 0.5,
          r * 0.35,
          "#f5e8cc"
        );
      }

      g.restore();

      // Fine body hairs.

      for (let i = 0; i < 100; i++) {

        const t = i / 100 * TAU;

        const x =
          -16 + 14 * Math.cos(t);

        const y =
          12 * Math.sin(t);

        line(
          [x, y],
          [
            x + 0.7 * Math.cos(t),
            y + 0.7 * Math.sin(t)
          ],
          "rgba(77,49,28,.5)",
          0.2
        );
      }
    }

    // ==========================================
    // CEPHALOTHORAX
    // ==========================================

    function drawCephalothorax() {

      oval(
        1, 0,
        8, 5.8,

        shade(
          1, 0, 8,
          [
            "#d2b08a",
            "#93673e",
            "#4b3020"
          ]
        )
      );

      line(
        [-4, 0],
        [3, 0],
        "rgba(65,38,20,.35)",
        0.65
      );

      for (let i = 0; i < 80; i++) {

        const t = i / 80 * TAU;

        const x = 1 + 7.7 * Math.cos(t);
        const y = 5.6 * Math.sin(t);

        line(
          [x, y],
          [
            x + 0.55 * Math.cos(t),
            y + 0.55 * Math.sin(t)
          ],
          "rgba(77,49,28,.45)",
          0.18
        );
      }
    }

    // ==========================================
    // EYES, MOUTHPARTS AND SPINNERETS
    // ==========================================

    function drawMouthparts() {

      for (const side of [-1, 1]) {

        const movement =
          Math.sin(clock * 2 + side) *
          0.25;

        segment(
          [6, side * 2.8],
          [10, side * (4 + movement)],
          0.7, 0.55, 1
        );

        segment(
          [10, side * (4 + movement)],
          [12, side * 2.5],
          0.55, 0.3, 2
        );

        oval(
          8,
          side * 1.1,
          1.2, 0.8,
          "#56351f"
        );

        // Four small eyes on each side.

        for (let i = 0; i < 4; i++) {

          const x =
            6.8 + (i % 2) * 1.2;

          const y =
            side * (
              0.8 +
              Math.floor(i / 2) * 1.6
            );

          oval(
            x, y,
            0.38, 0.35,
            "#15100c"
          );

          oval(
            x + 0.08,
            y - 0.08,
            0.10, 0.08,
            "rgba(255,255,240,.4)"
          );
        }

        // Spinnerets at the rear.

        oval(
          -29,
          side * 0.9,
          1.2, 0.6,
          "#50351f"
        );
      }
    }

    // ==========================================
    // DRAW COMPLETE SPIDER
    // ==========================================

    function drawSpider() {

      // The spider follows the web's motion.

      const body = windPoint(pos);

      g.save();

      g.translate(...body);
      g.rotate(angle);
      g.scale(S, S);

      drawLegs();

      // Narrow waist.

      oval(
        -5, 0,
        4, 2,
        "#50351f"
      );

      drawAbdomen();
      drawCephalothorax();
      drawMouthparts();

      g.restore();
    }

    // ==========================================
    // NATURAL WEB CONSTRUCTION PLAN
    // ==========================================

    function createWebPlan() {

      tasks = [];
      threads = [];
      temporary = [];

      idx = 0;
      active = null;
      rest = 0;

      const n = RADIAL_COUNT;

      // Irregular radial positions.

      outer = Array.from(
        { length: n },
        (_, i) => {

          const a =
            TAU * i / n +
            0.035 * Math.sin(i * 5);

          const d =
            radius * (
              0.91 +
              0.07 * Math.sin(i * 2.7)
            );

          return [
            center[0] + d * Math.cos(a),
            center[1] + d * Math.sin(a)
          ];
        }
      );

      const hub = center;

      function point(i, t) {

        const p =
          outer[(i + n) % n];

        return [
          mix(hub[0], p[0], t),
          mix(hub[1], p[1], t)
        ];
      }

      function go(
        p,
        kind = null,
        remove = false
      ) {

        tasks.push({
          p: p.slice(),
          kind,
          remove
        });
      }

      // Four fixed supporting anchors.

      const anchorIndices = [
        0,
        Math.floor(n / 4),
        Math.floor(n / 2),
        Math.floor(n * 3 / 4)
      ];

      anchors = anchorIndices.map(i => [

        center[0] +
        (outer[i][0] - center[0]) * 1.25,

        center[1] +
        (outer[i][1] - center[1]) * 1.25
      ]);

      pos = anchors[0].slice();

      // ----------------------------------------
      // Stage 1: Supporting threads
      // ----------------------------------------

      go(outer[0], "frame");
      go(hub, "radial");

      for (
        let j = 1;
        j < anchorIndices.length;
        j++
      ) {

        const i = anchorIndices[j];

        go(outer[i], "radial");
        go(anchors[j], "frame");

        go(outer[i]);
        go(hub);
      }

      // ----------------------------------------
      // Stage 2: Outer supporting frame
      // ----------------------------------------

      go(outer[0]);

      for (let i = 1; i <= n; i++) {

        go(
          outer[i % n],
          "frame"
        );
      }

      // ----------------------------------------
      // Stage 3: Radial threads
      // ----------------------------------------

      go(hub);

      for (let i = 0; i < n; i++) {

        if (!anchorIndices.includes(i)) {

          go(outer[i], "radial");

        } else {

          go(outer[i]);
        }

        go(hub);
      }

      // ----------------------------------------
      // Stage 4: Temporary outward spiral
      // ----------------------------------------

      go(point(0, 0.13));

      for (let i = 1; i <= n * 2; i++) {

        const t =
          0.13 + 0.78 * i / (n * 2);

        go(
          point(i % n, t),
          "temporary"
        );
      }

      // ----------------------------------------
      // Stage 5: Permanent capture spiral
      // ----------------------------------------

      go(outer[0]);
      go(point(0, 0.92));

      const total =
        n * SPIRAL_COUNT;

      for (let i = 1; i <= total; i++) {

        const t =
          0.92 - 0.79 * i / total;

        go(
          point(
            (n - i % n) % n,
            t
          ),

          "capture",
          true
        );
      }

      // ----------------------------------------
      // Stage 6: Return to center
      // ----------------------------------------

      go(hub);

      angle = Math.atan2(
        tasks[0].p[1] - pos[1],
        tasks[0].p[0] - pos[0]
      );

      resetFeet();
    }

    // ==========================================
    // RESPONSIVE CANVAS
    // ==========================================

    function resize() {

      const w = el.clientWidth;
      const h = el.clientHeight;

      if (
        !w ||
        !h ||
        (w === W && h === H)
      ) {
        return;
      }

      W = w;
      H = h;

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2
      );

      canvas.width =
        Math.round(W * dpr);

      canvas.height =
        Math.round(H * dpr);

      g.setTransform(
        dpr, 0, 0, dpr, 0, 0
      );

      radius = Math.min(
        W * 0.24,
        H * 0.29,
        WEB_RADIUS
      );

      S = Math.min(
        SIZE,
        radius / 65
      );

      // Upper-right corner of the slide.

      center = [
        W - radius * 1.25 - 28 * S,
        radius * 1.25 + 28 * S
      ];

      center[0] = clamp(
        center[0],
        W * 0.3,
        W * 0.75
      );

      center[1] = clamp(
        center[1],
        H * 0.3,
        H * 0.7
      );

      createWebPlan();
    }

    // ==========================================
    // NATURAL SILK APPEARANCE
    // ==========================================

    function silkStyle(kind) {

      if (kind === "temporary") {

        return {
          color: "rgba(140,140,140,.25)",
          width: 0.8
        };
      }

      if (kind === "capture") {

        return {
          color: "rgba(125,125,125,.48)",
          width: 0.55
        };
      }

      return {
        color: "rgba(110,110,110,.62)",
        width: 0.8
      };
    }

    // ==========================================
    // FLEXIBLE SILK MOVING WITH WIND
    // ==========================================

    function drawSilk(
      a,
      b,
      kind,
      endOverride = null
    ) {

      const style = silkStyle(kind);

      const length = dist(a, b);

      if (length < 0.01) return;

      // Subdivide long threads so that
      // they bend naturally in the wind.

      const subdivisions = Math.max(
        3,
        Math.ceil(length / 7)
      );

      const naturalEnd = windPoint(b);

      const correction = endOverride
        ? [
            endOverride[0] - naturalEnd[0],
            endOverride[1] - naturalEnd[1]
          ]
        : [0, 0];

      g.beginPath();

      for (
        let i = 0;
        i <= subdivisions;
        i++
      ) {

        const t = i / subdivisions;

        const original = [
          mix(a[0], b[0], t),
          mix(a[1], b[1], t)
        ];

        const p = windPoint(original);

        // Ensure active silk remains attached
        // to the spider's moving spinnerets.

        p[0] += correction[0] * t;
        p[1] += correction[1] * t;

        if (i === 0) {

          g.moveTo(...p);

        } else {

          g.lineTo(...p);
        }
      }

      g.strokeStyle = style.color;
      g.lineWidth = style.width;
      g.lineCap = "round";
      g.lineJoin = "round";

      g.stroke();
    }

    // ==========================================
    // DRAW COMPLETE MOVING WEB
    // ==========================================

    function drawWeb() {

      for (const thread of threads) {

        drawSilk(
          thread.a,
          thread.b,
          thread.kind
        );
      }

      for (const thread of temporary) {

        drawSilk(
          thread.a,
          thread.b,
          thread.kind
        );
      }

      // Silk currently being produced.

      if (active) {

        drawSilk(
          active.a,
          silkEnd(),
          active.kind,
          visualSilkEnd()
        );
      }
    }

    // ==========================================
    // SLOW MOVEMENT AND SILK PRODUCTION
    // ==========================================

    function update(dt) {

      phase += dt * 5;

      // Rest at the center of the finished web.

      if (idx >= tasks.length) {

        rest += dt;

        if (rest > 12 && temporary.length) {

          temporary = [];
        }

        updateFeet(dt);

        return;
      }

      const task = tasks[idx];

      const distance = dist(
        pos,
        task.p
      );

      // Turn before moving.

      if (distance > 0.3) {

        const target = Math.atan2(
          task.p[1] - pos[1],
          task.p[0] - pos[0]
        );

        const delta = Math.atan2(
          Math.sin(target - angle),
          Math.cos(target - angle)
        );

        angle += clamp(
          delta,
          -2 * dt,
          2 * dt
        );

        if (Math.abs(delta) > 0.4) {

          updateFeet(dt);

          return;
        }
      }

      // Begin producing silk.

      if (task.kind && !active) {

        active = {
          a: pos.slice(),
          kind: task.kind
        };
      }

      // Slow down while constructing
      // the capture spiral.

      const speed =
        WALK_SPEED *
        (
          task.kind === "capture"
            ? 0.75
            : 1
        );

      const step = Math.min(
        distance,
        speed * dt
      );

      if (distance > 0.001) {

        pos = [
          mix(
            pos[0],
            task.p[0],
            step / distance
          ),

          mix(
            pos[1],
            task.p[1],
            step / distance
          )
        ];
      }

      updateFeet(dt);

      // Attach completed silk.

      if (distance <= step + 0.01) {

        pos = task.p.slice();

        if (active) {

          const item = {
            a: active.a,
            b: pos.slice(),
            kind: active.kind
          };

          if (active.kind === "temporary") {

            temporary.push(item);

          } else {

            threads.push(item);
          }

          active = null;
        }

        // Gradually remove temporary silk.

        if (task.remove) {

          const rr = dist(
            pos,
            center
          );

          temporary = temporary.filter(
            t =>
              dist(t.b, center) <
              rr + 0.035 * radius
          );
        }

        idx++;
      }
    }

    // ==========================================
    // RESIZE AND VISIBILITY OBSERVERS
    // ==========================================

    const resizeObserver =
      new ResizeObserver(resize);

    resizeObserver.observe(el);

    const intersectionObserver =
      new IntersectionObserver(entries => {

        visible =
          entries[0].isIntersecting;
      });

    intersectionObserver.observe(el);

    resize();

    // ==========================================
    // ANIMATION LOOP
    // ==========================================

    function frame(time) {

      if (!el.isConnected) {

        resizeObserver.disconnect();
        intersectionObserver.disconnect();

        return;
      }

      requestAnimationFrame(frame);

      const dt = Math.min(
        0.05,
        (time - (last || time)) / 1000
      );

      last = time;

      // Pause when the slide is not visible.

      if (
        !visible ||
        document.hidden ||
        !W ||
        !H
      ) {
        return;
      }

      clock += dt;

      // Wind continues even after the spider
      // has finished building its web.

      updateWind(dt);

      update(dt);

      g.clearRect(0, 0, W, H);

      drawWeb();
      drawSpider();
    }

    requestAnimationFrame(frame);
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  function start() {

    document
      .querySelectorAll(".svm-web-spider")
      .forEach(init);
  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      start
    );

  } else {

    start();
  }

})();