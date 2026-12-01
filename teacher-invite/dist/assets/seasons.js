const seasons = ['spring', 'summer', 'autumn', 'winter'];
const seasonDuration = 2500;
const plateFade = 960;

export function initSeasons(forest, motion) {
  const backdrop = forest.querySelector('.forest-backdrop');
  const weather = createWeather(forest.querySelector('.season-weather'));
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
        <source media="(max-width: 650px)" srcset="/assets/season-${season}-mobile.webp">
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

  return {
    bloom() {
      stopped = true;
      weather.run(false);
      return change('spring');
    },
    stop() {
      stopped = true;
      request++;
      clearTimeout(cycleTimer);
      clearTimeout(fadeTimer);
      weather.run(false);
      document.removeEventListener('visibilitychange', updateMotion);
      motion.removeEventListener('change', updateMotion);
    },
  };
}

const weatherStyles = {
  spring: { count: 23, wind: -9, fall: -10, colors: ['#f7e5a4', '#def3bf', '#f5edcf'] },
  summer: { count: 112, wind: -285, fall: 915, colors: ['#d3e8f3', '#c2deeb'] },
  autumn: { count: 16, wind: 82, fall: 34, colors: ['#ba7541', '#d49b55', '#eed6a0'] },
  winter: { count: 68, wind: -18, fall: 48, colors: ['#eaf6ff', '#fcfdff'] },
};

function makeWeather(season) {
  const { count, colors, wind, fall } = weatherStyles[season];
  return {
    season, wind, fall,
    particles: Array.from({ length: count }, (_, index) => ({
      x: Math.random(),
      y: Math.random(),
      size: Math.random(),
      pace: .6 + Math.random() * .75,
      phase: Math.random() * Math.PI * 2,
      color: colors[index % colors.length],
    })),
  };
}

function createWeather(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { change() {}, run() {} };

  let current = makeWeather('spring');
  let past;
  let animation = 0;
  let lastFrame = 0;
  let changeTime = 0;
  let width = 0;
  let height = 0;

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    width = clientWidth;
    height = clientHeight;
    const scale = width <= 650 ? .8 : Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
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
      ctx.beginPath();
      if (season === 'summer') {
        const length = 11 + size * 27;
        ctx.globalAlpha = alpha * (.18 + size * .34);
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = .6 + size;
        ctx.moveTo(x, y);
        ctx.lineTo(x - length * .31, y + length);
        ctx.stroke();
      } else if (season === 'autumn') {
        const length = 2 + size * 5;
        ctx.globalAlpha = alpha * (.28 + size * .46);
        ctx.fillStyle = particle.color;
        ctx.ellipse(x, y, length, (1 + size * 2.5) * (.65 + Math.abs(Math.sin(wave)) * .35), wave, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const snow = season === 'winter';
        ctx.globalAlpha = alpha * (snow ? .3 + size * .58 : (.25 + size * .4) * (.75 + Math.sin(wave) * .25));
        ctx.fillStyle = particle.color;
        ctx.arc(x, y, (snow ? 1 : .5) + size * (snow ? 2.8 : 1.7), 0, Math.PI * 2);
        ctx.fill();
      }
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
