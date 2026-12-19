#!/usr/bin/env node
/**
 * Turn a Word document (.docx) into a post on the site.
 *
 *   npm run import                         -> pick a .docx from the drafts/ folder
 *   npm run import -- "path\to\file.docx"  -> import a specific file
 *
 * Options (all optional — you'll be asked for anything that's needed):
 *   --section engineering|economics
 *   --category technical|thesis   (economics only)
 *   --slug my-post-url            (default: made from the title)
 *   --title "Post title"          (default: the Title line in the doc)
 *   --date 2026-12-01             (default: today)
 *   --force                       (replace a post that already exists)
 */
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import readline from 'node:readline/promises';
import mammoth from 'mammoth';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS = path.join(ROOT, 'drafts');
const MAX_WIDTH = 1800;

let sharp = null;
try {
  sharp = (await import('sharp')).default;
} catch {
  /* images are copied as-is if sharp isn't available */
}

// ---------------------------------------------------------------- helpers
const c = {
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
};
const fail = (msg) => {
  console.error(c.red(`\n✗ ${msg}\n`));
  process.exit(1);
};
const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
const plain = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/, '');
const yaml = (s) => JSON.stringify(s); // JSON strings are valid YAML strings
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
function truncate(text, max = 220) {
  if (text.length <= max) return text;
  const sentence = text.slice(0, max).match(/^(.*[.!?])\s/);
  if (sentence && sentence[1].length > 80) return sentence[1];
  return text.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

let rl = null;
async function ask(question) {
  if (!process.stdin.isTTY) return '';
  rl ??= readline.createInterface({ input: process.stdin, output: process.stdout });
  return (await rl.question(question)).trim();
}

// ---------------------------------------------------------------- arguments
const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    section: { type: 'string', short: 's' },
    category: { type: 'string', short: 'c' },
    slug: { type: 'string' },
    title: { type: 'string' },
    date: { type: 'string' },
    force: { type: 'boolean', default: false },
  },
});

// ---------------------------------------------------------------- pick the file
let file = positionals[0];
if (!file) {
  const found = existsSync(DRAFTS)
    ? (await readdir(DRAFTS)).filter((f) => /\.docx$/i.test(f) && !f.startsWith('~$'))
    : [];
  if (found.length === 0) {
    fail('No Word file given, and the drafts/ folder has no .docx files.\n  Put your .docx in the drafts/ folder, or run:  npm run import -- "C:\\path\\to\\file.docx"');
  }
  if (found.length === 1) {
    file = path.join(DRAFTS, found[0]);
  } else {
    console.log(c.bold('\nWord files in drafts/:'));
    found.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    const n = Number(await ask(`Which one? (1-${found.length}): `));
    if (!n || n < 1 || n > found.length) fail('No file chosen.');
    file = path.join(DRAFTS, found[n - 1]);
  }
} else if (!existsSync(file) && existsSync(path.join(DRAFTS, file))) {
  file = path.join(DRAFTS, file);
}
if (!existsSync(file)) fail(`Can't find the file: ${file}`);
const ext = path.extname(file).toLowerCase();
if (ext === '.pdf') fail('PDFs can\'t be imported reliably. Save or export the document as Word (.docx) and import that.');
if (ext === '.doc') fail('This is the old .doc format. Open it in Word and use File → Save As → Word Document (.docx).');
if (ext !== '.docx') fail('Only Word .docx files can be imported.');

console.log(c.dim(`\nReading ${path.basename(file)} …`));

// ---------------------------------------------------------------- convert Word -> HTML
const styleMap = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => p.subtitle:fresh",
  // The article's title is the page's only <h1>, so Word headings move down one level.
  "p[style-name='Heading 1'] => h2:fresh",
  "p[style-name='Heading 2'] => h3:fresh",
  "p[style-name='Heading 3'] => h4:fresh",
  "p[style-name='Heading 4'] => h4:fresh",
  "p[style-name='Caption'] => p.caption:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Intense Quote'] => blockquote > p:fresh",
  // Same styles matched by their internal ID (for docs from Google Docs / other editors)
  'p.Title => h1:fresh',
  'p.Subtitle => p.subtitle:fresh',
  'p.Heading1 => h2:fresh',
  'p.Heading2 => h3:fresh',
  'p.Heading3 => h4:fresh',
  'p.Heading4 => h4:fresh',
  'p.Caption => p.caption:fresh',
  'p.Quote => blockquote > p:fresh',
  'p.IntenseQuote => blockquote > p:fresh',
];

