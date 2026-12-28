// Login ornaments and the shared Tết firework display.
(() => {
  const sky = document.querySelector('.tet-sky');
  if (!sky) return;

  function addGlints(selector, points) {
    const layer = document.querySelector(selector);
    points.forEach(([x, y], i) => {
      const light = document.createElement('span');
      light.className = 'tet-glint';
      light.style.left = x + '%';
      light.style.top = y + '%';
      light.style.animationDelay = -(i * 1.3) + 's';
      layer.append(light);
    });
  }

  addGlints('.tet-lion', [[45, 26.5], [24, 32], [73, 70], [72, 25], [84, 88], [19, 57]]);
  addGlints('.tet-title', [[9, 10], [73, 43], [26, 84], [89, 12]]);
  addGlints('.tet-crest', [[9, 17], [82, 72]]);
  addGlints('.tet-flowers', [[4, 91], [82, 95]]);

  // Tilt only the carved layers. The form stays on a flat, stationary plane.
  const card = document.querySelector('.tet-card');
  const relief = card.querySelector('.tet-relief');
  const tilt = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let tiltFrame = 0;

  function rest() {
    cancelAnimationFrame(tiltFrame);
    relief.style.removeProperty('--pitch');
    relief.style.removeProperty('--yaw');
    relief.style.removeProperty('--shine-x');
    relief.style.removeProperty('--shine-y');
  }

  card.addEventListener('pointermove', event => {
    if (!tilt.matches || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(tiltFrame);
    tiltFrame = requestAnimationFrame(() => {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      relief.style.setProperty('--pitch', (0.5 - y) * 4 + 'deg');
      relief.style.setProperty('--yaw', (x - 0.5) * 6 + 'deg');
      relief.style.setProperty('--shine-x', x * 100 + '%');
      relief.style.setProperty('--shine-y', y * 100 + '%');
    });
  });
  card.addEventListener('pointerleave', rest);
  tilt.addEventListener('change', rest);

  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('span');
    const star = i >= 42;
    const packet = i % 5 === 0;
    piece.className = star ? 'tet-star' : packet ? 'tet-fall packet' : 'tet-fall';
    piece.style.left = ((i * 37 + 2) % 100) + '%';
    if (star) piece.style.top = (i * i * 7 % 101) + '%';
    piece.style.setProperty('--size', (star ? 2 + i % 3 : packet ? 10 + i % 6 : 3 + i % 5) + 'px');
    piece.style.setProperty('--depth', (i * 47 % 135 - 70) + 'px');
    piece.style.setProperty('--time', (star ? 1 + i % 4 : 10 + i * 5 % 11) + 's');
    piece.style.animationDelay = -(i * 3.7 % 19) + 's';
    sky.append(piece);
  }

})();

