(() => {
  const SIZE = 0.85;
  const COUNT = 1;
  const FLIGHT_SPEED = 2.8;

  const ENABLE_BITING = true;
  const SHOW_BITE_MARK = true;

  const HUNGER_MIN = 3000;
  const HUNGER_MAX = 5000;

  function initMosquito(container) {
    if (container.dataset.mosquitoInitialized) return;
    container.dataset.mosquitoInitialized = "true";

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

    let W = 0;
    let H = 0;
    let lastTime = 0;
    let clock = 0;

    const biteMarks = [];

    const mosquitoes = Array.from(
      { length: COUNT },
      () => ({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: random(0, TAU),

        targetX: 0,
        targetY: 0,

        altitude: 1,
        state: "flying",

        nextChange: random(1800, 4000),
        nextTarget: 0,

        phase: random(0, TAU),
        seed: random(0, 100),

        grooming: 0,
        biting: 0,
        blood: 0,

        hungryAt: 0,
        digestionStart: 0,
        digestionBlood: 0,
        digesting: false,

        marked: false,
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

      mosquitoes.forEach(m => {
        if (!m.initialized) {
          m.x = W * random(0.25, 0.75);
          m.y = H * random(0.25, 0.75);

          m.targetX = m.x;
          m.targetY = m.y;

          m.initialized = true;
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

      ctx.ellipse(
        x, y, rx, ry,
        0, 0, TAU
      );

      ctx.fillStyle = fill;
      ctx.fill();
    }

    function approach(a, b, rate, dt) {
      return mix(
        a, b,
        1 - Math.pow(1 - rate, dt)
      );
    }

    // ==========================================
    // ARTICULATED LEG JOINTS
    // ==========================================

    function solveJoint(root, end, L1, L2, side) {
      const dx = end[0] - root[0];
      const dy = end[1] - root[1];

      const distance =
        Math.hypot(dx, dy) || 0.001;

      const d = clamp(
        distance,
        Math.abs(L1 - L2) + 0.001,
        L1 + L2 - 0.001
      );

      const a =
        (L1 * L1 - L2 * L2 + d * d) /
        (2 * d);

      const h = Math.sqrt(
        Math.max(0, L1 * L1 - a * a)
      );

      const ux = dx / distance;
      const uy = dy / distance;

      return [
        root[0] + ux * a + uy * h * side,
        root[1] + uy * a - ux * h * side
      ];
    }

    // ==========================================
    // SIX INDEPENDENTLY MOVING LEGS
    // ==========================================

    function drawLeg(m, index, side, time) {
      const air = m.altitude;
      const ground = 1 - air;

      const cycle =
        m.phase +
        index * Math.PI +
        (side > 0 ? Math.PI : 0);

      const progress =
        ((cycle / TAU) % 1 + 1) % 1;

      let stride = 0;
      let lift = 0;

      if (progress < 0.7) {
        stride = 1 - 2 * progress / 0.7;

      } else {
        const t = (progress - 0.7) / 0.3;

        stride = -Math.cos(Math.PI * t);
        lift = Math.sin(Math.PI * t);
      }

      const walking =
        m.state === "walking" ? 1 : 0;

      const root = [
        1.5 - index * 1.7,
        side * 1.2
      ];

      const direction = [10, -5, -20][index];
      const reach = [15, 20, 25][index];

      // Independent leg movement during flight.
      const flutter =
        Math.sin(
          time * (0.009 + index * 0.002) +
          m.seed + side * 2.1 + index
        );

      const flutter2 =
        Math.sin(
          time * 0.017 +
          index * 1.7 +
          side * 3
        );

      // Small leg adjustments while resting.
      const adjustment =
        Math.sin(
          time * 0.0025 +
          index * 3.1 +
          side + m.seed
        );

      let foot = [
        direction -
        air * 9 +
        flutter * air * 2.2 +
        stride * ground * walking * 4 +
        adjustment * ground * 0.25,

        side * (
          reach -
          air * 5 +
          flutter2 * air * 1.8 -
          lift * ground * walking * 3
        )
      ];

      // Extend front legs before landing.
      if (m.state === "landing" && index === 0) {
        foot[0] += 3 * ground;
        foot[1] += side * 2 * ground;
      }

      // Adjust posture during biting and feeding.
      if (m.biting > 0.01) {
        foot[0] +=
          [4, 1, -2][index] * m.biting;

        foot[1] *=
          1 - m.biting * 0.13;

        foot[0] +=
          Math.sin(time * 0.008 + index) *
          m.biting * 0.3;
      }

      // Grooming: clean head and antennae.
      if (index === 0 && m.grooming > 0.01) {
        const rub =
          Math.sin(time * 0.025 + side) * 2;

        foot[0] = mix(
          foot[0],
          9 + rub,
          m.grooming
        );

        foot[1] = mix(
          foot[1],
          side * 0.8,
          m.grooming
        );
      }

      const L1 = [7.5, 9.5, 12][index];
      const L2 = [10, 13, 17][index];

      let ankle = [
        foot[0] + 3.4,
        foot[1] - side * 3.8
      ];

      // Maintain anatomically consistent leg lengths.
      const dx = ankle[0] - root[0];
      const dy = ankle[1] - root[1];

      const distance = Math.hypot(dx, dy);

      const maximum = L1 + L2 - 0.05;
      const minimum = Math.abs(L1 - L2) + 0.05;

      if (distance > maximum || distance < minimum) {
        const target = clamp(
          distance, minimum, maximum
        );

        const ux = distance > 0.0001
          ? dx / distance : 0;

        const uy = distance > 0.0001
          ? dy / distance : side;

        const newX = root[0] + ux * target;
        const newY = root[1] + uy * target;

        foot[0] += newX - ankle[0];
        foot[1] += newY - ankle[1];

        ankle = [newX, newY];
      }

      const knee = solveJoint(
        root, ankle, L1, L2, side
      );

      // Natural leg shadow.
      ctx.save();

      ctx.translate(
        0.5 + air * 0.9,
        0.7 + air * 1.2
      );

      line(
        [root, knee, ankle, foot],
        `rgba(0,0,0,${0.14 - air * 0.08})`,
        0.65
      );

      ctx.restore();

      // Femur.
      line([root, knee], "#392e22", 0.72);
      line([root, knee], "#8b775b", 0.25);

      // Tibia.
      line([knee, ankle], "#4a3b2a", 0.42);

      // Tarsus.
      line([ankle, foot], "#453727", 0.22);

      // Small articulated joints.
      ellipse(
        knee[0], knee[1],
        0.31, 0.29,
        "#30251b"
      );

      ellipse(
        ankle[0], ankle[1],
        0.22, 0.20,
        "#403326"
      );

      // Fine sensory hairs.
      for (let j = 1; j <= 7; j++) {
        const t = j / 8;

        const x = mix(knee[0], ankle[0], t);
        const y = mix(knee[1], ankle[1], t);

        line(
          [
            [x, y],
            [x - 0.5, y + side * 0.65]
          ],
          "rgba(50,40,30,.45)",
          0.13
        );
      }

      // Tiny terminal claws.
      line(
        [
          foot,
          [foot[0] - 0.65, foot[1] + side * 0.3]
        ],
        "#30271d",
        0.18
      );
    }

    // ==========================================
    // TRANSPARENT WINGS
    // ==========================================

    function drawWing(m, side, time) {
      const air = m.altitude;

      ctx.save();

      ctx.translate(-0.5, side * 1.3);

      ctx.rotate(
        -side * (
          0.04 +
          air * (
            0.9 +
            Math.sin(time * 0.37 + m.seed) * 0.12
          )
        )
      );

      ctx.scale(1, side);

      function wingShape() {
        ctx.beginPath();
        ctx.moveTo(0, 0);

        ctx.bezierCurveTo(
          -6, -0.3,
          -16, 0.5,
          -22, 3.2
        );

        ctx.bezierCurveTo(
          -24, 4.5,
          -21, 6,
          -17, 5.3
        );

        ctx.bezierCurveTo(
          -10, 4.2,
          -3, 1.8,
          0, 0
        );

        ctx.closePath();
      }

      // Rapid wingbeat motion blur.
      if (air > 0.03) {
        for (let j = 0; j < 13; j++) {
          ctx.save();

          ctx.rotate(
            (j - 6) * 0.14 * air
          );

          wingShape();

          ctx.fillStyle =
            `rgba(145,150,155,${0.023 * air})`;

          ctx.fill();
          ctx.restore();
        }
      }

      const gradient =
        ctx.createLinearGradient(0, 0, -22, 5);

      gradient.addColorStop(
        0, "rgba(120,110,95,.25)"
      );

      gradient.addColorStop(
        0.35, "rgba(180,195,205,.12)"
      );

      gradient.addColorStop(
        0.7, "rgba(190,180,205,.10)"
      );

      gradient.addColorStop(
        1, "rgba(220,225,230,.04)"
      );

      ctx.globalAlpha = 1 - air * 0.5;

      wingShape();

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = "rgba(65,60,50,.4)";
      ctx.lineWidth = 0.22;
      ctx.stroke();

      // Longitudinal wing veins.
      line(
        [[0,0],[-7,1],[-15,2.5],[-22,3.8]],
        "rgba(65,60,50,.45)", 0.23
      );

      line(
        [[-3,.5],[-10,2.4],[-17,4.3],[-21,4.9]],
        "rgba(65,60,50,.35)", 0.18
      );

      line(
        [[-7,1],[-13,1.2],[-19,2.4]],
        "rgba(65,60,50,.30)", 0.16
      );

      // Fine branching veins.
      for (let j = 0; j < 7; j++) {
        const x = -6 - j * 2;

        line(
          [
            [x, 1 + j * 0.35],
            [x - 1.5, 2.2 + j * 0.45]
          ],
          "rgba(65,60,50,.25)",
          0.15
        );
      }

      ctx.restore();
    }

    // ==========================================
    // ABDOMEN: FEEDING AND DIGESTION
    // ==========================================

    function drawAbdomen(m, time) {
      const blood = m.blood;

      const breathing =
        1 + Math.sin(time * 0.006 + m.seed) * 0.025;

      const width =
        (1.6 + blood * 2.8) * breathing;

      const length = 20 + blood * 2.5;

      const bend =
        Math.sin(time * 0.003 + m.seed) * 0.45;

      ctx.save();

      ctx.beginPath();

      ctx.moveTo(-2.5, -1.3);

      ctx.bezierCurveTo(
        -7, -width,
        -length * 0.75, -width,
        -length, bend
      );

      ctx.bezierCurveTo(
        -length * 0.78, width,
        -7, width,
        -2.5, 1.3
      );

      ctx.closePath();

      const gradient =
        ctx.createLinearGradient(
          0, -width, 0, width
        );

      // Smooth transition between hungry brown
      // and blood-filled reddish colors.
      function bloodColor(normal, fed) {
        const rgb = normal.map(
          (v, i) => Math.round(
            mix(v, fed[i], blood)
          )
        );

        return `rgb(${rgb.join(",")})`;
      }

      gradient.addColorStop(
        0,
        bloodColor(
          [48,39,29], [70,25,20]
        )
      );

      gradient.addColorStop(
        0.3,
        bloodColor(
          [121,105,78], [145,30,35]
        )
      );

      gradient.addColorStop(
        0.5,
        bloodColor(
          [148,128,100], [165,33,40]
        )
      );

      gradient.addColorStop(
        0.7,
        bloodColor(
          [93,77,55], [110,22,25]
        )
      );

      gradient.addColorStop(
        1,
        bloodColor(
          [41,35,26], [50,25,21]
        )
      );

      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.save();
      ctx.clip();

      // Abdominal segmentation.
      for (let i = 0; i < 10; i++) {
        const t = i / 10;

        const x =
          -3.2 - i * (length - 3) / 10;

        ctx.beginPath();

        ctx.moveTo(x, -width);

        ctx.quadraticCurveTo(
          x - 0.65,
          bend * t,
          x,
          width
        );

        ctx.strokeStyle = "rgba(35,20,15,.55)";
        ctx.lineWidth = 0.35;
        ctx.stroke();

        line(
          [
            [x + 0.35, -width],
            [x + 0.15, 0],
            [x + 0.35, width]
          ],
          "rgba(205,180,140,.25)",
          0.25
        );
      }

      // Natural abdominal reflection.
      ellipse(
        -9, -width * 0.35,
        5, width * 0.18,
        "rgba(235,190,155,.13)"
      );

      ctx.restore();
      ctx.restore();
    }

    // ==========================================
    // THORAX
    // ==========================================

    function drawThorax() {
      const gradient =
        ctx.createRadialGradient(
          0.8, -0.8, 0.2,
          0, 0, 3.8
        );

      gradient.addColorStop(0, "#a18d6d");
      gradient.addColorStop(0.3, "#74634b");
      gradient.addColorStop(0.7, "#493e2f");
      gradient.addColorStop(1, "#28231b");

      ellipse(0, 0, 3.4, 2.35, gradient);

      // Fine thoracic scales.
      for (let i = 0; i < 40; i++) {
        ellipse(
          Math.sin(i * 7.1) * 2.6,
          Math.cos(i * 4.3) * 1.7,
          0.13, 0.10,
          i % 2
            ? "rgba(190,170,135,.4)"
            : "rgba(30,25,20,.4)"
        );
      }

      // Fine hairs and balancing organs.
      [-1, 1].forEach(side => {
        for (let i = 0; i < 8; i++) {
          const x = -2 + i * 0.55;

          line(
            [
              [x, side * 1.7],
              [x - 0.7, side * 2.65]
            ],
            "rgba(60,50,35,.55)",
            0.15
          );
        }

        line(
          [[-2, side * 1.6], [-3, side * 3.2]],
          "#8a795d",
          0.32
        );

        ellipse(
          -3, side * 3.2,
          0.45, 0.32,
          "#a39270"
        );
      });
    }

    // ==========================================
    // HEAD AND BITING PROBOSCIS
    // ==========================================

    function drawHead(m, time) {
      const bite = m.biting;

      const headX = 3.8 + bite * 0.5;

      const gradient =
        ctx.createRadialGradient(
          headX + 0.4, -0.5, 0.2,
          headX, 0, 2.2
        );

      gradient.addColorStop(0, "#8c7b60");
      gradient.addColorStop(0.5, "#514637");
      gradient.addColorStop(1, "#28231c");

      ellipse(
        headX, 0,
        1.9, 1.65,
        gradient
      );

      // Compound eyes.
      [-1, 1].forEach(side => {
        ellipse(
          headX + 0.4, side * 0.95,
          1.05, 0.85,
          "#191817"
        );

        for (let j = 0; j < 16; j++) {
          ellipse(
            headX + 0.4 +
            Math.sin(j * 3.7) * 0.7,

            side * 0.95 +
            Math.cos(j * 5.1) * 0.5,

            0.11, 0.10,
            "#49443c"
          );
        }

        ellipse(
          headX + 0.65, side * 0.8,
          0.25, 0.18,
          "rgba(220,210,185,.25)"
        );
      });

      // Small probing movements.
      const probe =
        Math.sin(time * 0.018) * bite * 0.3;

      const tipX = 17 - bite * 6;

      // Flexible outer proboscis sheath.
      ctx.beginPath();

      ctx.moveTo(headX + 1.3, 0);

      ctx.quadraticCurveTo(
        8.5,
        bite * 1.7,
        tipX,
        probe
      );

      ctx.strokeStyle = "#332b21";
      ctx.lineWidth = 0.42;
      ctx.stroke();

      // Fine feeding stylet.
      if (bite > 0.05) {
        line(
          [
            [headX + 1.3, 0],
            [tipX + 0.7, probe]
          ],
          "#34251d",
          0.18
        );
      }

      // Maxillary palps.
      [-1, 1].forEach(side => {
        line(
          [
            [headX + 1.1, side * 0.55],
            [6.8, side * 0.8],
            [8.1, side * 0.55]
          ],
          "#61513b",
          0.28
        );
      });

      // Independently moving antennae.
      [-1, 1].forEach(side => {
        let x = headX + 0.9;
        let y = side * 1.1;

        for (let i = 0; i < 14; i++) {
          const angle =
            side * (0.55 + i * 0.025) +

            Math.sin(
              time * 0.006 +
              i * 0.35 +
              side +
              m.seed
            ) * 0.17;

          const nx =
            x + Math.cos(angle) * 0.78;

          const ny =
            y + Math.sin(angle) * 0.78;

          line(
            [[x, y], [nx, ny]],
            "#514534",
            Math.max(0.1, 0.32 - i * 0.015)
          );

          line(
            [
              [x, y],
              [x - 0.45, y + side * 0.65]
            ],
            "rgba(65,55,40,.55)",
            0.12
          );

          x = nx;
          y = ny;
        }
      });
    }

    // ==========================================
    // TEMPORARY BITE MARKS
    // ==========================================

    function addBiteMark(m, time) {
      if (!SHOW_BITE_MARK || m.marked) return;

      m.marked = true;

      biteMarks.push({
        x: m.x + Math.cos(m.angle) * 11 * SIZE,
        y: m.y + Math.sin(m.angle) * 11 * SIZE,
        time
      });

      if (biteMarks.length > 30) {
        biteMarks.shift();
      }
    }

    function drawBiteMarks(time) {
      for (let i = biteMarks.length - 1; i >= 0; i--) {
        const mark = biteMarks[i];
        const age = time - mark.time;

        if (age > 16000) {
          biteMarks.splice(i, 1);
          continue;
        }

        const fade =
          Math.min(1, age / 1500) *
          (1 - age / 16000);

        const radius =
          (1.2 + Math.min(age / 1500, 1) * 1.4) *
          SIZE;

        const gradient =
          ctx.createRadialGradient(
            mark.x, mark.y, 0,
            mark.x, mark.y, radius
          );

        gradient.addColorStop(
          0, `rgba(165,35,35,${0.42 * fade})`
        );

        gradient.addColorStop(
          0.5, `rgba(205,65,65,${0.22 * fade})`
        );

        gradient.addColorStop(
          1, "rgba(205,65,65,0)"
        );

        ellipse(
          mark.x, mark.y,
          radius, radius,
          gradient
        );
      }
    }

    // ==========================================
    // RANDOM FLIGHT TARGETS
    // ==========================================

    function chooseTarget(m) {
      const mx = Math.min(38 * SIZE, W / 3);
      const my = Math.min(38 * SIZE, H / 3);

      m.targetX = random(mx, W - mx);
      m.targetY = random(my, H - my);
    }

    function changeState(m, state, time, min, max) {
      m.state = state;

      m.nextChange =
        time + random(min, max);
    }

    // ==========================================
    // HUNGER AND DIGESTION
    // ==========================================

    function startDigestion(m, time) {
      m.digestionStart = time;

      m.hungryAt =
        time + random(HUNGER_MIN, HUNGER_MAX);

      m.digestionBlood = m.blood;
      m.digesting = true;
    }

    function updateDigestion(m, time) {
      if (!m.digesting) return;

      const duration =
        m.hungryAt - m.digestionStart;

      const progress = clamp(
        (time - m.digestionStart) / duration,
        0, 1
      );

      // Smooth abdominal shrinking.
      const smooth =
        progress * progress * (3 - 2 * progress);

      m.blood =
        m.digestionBlood * (1 - smooth);

      // Hungry again after 3–5 seconds.
      if (progress >= 1) {
        m.blood = 0;
        m.digesting = false;

        // Immediately look for another feeding spot.
        if (
          ENABLE_BITING &&
          (
            m.state === "flying" ||
            m.state === "hovering"
          )
        ) {
          changeState(
            m, "landing", time, 500, 900
          );
        }
      }
    }

    // ==========================================
    // NATURAL BEHAVIOR AND REPEATED FEEDING
    // ==========================================

    function update(m, time, dt) {

      updateDigestion(m, time);

      if (time >= m.nextChange) {
        switch (m.state) {

          // ------------------------------
          // FLYING
          // ------------------------------

          case "flying":

            if (Math.random() < 0.45) {
              changeState(
                m, "hovering", time, 400, 1200
              );

            } else {
              changeState(
                m, "landing", time, 700, 1200
              );
            }

            break;

          // ------------------------------
          // HOVERING
          // ------------------------------

          case "hovering":

            changeState(
              m, "flying", time, 1500, 3500
            );

            chooseTarget(m);
            break;

          // ------------------------------
          // LANDING
          // ------------------------------

          case "landing":

            changeState(
              m, "walking", time, 700, 1800
            );

            break;

          // ------------------------------
          // WALKING
          // ------------------------------

          case "walking":

            changeState(
              m, "resting", time, 500, 1200
            );

            break;

          // ------------------------------
          // RESTING AND SEARCHING FOR FOOD
          // ------------------------------

          case "resting":

            if (
              ENABLE_BITING &&
              time >= m.hungryAt
            ) {
              m.marked = false;
              m.digesting = false;

              changeState(
                m, "probing", time, 900, 1800
              );

            } else if (Math.random() < 0.45) {

              changeState(
                m, "grooming", time, 1200, 2500
              );

            } else {

              changeState(
                m, "takeoff", time, 400, 700
              );
            }

            break;

          // ------------------------------
          // PROBING AND BITING
          // ------------------------------

          case "probing":

            changeState(
              m, "feeding", time, 6500, 9000
            );

            break;

          // ------------------------------
          // FINISH FEEDING
          // ------------------------------

          case "feeding":

            // Start a new 3–5 second hunger timer.
            startDigestion(m, time);

            changeState(
              m, "withdraw", time, 500, 900
            );

            break;

          // ------------------------------
          // WITHDRAW PROBOSCIS
          // ------------------------------

          case "withdraw":

            changeState(
              m, "grooming", time, 1000, 2000
            );

            break;

          // ------------------------------
          // GROOMING
          // ------------------------------

          case "grooming":

            changeState(
              m, "takeoff", time, 400, 700
            );

            break;

          // ------------------------------
          // TAKEOFF
          // ------------------------------

          case "takeoff":

            changeState(
              m, "flying", time, 2000, 4500
            );

            chooseTarget(m);
            break;
        }
      }

      let vx = 0;
      let vy = 0;
      let targetAltitude = 0;

      // ========================================
      // IRREGULAR NATURAL FLIGHT
      // ========================================

      if (m.state === "flying") {
        targetAltitude = 1;

        if (time > m.nextTarget) {
          chooseTarget(m);

          m.nextTarget =
            time + random(600, 1800);
        }

        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;

        const distance =
          Math.hypot(dx, dy) || 1;

        // A blood-filled mosquito flies more slowly.
        const speed =
          FLIGHT_SPEED * (1 - m.blood * 0.35);

        vx =
          dx / distance * speed +
          Math.sin(time * 0.019 + m.seed) * 0.9;

        vy =
          dy / distance * speed +
          Math.cos(time * 0.015 + m.seed) * 0.8;

      } else if (m.state === "hovering") {

        targetAltitude = 1;

        vx =
          Math.sin(time * 0.027 + m.seed) * 0.7;

        vy =
          Math.cos(time * 0.023 + m.seed) * 0.6;

      } else if (m.state === "landing") {

        vx = m.vx * 0.55;
        vy = m.vy * 0.55;

      } else if (m.state === "walking") {

        vx = Math.cos(m.angle) * 0.3;
        vy = Math.sin(m.angle) * 0.3;

      } else if (m.state === "takeoff") {

        targetAltitude = 1;

        vx = Math.cos(m.angle) * 2;
        vy = Math.sin(m.angle) * 2;
      }

      // ========================================
      // BITING POSTURE
      // ========================================

      const targetBite =
        m.state === "feeding" ? 1 :
        m.state === "probing" ? 0.65 : 0;

      m.biting = approach(
        m.biting, targetBite, 0.055, dt
      );

      // ========================================
      // GRADUAL ABDOMINAL SWELLING
      // ========================================

      if (m.state === "feeding") {

        m.blood = Math.min(
          1,
          m.blood + dt * 0.0022
        );

        if (m.biting > 0.8) {
          addBiteMark(m, time);
        }
      }

      // ========================================
      // GROOMING
      // ========================================

      m.grooming = approach(
        m.grooming,
        m.state === "grooming" ? 1 : 0,
        0.09,
        dt
      );

      // ========================================
      // SMOOTH MOVEMENT
      // ========================================

      m.vx = approach(m.vx, vx, 0.14, dt);
      m.vy = approach(m.vy, vy, 0.14, dt);

      m.altitude = approach(
        m.altitude,
        targetAltitude,
        0.075,
        dt
      );

      m.x += m.vx * dt;
      m.y += m.vy * dt;

      const speed =
        Math.hypot(m.vx, m.vy);

      // Smooth body orientation.
      if (speed > 0.13) {
        const targetAngle =
          Math.atan2(m.vy, m.vx);

        const difference = Math.atan2(
          Math.sin(targetAngle - m.angle),
          Math.cos(targetAngle - m.angle)
        );

        m.angle +=
          difference *
          (1 - Math.pow(0.86, dt));
      }

      // Walking gait synchronized with movement.
      if (m.state === "walking") {
        m.phase +=
          speed * 0.55 * dt / SIZE;
      }

      // ========================================
      // STAY INSIDE THE SLIDE
      // ========================================

      const mx = Math.min(40 * SIZE, W / 3);
      const my = Math.min(40 * SIZE, H / 3);

      if (
        m.x < mx ||
        m.x > W - mx ||
        m.y < my ||
        m.y > H - my
      ) {
        m.targetX = W / 2;
        m.targetY = H / 2;

        m.nextTarget = time + 1000;

        // Do not interrupt an active meal.
        if (
          m.state !== "feeding" &&
          m.state !== "probing"
        ) {
          changeState(
            m, "flying", time, 1500, 2500
          );
        }
      }

      m.x = clamp(m.x, mx, W - mx);
      m.y = clamp(m.y, my, H - my);
    }

    // ==========================================
    // DRAW THE COMPLETE MOSQUITO
    // ==========================================

    function drawMosquito(m, time) {

      // Soft natural shadow.
      ctx.save();

      ctx.translate(
        m.x + m.altitude * 5 + 0.6,
        m.y + m.altitude * 6 + 0.8
      );

      ctx.rotate(m.angle);
      ctx.scale(SIZE, SIZE);

      ctx.shadowBlur =
        1 + m.altitude * 6;

      ctx.shadowColor =
        "rgba(0,0,0,.15)";

      ellipse(
        -6, 0,
        11, 1.8 + m.blood * 1.4,
        `rgba(0,0,0,${0.14 - m.altitude * 0.09})`
      );

      ctx.restore();

      // Main mosquito body.
      ctx.save();

      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);

      const scale =
        SIZE * (1 + m.altitude * 0.06);

      ctx.scale(scale, scale);

      // All six independently animated legs.
      for (let i = 2; i >= 0; i--) {
        drawLeg(m, i, -1, time);
        drawLeg(m, i, 1, time);
      }

      // Segmented abdomen and thorax.
      drawAbdomen(m, time);
      drawThorax();

      // Transparent vibrating wings.
      drawWing(m, -1, time);
      drawWing(m, 1, time);

      // Head, antennae and proboscis.
      drawHead(m, time);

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

      drawBiteMarks(clock);

      mosquitoes.forEach(m => {
        update(m, clock, dt);
        drawMosquito(m, clock);
      });
    }

    requestAnimationFrame(animate);
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  function init() {
    document
      .querySelectorAll(".svm-flying-mosquito")
      .forEach(initMosquito);
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded", init
    );
  } else {
    init();
  }
})();