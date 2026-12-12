# Copernicus IT Solutions — website

Static site for **https://www.copernicus-it.solutions** (GitHub Pages, custom domain).
Pure HTML/CSS with two small vanilla-JS behaviours (mobile nav, contact form). No build step, no framework, no dependencies.

## Structure

```
index.html                  Home
services/index.html         Services (anchors #strategy #design #program #build #devops)
advisory/index.html         Advisory for CIOs and technology leaders (replaces old /-5)
travel-airline-it/index.html
solutions/index.html        Technology Transformation hub: four capabilities and two assessment entry points
solutions/legacy-system-modernization/index.html     Legacy System Modernization Assessment
solutions/ai-business-process-automation/index.html  AI Business Process Automation Assessment
solutions/enterprise-architecture-technology-strategy/index.html  Enterprise Architecture & Technology Strategy
solutions/engineering-transformation-delivery/index.html         Engineering & Transformation Delivery
solutions/ai-opportunity-assessment/index.html AI Opportunity Assessment landing page ($495 offer, LinkedIn campaign target): request form (form#ai-assessment-request), FAQ, generated JSON-LD
solutions/virtual-application-team/index.html Copernicus Virtual Application Team (nav: Application Development & Automation): pilot, packages, short inquiry form (form[data-inquiry-form])
about/index.html
contact/index.html          Form + direct contacts (?topic=legacy-modernization | process-automation | opportunity-review pre-labels a 30-minute review request; architecture-strategy, engineering, leadership, travel, and application-team are also supported)
404.html                    GitHub Pages not-found page (noindex)
-5/index.html               Meta-refresh redirect of the old GoDaddy /-5 URL to /advisory/ (noindex, canonical → /advisory/)
assets/css/site.css         The one stylesheet
assets/js/site.js           Mobile nav toggle, Solutions submenu, contact-form handling
assets/img/                 logo.png (512 square, apple-touch-icon), logo-wordmark.png (cropped, header/footer),
                            og-image.png (1200x630 share image), renaud-arnoux-prost.jpg, christophe-griva.jpg
favicon.svg, favicon.ico    Icons
robots.txt, sitemap.xml     SEO (update <lastmod> in sitemap.xml when a page changes)
site.webmanifest            Minimal web-app manifest
.well-known/security.txt    Security contact
CNAME                       Custom domain for GitHub Pages (apex, no www)
.nojekyll                   Disables Jekyll processing on GitHub Pages
```

All internal links are root-absolute (`/services/`, `/assets/...`) with trailing slashes, so the site must be served from the domain root.
Every page carries a self-referencing canonical, Open Graph / Twitter tags, and JSON-LD (Organization + Person + WebSite site-wide, WebPage + BreadcrumbList per page).

## Local preview

```
python3 -m http.server 8000
# open http://localhost:8000/
```

## Deploy on GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → branch `main`, folder `/ (root)`.
3. The `CNAME` file already contains `copernicus-it.solutions`; GitHub picks it up and shows it under *Custom domain*.
4. After DNS resolves (below), tick **Enforce HTTPS**. Certificate issuance can take up to an hour.

### DNS at the registrar

Apex `copernicus-it.solutions`:

| Type | Name | Value |
|------|------|-------|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | `<github-user>.github.io` |

Remove the old GoDaddy Website Builder A/CNAME records first. GitHub then redirects `www` → apex and `http` → `https` automatically. Verify with `curl -I https://www.copernicus-it.solutions/` (expect 301 to the apex) and `curl -I https://copernicus-it.solutions/about` (expect 301 to `/about/`).

### After launch

- Google Search Console: verify the apex property (DNS TXT), submit `https://copernicus-it.solutions/sitemap.xml`.
- Run Google's Rich Results Test on `/` and `/about/`.
- Use LinkedIn Post Inspector on each URL to refresh the old share previews.

## AI Opportunity Assessment offer terms (single source)

Price, minimum implementation project value and credit window live only in `config/ai-assessment.json`.
After editing it run `npm run sync-offer`: it rewrites every element marked `data-offer="price|minProject|creditDays"`,
attributes built from `data-offer-tpl-<attr>="... {price} ..."` templates (meta descriptions, hidden form field), and
the page's generated JSON-LD (Service, Offer, FAQPage). `npm test` fails if any page is out of sync, and also checks
internal links, anchors, JSON-LD and the landing page's required content. `config/` and `scripts/` are not served.
Set `linkedinConversionId` there to fire a LinkedIn Ads conversion on successful assessment requests.