// Each sky only draws while it is on screen. The letter shares the launch and
// particle physics with the login view, but fires into the margins around the paper.
for (const sky of document.querySelectorAll('.tet-sky, .festival-sky')) {
  const letter = sky.closest('#guild-letter');
  const stage = document.querySelector('.tet-stage');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) continue;
  sky.append(canvas);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ffc552', '#ff7185', '#ffdf79', '#6fe9dc', '#ffaf3b', '#ef99ff'];
  const positions = [[.12,.18], [.87,.21], [.45,.14], [.78,.76], [.18,.71]];
  let width, height, span, gap, visible = false, frame = 0, last = 0, next = 0;
  let bursts = [], sequence = 0, volley = 0;

  function burst(x, y, start, radius, launch = true) {
    const id = sequence++;
    const ring = id % 4 === 1;
    const willow = id % 4 === 0;
    const count = radius < 80 ? 44 : 88;
    // Project a spherical shell, with a smaller, differently coloured heart.
    const sparks = Array.from({length: count}, (_, i) => {
      const z = 1 - 2 * (i + .5) / count;
      const angle = 2.4 * i + Math.random() * .08;
      const inner = i % 5 === 0;
      const spread = ring ? .95 : Math.sqrt(1 - z*z) * (.8 + Math.random() * .25);
      const r = radius * spread * (inner ? .54 : 1);
      return {x: r * Math.cos(angle), y: r * Math.sin(angle),
        light: .76 + z * .24, inner, phase: Math.random() * 6.28};
    });
    bursts.push({x, y, start, radius, sparks, launch, willow, color: colors[id % colors.length]});
    if (bursts.length > 9) bursts.shift();
  }

  function launchVolley(now, finale = false) {
    const side = volley++ % 2;
    if (!letter) {
      const [x, y] = positions[volley % positions.length];
      const r = Math.min(height * .26, width * .14, 175);
      burst(x * span, y * height, now + 440, r);
      burst((1 - x) * span, height * .28, now + 830, r * .78);
      burst((x < .5 ? x + .16 : x - .16) * span, height * .16, now + 1150, r * .55);
      return;
    }

    const wide = width > 1050;
    const wing = (width - 750) / 2;
    const radius = wide ? Math.min(wing * .49, height * .24, 235) : Math.min(width * .23, gap * .54);
    const count = finale ? 6 : 3;
    for (let i = 0; i < count; i++) {
      const right = (side + i) % 2;
      const offset = (.42 + Math.random() * .18) * wing;
      const x = wide ? (right ? width - offset : offset) : width * (i === 2 ? .5 : right ? .7 : .3);
      const y = wide ? height * ([.41, .53, .64, .37, .55, .65][i] + Math.random() * .055)
        : gap * (.45 + Math.random() * .22);
      const size = i < 2 ? 1 : .56 + Math.random() * .22;
      burst(x, y, now + (finale ? 60 + i * 145 : 320 + i * 380), radius * size);
    }
  }

  function glow(x, y, radius, color, alpha) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, 'transparent');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function paint(shell, age) {
    const {x, y, radius, sparks, color, willow} = shell;
    if (age < 0) {
      if (!shell.launch || age < -.23) return;
      const t = -age / .23;
      const py = y + radius * 2.4 * t * t;
      const trail = ctx.createLinearGradient(x, py, x, py + radius);
      trail.addColorStop(0, '#fff3ae');
      trail.addColorStop(1, 'transparent');
      ctx.globalAlpha = 1;
      ctx.fillStyle = trail;
      ctx.fillRect(x - 1, py, 2, radius);
      glow(x, py, 10, '#ffc136', .9);
      return;
    }

    const range = 1 - Math.exp(-4 * age);
    const past = Math.max(0, age - (willow ? .32 : .16));
    const tail = 1 - Math.exp(-4 * past);
    const gravity = radius * (willow ? .95 : .59);
    const fade = 1 - age * age;
    const tip = Math.min(2.5, radius / 36 + .7);
    glow(x, y, radius * .78, color, .46 * (1 - age) ** 3);
    ctx.lineWidth = tip * .56;
    for (const spark of sparks) {
      const px = x + spark.x * range;
      const py = y + spark.y * range + gravity * age * age;
      const tx = x + spark.x * tail;
      const ty = y + spark.y * tail + gravity * past * past;
      const twinkle = .77 + .23 * Math.sin(spark.phase + age * 37);
      ctx.globalAlpha = fade * spark.light * twinkle;
      ctx.strokeStyle = spark.inner ? '#ffe895' : color;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = '#fff7c7';
      ctx.fillRect(px - tip / 2, py - tip / 2, tip, tip);
      if (willow || spark.inner) {
        ctx.globalAlpha *= .7;
        ctx.fillRect(tx, ty, tip * .8, tip * .8);
        ctx.fillRect((tx + px) / 2, (ty + py) / 2, 1, 1);
      }
    }
  }

  function paintNight(time) {
    const count = width < 600 ? 72 : 210;
    for (let i = 0; i < count; i++) {
      const x = width * ((i * .61803) % 1);
      const y = height * ((i * i * .01713) % 1);
      const shine = .57 + .4 * Math.cos(time * .002 + i);
      ctx.globalAlpha = shine;
      ctx.fillStyle = '#ffdd86';
      ctx.fillRect(x, y, 1 + i % 2, 1 + i % 2);
      if (i % 8 === 0) {
        glow(x, y, 9, '#ff821c', shine * .52);
        ctx.fillRect(x - 4, y, 9, 1);
        ctx.fillRect(x, y - 4, 1, 9);
      }
      if (i % 6 !== 0) continue;
      const phase = time * .001 + i;
      const dx = x + 21 * Math.sin(phase);
      const dy = (y + time * (.024 + i % 7 * .004)) % (height + 18) - 9;
      ctx.fillStyle = i % 4 ? '#ffb638' : '#ff8774';
      ctx.globalAlpha = .76;
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3 + i % 5, 1 + Math.abs(Math.sin(phase)) * 2, phase, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render(now) {
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    if (letter) paintNight(now);
    bursts = bursts.filter(shell => now - shell.start < 2050);
    for (const shell of bursts) paint(shell, (now - shell.start) / 2050);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 32) return;
    last = now;
    if (now >= next) {
      launchVolley(now);
      next = now + (letter ? 1720 : 2490);
    }
    render(now);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!visible || document.hidden || (reduce.matches && !letter)) return;
    width = sky.clientWidth;
    height = sky.clientHeight;
    if (!width || !height) return;
    span = stage.clientWidth;
    if (letter) {
      const paper = letter.querySelector('.letter-scene');
      gap = Math.max(46, letter.offsetTop + paper.offsetTop);
    }
    const scale = Math.min(devicePixelRatio, 1.5, 1920 / width, 1400 / height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    bursts = [];
    next = 0;
    if (reduce.matches) {
      launchVolley(-1250);
      render(0);
    } else {
      frame = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(sync).observe(sky);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(sky);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);

  if (letter) {
    letter.querySelector('.letter-seal').addEventListener('click', () => {
      if (reduce.matches) return sync();
      if (!frame) return;
      const now = performance.now();
      launchVolley(now, true);
      next = now + 1760;
    });
  } else {
    document.querySelector('#login-screen').addEventListener('click', event => {
      if (!frame || event.target.closest('.tet-card, .tet-frame')) return;
      const bounds = sky.getBoundingClientRect();
      const y = event.clientY - bounds.top;
      if (y >= 0 && y < height) {
        burst(event.clientX - bounds.left, y, performance.now(), Math.min(height * .26, width * .14, 175), false);
      }
    });
  }
}

(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
  let previous = -Infinity;
  document.getElementById('app-shell')?.addEventListener('click', event => {
    if (document.documentElement.dataset.theme !== 'tet' || !motion.matches ||
        !event.detail || event.timeStamp - previous < 160 ||
        !event.target.closest('button:enabled, .nav-item') ||
        event.target.closest('.is-dragging-member, .member-slot, .member-pool-item')) return;
    previous = event.timeStamp;
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.setAttribute('data-html2canvas-ignore', '');
    layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:99999';
    document.body.append(layer);
    setTimeout(() => layer.remove(), 600);
    for (let i = 0; i < 10; i++) {
      const spark = document.createElement('i');
      const angle = i * Math.PI / 5;
      const radius = i % 2 ? 26 : 42;
      spark.style.cssText = `position:absolute;left:${event.clientX}px;top:${event.clientY}px;width:4px;height:7px;border-radius:80% 20%;background:#fff5a6;box-shadow:0 0 5px #ffac13`;
      layer.append(spark);
      spark.animate([
        {transform:'scale(.5)', opacity:0},
        {opacity:1, offset:.15},
        {transform:`translate(${Math.cos(angle)*radius}px,${Math.sin(angle)*radius+8}px) rotate(210deg) scale(.2)`, opacity:0}
      ], {duration:560, easing:'ease-out', fill:'both'});
    }
  }, true);
})();
