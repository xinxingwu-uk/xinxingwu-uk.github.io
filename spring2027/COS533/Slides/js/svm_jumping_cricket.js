(() => {
  const SIZE = 1.0;
  const COUNT = 1;
  const WALK_SPEED = 0.85;
  const JUMP_MIN = 3000;
  const JUMP_MAX = 6000;

  function initCricket(container) {
    if (container.dataset.cricketInitialized) return;
    container.dataset.cricketInitialized = "true";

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
    const TAU = Math.PI * 2;

    const random = (a, b) =>
      a + Math.random() * (b - a);

    const clamp = (x, a, b) =>
      Math.max(a, Math.min(b, x));

    const mix = (a, b, t) =>
      a + (b - a) * t;

    const smooth = t =>
      t * t * (3 - 2 * t);

    const approach = (a, b, rate, dt) =>
      mix(a, b, 1 - Math.pow(1 - rate, dt));

    let W = 0;
    let H = 0;
    let lastTime = 0;
    let clock = 0;

    const crickets = Array.from(
      { length: COUNT },
      () => ({
        x: 0,
        y: 0,
        angle: random(0, TAU),
        targetAngle: random(0, TAU),
        state: "walking",
        nextChange: random(1500, 3000),
        nextJump: random(JUMP_MIN, JUMP_MAX),
        phase: random(0, TAU),
        seed: random(0, 100),
        speed: 0,
        height: 0,
        crouch: 0,
        extension: 0,
        grooming: 0,
        chirping: 0,
        jumpStart: 0,
        jumpDuration: 0,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        initialized: false
      })
    );

    // ==========================================
    // RESPONSIVE CANVAS
    // ==========================================

    function resize() {
      W = container.clientWidth;
      H = container.clientHeight;

      if (!W || !H) return;

      const dpr = Math.min(
        window.devicePixelRatio || 1, 3
      );

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      crickets.forEach(c => {
        if (!c.initialized) {
          c.x = W * random(0.25, 0.75);
          c.y = H * random(0.25, 0.75);
          c.initialized = true;
        }
      });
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
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    // ==========================================
    // INVERSE KINEMATICS
    // ==========================================

    function solveLeg(root, target, L1, L2, side) {
      let dx = target[0] - root[0];
      let dy = target[1] - root[1];

      let distance = Math.hypot(dx, dy);

      if (distance < 0.001) {
        dx = 0;
        dy = side;
        distance = 1;
      }

      const d = clamp(
        distance,
        Math.abs(L1 - L2) + 0.01,
        L1 + L2 - 0.01
      );

      const ux = dx / distance;
      const uy = dy / distance;

      const end = [
        root[0] + ux * d,
        root[1] + uy * d
      ];

      const a =
        (L1 * L1 - L2 * L2 + d * d) /
        (2 * d);

      const h = Math.sqrt(
        Math.max(0, L1 * L1 - a * a)
      );

      const knee = [
        root[0] + ux * a + uy * h * side,
        root[1] + uy * a - ux * h * side
      ];

      return { knee, end };
    }

    // ==========================================
    // FRONT AND MIDDLE LEGS
    // ==========================================

    function drawWalkingLeg(c, index, side, time) {
      const cycle =
        c.phase +
        index * Math.PI +
        (side > 0 ? Math.PI : 0);

      const progress =
        ((cycle / TAU) % 1 + 1) % 1;

      let stride;
      let lift;

      if (progress < 0.72) {
        stride = 1 - 2 * progress / 0.72;
        lift = 0;
      } else {
        const t = (progress - 0.72) / 0.28;
        stride = -Math.cos(Math.PI * t);
        lift = Math.sin(Math.PI * t);
      }

      const walking = clamp(
        c.speed / WALK_SPEED, 0, 1
      );

      const root = [
        index === 0 ? 3.5 : -1,
        side * 3.3
      ];

      const reach = index === 0 ? 13 : 17;
      const direction = index === 0 ? 12 : -4;

      let target = [
        direction +
        stride * walking * 4.5 -
        c.extension * 6,

        side * (
          reach -
          lift * walking * 3.5 -
          c.extension * 4
        )
      ];

      target[0] +=
        Math.sin(
          time * 0.003 + index + side + c.seed
        ) * 0.25;

      target[0] +=
        Math.sin(time * 0.018 + index + side) *
        c.height * 1.3;

      // Grooming movements.
      if (index === 0 && c.grooming > 0.01) {
        const rub =
          Math.sin(time * 0.023 + side) * 2.5;

        target[0] = mix(
          target[0], 13 + rub, c.grooming
        );

        target[1] = mix(
          target[1], side * 1.8, c.grooming
        );
      }

      const { knee, end } = solveLeg(
        root,
        target,
        index === 0 ? 8 : 9,
        index === 0 ? 10.5 : 12,
        side
      );

      const foot = [
        end[0] - 2.5,
        end[1] + side * 1.5
      ];

      // Leg shadow.
      ctx.save();
      ctx.translate(0.6, 0.8);

      line(
        [root, knee, end, foot],
        "rgba(0,0,0,.12)",
        1.2
      );

      ctx.restore();

      // Femur.
      line([root, knee], "#1c1610", 1.9);
      line([root, knee], "#594632", 0.75);

      // Tibia.
      line([knee, end], "#2c2117", 1.0);
      line([knee, end], "#796044", 0.32);

      ellipse(
        knee[0], knee[1],
        0.75, 0.65,
        "#211910"
      );

      // Small spines.
      for (let j = 1; j <= 6; j++) {
        const t = j / 7;
        const x = mix(knee[0], end[0], t);
        const y = mix(knee[1], end[1], t);

        line(
          [[x, y], [x - 1.3, y + side * 1.1]],
          "#392a1c",
          0.32
        );
      }

      line([end, foot], "#33251a", 0.55);

      ellipse(
        end[0], end[1],
        0.4, 0.35,
        "#211810"
      );

      line(
        [
          foot,
          [foot[0] - 0.9, foot[1] + side * 0.5]
        ],
        "#211810",
        0.3
      );
    }

    // ==========================================
    // REALISTIC BACKWARD-ORIENTED HIND LEGS
    // ==========================================

    function drawHindLeg(c, side, time) {
      const walking = clamp(
        c.speed / WALK_SPEED, 0, 1
      );

      const phase =
        c.phase + (side > 0 ? Math.PI : 0);

      const stride =
        Math.sin(phase) * walking;

      const lift =
        Math.max(0, Math.cos(phase)) * walking;

      const extension = c.extension;
      const crouch = c.crouch;

      // Positive X: toward the head.
      // Negative X: toward the rear.

      const root = [-4.5, side * 4.2];

      const femurLength = 20;
      const tibiaLength = 22;

      // ======================================
      // MUSCULAR THIGH
      // ======================================

      const femurAngle =
        Math.PI - side * (
          0.62 +
          crouch * 0.15 -
          extension * 0.40 +
          stride * 0.12
        );

      const knee = [
        root[0] +
        Math.cos(femurAngle) * femurLength,

        root[1] +
        Math.sin(femurAngle) * femurLength
      ];

      // ======================================
      // CORRECTED BACKWARD LOWER LEG
      // ======================================

      const foldedAngle = -1.85;
      const extendedAngle = Math.PI + 0.12;

      const tibiaAngle =
        side * (
          mix(
            foldedAngle,
            extendedAngle - TAU,
            extension
          ) +
          stride * 0.12 -
          lift * 0.08
        );

      // Longer projected lower leg.
      const projectedLength =
        tibiaLength *
        mix(
          0.72 - crouch * 0.06,
          1.0,
          extension
        );

      const ankle = [
        knee[0] +
        Math.cos(tibiaAngle) * projectedLength,

        knee[1] +
        Math.sin(tibiaAngle) * projectedLength
      ];

      // ======================================
      // LEG SHADOW
      // ======================================

      ctx.save();
      ctx.translate(0.8, 1.1);

      line(
        [root, knee],
        "rgba(0,0,0,.14)",
        6
      );

      line(
        [knee, ankle],
        "rgba(0,0,0,.12)",
        1.6
      );

      ctx.restore();

      // ======================================
      // THICK MUSCULAR FEMUR
      // ======================================

      ctx.save();

      ctx.translate(root[0], root[1]);
      ctx.rotate(femurAngle);

      const gradient =
        ctx.createLinearGradient(0, -4.5, 0, 4.5);

      gradient.addColorStop(0, "#100d0a");
      gradient.addColorStop(0.18, "#2b2118");
      gradient.addColorStop(0.40, "#67513a");
      gradient.addColorStop(0.55, "#806548");
      gradient.addColorStop(0.75, "#493522");
      gradient.addColorStop(1, "#17110c");

      ctx.beginPath();

      ctx.moveTo(0, -1.3);

      ctx.bezierCurveTo(
        2, -4.2,
        7, -4.8,
        12, -3.4
      );

      ctx.bezierCurveTo(
        16, -2.3,
        18, -1.5,
        femurLength, -0.85
      );

      ctx.lineTo(femurLength, 0.85);

      ctx.bezierCurveTo(
        16, 2.2,
        8, 4.5,
        3, 3.0
      );

      ctx.quadraticCurveTo(
        -0.5, 1.8,
        0, -1.3
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#17110d";
      ctx.lineWidth = 0.45;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      // Muscular longitudinal ridges.
      for (let j = 0; j < 5; j++) {
        ctx.beginPath();

        ctx.moveTo(
          2, -2.5 + j * 1.2
        );

        ctx.bezierCurveTo(
          6, -3.5 + j * 1.5,
          12, -2 + j * 0.9,
          19, -0.7 + j * 0.35
        );

        ctx.strokeStyle =
          "rgba(20,15,10,.38)";

        ctx.lineWidth = 0.35;
        ctx.stroke();
      }

      // Fine exoskeleton texture.
      for (let i = 0; i < 100; i++) {
        ellipse(
          1 + (i * 7.31) % 19,
          Math.sin(i * 5.7) * 4,

          0.13, 0.10,

          i % 2
            ? "rgba(180,150,110,.18)"
            : "rgba(15,10,5,.22)"
        );
      }

      ctx.restore();
      ctx.restore();

      // ======================================
      // KNEE JOINT
      // ======================================

      ellipse(
        knee[0], knee[1],
        1.15, 1.0,
        "#21190f"
      );

      ellipse(
        knee[0] - 0.2,
        knee[1] - 0.2,
        0.55, 0.45,
        "#59432c"
      );

      // ======================================
      // LONG SPINY HIND TIBIA
      // ======================================

      ctx.save();

      ctx.translate(knee[0], knee[1]);
      ctx.rotate(tibiaAngle);

      const tibiaGradient =
        ctx.createLinearGradient(0, -1, 0, 1);

      tibiaGradient.addColorStop(0, "#21190f");
      tibiaGradient.addColorStop(0.4, "#71563a");
      tibiaGradient.addColorStop(0.65, "#493522");
      tibiaGradient.addColorStop(1, "#21170f");

      ctx.beginPath();

      ctx.moveTo(0, -0.95);

      ctx.quadraticCurveTo(
        projectedLength * 0.5, -0.75,
        projectedLength, -0.30
      );

      ctx.lineTo(projectedLength, 0.30);

      ctx.quadraticCurveTo(
        projectedLength * 0.5, 0.75,
        0, 0.95
      );

      ctx.closePath();

      ctx.fillStyle = tibiaGradient;
      ctx.fill();

      // Two rows of tibial spines.
      for (let j = 0; j < 8; j++) {
        const x =
          projectedLength * (0.15 + j * 0.10);

        const spineLength =
          0.8 + j * 0.08;

        [-1, 1].forEach(s => {
          ctx.beginPath();

          ctx.moveTo(x, s * 0.55);

          ctx.lineTo(
            x - 0.9,
            s * (spineLength + 0.55)
          );

          ctx.lineTo(x + 0.45, s * 0.55);

          ctx.closePath();

          ctx.fillStyle = "#352719";
          ctx.fill();
        });
      }

      ctx.restore();

      // ======================================
      // REAR FEET EXTEND BEHIND THE ABDOMEN
      // ======================================

      const footAngle =
        Math.PI - side * (
          0.22 -
          extension * 0.15 +
          stride * 0.08
        );

      ellipse(
        ankle[0], ankle[1],
        0.55, 0.45,
        "#21170f"
      );

      let x = ankle[0];
      let y = ankle[1];

      // Longer, naturally segmented rear feet.
      const lengths = [4.5, 2.8, 1.8];

      for (let j = 0; j < 3; j++) {
        const angle =
          footAngle - side * j * 0.12;

        const nx =
          x + Math.cos(angle) * lengths[j];

        const ny =
          y + Math.sin(angle) * lengths[j];

        line(
          [[x, y], [nx, ny]],
          "#35271b",
          0.70 - j * 0.14
        );

        ellipse(
          nx, ny,
          0.25, 0.22,
          "#21170f"
        );

        x = nx;
        y = ny;
      }

      // Tiny paired terminal claws.
      [-1, 1].forEach(s => {
        line(
          [
            [x, y],
            [
              x + Math.cos(
                footAngle + s * 0.5
              ) * 1.1,

              y + Math.sin(
                footAngle + s * 0.5
              ) * 1.1
            ]
          ],
          "#21170f",
          0.3
        );
      });
    }

    // ==========================================
    // SEGMENTED ABDOMEN
    // ==========================================

    function drawAbdomen(c, time) {
      const breathing =
        1 +
        Math.sin(time * 0.004 + c.seed) *
        0.015;

      ctx.save();

      ctx.scale(
        1 - c.crouch * 0.04,
        breathing
      );

      const gradient =
        ctx.createLinearGradient(0, -7, 0, 7);

      gradient.addColorStop(0, "#100e0b");
      gradient.addColorStop(0.22, "#29231c");
      gradient.addColorStop(0.45, "#494035");
      gradient.addColorStop(0.62, "#352c23");
      gradient.addColorStop(1, "#100d0a");

      ctx.beginPath();

      ctx.moveTo(1, -4.8);

      ctx.bezierCurveTo(
        -5, -7.2,
        -16, -7.4,
        -23, -3.8
      );

      ctx.quadraticCurveTo(-27, 0, -23, 3.8);

      ctx.bezierCurveTo(
        -16, 7.4,
        -5, 7.2,
        1, 4.8
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#15110d";
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      for (let i = 0; i < 10; i++) {
        const x = -2 - i * 2.4;

        ctx.beginPath();
        ctx.moveTo(x, -8);
        ctx.quadraticCurveTo(x - 1.7, 0, x, 8);

        ctx.strokeStyle = "rgba(8,6,4,.65)";
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }

      for (let i = 0; i < 160; i++) {
        ellipse(
          -((i * 7.31) % 26),
          Math.sin(i * 5.7) * 7,
          0.13, 0.10,

          i % 2
            ? "rgba(160,140,110,.15)"
            : "rgba(0,0,0,.22)"
        );
      }

      ctx.restore();
      ctx.restore();

      // Two rear sensory cerci.
      [-1, 1].forEach(side => {
        let x = -23;
        let y = side * 2.2;

        for (let i = 0; i < 12; i++) {
          const angle =
            Math.PI - side * (
              0.35 +
              Math.sin(
                time * 0.004 -
                i * 0.2 +
                c.seed
              ) * 0.12
            );

          const nx =
            x + Math.cos(angle) * 1.25;

          const ny =
            y + Math.sin(angle) * 1.25;

          line(
            [[x, y], [nx, ny]],
            "#403124",
            Math.max(0.12, 1.0 - i * 0.075)
          );

          line(
            [[x, y], [x - 0.6, y + side * 0.8]],
            "rgba(60,45,30,.5)",
            0.15
          );

          x = nx;
          y = ny;
        }
      });
    }

    // ==========================================
    // TEXTURED FOREWINGS
    // ==========================================

    function drawWing(c, side, time) {
      ctx.save();

      ctx.translate(-1, side * 0.15);

      const vibration =
        Math.sin(time * 0.13) *
        c.chirping * 0.045;

      ctx.rotate(
        side * (
          c.chirping * 0.10 + vibration
        )
      );

      ctx.scale(1, side);

      const gradient =
        ctx.createLinearGradient(0, 0, 0, 7);

      gradient.addColorStop(0, "#14110e");
      gradient.addColorStop(0.3, "#302820");
      gradient.addColorStop(0.65, "#504234");
      gradient.addColorStop(1, "#211a14");

      ctx.beginPath();
      ctx.moveTo(0, -0.6);

      ctx.bezierCurveTo(
        -6, -1,
        -16, -0.5,
        -25, 0.8
      );

      ctx.bezierCurveTo(
        -24, 3.7,
        -16, 6.6,
        -8, 6.2
      );

      ctx.bezierCurveTo(
        -3, 6,
        1, 4.3,
        0, -0.6
      );

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#17120e";
      ctx.lineWidth = 0.55;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      // Longitudinal wing veins.
      for (let j = 0; j < 7; j++) {
        ctx.beginPath();

        ctx.moveTo(-1, 0.1 + j * 0.85);

        ctx.bezierCurveTo(
          -7, 0.3 + j * 0.9,
          -17, 0.5 + j * 0.8,
          -25, 0.8 + j * 0.5
        );

        ctx.strokeStyle =
          "rgba(15,10,7,.65)";

        ctx.lineWidth = 0.4;
        ctx.stroke();
      }

      // Cross-veins.
      for (let i = 0; i < 20; i++) {
        const x = -3 - i * 1.05;

        for (let j = 0; j < 5; j++) {
          const y =
            0.4 + j * 1.15 +
            Math.sin(i * 2.7 + j) * 0.2;

          line(
            [[x, y], [x - 0.9, y + 1.15]],
            "rgba(22,15,10,.45)",
            0.23
          );
        }
      }

      for (let i = 0; i < 100; i++) {
        ellipse(
          -((i * 7.17) % 25),
          (i * 3.71) % 6.5,
          0.12, 0.08,
          "rgba(160,135,100,.12)"
        );
      }

      line(
        [
          [-2, 1],
          [-8, 1.25],
          [-15, 1.4],
          [-21, 1.8]
        ],
        "rgba(185,155,115,.16)",
        0.55
      );

      ctx.restore();
      ctx.restore();
    }

    // ==========================================
    // THORAX AND PRONOTUM
    // ==========================================

    function drawThorax() {
      const gradient =
        ctx.createRadialGradient(
          2, -2, 0.4,
          0, 0, 7
        );

      gradient.addColorStop(0, "#51483c");
      gradient.addColorStop(0.25, "#302921");
      gradient.addColorStop(0.6, "#1d1914");
      gradient.addColorStop(1, "#0e0c09");

      ctx.beginPath();
      ctx.moveTo(5.5, -4.8);

      ctx.quadraticCurveTo(0, -6.8, -5, -5.3);
      ctx.quadraticCurveTo(-6, 0, -5, 5.3);
      ctx.quadraticCurveTo(0, 6.8, 5.5, 4.8);
      ctx.quadraticCurveTo(7, 0, 5.5, -4.8);

      ctx.closePath();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "#100d09";
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.save();
      ctx.clip();

      for (let i = 0; i < 100; i++) {
        ellipse(
          Math.sin(i * 7.1) * 4.5,
          Math.cos(i * 4.3) * 5,
          0.13, 0.11,

          i % 2
            ? "rgba(160,140,110,.19)"
            : "rgba(5,4,3,.28)"
        );
      }

      ctx.beginPath();
      ctx.moveTo(4.8, -3.8);
      ctx.quadraticCurveTo(0, -5.4, -3.8, -4.3);

      ctx.strokeStyle =
        "rgba(180,155,120,.19)";

      ctx.lineWidth = 0.65;
      ctx.stroke();

      ctx.restore();
    }

    // ==========================================
    // HEAD AND COMPOUND EYES
    // ==========================================

    function drawHead(c, time) {
      const gradient =
        ctx.createRadialGradient(
          8, -1.8, 0.3,
          7, 0, 5.5
        );

      gradient.addColorStop(0, "#514438");
      gradient.addColorStop(0.35, "#30271e");
      gradient.addColorStop(0.7, "#1c1712");
      gradient.addColorStop(1, "#0c0a08");

      ellipse(7.2, 0, 5.1, 4.7, gradient);

      for (let i = 0; i < 60; i++) {
        ellipse(
          7.2 + Math.sin(i * 7.3) * 4,
          Math.cos(i * 5.7) * 3.8,
          0.12, 0.10,
          "rgba(150,125,95,.12)"
        );
      }

      [-1, 1].forEach(side => {
        const eyeGradient =
          ctx.createRadialGradient(
            8.5, side * 2.8, 0.1,
            8, side * 3.3, 2
          );

        eyeGradient.addColorStop(0, "#48433a");
        eyeGradient.addColorStop(0.35, "#25231e");
        eyeGradient.addColorStop(1, "#090908");

        ellipse(
          8, side * 3.3,
          2.1, 1.7,
          eyeGradient
        );

        for (let i = 0; i < 30; i++) {
          ellipse(
            8 + Math.sin(i * 4.7) * 1.5,

            side * 3.3 +
            Math.cos(i * 7.1) * 1.15,

            0.12, 0.11,
            "rgba(115,105,90,.25)"
          );
        }

        ellipse(
          8.5, side * 2.8,
          0.5, 0.32,
          "rgba(220,205,170,.24)"
        );
      });

      // Moving mouthparts.
      const chewing =
        Math.sin(time * 0.009 + c.seed) * 0.45;

      [-1, 1].forEach(side => {
        ctx.beginPath();

        ctx.moveTo(10, side * 1.8);

        ctx.quadraticCurveTo(
          12.5,
          side * (1.3 + chewing),
          11.8,
          side * 0.2
        );

        ctx.lineTo(10.5, side * 0.6);
        ctx.closePath();

        ctx.fillStyle = "#2b1e14";
        ctx.fill();

        const palp =
          Math.sin(
            time * 0.011 + side + c.seed
          ) * 0.6;

        line(
          [
            [10, side * 2.3],
            [12.5, side * (3 + palp)],
            [14, side * (2.5 + palp)]
          ],
          "#57412d",
          0.65
        );
      });
    }

    // ==========================================
    // LONG FLEXIBLE ANTENNAE
    // ==========================================

    function drawAntenna(c, side, time) {
      let x = 9.5;
      let y = side * 2.2;

      ellipse(
        x, y, 0.65, 0.6, "#3b2c1e"
      );

      const segments = 36;

      for (let i = 0; i < segments; i++) {
        const t = i / segments;

        const sweep =
          Math.sin(
            time * 0.0035 +
            c.seed +
            side * 1.8
          ) * 0.38;

        const wave =
          Math.sin(
            time * 0.007 -
            i * 0.16 +
            side
          ) * 0.23;

        let angle =
          side * (0.28 + t * 0.65) +
          sweep + wave -
          side * c.extension * t * 0.6;

        angle +=
          side *
          c.grooming *
          Math.sin(t * Math.PI) *
          0.45;

        const length = 1.6;

        const nx =
          x + Math.cos(angle) * length;

        const ny =
          y + Math.sin(angle) * length;

        const width = Math.max(
          0.10,
          0.75 * Math.pow(1 - t, 0.8)
        );

        line(
          [[x, y], [nx, ny]],
          "#302318",
          width
        );

        line(
          [[x, y], [nx, ny]],
          "rgba(150,120,80,.35)",
          width * 0.30
        );

        x = nx;
        y = ny;
      }
    }

    // ==========================================
    // MOVEMENT BOUNDARIES
    // ==========================================

    function bounds() {
      return {
        mx: Math.min(76 * SIZE, W / 3),
        my: Math.min(76 * SIZE, H / 3)
      };
    }

    // ==========================================
    // START JUMPING
    // ==========================================

    function startJump(c, time) {
      const { mx, my } = bounds();

      const distance =
        random(80, 200) * SIZE;

      c.startX = c.x;
      c.startY = c.y;

      c.endX = clamp(
        c.x + Math.cos(c.angle) * distance,
        mx,
        W - mx
      );

      c.endY = clamp(
        c.y + Math.sin(c.angle) * distance,
        my,
        H - my
      );

      if (
        Math.hypot(
          c.endX - c.x,
          c.endY - c.y
        ) < 20 * SIZE
      ) {
        c.endX = clamp(
          W / 2 + random(-30, 30),
          mx,
          W - mx
        );

        c.endY = clamp(
          H / 2 + random(-30, 30),
          my,
          H - my
        );
      }

      c.angle = Math.atan2(
        c.endY - c.y,
        c.endX - c.x
      );

      c.targetAngle = c.angle;
      c.jumpStart = time;
      c.jumpDuration = random(350, 600);

      c.state = "jumping";
      c.speed = 0;

      // Powerful backward extension.
      c.extension = 0.85;
    }

    // ==========================================
    // NATURAL BEHAVIOR
    // ==========================================

    function update(c, time, dt) {
      const { mx, my } = bounds();

      let desiredSpeed = 0;
      let targetCrouch = 0;
      let targetExtension = 0;
      let targetGrooming = 0;
      let targetChirping = 0;

      // Prepare to jump.
      if (
        time >= c.nextJump &&
        c.state !== "jumping" &&
        c.state !== "crouching" &&
        c.state !== "landing"
      ) {
        c.state = "crouching";

        c.nextChange =
          time + random(180, 350);

        c.targetAngle =
          Math.atan2(
            H / 2 - c.y,
            W / 2 - c.x
          ) + random(-0.9, 0.9);
      }

      // Jumping.
      if (c.state === "jumping") {
        const t = clamp(
          (time - c.jumpStart) /
          c.jumpDuration,
          0, 1
        );

        c.x = mix(c.startX, c.endX, t);
        c.y = mix(c.startY, c.endY, t);

        c.height = 4 * t * (1 - t);

        // Straighten hind legs backward.
        if (t < 0.15) {
          targetExtension = 1;

        // Fold the legs gradually.
        } else if (t < 0.65) {
          const p = (t - 0.15) / 0.5;

          targetExtension =
            1 - smooth(p);

        // Prepare for landing.
        } else {
          targetExtension = 0;

          targetCrouch =
            (t - 0.65) / 0.35 * 0.5;
        }

        if (t >= 1) {
          c.state = "landing";
          c.nextChange = time + 220;

          c.height = 0;
          c.extension = 0;
          c.crouch = 0.65;

          c.nextJump =
            time + random(JUMP_MIN, JUMP_MAX);
        }

      // Crouching.
      } else if (c.state === "crouching") {
        targetCrouch = 1;

        if (time >= c.nextChange) {
          startJump(c, time);

          targetExtension = 1;
          targetCrouch = 0;
        }

      // Landing.
      } else if (c.state === "landing") {
        targetCrouch = 0.65;

        if (time >= c.nextChange) {
          c.state = "resting";

          c.nextChange =
            time + random(500, 1200);
        }

      // Walking, resting, grooming, chirping.
      } else {
        if (time >= c.nextChange) {
          const r = Math.random();

          if (r < 0.48) {
            c.state = "walking";

            c.targetAngle =
              c.angle + random(-1.6, 1.6);

            c.nextChange =
              time + random(1000, 2500);

          } else if (r < 0.68) {
            c.state = "resting";

            c.nextChange =
              time + random(700, 1600);

          } else if (r < 0.84) {
            c.state = "grooming";

            c.nextChange =
              time + random(1000, 2000);

          } else {
            c.state = "chirping";

            c.nextChange =
              time + random(800, 1800);
          }
        }

        if (c.state === "walking") {
          desiredSpeed =
            WALK_SPEED * (
              1 + Math.sin(time * 0.006) * 0.25
            );

        } else if (c.state === "grooming") {
          targetGrooming = 1;

        } else if (c.state === "chirping") {
          targetChirping =
            Math.sin(time * 0.012) > -0.3
              ? 1 : 0;
        }
      }

      // Smooth posture transitions.
      c.crouch = approach(
        c.crouch, targetCrouch, 0.22, dt
      );

      c.extension = approach(
        c.extension, targetExtension, 0.40, dt
      );

      c.grooming = approach(
        c.grooming, targetGrooming, 0.10, dt
      );

      c.chirping = approach(
        c.chirping, targetChirping, 0.20, dt
      );

      c.speed = approach(
        c.speed, desiredSpeed, 0.16, dt
      );

      // Ground movement.
      if (c.state !== "jumping") {
        const difference = Math.atan2(
          Math.sin(c.targetAngle - c.angle),
          Math.cos(c.targetAngle - c.angle)
        );

        c.angle +=
          difference *
          (1 - Math.pow(0.92, dt));

        c.x +=
          Math.cos(c.angle) *
          c.speed * SIZE * dt;

        c.y +=
          Math.sin(c.angle) *
          c.speed * SIZE * dt;

        c.phase +=
          c.speed * 0.65 * dt;

        if (
          c.x < mx ||
          c.x > W - mx ||
          c.y < my ||
          c.y > H - my
        ) {
          c.targetAngle = Math.atan2(
            H / 2 - c.y,
            W / 2 - c.x
          );
        }

        c.x = clamp(c.x, mx, W - mx);
        c.y = clamp(c.y, my, H - my);
      }
    }

    // ==========================================
    // DRAW COMPLETE CRICKET
    // ==========================================

    function drawCricket(c, time) {
      // Natural shadow.
      ctx.save();

      ctx.translate(c.x + 1, c.y + 2);
      ctx.rotate(c.angle);
      ctx.scale(SIZE, SIZE);

      ctx.shadowBlur =
        2 + c.height * 8;

      ctx.shadowColor =
        "rgba(0,0,0,.18)";

      ellipse(
        -6, 0,
        19, 6,

        `rgba(0,0,0,${0.20 - c.height * 0.13})`
      );

      ctx.restore();

      // Main body.
      ctx.save();

      ctx.translate(
        c.x,
        c.y - c.height * 30 * SIZE
      );

      ctx.rotate(c.angle);

      const scale =
        SIZE * (1 + c.height * 0.04);

      ctx.scale(scale, scale);

      // Rear legs with backward-pointing feet.
      drawHindLeg(c, -1, time);
      drawHindLeg(c, 1, time);

      // Four front and middle legs.
      for (let i = 1; i >= 0; i--) {
        drawWalkingLeg(c, i, -1, time);
        drawWalkingLeg(c, i, 1, time);
      }

      // Body and wings.
      drawAbdomen(c, time);

      drawWing(c, -1, time);
      drawWing(c, 1, time);

      drawThorax();
      drawHead(c, time);

      // Moving antennae.
      drawAntenna(c, -1, time);
      drawAntenna(c, 1, time);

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
        (time - (lastTime || time)) / 16.67,
        2
      );

      lastTime = time;
      clock += dt * 16.67;

      ctx.clearRect(0, 0, W, H);

      crickets.forEach(c => {
        update(c, clock, dt);
        drawCricket(c, clock);
      });
    }

    requestAnimationFrame(animate);
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  function init() {
    document
      .querySelectorAll(".svm-jumping-cricket")
      .forEach(initCricket);
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded", init
    );
  } else {
    init();
  }
})();