import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { photos } from '../dist/assets/content.js';
import { japaneseQuote, locales } from '../src/locales.mjs';

const template = await readFile(new URL('../src/invitation.html', import.meta.url), 'utf8');
const preview = process.argv.includes('--preview');
const output = new URL(preview ? '../preview/' : '../dist/', import.meta.url);
const codes = Object.keys(locales);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = text => text.replace(/[&<>"]/g, char => entities[char]);
const clientLocales = Object.fromEntries(codes.map(code => [code, {
  ...locales[code],
  open: `Touch to bankai – ${locales[code].open}`,
}]));
const runtime = JSON.stringify(clientLocales).replace(/</g, '\\u003c');
const brand = `<div class="page-brand">
          <span class="page-brand-mark" aria-hidden="true"></span>
          <span>Yushinkai <small>Kendo Team</small></span>
        </div>`;

function route(code, join) {
  const segments = [code === 'vi' ? '' : code, join ? 'join' : ''].filter(Boolean);
  return segments.length ? `/${segments.join('/')}/` : '/';
}

function flag(code) {
  return `<svg class="language-flag" viewBox="0 0 36 24" aria-hidden="true" focusable="false"><use href="/assets/language-flags.svg#${code}"></use></svg>`;
}

function languagePicker(current, join) {
  const links = codes.map(code => {
    const active = code === current ? ' aria-current="page"' : '';
    return `            <li><a href="${route(code, join)}" lang="${code}" hreflang="${code}"${active}>${flag(code)}<span>${escape(locales[code].name)}</span></a></li>`;
  });
  return `<details class="language-switch">
          <summary aria-label="${escape(locales[current].language)} · ${escape(locales[current].name)}">${flag(current)}</summary>
          <ul>
${links.join('\n')}
          </ul>
        </details>`;
}

function render(code, join) {
  const locale = clientLocales[code];
  const firstPhoto = photos[0];
  const fallback = firstPhoto && { ...firstPhoto, ...locale.photos?.[firstPhoto.src] };
  const values = Object.fromEntries(Object.entries(locale)
    .filter(([, value]) => typeof value === 'string')
    .map(([key, value]) => [key, escape(value)]));
  Object.assign(values, {
    lang: code,
    brand,
    cardHidden: join ? '' : ' hidden',
    galleryHidden: firstPhoto ? '' : ' hidden',
    joinPath: route(code, true),
    introLanguages: languagePicker(code, false),
    cardLanguages: languagePicker(code, true),
    fallbackSrc: escape(fallback?.src ?? ''),
    fallbackAlt: escape(fallback?.alt ?? ''),
    fallbackCaption: escape(fallback?.title ?? ''),
    japaneseOriginalFirst: escape(japaneseQuote[0]),
    japaneseOriginalSecond: escape(japaneseQuote[1]),
    runtime,
  });
  const sections = {
    intro: !join,
    introFonts: !join && (code === 'vi' || code === 'en'),
    fallbackPhoto: Boolean(fallback),
    fallbackEmpty: !fallback,
    sketchPreview: preview,
  };
  return template
    .replace(/^{{#(\w+)}}\r?\n([\s\S]*?)^{{\/\1}}\r?\n/gm, (_, key, content) => sections[key] ? content : '')
    .replace(/{{(\w+)}}/g, (_, key) => {
      if (!(key in values)) throw new Error(`Missing template value: ${key}`);
      return values[key];
    });
}

if (preview) {
  const dist = new URL('../dist/', import.meta.url);
  await cp(new URL('assets/', dist), new URL('assets/', output), { recursive: true });
  await cp(new URL('thiep-gap/', dist), new URL('thiep-gap/', output), { recursive: true });
}

for (const code of codes) {
  for (const join of [false, true]) {
    const folder = new URL(route(code, join).slice(1), output);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL('index.html', folder), render(code, join));
  }
}
