const columns = 6;
const frameCount = 36;
const duration = 1180;

export function initBloom(flower, motion) {
  const bud = flower.querySelector('.iris-bud');
  const canvas = flower.querySelector('.iris-frames');
  const atlas = new Image();
  let loading;
  let warmTimer;

  function load(priority) {
    atlas.fetchPriority = priority;
    if (!loading) {
      atlas.src = window.matchMedia('(max-width: 650px)').matches
        ? '/assets/iris-bloom-frames-mobile.webp?v=2'
        : '/assets/iris-bloom-frames.webp';
      loading = atlas.decode().then(() => atlas, () => null);
    }
    return loading;
  }

  function warm() {
    if (!motion.matches) load('low');
  }

  const connection = navigator.connection;
  if (!connection?.saveData && (!connection?.effectiveType || connection.effectiveType === '4g')) {
    flower.closest('.forest').querySelector('.season-plate img').decode().catch(() => {}).then(() => {
      if (!loading) warmTimer = window.setTimeout(warm, 3200);
    });
  }
  for (const event of ['pointerenter', 'pointerdown', 'focus']) {
    flower.addEventListener(event, warm, { once: true });
  }

  return async function play() {
    // Keep the invitation accessible if the connection is too slow to load the sheet.
    clearTimeout(warmTimer);
    let deadline;
    const timeout = new Promise(resolve => { deadline = window.setTimeout(resolve, 650, null); });
    const image = await Promise.race([load('high'), timeout]);
    clearTimeout(deadline);
    if (!image) {
      atlas.removeAttribute('src');
      return false;
    }
    if (motion.matches) return false;

    const context = canvas.getContext('2d');
    if (!context) return false;

    const size = image.naturalWidth / columns;
    canvas.width = canvas.height = size;

    function draw(index) {
      const x = (index % columns) * size;
      const y = Math.floor(index / columns) * size;
      context.clearRect(0, 0, size, size);
      context.drawImage(image, x, y, size, size, 0, 0, size, size);
    }

    draw(0);
    canvas.hidden = false;
    bud.hidden = true;

    return new Promise(resolve => {
      let started;
      let shown = 0;
      function step(now) {
        started ??= now;
        if (motion.matches) {
          resolve(false);
          return;
        }

        const index = Math.min(frameCount - 1, Math.floor((now - started) * frameCount / duration));
        if (index !== shown) {
          draw(index);
          shown = index;
        }
        if (now - started < duration) window.requestAnimationFrame(step);
        else resolve(true);
      }
      window.requestAnimationFrame(step);
    });
  };
}