const images = [];
const result = await mammoth.convertToHtml(
  { path: file },
  {
    styleMap,
    convertImage: mammoth.images.imgElement(async (image) => {
      const i = images.length;
      images.push({ contentType: image.contentType, buffer: await image.read() });
      return { src: `__IMG_${i}__` };
    }),
  },
);
let html = result.value
  .replace(/<a id="[^"]*"><\/a>/g, '') // Word bookmarks
  .replace(/<img ([^>]*?)\s*\/?>/g, (_m, attrs) => {
    // put src first so the steps below can rely on it
    const src = attrs.match(/src="([^"]*)"/)?.[1] ?? '';
    const alt = attrs.match(/alt="([^"]*)"/)?.[1];
    return `<img src="${src}"${alt != null ? ` alt="${alt}"` : ''} />`;
  });

// ---------------------------------------------------------------- title, description, cover
let title = opts.title;
const titleMatch = html.match(/<h1>([\s\S]*?)<\/h1>/);
if (titleMatch) {
  title ??= plain(titleMatch[1]);
  html = html.replace(titleMatch[0], '');
} else {
  // No Title style: if the document starts with a heading, use that.
  const first = html.trimStart().match(/^<h2>([\s\S]*?)<\/h2>/);
  if (first) {
    title ??= plain(first[1]);
    html = html.trimStart().slice(first[0].length);
  }
}
title ||= path.basename(file, ext).replace(/[-_]+/g, ' ').trim();

let description = '';
const subtitle = html.match(/<p class="subtitle">([\s\S]*?)<\/p>/);
if (subtitle) {
  description = plain(subtitle[1]);
  html = html.replace(subtitle[0], '');
}
if (!description) {
  for (const m of html.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    const t = plain(m[1]);
    if (t.length > 20) {
      description = truncate(t);
      break;
    }
  }
}

// A picture at the very top of the document becomes the card / header image only.
let coverIndex = images.length ? 0 : -1;
let coverInBody = true;
let coverAlt = '';
const topImage = html.trimStart().match(/^<p><img src="__IMG_0__"(?: alt="([^"]*)")?\s*\/?>\s*<\/p>(\s*<p class="caption">([\s\S]*?)<\/p>)?/);
if (topImage) {
  coverInBody = false;
  coverAlt = topImage[3] ? plain(topImage[3]) : decode(topImage[1] ?? '');
  html = html.trimStart().slice(topImage[0].length);
} else if (images.length) {
  const firstImg = html.match(/<img src="__IMG_0__"(?: alt="([^"]*)")?/);
  coverAlt = decode(firstImg?.[1] ?? '');
}

// ---------------------------------------------------------------- section / category / slug
let section = opts.section?.toLowerCase();
if (section && !['engineering', 'economics'].includes(section)) fail('--section must be engineering or economics');
if (!section) {
  const a = (await ask(`\n${c.bold('Section?')}  (g) Engineering   (c) Economics : `)).toLowerCase();
  section = a.startsWith('c') ? 'economics' : a.startsWith('g') ? 'engineering' : fail('Please choose g or c (or pass --section).');
}
let category = opts.category?.toLowerCase();
if (section === 'economics') {
  if (category === 'theses' || category === 'writeup') category = 'thesis';
  if (category && !['technical', 'thesis'].includes(category)) fail('--category must be technical or thesis');
  if (!category) {
    const a = (await ask(`${c.bold('Category?')} (t) Technical project   (w) Thesis / write-up : `)).toLowerCase();
    category = a.startsWith('t') ? 'technical' : a.startsWith('w') ? 'thesis' : fail('Please choose t or w (or pass --category).');
  }
}
const slug = slugify(opts.slug ?? title);
if (!slug) fail('Could not make a URL from the title. Pass one with --slug my-post');
const postPath = path.join(ROOT, 'src', 'content', section, `${slug}.md`);
const imageDir = path.join(ROOT, 'public', 'images', slug);
if (existsSync(postPath) && !opts.force) {
  const a = (await ask(c.yellow(`\nA post already exists at src/content/${section}/${slug}.md. Replace it? (y/N): `))).toLowerCase();
  if (a !== 'y' && a !== 'yes') fail('Stopped — nothing was changed. (Use --force to replace, or --slug to pick another name.)');
}

// ---------------------------------------------------------------- save images
const warnings = [];
const extFor = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/tiff': 'tiff',
};
await rm(imageDir, { recursive: true, force: true });
if (images.length) await mkdir(imageDir, { recursive: true });

