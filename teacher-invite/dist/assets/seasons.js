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
    weather.loadButterfly();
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
function drawButterfly(ctx, sprite, plant, compact, alpha, now) {
  const time = now * .001;
  const drift = time * 1.64 + .6;
  const bank = Math.sin(drift + .55);
  const x = plant.x + plant.width * (.55 + Math.cos(drift) * .34 + Math.sin(drift * 2.3) * .045);
  const y = plant.y + plant.height * (.37 + Math.sin(drift * 1.08) * .15 + Math.sin(drift * 3) * .025);
  const pulse = .5 + .5 * Math.cos(time * 28 + Math.sin(time * 4.1) * .62);
  const opening = .22 + .78 * pulse ** .62;
  const span = (compact ? 35 : 43) * (.9 + .1 * Math.sin(drift * .8));
  const { naturalWidth: width, naturalHeight: height } = sprite;
  const hinge = width / 2;
  const halfSpan = span / 2;
  const wingHeight = height * span / width;
  const left = halfSpan * opening * (.94 - bank * .12);
  const right = halfSpan * opening * (.94 + bank * .12);
  const body = 6 * span / width;

  // Reuse the same decoded image, folding its two halves around a steady body.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-bank * .62);
  ctx.globalAlpha = alpha * (.81 + .14 * pulse - .045 * bank);
  ctx.drawImage(sprite, 0, 0, hinge, height, -left, -wingHeight / 2, left, wingHeight);
  ctx.globalAlpha = alpha * (.81 + .14 * pulse + .045 * bank);
  ctx.drawImage(sprite, hinge, 0, hinge, height, 0, -wingHeight / 2, right, wingHeight);
  ctx.globalAlpha = alpha * .96;
  ctx.drawImage(sprite, hinge - 3, 0, 6, height, -body / 2, -wingHeight / 2, body, wingHeight);
  ctx.restore();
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
  if (!ctx) return { change() {}, loadButterfly() {}, run() {} };

  const butterfly = new Image();
  butterfly.decoding = 'async';
  butterfly.fetchPriority = 'low';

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
    if (season === 'spring' && plant?.width && butterfly.complete && butterfly.naturalWidth) {
      drawButterfly(ctx, butterfly, plant, width <= 650, alpha, now);
    }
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
    loadButterfly() {
      if (!butterfly.hasAttribute('src')) butterfly.src = '/assets/spring-blue-morpho.webp';
    },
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
