import { invitation, photos as clubPhotos, rsvpEndpoint } from './content.js';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const translations = JSON.parse(document.getElementById('invitation-copy').textContent);
let copy = translations[document.documentElement.lang];
const forest = document.querySelector('.forest');
const flower = forest?.querySelector('.forest-open');

function initIntro(initSeasons, initBloom) {
  const card = document.getElementById('thiep');
  const cardTitle = document.getElementById('invite-title');
  const seasons = initSeasons(forest, motion);
  const playBloom = initBloom(flower, motion);
  let isOpening = false;

  function showCard() {
    if (window.location.pathname !== flower.pathname) history.pushState(null, '', flower.href);
    seasons.stop();
    forest.hidden = true;
    card.hidden = false;
    card.classList.remove('is-revealing');
    cardTitle.focus({ preventScroll: true });
  }

  flower.addEventListener('click', async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (isOpening) return;
    isOpening = true;
    flower.setAttribute('aria-disabled', 'true');
    if (motion.matches) {
      showCard();
      return;
    }

    forest.classList.add('is-opening');
    seasons.pause();
    const hasFrames = await playBloom().catch(() => false);
    if (motion.matches) {
      showCard();
      return;
    }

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
      window.setTimeout(showCard, 820);
    }, hasFrames ? 160 : 380);
  });
}

function normalizeName(value) {
  const name = value.normalize('NFC').trim().replace(/^(?:thầy|senpai)(?:\s+|$)/iu, '').replace(/\s+/g, ' ');
  return Array.from(name).slice(0, 64).join('');
}

function initRsvp(form) {
  const input = form.elements.name;
  const button = form.querySelector('button');
  const status = form.querySelector('.rsvp-status');
  const dialog = document.querySelector('.rsvp-dialog');
  const mode = rsvpEndpoint ? 'remote' : 'local';
  const storageKey = `yushinkai:rsvp:${invitation.id}:${mode}`;
  let confirmed = null;
  let pending = null;
  let saving = false;
  let errorKey = null;

  try {
    confirmed = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // The form still works with a remote endpoint when storage is restricted.
  }

  const nameFromLink = new URLSearchParams(window.location.search).get('ten') ?? '';
  input.value = normalizeName(nameFromLink || confirmed?.name || '');
  dialog.querySelector('.rsvp-storage-note').hidden = Boolean(rsvpEndpoint);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => input.focus({ preventScroll: true }));

  function updateConfirmation() {
    const name = normalizeName(input.value);
    const registered = Boolean(name && confirmed?.name === name);
    button.disabled = registered || saving;
    status.toggleAttribute('data-error', Boolean(errorKey));
    const key = saving ? 'saving' : errorKey ?? (registered ? (rsvpEndpoint ? 'confirmed' : 'local') : null);
    status.textContent = key ? copy.rsvp[key] : '';
    if (input.validity.customError) input.setCustomValidity(copy.rsvp.missing);
  }

  updateConfirmation();
  input.addEventListener('invalid', () => input.setCustomValidity(copy.rsvp.missing));
  input.addEventListener('input', () => {
    errorKey = null;
    input.setCustomValidity('');
    updateConfirmation();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = normalizeName(input.value);
    if (!name) {
      errorKey = 'missing';
      updateConfirmation();
      input.focus();
      return;
    }
    if (button.disabled) return;

    input.value = name;
    errorKey = null;
    saving = true;
    input.readOnly = true;
    updateConfirmation();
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
    } catch {
      errorKey = 'error';
      return;
    } finally {
      saving = false;
      input.readOnly = false;
      updateConfirmation();
    }
    dialog.showModal();
  });
  return updateConfirmation;
}