const imageUrls = [];
let figure = 0;
for (const [i, img] of images.entries()) {
  let e = extFor[img.contentType];
  if (!e) {
    warnings.push(`Image ${i + 1} is a ${img.contentType} file, which browsers can't show. It was left out — in Word, right-click it → Save as Picture → PNG, and insert the PNG instead.`);
    imageUrls.push(null);
    continue;
  }
  let buffer = img.buffer;
  if (sharp && ['png', 'jpg', 'webp', 'tiff'].includes(e)) {
    try {
      let pipeline = sharp(buffer).rotate();
      const meta = await pipeline.metadata();
      if (meta.width && meta.width > MAX_WIDTH) pipeline = pipeline.resize({ width: MAX_WIDTH });
      if (e === 'jpg') pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
      else if (e === 'webp') pipeline = pipeline.webp({ quality: 82 });
      else {
        pipeline = pipeline.png({ compressionLevel: 9 });
        e = 'png';
      }
      buffer = await pipeline.toBuffer();
    } catch {
      /* keep the original bytes */
    }
  }
  const name = i === coverIndex && !coverInBody ? `cover.${e}` : `figure-${++figure}.${e}`;
  await writeFile(path.join(imageDir, name), buffer);
  imageUrls.push(`/images/${slug}/${name}`);
}
html = html.replace(/<p><img src="__IMG_(\d+)__"[^>]*>\s*<\/p>|<img src="__IMG_(\d+)__"[^>]*>/g, (m, a, b) => {
  const url = imageUrls[Number(a ?? b)];
  return url ? m.replace(/__IMG_\d+__/, url) : '';
});
let cover = coverIndex >= 0 ? imageUrls[coverIndex] : null;
if (!cover) {
  cover = imageUrls.find(Boolean) ?? '/images/default-cover.svg';
  if (!imageUrls.some(Boolean)) warnings.push('The document has no pictures, so the card uses a plain default image. Add one later by changing "image:" in the post file.');
}

// ---------------------------------------------------------------- tables: make them Markdown-friendly
html = html.replace(/<table>[\s\S]*?<\/table>/g, (table) => {
  let t = table
    .replace(/<(td|th)([^>]*)>\s*<p>/g, '<$1$2>')
    .replace(/<\/p>\s*<\/(td|th)>/g, '</$1>')
    .replace(/<\/p>\s*<p>/g, '<br>');
  if (!/<th[\s>]/.test(t)) {
    // Word tables usually use the first row as a header.
    t = t.replace(/<tr>([\s\S]*?)<\/tr>/, (row) => row.replace(/<td/g, '<th').replace(/<\/td>/g, '</th>'));
  }
  return t;
});

// ---------------------------------------------------------------- HTML -> Markdown
const td = new TurndownService({
  headingStyle: 'atx',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  strongDelimiter: '**',
});
td.use(gfm);
td.keep(['sup', 'sub']);
td.addRule('caption', {
  filter: (node) => node.nodeName === 'P' && node.getAttribute('class') === 'caption',
  replacement: (_content, node) => `\n\n<p class="caption">${escapeHtml(node.textContent.trim())}</p>\n\n`,
});
td.addRule('image', {
  filter: 'img',
  replacement: (_content, node) => {
    const alt = (node.getAttribute('alt') || '').replace(/[\[\]\n]/g, ' ').trim();
    return `![${alt}](${node.getAttribute('src')})`;
  },
});
const body = td
  .turndown(html)
  .replace(/^(\s*)([-*]|\d+\.)\s{2,}/gm, '$1$2 ') // "-   item" -> "- item"
  .replace(/\n{3,}/g, '\n\n')
  .trim();

// ---------------------------------------------------------------- write the post
const front = [
  '---',
  `title: ${yaml(title)}`,
  `date: ${opts.date ?? today()}`,
  `description: ${yaml(description || 'TODO: one or two sentences for the card.')}`,
  `image: ${cover}`,
  `imageAlt: ${yaml(coverAlt)}`,
  ...(section === 'economics' ? [`category: ${category}`] : []),
  'tags: []',
  'links: []',
  'draft: false',
  '---',
];
await writeFile(postPath, `${front.join('\n')}\n\n${body}\n`, 'utf8');

// ---------------------------------------------------------------- report
const ignoredStyles = /^(normal|list ?paragraph|no ?spacing|body ?text|null)$/i;
const styles = [
  ...new Set(
    result.messages
      .map((m) => m.message.match(/Unrecognised paragraph style: '([^']*)'/)?.[1])
      .filter((s) => s && !ignoredStyles.test(s)),
  ),
];
if (styles.length) warnings.push(`These Word styles were treated as normal text: ${styles.join(', ')}. Use Heading 1 / Heading 2 for section titles.`);
if (!description) warnings.push('No description found — fill in "description:" in the post file.');

const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
console.log(`\n${c.green('✓ Imported')} ${c.bold(title)}`);
console.log(`  Post:    ${rel(postPath)}`);
console.log(`  Images:  ${imageUrls.filter(Boolean).length ? rel(imageDir) + '/ (' + imageUrls.filter(Boolean).length + ')' : 'none'}`);
console.log(`  URL:     /${section}/${slug}/`);
console.log(`  Card:    ${c.dim(description || '(no description)')}`);
for (const w of warnings) console.log(c.yellow(`  ! ${w}`));
console.log(`\n${c.bold('Next:')} open the post file, check the description and add tags,`);
console.log('      preview with  npm run dev  then commit and push to publish.\n');
rl?.close();
