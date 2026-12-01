import { invitation, photos, rsvpEndpoint } from './content.js';
import { initSeasons } from './seasons.js?v=5';
import { initBloom } from './bloom.js?v=4';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const forest = document.querySelector('.forest');
const flower = document.querySelector('.forest-open');
const card = document.getElementById('thiep');
const cardTitle = document.getElementById('invite-title');
const seasons = initSeasons(forest, motion);
const playBloom = initBloom(flower, motion);

function showCard() {
  seasons.stop();
  forest.hidden = true;
  cardTitle.focus({ preventScroll: true });
}

flower.addEventListener('click', async () => {
  flower.disabled = true;
  if (motion.matches) {
    card.hidden = false;
    showCard();
    return;
  }

  forest.classList.add('is-opening');
  const [, animation] = await Promise.allSettled([seasons.bloom(), playBloom()]);
  if (motion.matches) {
    card.hidden = false;
    showCard();
    return;
  }

  const hasFrames = animation.status === 'fulfilled' && animation.value;
  if (!hasFrames) {
    const still = flower.querySelector('.iris-bloom');
    still.loading = 'eager';
    still.decode().then(() => {
      if (forest.classList.contains('is-leaving') || motion.matches) return;
      still.hidden = false;
      forest.classList.add('is-bloom-fallback');
    }, () => {});
  }
  window.setTimeout(() => {
    card.classList.add('is-revealing');
    card.hidden = false;
    forest.classList.add('is-leaving');
    window.setTimeout(() => {
      showCard();
      card.classList.remove('is-revealing');
    }, 820);
  }, hasFrames ? 160 : 380);
});

function normalizeName(value) {
  const name = value.normalize('NFC').trim().replace(/^(?:thầy|senpai)(?:\s+|$)/iu, '').replace(/\s+/g, ' ');
  return Array.from(name).slice(0, 64).join('');
}

function initRsvp(form) {
  const input = form.elements.name;
  const button = form.querySelector('button');
  const status = form.querySelector('.rsvp-status');
  const mode = rsvpEndpoint ? 'remote' : 'local';
  const storageKey = `yushinkai:rsvp:${invitation.id}:${mode}`;
  let confirmed = null;
  let pending = null;

  try {
    confirmed = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // The form still works with a remote endpoint when storage is restricted.
  }

  const nameFromLink = new URLSearchParams(window.location.search).get('ten') ?? '';
  input.value = normalizeName(nameFromLink || confirmed?.name || '');

  function updateConfirmation() {
    const name = normalizeName(input.value);
    const registered = Boolean(name && confirmed?.name === name);
    button.disabled = registered;
    status.removeAttribute('data-error');
    status.textContent = registered
      ? (rsvpEndpoint ? 'Yushinkai xin cảm ơn đã xác nhận tham gia.' : 'Đã lưu xác nhận trên thiết bị này.')
      : '';
  }

  updateConfirmation();
  input.addEventListener('input', updateConfirmation);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = normalizeName(input.value);
    if (!name) {
      status.dataset.error = 'true';
      status.textContent = 'Vui lòng nhập họ và tên để xác nhận.';
      input.focus();
      return;
    }
    if (button.disabled) return;

    input.value = name;
    updateConfirmation();
    button.disabled = true;
    input.readOnly = true;
    status.textContent = 'Đang lưu xác nhận…';
    try {
      if (pending?.name !== name) {
        pending = { id: crypto.randomUUID(), event: invitation.id, name, attendance: 'yes' };
      }
      if (rsvpEndpoint) {
        const result = await fetch(rsvpEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pending),
          signal: AbortSignal.timeout(10000),
        });
        if (!result.ok || (await result.json()).ok !== true) throw new Error('RSVP rejected');
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(pending));
      } catch (error) {
        if (!rsvpEndpoint) throw error;
      }
      confirmed = pending;
      pending = null;
      updateConfirmation();
    } catch {
      button.disabled = false;
      status.dataset.error = 'true';
      status.textContent = 'Chưa lưu được xác nhận. Vui lòng thử lại.';
    } finally {
      input.readOnly = false;
    }
  });
}

initRsvp(document.getElementById('rsvp'));

