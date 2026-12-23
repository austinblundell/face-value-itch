export function createScrip(canvas, serial, branches) {
  const paper = '#faf0d7',
    gold = '#f9c669';
  const palettes = {
    spruce: ['#123d3c', '#226159', '#4c8d79', '#8ab299', '#d3dfbf', '#ad4526'],
    blue: ['#183756', '#255986', '#43879e', '#8fb6bf', '#dbe1cd', '#a43b27'],
    rust: ['#502936', '#873a35', '#b65a3a', '#d99367', '#f1d6aa', '#23616c'],
    grape: ['#302646', '#53416b', '#856890', '#c09794', '#efc99a', '#9d422d'],
    reed: ['#273d32', '#586132', '#86974b', '#bdba71', '#efe0a5', '#9d3d2e'],
    dusk: ['#212848', '#3f527b', '#797aa2', '#b797a2', '#eac3a3', '#ab3b2a'],
    teal: ['#073743', '#006168', '#378f94', '#85c5b3', '#c9e6c1', '#bb462a'],
    silver: ['#1f3555', '#365a85', '#6880a0', '#a4b6ba', '#e2d8bf', '#2747a3'],
    red: ['#462c23', '#704534', '#956446', '#c59971', '#efdbb4', '#ae231d'],
  };
  // Type keys are stable identifiers in both the generator and existing saves.
  const issues = {
    b1: [1, 'spruce', 'Pinewater Bend', 'mill'],
    b2: [2, 'blue', 'The Narrows', 'sails'],
    b5: [5, 'rust', 'Copper Ridge', 'rail'],
    b10: [10, 'grape', 'Cape Amethyst', 'light'],
    b20: [20, 'reed', 'Harvest Valley', 'balloon'],
    b50: [50, 'dusk', 'Juniper Peak', 'stars'],
    b100: [100, 'teal', 'The High Falls', 'fall'],
    m20: [20, 'spruce', 'Cedar Point', 'light'],
    m100: [100, 'blue', 'Larkspur Pass', 'rail'],
    s20: [20, 'rust', 'Old Stone Mill', 'mill'],
    s100: [100, 'grape', 'Twilight Basin', 'sails'],
    sc1: [1, 'silver', 'Silver Cascade', 'fall'],
    sc5: [5, 'silver', 'Moonrise Hill', 'stars'],
    us2: [2, 'red', 'Ember Bluffs', 'balloon'],
    us5: [5, 'red', 'South Sound', 'light'],
  };
  const cache = new Map();
  const typeIDs = Object.keys(issues);
  const W = 1024,
    H = 436,
    tau = Math.PI * 2;
  const serif = '"Goudy Bookletter 1911", Georgia, serif',
    display = '"League Gothic", sans-serif';
  const sans = '"Libre Franklin", Arial, sans-serif';
  const words = {
    1: 'One',
    2: 'Two',
    5: 'Five',
    10: 'Ten',
    20: 'Twenty',
    50: 'Fifty',
    100: 'One Hundred',
  };
  function text(g, body, x, y, size, ink, font = sans, tracking = 0, weight = 600, max = W) {
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = tracking + 'px';
    g.font = weight + ' ' + size + 'px ' + font;
    g.fillText(body, x + tracking / 2, y, max);
  }
  function plate(type, back) {
    const key = type + (back ? '_r' : '_o');
    if (cache.has(key)) return cache.get(key);
    const [value, palette, title, scene] = issues[type],
      index = typeIDs.indexOf(type);
    const [deep, ink, mid, light, mist, spot] = palettes[palette];
    const edition = type.startsWith('sc')
      ? 'SILVER'
      : type.startsWith('us')
        ? 'RUBY'
        : type.startsWith('s')
          ? 'ARCHIVE'
          : type.startsWith('m')
            ? 'HERITAGE'
            : 'LANDSCAPE';
    const no = String(index + 1).padStart(2, '0');
    let seed = 901 + index * 169 + (back ? 71 : 0);
    const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const out = canvas(W, H, (g) => {
      function rect(x, y, w, h, c) {
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      }
      function box(x, y, w, h, c, sw = 1) {
        g.strokeStyle = c;
        g.lineWidth = sw;
        g.strokeRect(x, y, w, h);
      }
      function line(points, c, sw = 1, fill = false) {
        g.beginPath();
        for (const [x, y] of points) g.lineTo(x, y);
        if (fill) {
          g.fillStyle = c;
          g.fill();
        } else {
          g.strokeStyle = c;
          g.lineWidth = sw;
          g.stroke();
        }
      }
      const poly = (points, c) => line(points, c, 0, true);
      function disc(x, y, r, c, sw = 0) {
        g.beginPath();
        g.arc(x, y, r, 0, tau);
        if (sw) {
          g.strokeStyle = c;
          g.lineWidth = sw;
          g.stroke();
        } else {
          g.fillStyle = c;
          g.fill();
        }
      }
      function diamond(x, y, r, c) {
        poly(
          [
            [x - r, y],
            [x, y - r],
            [x + r, y],
            [x, y + r],
          ],
          c,
        );
      }
      function rosette(x, y, r, c) {
        g.save();
        g.translate(x, y);
        g.lineWidth = 0.8;
        for (let j = 0; j < 40; j++) {
          g.rotate(tau / 40);
          g.beginPath();
          g.ellipse(0, -r * 0.35, r * 0.21, r * 0.65, 0, 0, tau);
          g.strokeStyle = c;
          g.stroke();
        }
        disc(0, 0, r * 1.05, c, 1);
        disc(0, 0, r * 0.86, c, 1);
        g.restore();
      }
      function landscape(x, y, w, h) {
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.rect(0, 0, w, h);
        g.clip();
        const night = scene === 'stars',
          horizon = Math.floor(0.71 * h);
        const sx = w * (back ? 0.71 : 0.31),
          sy = h * (night ? 0.23 : 0.32);
        const gradient = g.createLinearGradient(0, 0, 0, horizon);
        gradient.addColorStop(0, night ? deep : light);
        gradient.addColorStop(0.58, night ? ink : mist);
        gradient.addColorStop(1, night ? light : '#ffcf85');
        rect(0, 0, w, h, gradient);
        for (let j = 0; j < 70; j++) {
          const xx = w * rand(),
            yy = horizon * 0.7 * rand();
          if (night) {
            const r = rand() ** 5 * 1.8 + 0.5;
            diamond(xx, yy, r, paper);
            if (r > 2)
              line(
                [
                  [xx, yy - 4],
                  [xx, yy + 4],
                ],
                gold,
                0.8,
              );
          } else rect(xx, yy, 8 + rand() * 54, 0.3 + rand() * 0.9, paper + '80');
        }
        const sun = h * (night ? 0.1 : 0.165);
        for (let j = 0; j < 6; j++) disc(sx, sy, sun + 4 + j * 4, paper + '88', 0.9);
        disc(sx, sy, sun, night ? paper : '#ffefa9');
        if (!night)
          for (let j = 0; j < 9; j++)
            rect(sx - sun - 4, sy + j * 5, 2 * sun + 8, 1 + j * 0.23, '#e99f6155');
        if (!night)
          for (let j = 0; j < 6; j++) {
            const xx = sx + (back ? -1 : 1) * (sun + 20 + rand() * 64),
              yy = 18 + rand() * 57;
            g.beginPath();
            g.moveTo(xx - 7, yy);
            g.quadraticCurveTo(xx - 3, yy - 1, xx, yy + 3);
            g.quadraticCurveTo(xx + 3, yy - 2, xx + 8, yy);
            g.strokeStyle = deep;
            g.lineWidth = 1.5;
            g.stroke();
          }
        // Layers of relief built from a seeded contour, with an offset impression.
        function ridge(base, amp, step, c, edge, snow = false) {
          const pts = [];
          for (let xx = -step; xx < w + step; xx += step) {
            const t = xx / w;
            const depth = 0.14 + 0.86 * Math.abs(t - 0.5) * 2;
            const yy = base - amp * (0.27 + 0.73 * rand()) * depth;
            pts.push([xx, yy]);
          }
          poly([...pts, [w + step, h], [-step, h]], c);
          line(pts, edge, 1.4);
          if (snow)
            for (let j = 1; j < pts.length - 1; j++) {
              const [x, y] = pts[j],
                [a, b] = pts[j - 1],
                [d, e] = pts[j + 1];
              if (y + 12 < Math.min(b, e))
                poly(
                  [
                    [x, y],
                    [0.6 * x + 0.4 * d, y * 0.6 + 0.4 * e],
                    [x + 4, y + 10],
                    [x - 4, y + 15],
                    [x - 3, y + 7],
                    [0.6 * x + 0.4 * a, y * 0.6 + 0.4 * b],
                  ],
                  paper + 'c0',
                );
            }
        }
        ridge(horizon - 48, 137, 52, light, paper, true);
        ridge(horizon - 27, 101, 39, mid, mist, true);
        ridge(horizon - 9, 56, 26, ink, light);
        function pine(xx, yy, k, c) {
          const b = k * 0.21;
          rect(xx - 0.011 * k, yy - k, k * 0.025, k, c);
          for (let j = 0; j < 5; j++) {
            const y = yy - k + k * 0.145 * j,
              s = b * (0.36 + j * 0.16);
            poly(
              [
                [xx, y],
                [xx - s, y + 0.31 * k],
                [xx, y + 0.26 * k],
                [xx + s, y + 0.31 * k],
              ],
              c,
            );
          }
        }
        for (let j = 0; j < w / 5; j++) {
          const a = rand() * w;
          pine(a, horizon, 5 + rand() * 27 + Math.abs(a / w - 0.5) * 39, ink);
        }
        rect(0, horizon, w, h - horizon, mid);
        rect(0, horizon, w, 3, light);
        for (let j = 0; j < w * 0.7; j++) {
          const a = rand() * w,
            yy = horizon + rand() * (h - horizon);
          rect(
            a,
            yy,
            rand() * 38 + 1,
            rand() * 1.6 + 0.4,
            Math.abs(a - sx) < rand() * sun * 1.25 ? paper : rand() < 0.5 ? light : ink + '99',
          );
        }
        function shore(dir, top, width, color) {
          const start = dir === 1 ? 0 : w,
            pts = [];
          for (let j = 0; j <= 12; j++)
            pts.push([start + (dir * width * j) / 12, top + (h - top) * (j / 12) ** 1.8 + rand() * 6]);
          poly([...pts, [start, h]], color);
          line(pts, light, 1.3);
        }
        function place(x, y, k, draw) {
          g.save();
          g.translate(x, y);
          g.scale(k, k);
          draw();
          g.restore();
        }
        function sail() {
          poly(
            [
              [-40, -7],
              [49, -7],
              [30, 3],
              [-30, 3],
            ],
            deep,
          );
          rect(-2, -104, 3, 99, deep);
          poly(
            [
              [3, -98],
              [40, -17],
              [3, -11],
            ],
            paper,
          );
          poly(
            [
              [-5, -83],
              [-37, -12],
              [-5, -12],
            ],
            gold,
          );
          poly(
            [
              [1, -104],
              [22, -99],
              [1, -96],
            ],
            spot,
          );
          for (let i = 0; i < 5; i++) rect(-22 + rand() * 13, 7 + 4 * i, 18 + rand() * 24, 2, paper);
        }
        function balloon() {
          const colors = [paper, spot, gold, ink];
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(-52, 0, -55, 54, -11, 90);
          g.lineTo(11, 90);
          g.bezierCurveTo(55, 54, 52, 0, 0, 0);
          g.fillStyle = deep;
          g.fill();
          for (const sign of [1, -1])
            for (let j = 3; j > 0; j--) {
              const r = sign * j * 16;
              g.beginPath();
              g.moveTo(0, 2);
              g.bezierCurveTo(r, 2, r, 52, r * 0.18, 88);
              g.lineTo(0, 88);
              g.fillStyle = colors[j - 1];
              g.fill();
            }
          line(
            [
              [-11, 89],
              [-6, 101],
              [6, 101],
              [11, 89],
            ],
            deep,
            2,
          );
          rect(-8, 99, 16, 11, deep);
          rect(-8, 99, 16, 3, gold);
        }
        function mill() {
          rect(-66, -76, 88, 76, paper);
          rect(-20, -76, 82, 76, light);
          poly(
            [
              [-73, -76],
              [-25, -119],
              [25, -76],
            ],
            paper,
          );
          poly(
            [
              [-25, -119],
              [32, -119],
              [75, -76],
              [19, -76],
            ],
            deep,
          );
          line(
            [
              [-74, -74],
              [-25, -120],
              [21, -74],
              [74, -74],
            ],
            deep,
            5,
          );
          for (let a = -60; a < 60; a += 8) rect(a, -72, 1, 72, ink + '50');
          for (let a = -52; a <= 34; a += 27) {
            rect(a, -61, 14, 20, ink);
            rect(a + 2, -59, 4, 16, gold);
          }
          rect(-39, -33, 23, 33, deep);
          disc(45, -19, 43, deep, 6);
          disc(45, -19, 36, paper, 2);
          disc(45, -19, 9, deep);
          for (let i = 0; i < 14; i++)
            line(
              [
                [45, -19],
                [45 + 41 * Math.cos((i * tau) / 14), -19 + 41 * Math.sin((i * tau) / 14)],
              ],
              deep,
              3,
            );
        }
        function lighthouse() {
          poly(
            [
              [-30, 0],
              [-13, -127],
              [13, -127],
              [30, 0],
            ],
            paper,
          );
          poly(
            [
              [5, -127],
              [13, -127],
              [30, 0],
              [14, 0],
            ],
            light,
          );
          for (let a = 0; a < 2; a++) {
            const y = -100 + a * 51,
              b = 17 + a * 7;
            poly(
              [
                [-b, y],
                [b, y],
                [b + 3, y + 21],
                [-b - 3, y + 21],
              ],
              spot,
            );
          }
          rect(-16, -152, 32, 24, deep);
          rect(-11, -148, 22, 18, gold);
          rect(-2, -149, 4, 22, ink);
          rect(-24, -129, 48, 6, deep);
          poly(
            [
              [-21, -152],
              [0, -171],
              [21, -152],
            ],
            deep,
          );
          rect(-2, -180, 4, 15, deep);
          rect(-5, -25, 10, 25, deep);
          rect(-3, -72, 6, 13, deep);
        }
        function observatory() {
          rect(-65, -55, 126, 55, paper);
          disc(0, -56, 55, deep);
          rect(-65, -56, 126, 54, light);
          rect(-70, -60, 140, 7, deep);
          for (let j = 0; j < 6; j++) rect(-55 + j * 20, -34, 8, 21, deep);
          line(
            [
              [-11, -109],
              [6, -95],
              [20, -73],
              [23, -61],
            ],
            mid,
            8,
          );
          line(
            [
              [-20, -93],
              [-75, -140],
            ],
            deep,
            16,
          );
          line(
            [
              [-72, -129],
              [-59, -145],
            ],
            gold,
            4,
          );
        }
        function train() {
          rect(-w, -9, 2 * w, 10, deep);
          rect(-w, -12, 2 * w, 3, gold);
          for (let a = -w; a < w; a += 48) {
            rect(a, 0, 6, 108, deep);
            line(
              [
                [a, 0],
                [a + 48, 50],
                [a, 102],
                [a, 49],
                [a + 48, 0],
              ],
              deep,
              3,
            );
          }
          for (let i = 0; i < 4; i++) {
            const a = -145 + 62 * i;
            rect(a, -49, 58, 29, deep);
            rect(a - 2, -51, 62, 4, spot);
            for (let j = 0; j < 4; j++) rect(a + 5 + 13 * j, -43, 8, 12, gold);
            disc(a + 12, -20, 7, deep);
            disc(a + 46, -20, 7, deep);
          }
          rect(-148, -56, 32, 37, deep);
          rect(-143, -52, 15, 14, gold);
          rect(-189, -43, 43, 22, deep);
          rect(-183, -61, 8, 22, deep);
          rect(-187, -63, 16, 7, deep);
          rect(-193, -39, 5, 6, paper);
          for (let i = 0; i < 4; i++) disc(-180 + i * 16, -20, 8, deep);
          for (let j = 0; j < 28; j++)
            disc(-179 + 5 * j, -69 - 28 * Math.sin(j / 16) - j + rand() * 6, 4 + j * 0.38, paper + 'd0');
        }
        const bx = w * (back ? 0.37 : 0.66);
        if (scene === 'rail') place(w * 0.63, horizon - 38, 1.08, train);
        if (scene === 'sails') {
          place(w * 0.44, horizon + 32, 0.55, sail);
          place(bx, horizon + 58, 1.3, sail);
        }
        if (scene === 'balloon') {
          place(bx, horizon * 0.115, 1.37, balloon);
          place(w * 0.46, horizon * 0.44, 0.6, balloon);
        }
        if (scene === 'fall') {
          const x = bx - 41;
          poly(
            [
              [x - 139, horizon + 13],
              [x - 99, horizon - 56],
              [x - 74, horizon - 53],
              [x - 52, horizon - 95],
              [x - 27, horizon - 97],
              [x - 21, horizon - 114],
              [x + 107, horizon - 114],
              [x + 115, horizon - 80],
              [x + 154, horizon - 75],
              [x + 154, horizon - 56],
              [x + 188, horizon + 13],
            ],
            deep,
          );
          for (let j = 0; j < 7; j++) {
            const offset = rand() * 18;
            pine(x - 43 + offset, horizon - 91, 21 + rand() * 26, deep);
            pine(x + 111 + offset, horizon - 65, 33 + rand() * 43, deep);
          }
          for (let j = 0; j < 11; j++)
            line(
              [
                [x - 43 - j * 2, horizon - 73 + j * 6],
                [x - 38 - j * 2, horizon - 81 + j * 6],
                [x - 12, horizon - 86 + j * 6],
              ],
              mid,
              1,
            );
          for (let j = 0; j < 20; j++) {
            let a = x + j * 4;
            rect(a, horizon - 112, 5, 122, rand() < 0.55 ? paper : light);
            rect(a, horizon - 112, 2, rand() * 80, mid);
            disc(a, horizon + 10, rand() * 14 + 6, paper + 'af');
          }
          for (let j = 0; j < 64; j++)
            rect(x + rand() * 150 - 34, horizon + rand() * 13 + 14, 22, 2, mist);
        }
        if (['mill', 'light', 'stars'].includes(scene)) {
          const level = horizon - (scene === 'stars' ? 22 : 4);
          poly(
            [
              [bx - 135, horizon + 20],
              [bx - 55, level - 10],
              [bx + 78, level - 4],
              [bx + 140, horizon + 20],
            ],
            deep,
          );
          place(
            bx,
            level,
            scene === 'mill' ? 1.12 : 1,
            { mill, light: lighthouse, stars: observatory }[scene],
          );
        }
        for (let d of [1, -1]) {
          shore(d, horizon + 20, w * (d === 1 ? 0.32 : 0.2), ink);
          shore(d, horizon + 59, w * (d === 1 ? 0.52 : 0.32), deep);
          for (let j = 0; j < 22; j++) {
            const a = rand() * 0.17,
              xx = (d === 1 ? a : 1 - a) * w;
            pine(xx, horizon + 51 + rand() * 46, (0.22 - a) * h * (0.8 + rand() * 1.8), deep);
          }
        }
        // Fine plate lines unify the foreground and sky without raster source art.
        for (let j = 0; j < h; j += 3) rect(0, j, w, 0.75, deep + '31');
        g.restore();
      }
      rect(0, 0, W, H, paper);
      for (let j = -H; j < W; j += 5)
        line(
          [
            [j, 0],
            [j + H, H],
          ],
          ink + '14',
          0.8,
        );
      box(12, 12, W - 24, H - 24, deep, 3);
      box(18, 18, W - 36, H - 36, ink, 1);
      for (let x = 25; x < W - 20; x += 12) for (let y of [24, H - 24]) diamond(x, y, 2, ink);
      if (!back) {
        const x = 248;
        rect(25, 31, 52, 374, deep);
        g.save();
        g.translate(51, 218);
        g.rotate(-Math.PI / 2);
        text(g, 'PRAIRIE & MAIN', 0, 0, 20, paper, sans, 5);
        for (let a of [-157, 157]) diamond(a, 0, 7, gold);
        g.restore();
        landscape(425, 31, 572, 329);
        box(425, 31, 572, 329, deep, 2);
        rect(424, 360, 574, 45, deep);
        text(g, title, 711, 384, 25, paper, serif, 1, 400);
        for (let a of [450, 972]) diamond(a, 382, 6, gold);
        rosette(x, 151, 90, ink + '56');
        for (let a of [126, 370]) rosette(a, 151, 28, ink + '55');
        text(g, edition + '   /   ' + no, x, 52, 15, deep, sans, 2.7);
        const numSize = value === 100 ? 134 : 151;
        g.strokeStyle = paper;
        g.lineWidth = 6;
        g.textAlign = 'center';
        g.letterSpacing = '0px';
        g.font = numSize + 'px ' + display;
        g.strokeText(String(value), x, 155);
        text(g, value, x, 155, numSize, deep, display, 0, 400);
        rect(94, 225, 308, 33, paper);
        text(g, words[value].toUpperCase() + '  ·  SCRIP', x, 244, 16, spot, sans, 2, 700);
        line(
          [
            [94, 267],
            [402, 267],
          ],
          ink,
          1.4,
        );
        line(
          [
            [94, 320],
            [402, 320],
          ],
          ink,
          1.4,
        );
        text(g, 'GAME NOTE   /   NO CASH VALUE', x, 389, 12, deep, sans, 1.6, 700);
      } else {
        landscape(26, 31, 972, 319);
        box(26, 31, 972, 319, deep, 2);
        rect(25, 350, 974, 55, deep);
        for (const a of [71, 953]) text(g, value, a, 380, 41, paper, display, 0, 400);
        for (const a of [124, 900]) diamond(a, 377, 7, gold);
        text(
          g,
          'PRAIRIE & MAIN    /    COLLECTOR SCRIP    /    NO CASH VALUE',
          512,
          379,
          15,
          paper,
          sans,
          2.3,
          600,
          720,
        );
        rect(43, 48, 263, 43, deep);
        text(g, no + '    ' + title.toUpperCase(), 174.5, 70, 14, paper, sans, 1.4, 600, 235);
      }
      for (let n = 0; n < 6200; n++)
        rect(rand() * W, rand() * H, 1 + rand() * 2, 1, rand() < 0.5 ? '#ffffff2e' : '#24170d18');
    });
    cache.set(key, out);
    return out;
  }

  function front(ctx, item, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.scale(w / W, h / H);
    ctx.drawImage(plate(item.type, false), 0, 0);
    const [deep, , , , , accent] = palettes[issues[item.type][1]];
    text(ctx, serial(item), 248, 295, 32, accent, 'Menlo, Consolas, monospace', 2, 700, 301);
    const branch = branches[item.pre.at(-1)]?.[0] || 'Central';
    text(
      ctx,
      'SERIES ' + item.series + '   /   ' + branch.toUpperCase(),
      248,
      346,
      14,
      deep,
      sans,
      1.2,
      700,
      304,
    );
    ctx.restore();
  }
  return { front, plate };
}
