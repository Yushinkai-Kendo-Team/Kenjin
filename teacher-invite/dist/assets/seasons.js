const seasons = ['spring', 'summer', 'autumn', 'winter'];
const seasonDuration = 2500;
const plateFade = 960;

export function initSeasons(forest, motion) {
  const backdrop = forest.querySelector('.forest-backdrop');
  const weather = createWeather(forest.querySelector('.season-weather'), forest.querySelector('.iris'));
  let current = 'spring';
  let active = backdrop.querySelector('.is-active');
  let outgoing;
  let cycleTimer;
  let fadeTimer;
  let request = 0;
  let stopped = false;
  let introReady = false;
  const plates = new Map([[current, Promise.resolve(active)]]);

  function loadPlate(season) {
    if (!plates.has(season)) {
      const picture = document.createElement('picture');
      picture.className = 'season-plate';
      picture.setAttribute('aria-hidden', 'true');
      picture.innerHTML = `
        <source type="image/avif" media="(max-width: 650px)" srcset="/assets/season-${season}-mobile.avif">
        <source media="(max-width: 650px)" srcset="/assets/season-${season}-mobile.webp">
        <source type="image/avif" srcset="/assets/season-${season}.avif">
        <img src="/assets/season-${season}.webp" alt="" width="1350" height="900" fetchpriority="low">
      `;
      backdrop.append(picture);
      const loading = picture.querySelector('img').decode().then(() => picture, () => {
        picture.remove();
        plates.delete(season);
        return null;
      });
      plates.set(season, loading);
    }
    return plates.get(season);
  }

  function schedule() {
    clearTimeout(cycleTimer);
    if (!introReady || stopped || motion.matches || document.hidden) return;
    const next = seasons[(seasons.indexOf(current) + 1) % seasons.length];
    cycleTimer = window.setTimeout(() => change(next), seasonDuration);
    loadPlate(next);
  }

  async function change(season) {
    clearTimeout(cycleTimer);
    const version = ++request;
    const plate = await loadPlate(season);
    if (version !== request) return;
    if (plate && season !== current) {
      clearTimeout(fadeTimer);
      outgoing?.classList.remove('is-outgoing');
      outgoing = active;
      outgoing.classList.remove('is-entering');
      outgoing.classList.replace('is-active', 'is-outgoing');
      plate.classList.add('is-active', 'is-entering');
      active = plate;
      current = season;
      forest.dataset.season = current;
      weather.change(current);
      fadeTimer = window.setTimeout(() => {
        outgoing.classList.remove('is-outgoing');
        active.classList.remove('is-entering');
        outgoing = null;
      }, plateFade);
    }
    schedule();
  }

  function updateMotion() {
    const running = !stopped && !motion.matches && !document.hidden;
    if (!running) request++;
    weather.run(running);
    schedule();
  }

  document.addEventListener('visibilitychange', updateMotion);
  motion.addEventListener('change', updateMotion);
  updateMotion();
  active.querySelector('img').decode().catch(() => {}).then(() => {
    window.requestAnimationFrame(() => {
      introReady = true;
      schedule();
    });
  });

  function pause() {
    stopped = true;
    request++;
    clearTimeout(cycleTimer);
    weather.run(false);
  }

  return {
    pause,
    stop() {
      pause();
      clearTimeout(fadeTimer);
      document.removeEventListener('visibilitychange', updateMotion);
      motion.removeEventListener('change', updateMotion);
    },
  };
}

const weatherStyles = {
  spring: { count: 23, wind: -9, fall: -10, colors: ['#f7e5a4', '#def3bf', '#f5edcf'] },
  summer: { count: 112, wind: -285, fall: 915, colors: ['#d3e8f3', '#c2deeb'] },
  autumn: { count: 5, wind: 38, fall: 62, colors: ['#e4ad67', '#a95538', '#edbc7c', '#c28c50'] },
  winter: { count: 68, wind: -18, fall: 48, colors: ['#eaf6ff', '#fcfdff'] },
};

const autumnStarts = [[.54, .30], [.78, .16], [.89, .43], [.36, .27], [.68, .55]];
const fallingLeaf = new Path2D('M 0 8 Q -6 4 -5 0 L -6 -3 L -4 -2 Q -4 -6 0 -9 Q 1 -6 4 -6 L 3 -4 Q 7 -2 5 1 L 6 2 Q 3 7 0 8 Z');
const leafVein = new Path2D('M -1 10 Q 1 2 0 -7 M 0 3 L -3 0 M 0 1 L 3 -2');
const butterflyForewing = new Path2D('M 0 1 C 1 -4 3 -9 8 -10 C 15 -12 16 -6 12 -1 C 9 2 5 3 0 2 Z');
const butterflyHindwing = new Path2D('M 0 1 C 5 -1 10 0 10 4 C 10 8 5 10 2 7 C 1 5 0 3 0 1 Z');
const butterflyMark = new Path2D('M 7 -6 C 10 -9 13 -8 12 -5 C 11 -2 8 -2 6 -3 Z');
const butterflyBody = new Path2D('M 0 -3 Q -1.2 -2 -.7 3 L 0 6 L .8 3 Q 1.2 -1 0 -3 Z');
const butterflyFlights = [
  { phase: .7, pace: 1, size: 1, wing: '#f5e7bc', hind: '#dcb978', mark: '#977753' },
  { phase: 2.6, pace: .84, size: .7, wing: '#e2c9eb', hind: '#bb96c9', mark: '#7a5a86' },
];