function initGallery(gallery) {
  if (!photos.length) {
    document.querySelector('.no-photos').hidden = false;
    return;
  }
  gallery.hidden = false;

  const viewport = gallery.querySelector('.photo-viewport');
  const track = gallery.querySelector('.photo-track');
  const captionStack = gallery.querySelector('.photo-caption');
  const controls = gallery.querySelector('.photo-controls');
  const counter = gallery.querySelector('.photo-count');
  const timeline = gallery.querySelector('.photo-timeline');
  const fill = timeline.querySelector('.photo-timeline-fill');
  controls.hidden = photos.length < 2;
  timeline.hidden = photos.length < 2;

  const slides = photos.map(photo => {
    const slide = document.createElement('div');
    slide.className = 'photo-slide';
    const image = document.createElement('img');
    image.src = photo.src;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.style.objectPosition = photo.position ?? 'center';
    slide.append(image);
    return slide;
  });
  track.append(...slides);
  const captions = photos.map(photo => {
    const caption = document.createElement('div');
    caption.className = 'photo-caption-item';
    const heading = document.createElement('h3');
    const description = document.createElement('p');
    const source = document.createElement('a');
    heading.textContent = photo.title;
    description.textContent = photo.caption;
    source.textContent = photo.credit;
    source.href = photo.source;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    caption.append(heading, description, source);
    return caption;
  });
  captionStack.append(...captions);

  let current = 0;
  let targetSlide = 0;
  let paused = motion.matches;
  let hovered = false;
  let inView = false;
  let scrolling = false;
  let playFromTimeline = false;
  let scrollTimer;
  const playback = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
    duration: 6000,
    fill: 'both',
  });
  playback.pause();
  playback.currentTime = 0;

  function render(index) {
    current = index;
    counter.textContent = `${index + 1} / ${photos.length}`;
    slides.forEach((slide, position) => {
      const inactive = position !== index;
      slide.setAttribute('aria-hidden', String(inactive));
      captions[position].inert = inactive;
    });
  }

  function syncPlayback() {
    const keyboardFocus = gallery.matches(':has(:focus-visible)') && !(playFromTimeline && timeline.matches(':focus'));
    const running = !paused && !hovered && inView && !scrolling && !document.hidden && !keyboardFocus;
    if (running && playback.playState !== 'running') playback.play();
    if (!running && playback.playState === 'running') playback.pause();
  }

  function step(direction) {
    const target = (targetSlide + direction + slides.length) % slides.length;
    const jump = motion.matches || Math.abs(target - targetSlide) > 1;
    const offset = target * viewport.clientWidth;
    targetSlide = target;
    clearTimeout(scrollTimer);
    scrolling = !jump && Math.abs(viewport.scrollLeft - offset) > 1;
    if (!scrolling) render(target);
    playback.currentTime = 0;
    viewport.scrollTo({ left: offset, behavior: jump ? 'instant' : 'smooth' });
    syncPlayback();
  }

  function updateAutoplay() {
    timeline.setAttribute('aria-pressed', String(!paused));
    syncPlayback();
  }

  render(0);
  if (photos.length < 2) return;
  updateAutoplay();
  playback.onfinish = () => step(1);

  gallery.querySelector('.previous').addEventListener('click', () => step(-1));
  gallery.querySelector('.next').addEventListener('click', () => step(1));
  timeline.addEventListener('click', () => {
    paused = !paused;
    playFromTimeline = !paused;
    updateAutoplay();
  });
  timeline.addEventListener('blur', () => { playFromTimeline = false; });
  motion.addEventListener('change', () => {
    paused = motion.matches;
    updateAutoplay();
  });
  viewport.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  viewport.addEventListener('scroll', () => {
    scrolling = true;
    syncPlayback();
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      const index = Math.round(viewport.scrollLeft / viewport.clientWidth);
      if (slides[index]) {
        targetSlide = index;
        if (index !== current) {
          render(index);
          playback.currentTime = 0;
        }
      }
      scrolling = false;
      syncPlayback();
    }, 140);
  }, { passive: true });
  gallery.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || hovered) return;
    hovered = true;
    syncPlayback();
  });
  gallery.addEventListener('pointerleave', () => {
    hovered = false;
    syncPlayback();
  });
  gallery.addEventListener('focusin', syncPlayback);
  gallery.addEventListener('focusout', () => window.setTimeout(syncPlayback));
  document.addEventListener('visibilitychange', syncPlayback);

  new ResizeObserver(() => {
    if (viewport.clientWidth) viewport.scrollTo({ left: targetSlide * viewport.clientWidth, behavior: 'instant' });
  }).observe(viewport);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncPlayback();
  }, { threshold: 0.25 }).observe(viewport);
}

initGallery(document.querySelector('.gallery'));