Analytics (GA4 via gtag/dataLayer, so GTM can use them too): `ai_assessment_page_view`, `ai_assessment_cta_click`
and `ai_consultation_click` (links with `data-event` / `data-cta-id`), `ai_assessment_form_start`, and
`ai_assessment_form_submit`, sent only after Formspree accepts the submission (site.js fires `inquiry:success`).
UTM parameters are kept for the visit in sessionStorage and sent with any form that has hidden `utm_*` inputs
(assessment form and contact form), and added to the Calendly embed URL.

## Inquiry forms — Formspree

Both inquiry forms (`contact/index.html` and the short form on `solutions/virtual-application-team/index.html`) post to
`https://formspree.io/f/mbgoewro`. To change service or form, update the `action` attribute on both.
`assets/js/site.js` looks at the action at submit time:
   - placeholder still present → it opens a pre-filled `mailto:` link to `info@copernicus-it.solutions` instead;
   - real ID → it POSTs via `fetch` and shows the inline success message; if the POST fails it falls back to the `mailto:` link;
   - JavaScript disabled → the browser submits the plain POST to Formspree.

The hidden `_gotcha` field is the honeypot (Formspree drops submissions where it is filled). There is no phone field, no CAPTCHA, no third-party thank-you redirect.

Any other form service that accepts a plain HTML POST (Basin, Web3Forms, …) works the same way: change the `action` URL and, if you keep the placeholder detection, the string `REPLACE_WITH_FORM_ID` in `site.js`.

## Editing content

Pages are hand-written HTML. Header and footer are repeated in each file; when you change them, change all pages, including the two new solution routes and `404.html`.
Headshots are 640x640 JPEGs displayed at 112px. The OG image is a single 1200x630 PNG used on every page.

## Changelog vs the old GoDaddy site

**Positioning**
- A technology transformation partner with two distinct pillars: Technology Transformation and Travel & Airline IT.
- Four transformation capabilities: legacy modernization; AI and business process automation; enterprise architecture and technology strategy; engineering and transformation delivery.
- Two existing fixed-price assessments remain concrete entry points, with implementation scoped separately.
- Present company accountability from diagnosis through production. Do not describe delivery staffing, sourcing, or resource assembly.
- Preserve domain-specific experience and distinguish prior leadership roles from Copernicus engagements.

**Pages**
- New: `/advisory/` (absorbs and rewrites the unlisted `/-5` page) and `/travel-airline-it/` (dedicated industry page).
- `/services/` restructured into five service lines with in-page anchors plus three engagement models and the three-step DevOps method.
- `/about/` fixes the mislabelled Christophe Griva card, removes duplicated bios and the "Show more" expander.
- `/contact/`: single form (name, work email, company, message + honeypot), no mandatory phone, direct contacts, and a "What to expect" section.
- `/-5` retired: meta-refresh redirect to `/advisory/` with `noindex` and canonical to the new page.
- Custom `404.html`.

**SEO / technical**
- Unique `<title>` and meta description on every page, self-referencing canonicals, Open Graph and Twitter cards with a 1200x630 image, JSON-LD (Organization/ProfessionalService, Person, WebSite, WebPage, BreadcrumbList, AboutPage, ContactPage).
- `robots.txt`, `sitemap.xml`, `CNAME`, `.nojekyll`, `site.webmanifest`, `.well-known/security.txt`.
- Exactly one `<h1>` per page, sequential heading levels, semantic landmarks, skip link, visible focus states, alt text on all images, `prefers-reduced-motion` respected, WCAG AA contrast.
- No third-party JS except Google Fonts (Inter) with preconnect; no GoDaddy tracking scripts.

**Removed**
- Cookie consent banner (no cookies are set), "Join Our Mailing List" blocks, reCAPTCHA notice text, embedded map / "Get directions", the Florida phone number. Copyright is now `© 2017–2026`.

## Deploying on Heroku

The repo also contains a dependency-free Node server (`server.js`, `Procfile`, `package.json`) so the same static files can run on Heroku. It serves clean directory URLs, the 404 page, and 301-redirects the old `/-5` page to `/advisory/`. Deploy with:

```
heroku git:remote -a copernicus-it-solutions
git push heroku main
```

GitHub Pages ignores these files, so both hosting options work from the same repo.