function drawButterflies(ctx, plant, compact, alpha, now) {
  const count = compact ? 1 : butterflyFlights.length;
  for (let index = 0; index < count; index++) {
    const { phase, pace, size, wing, hind, mark } = butterflyFlights[index];
    const path = now * .00145 * pace + phase;
    const x = plant.x + plant.width * (.50 + Math.cos(path) * .30 + Math.sin(path * 2.4) * .045);
    const y = plant.y + plant.height * (.42 + Math.sin(path * 1.16) * .15 + Math.sin(path * 3.2) * .032);
    const spread = .36 + .64 * (.5 + .5 * Math.cos(now * .020 * pace + phase));
    const scale = size * (compact ? .98 : 1);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(path + .7) * .44);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha * .95;
    ctx.strokeStyle = '#493a46';
    ctx.lineWidth = .65;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * spread, 1);
      ctx.fillStyle = hind;
      ctx.fill(butterflyHindwing);
      ctx.fillStyle = wing;
      ctx.fill(butterflyForewing);
      ctx.stroke(butterflyForewing);
      ctx.fillStyle = mark;
      ctx.fill(butterflyMark);
      ctx.restore();
    }
    ctx.fillStyle = '#453344';
    ctx.fill(butterflyBody);
    ctx.restore();
  }
}

function drawFallingLeaf(ctx, x, y, size, tilt, color, alpha) {
  const scale = .82 + size * .47;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale * (.36 + .64 * Math.abs(Math.cos(tilt * 1.7))), scale);
  ctx.globalAlpha = alpha * (.63 + size * .24);
  ctx.fillStyle = color;
  ctx.fill(fallingLeaf);
  ctx.strokeStyle = '#744d35';
  ctx.lineWidth = .65;
  ctx.stroke(fallingLeaf);
  ctx.stroke(leafVein);
  ctx.restore();
}

function makeWeather(season) {
  const { count, colors, wind, fall } = weatherStyles[season];
  const starts = season === 'autumn' ? autumnStarts : [];
  return {
    season, wind, fall,
    particles: Array.from({ length: count }, (_, index) => ({
      x: starts[index]?.[0] ?? Math.random(),
      y: starts[index]?.[1] ?? Math.random(),
      size: Math.random(),
      pace: .6 + Math.random() * .75,
      phase: Math.random() * Math.PI * 2,
      color: colors[index % colors.length],
    })),
  };
}

function createWeather(canvas, iris) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { change() {}, run() {} };

  let current = makeWeather('spring');
  let past;
  let animation = 0;
  let lastFrame = 0;
  let changeTime = 0;
  let width = 0;
  let height = 0;
  let plant;

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    width = clientWidth;
    height = clientHeight;
    const scale = width <= 650 ? .8 : Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const canvasBox = canvas.getBoundingClientRect();
    const irisBox = iris.getBoundingClientRect();
    plant = {
      x: irisBox.left - canvasBox.left,
      y: irisBox.top - canvasBox.top,
      width: irisBox.width,
      height: irisBox.height,
    };
  }

  function draw(layer, alpha, dt, now) {
    const { season, particles, wind, fall } = layer;
    const count = width < 650 ? Math.ceil(particles.length * .67) : particles.length;
    for (let index = 0; index < count; index++) {
      const particle = particles[index];
      const wave = now * .0011 + particle.phase;
      const drift = season === 'summer' ? 0 : Math.sin(wave) * 14;
      particle.x += (wind * particle.pace + drift) * dt / width;
      particle.y += fall * particle.pace * dt / height;
      if (particle.x < -.09) particle.x = 1.09;
      if (particle.x > 1.09) particle.x = -.09;
      if (particle.y < -.09) particle.y = 1.09;
      if (particle.y > 1.09) particle.y = -.09;
      const x = particle.x * width;
      const y = particle.y * height;
      const size = particle.size;
      if (season === 'autumn') {
        drawFallingLeaf(ctx, x, y, size, wave, particle.color, alpha);
      } else if (season === 'summer') {
        const length = 11 + size * 27;
        ctx.beginPath();
        ctx.globalAlpha = alpha * (.18 + size * .34);
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = .6 + size;
        ctx.moveTo(x, y);
        ctx.lineTo(x - length * .31, y + length);
        ctx.stroke();
      } else {
        const snow = season === 'winter';
        ctx.beginPath();
        ctx.globalAlpha = alpha * (snow ? .3 + size * .58 : (.25 + size * .4) * (.75 + Math.sin(wave) * .25));
        ctx.fillStyle = particle.color;
        ctx.arc(x, y, (snow ? 1 : .5) + size * (snow ? 2.8 : 1.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (season === 'spring' && plant?.width) drawButterflies(ctx, plant, width <= 650, alpha, now);
  }

  function tick(now) {
    animation = requestAnimationFrame(tick);
    if (!width || (lastFrame && now - lastFrame < 32)) return;
    const dt = lastFrame ? Math.min(.075, (now - lastFrame) / 1000) : 0;
    lastFrame = now;
    ctx.clearRect(0, 0, width, height);
    const amount = Math.min(1, (now - changeTime) / 730);
    if (past && amount < 1) draw(past, 1 - amount, dt, now);
    else past = null;
    draw(current, amount, dt, now);
    ctx.globalAlpha = 1;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(iris);

  return {
    change(season) {
      past = current;
      current = makeWeather(season);
      changeTime = performance.now();
    },
    run(running) {
      if (running && !animation) {
        lastFrame = 0;
        animation = requestAnimationFrame(tick);
      } else if (!running && animation) {
        cancelAnimationFrame(animation);
        animation = 0;
        ctx.clearRect(0, 0, width, height);
      }
    },
  };
}
