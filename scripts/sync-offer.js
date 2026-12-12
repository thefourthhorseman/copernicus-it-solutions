#!/usr/bin/env node
/* Applies config/ai-assessment.json to every HTML page, so the assessment price, minimum project value and credit
   window live in one place while the pages stay plain static HTML (readable without JavaScript and by search engines).

   Markup it maintains:
     <span data-offer="price">$495</span>                      text replaced by the token's value
     <meta data-offer-tpl-content="Get a {price} assessment" content="...">
                                                              attribute "content" rebuilt from the template
     <script type="application/ld+json" data-offer-jsonld>    regenerated: WebPage, BreadcrumbList, Service + Offer,
                                                              FAQPage (built from the page's <details class="faq-item">)
   Tokens: {price} {priceNumber} {minProject} {minProjectNumber} {creditDays} {currency} {linkedinConversionId}

   Usage: node scripts/sync-offer.js          write changes
          node scripts/sync-offer.js --check  exit 1 if any page is out of sync (used by npm test)              */
'use strict';
const fs = require('fs');
const path = require('path');

// OFFER_ROOT / OFFER_CONFIG let the test suite run the sync on a scratch copy with different terms.
const ROOT = process.env.OFFER_ROOT || path.join(__dirname, '..');
const SITE = 'https://www.copernicus-it.solutions';
const config = JSON.parse(fs.readFileSync(process.env.OFFER_CONFIG || path.join(ROOT, 'config', 'ai-assessment.json'), 'utf8'));

function assertNumber(key) {
  if (typeof config[key] !== 'number' || !(config[key] > 0)) { throw new Error(`config/ai-assessment.json: "${key}" must be a positive number`); }
}
['price', 'minimumProjectValue', 'creditWindowDays'].forEach(assertNumber);

const usd = n => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const TOKENS = {
  price: usd(config.price),
  priceNumber: String(config.price),
  minProject: usd(config.minimumProjectValue),
  minProjectNumber: String(config.minimumProjectValue),
  creditDays: String(config.creditWindowDays),
  currency: config.currency || 'USD',
  linkedinConversionId: String(config.linkedinConversionId || '')
};
const fill = tpl => tpl.replace(/\{(\w+)\}/g, (m, k) => {
  if (!Object.prototype.hasOwnProperty.call(TOKENS, k)) { throw new Error(`Unknown offer token ${m}`); }
  return TOKENS[k];
});
const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&rsquo;|&#8217;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
  .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attrEscape = s => s.replace(/&(?![a-z]+;|#\d+;)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function applyText(html) {
  return html.replace(/(<([a-z][a-z0-9]*)\b[^>]*\sdata-offer="(\w+)"[^>]*>)[^<]*(<\/\2>)/gi, (m, open, tag, key, close) => {
    if (!Object.prototype.hasOwnProperty.call(TOKENS, key)) { throw new Error(`Unknown data-offer="${key}"`); }
    return open + TOKENS[key] + close;
  });
}

function applyAttrTemplates(html) {
  return html.replace(/<[a-z][^>]*\sdata-offer-tpl-[^>]*>/gi, tag => {
    let out = tag;
    const re = /\sdata-offer-tpl-([a-z][a-z0-9-]*)="([^"]*)"/gi;
    let m;
    while ((m = re.exec(tag))) {
      const name = m[1];
      const value = attrEscape(fill(decode(m[2])));
      // Only an attribute named exactly `name`, never the data-offer-tpl-<name> template itself.
      const existing = new RegExp(`(?<![-\\w])${name}="[^"]*"`);
      if (existing.test(out)) {
        out = out.replace(existing, () => `${name}="${value}"`);
      } else {
        out = out.replace(/\s*\/?>$/, end => ` ${name}="${value}"${end}`);
      }
    }
    return out;
  });
}

function buildJsonLd(html) {
  const pick = re => { const m = re.exec(html); return m ? decode(m[1]) : ''; };
  const url = pick(/<link rel="canonical" href="([^"]+)"/);
  const title = pick(/<title[^>]*>([^<]*)<\/title>/);
  const description = pick(/<meta name="description"[^>]*\scontent="([^"]*)"/);
  const name = 'AI Opportunity Assessment';
  const faqs = [];
  const faqRe = /<details class="faq-item"[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>\s*<div class="faq-answer">([\s\S]*?)<\/div>\s*<\/details>/g;
  let m;
  while ((m = faqRe.exec(html))) { faqs.push({ q: text(m[1]), a: text(m[2]) }); }

  const graph = [
    {
      '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description,
      isPartOf: { '@id': SITE + '/#website' }, about: { '@id': url + '#service' }, inLanguage: 'en',
      breadcrumb: { '@id': url + '#breadcrumb' }
    },
    {
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: SITE + '/solutions/' },
        { '@type': 'ListItem', position: 3, name, item: url }
      ]
    },
    {
      '@type': 'Service', '@id': url + '#service', name, url,
      serviceType: 'AI and automation opportunity assessment for businesses',
      description: 'A short, fixed-price engagement that identifies and prioritizes up to three AI and automation opportunities across up to three business areas, ending with a one-page executive assessment, indicative investment ranges and recommended next steps.',
      provider: { '@id': SITE + '/#organization' },
      areaServed: [{ '@type': 'Place', name: 'Tampa Bay, Florida' }, { '@type': 'State', name: 'Florida' }, { '@type': 'Country', name: 'United States' }],
      offers: {
        '@type': 'Offer', '@id': url + '#offer', name, price: TOKENS.priceNumber, priceCurrency: TOKENS.currency, url: url + '#pricing',
        description: fill('One-time fee of {price}. The full fee is credited toward an implementation project valued at {minProject} or more when it is engaged within {creditDays} days of completing the assessment.')
      }
    }
  ];
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage', '@id': url + '#faq',
      mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2);
}

function applyJsonLd(html) {
  if (!/data-offer-jsonld/.test(html)) { return html; }
  return html.replace(/(<script type="application\/ld\+json" data-offer-jsonld>)[\s\S]*?(<\/script>)/,
    (m, open, close) => open + '\n' + buildJsonLd(html) + '\n' + close);
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.name.startsWith('.') || ['node_modules', 'docs'].includes(e.name)) { return []; }
    const p = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith('.html') ? [p] : [];
  });
}

const check = process.argv.includes('--check');
const stale = [];
for (const file of htmlFiles(ROOT)) {
  const before = fs.readFileSync(file, 'utf8');
  if (!/data-offer/.test(before)) { continue; }
  // Text and attributes first, so the JSON-LD (FAQ answers included) is built from the updated page.
  const after = applyJsonLd(applyAttrTemplates(applyText(before)));
  if (after !== before) {
    stale.push(path.relative(ROOT, file));
    if (!check) { fs.writeFileSync(file, after); }
  }
}
if (check) {
  if (stale.length) { console.error('Out of sync with config/ai-assessment.json (run npm run sync-offer):\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log('Offer terms in sync with config/ai-assessment.json.');
} else {
  console.log(stale.length ? 'Updated:\n  ' + stale.join('\n  ') : 'All pages already in sync.');
}
