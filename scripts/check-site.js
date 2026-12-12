#!/usr/bin/env node
/* Static checks run by `npm test` (no dependencies):
   1. Every root-absolute link, script, stylesheet and image on every page resolves to a file, and #fragments exist.
   2. JSON-LD blocks parse; no duplicate id attributes on a page.
   3. The AI Opportunity Assessment page carries the required content, form fields and SEO tags.
   4. Changing config/ai-assessment.json really changes the published terms (sync run on a scratch copy).        */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let failures = 0;
const fail = msg => { failures++; console.error('FAIL ' + msg); };

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.name.startsWith('.') || ['node_modules', 'docs'].includes(e.name)) { return []; }
    const p = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith('.html') ? [p] : [];
  });
}
const pages = htmlFiles(ROOT);
const read = f => fs.readFileSync(f, 'utf8');
const idsOf = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
function resolve(urlPath) {
  let f = path.join(ROOT, decodeURIComponent(urlPath));
  if (urlPath.endsWith('/')) { f = path.join(f, 'index.html'); }
  return fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
}

// 1 + 2
for (const file of pages) {
  const rel = path.relative(ROOT, file);
  const html = read(file);
  const ids = idsOf(html);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) { fail(`${rel}: duplicate ids ${[...new Set(dup)].join(', ')}`); }
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { fail(`${rel}: invalid JSON-LD (${e.message})`); }
  }
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1].replace(/&amp;/g, '&');
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) { continue; }
    if (ref.startsWith('#')) {
      if (ref.length > 1 && !ids.includes(ref.slice(1))) { fail(`${rel}: missing anchor ${ref}`); }
      continue;
    }
    if (!ref.startsWith('/')) { fail(`${rel}: relative link ${ref}`); continue; }
    const target = resolve(ref.split('#')[0].split('?')[0]);
    if (!target) { fail(`${rel}: broken link ${ref}`); continue; }
    const frag = ref.includes('#') ? ref.split('#')[1] : '';
    if (frag && target.endsWith('.html') && !idsOf(read(target)).includes(frag)) { fail(`${rel}: ${ref} has no #${frag}`); }
  }
}

// 3
const PAGE = path.join(ROOT, 'solutions/ai-opportunity-assessment/index.html');
const page = read(PAGE);
const config = JSON.parse(read(path.join(ROOT, 'config/ai-assessment.json')));
const price = '$' + config.price.toLocaleString('en-US');
const must = (cond, msg) => { if (!cond) { fail('assessment page: ' + msg); } };
must(page.includes('<title>AI Opportunity Assessment for Businesses | Copernicus Tampa</title>'), 'SEO title');
must(page.includes(`content="Discover where AI can improve productivity and reduce costs. Get a tailored ${price} AI assessment from Copernicus IT Solutions in Tampa Bay."`), 'meta description');
must(page.includes('<link rel="canonical" href="https://www.copernicus-it.solutions/solutions/ai-opportunity-assessment/">'), 'canonical');
['og:title', 'og:description', 'og:url', 'og:image'].forEach(p => must(page.includes(`property="${p}"`), p));
must((page.match(/<h1\b/g) || []).length === 1, 'exactly one h1');
['challenges', 'included', 'example', 'areas', 'training', 'pricing', 'credit', 'path', 'why', 'faq', 'request'].forEach(id => must(idsOf(page).includes(id), `section #${id}`));
must((page.match(/<details class="faq-item"/g) || []).length === 11, '11 FAQ items');
must(/"@type": "FAQPage"/.test(page), 'FAQPage JSON-LD');
must(/Illustrative example/.test(page), 'illustrative label');
const form = (page.match(/<form id="ai-assessment-request"[\s\S]*?<\/form>/) || [''])[0];
['name', 'email', 'company', 'phone', 'employees', 'objective', '_gotcha', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'source_page', 'topic']
  .forEach(n => must(form.includes(`name="${n}"`), `form field ${n}`));
must(!/name="phone"[^>]*required/.test(form), 'phone optional');
must(!/<textarea/.test(form), 'no free-text workflow question');
must((form.match(/<select id="aoa-objective"[\s\S]*?<\/select>/) || [''])[0].split('<option>').length - 1 === 7, '7 objective options');
must(form.includes('>Request My Assessment</button>'), 'submit label');
must(form.includes('action="https://formspree.io/f/mbgoewro"'), 'existing Formspree endpoint');
must(form.includes('href="/privacy/"'), 'privacy link');
const termsAt = form.indexOf('aoa-form-terms'), submitAt = form.indexOf('type="submit"');
must(termsAt > 0 && termsAt < submitAt && form.slice(termsAt, submitAt).includes(price), 'price and credit terms shown before submit');
must(page.includes('Thank you for your interest in the Copernicus AI Opportunity Assessment. Our team will contact you to discuss your business and coordinate your assessment.'), 'confirmation message');
must(!/stripe|checkout|card number/i.test(page), 'no payment processing');
const sitemap = read(path.join(ROOT, 'sitemap.xml'));
must(sitemap.includes('<loc>https://www.copernicus-it.solutions/solutions/ai-opportunity-assessment/</loc>'), 'in sitemap');
for (const file of pages) {
  const html = read(file);
  if (/class="sub-menu"/.test(html) && !html.includes('href="/solutions/ai-opportunity-assessment/"')) { fail(`${path.relative(ROOT, file)}: no link to the assessment`); }
}

// 4: sync on a scratch copy with different terms
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'offer-'));
fs.mkdirSync(path.join(tmp, 'p'));
fs.copyFileSync(PAGE, path.join(tmp, 'p', 'index.html'));
fs.writeFileSync(path.join(tmp, 'c.json'), JSON.stringify(Object.assign({}, config, { price: 595, minimumProjectValue: 7500, creditWindowDays: 90 })));
execFileSync(process.execPath, [path.join(__dirname, 'sync-offer.js')], { env: Object.assign({}, process.env, { OFFER_ROOT: tmp, OFFER_CONFIG: path.join(tmp, 'c.json') }), stdio: 'pipe' });
const changed = read(path.join(tmp, 'p', 'index.html'));
const visible = changed.replace(/<script[\s\S]*?<\/script>/g, '');
must(!/\$495|\$5,000|>60</.test(visible), 'config change leaves old terms behind');
must(/\$595/.test(visible) && /\$7,500/.test(visible) && />90</.test(visible), 'config change applies new terms');
must(/"price": "595"/.test(changed) && /Get a tailored \$595 AI assessment/.test(changed), 'config change updates JSON-LD and meta');
fs.rmSync(tmp, { recursive: true, force: true });

if (failures) { console.error(`\n${failures} check(s) failed.`); process.exit(1); }
console.log(`Site checks passed (${pages.length} pages).`);
