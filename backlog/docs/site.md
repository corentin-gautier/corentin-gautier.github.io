---
id: doc-2
title: "The site"
type: readme
---

Freelance web designer and front-end developer in Bordeaux, since 2012. Audience: companies, associations, agencies, startups looking for a WordPress site, web design or front-end help.

## Pages

| File | Page |
| --- | --- |
| `index.html` | The one-page portfolio |
| `mentions-legales.html` | Legal notice: publisher (EI, SIRET, RNE), host (GitHub Pages), no cookie or tracker |
| `404.html` | Not found |

- One stylesheet: `assets/css/style.css`. Images in `assets/img/`, each in AVIF and JPEG.
- Inline module script in `index.html`: the page-weight meter, the lightbox of the work images, and the decorative SVG lines (hero waves, section rules, contact rings, row signs) drawn at load rather than downloaded. The WordPress sign's rings are precomputed offsets of the official W, inlined.
- Design: dark only. One 12-column grid with a secondary axis at column 7 (menu, section intros, row texts, second card). Five type sizes as tokens (`--t-display`, `--t-title`, `--t-card`, `--t-body`, `--t-small`) plus 12 px mono for tags. Services, tools and career share one row pattern (`.rows`, sign + title left, keywords + text right), built on subgrid.
- SEO: canonical URL, Open Graph, JSON-LD graph (WebSite, ProfilePage, Person with offers and skills, ProfessionalService with the area served). The H1 opens on a small line naming Bordeaux and WordPress.

## Sections of the home page

| Anchor | Section |
| --- | --- |
| (hero) | Title, Bordeaux or remote, since 2012, availability, call to contact |
| `#services` | Web design and identity, custom WordPress sites, front-end reinforcement, hybrid mobile apps, eco-design audits |
| `#eco-conception` | Why a light site, four principles, this page's measured weight |
| `#design` | Selected work: EasyNode, Nouvelles Renaissances, ADEME management UI |
| `#code` | Own tools: the Forge, Snap Carousel, Core Blocks Enhancer, No Thanks; side projects: Backlog Hub, macOS Start Menu, Cassonade, Restyle for Twitch, Twitch Lite |
| `#parcours` | Career since 2012 |
| `#contact` | Contact band |

## Content rules

- French; the voice is first person, with a few light asides.
- Pricing section taken off for now; the eco-design audit stays, without accessibility.

## Share image

`assets/img/og-image.jpg` (1200 × 630, Open Graph and structured data) is rendered from `tools/images/og-image.html`, set with the design system. After a change to the hero or the design system, run `tools/images/build.sh`, then bump the `?v=` of the image URL in `index.html` (og:image and structured data): LinkedIn and others cache the image by its URL (it also renders the Google Business Profile cover and logo into the gitignored `design/google-business/`).