function initGallery(gallery) {
  if (!clubPhotos.length) {
    document.querySelector('.no-photos').hidden = false;
    return;
  }
  const viewport = gallery.querySelector('.photo-viewport');
  const track = gallery.querySelector('.photo-track');
  const captionStack = gallery.querySelector('.photo-caption');
  const controls = gallery.querySelector('.photo-controls');
  const counter = gallery.querySelector('.photo-count');
  const timeline = gallery.querySelector('.photo-timeline');
  const fill = timeline.querySelector('.photo-timeline-fill');
  controls.hidden = clubPhotos.length < 2;
  timeline.hidden = clubPhotos.length < 2;

  const slides = clubPhotos.map(photo => {
    const slide = document.createElement('div');
    slide.className = 'photo-slide';
    const image = document.createElement('img');
    image.decoding = 'async';
    image.style.objectPosition = photo.position ?? 'center';
    slide.append(image);
    return slide;
  });
  track.append(...slides);
  const captions = clubPhotos.map(photo => {
    const caption = document.createElement('div');
    caption.className = 'photo-caption-item';
    const heading = document.createElement('h3');
    const description = document.createElement('p');
    const source = document.createElement('a');
    source.href = photo.source;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    caption.append(heading, description, source);
    return caption;
  });
  captionStack.append(...captions);

  function translatePhotos() {
    clubPhotos.forEach((original, index) => {
      const { alt, title, caption, credit } = { ...original, ...copy.photos?.[original.src] };
      slides[index].firstElementChild.alt = alt;
      const [heading, description, source] = captions[index].children;
      heading.textContent = title;
      description.textContent = caption;
      source.textContent = credit;
    });
  }

  function loadPhoto(index, priority = 'low') {
    const image = slides[index].firstElementChild;
    if (priority !== 'low' || !image.hasAttribute('src')) image.fetchPriority = priority;
    if (!image.hasAttribute('src')) image.src = clubPhotos[index].src;
  }

  translatePhotos();
  loadPhoto(0, 'auto');
  if (slides.length > 1) {
    const upcoming = new IntersectionObserver((entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        loadPhoto(slides.indexOf(target));
        observer.unobserve(target);
      }
    }, { root: viewport, threshold: .01 });
    slides.slice(1).forEach(slide => upcoming.observe(slide));
  }

  let current = 0;
  let targetSlide = 0;
  let paused = motion.matches;
  let hovered = false;
  let inView = false;
  let scrolling = false;
  let playFromTimeline = false;
  let scrollTimer;
  let warmTimer;
  const playback = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
    duration: 6000,
    fill: 'both',
  });
  playback.pause();
  playback.currentTime = 0;

  function render(index) {
    current = index;
    counter.textContent = `${index + 1} / ${slides.length}`;
    slides.forEach((slide, position) => {
      const inactive = position !== index;
      slide.setAttribute('aria-hidden', String(inactive));
      captions[position].inert = inactive;
    });
  }

  function syncPlayback() {
    const keyboardFocus = gallery.matches(':has(:focus-visible)') && !(playFromTimeline && timeline.matches(':focus'));
    const running = !paused && !hovered && inView && !scrolling && !document.hidden && !keyboardFocus;
    if (running && playback.playState !== 'running') {
      playback.play();
      warmTimer = window.setTimeout(() => loadPhoto((targetSlide + 1) % slides.length), 2700);
    }
    if (!running && playback.playState === 'running') {
      clearTimeout(warmTimer);
      playback.pause();
    }
  }

  function step(direction) {
    const target = (targetSlide + direction + slides.length) % slides.length;
    loadPhoto(target, 'auto');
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
  if (slides.length < 2) return translatePhotos;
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
  return translatePhotos;
}

const translateRsvp = initRsvp(document.getElementById('rsvp'));
const gallery = document.querySelector('.gallery');
let translateGallery;
function loadNearViewport(element, rootMargin, activate) {
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    activate();
  }, { rootMargin }).observe(element);
}

loadNearViewport(gallery.closest('.photo-pane'), '220px', () => {
  translateGallery = initGallery(gallery);
});
const sketch = document.querySelector('[data-lazy-sketch]');
if (sketch) {
  loadNearViewport(sketch, '48px', () => {
    const source = sketch.querySelector('source');
    const image = sketch.querySelector('img');
    source.srcset = source.dataset.srcset;
    image.src = image.dataset.src;
  });
}

const languageSwitches = [...document.querySelectorAll('.language-switch')];
const translatedElements = [...document.querySelectorAll('[data-t]')];
for (const link of document.querySelectorAll('.language-switch a, .forest-open')) {
  link.search = window.location.search;
}

function applyLanguage(code) {
  if (!Object.hasOwn(translations, code) || code === document.documentElement.lang) return;
  copy = translations[code];
  for (const element of translatedElements) {
    const value = copy[element.dataset.t];
    if (element.dataset.tAttr) element.setAttribute(element.dataset.tAttr, value);
    else element.textContent = value;
  }
  for (const picker of languageSwitches) {
    picker.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const selected = picker.querySelector(`a[lang="${code}"]`);
    selected.setAttribute('aria-current', 'page');
    const summary = picker.querySelector('summary');
    summary.setAttribute('aria-label', `${copy.language} · ${copy.name}`);
    summary.querySelector('use').setAttribute('href', selected.querySelector('use').getAttribute('href'));
  }
  if (flower) flower.href = document.querySelector('.invite-header a[aria-current]').href;
  document.documentElement.lang = code;
  translateRsvp();
  translateGallery?.();
}

document.addEventListener('click', event => {
  for (const picker of languageSwitches) {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  }
});
for (const picker of languageSwitches) {
  const summary = picker.querySelector('summary');
  function closePicker() {
    picker.open = false;
    summary.focus({ preventScroll: true });
  }
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !picker.open) return;
    event.preventDefault();
    closePicker();
  });
  picker.addEventListener('click', event => {
    const link = event.target.closest('a[lang]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closePicker();
    if (link.lang === document.documentElement.lang) return;
    const destination = new URL(link.href);
    destination.hash = window.location.hash;
    history.pushState(null, '', destination);
    applyLanguage(link.lang);
  });
}

window.addEventListener('popstate', () => {
  const parts = window.location.pathname.split('/').filter(Boolean);
  const isCardRoute = parts.includes('join');
  if (isCardRoute !== (!forest || forest.hidden)) {
    window.location.reload();
    return;
  }
  applyLanguage(Object.hasOwn(translations, parts[0]) ? parts[0] : 'vi');
});

if (forest) {
  Promise.all([import('./seasons.js?v=9'), import('./bloom.js?v=5')])
    .then(([seasons, bloom]) => initIntro(seasons.initSeasons, bloom.initBloom), () => {
      // The flower link still opens the invitation on a slow or interrupted connection.
    });
}
