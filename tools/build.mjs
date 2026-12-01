// Construit dist/ : copie du site, HTML et CSS minifiés.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { minify } from 'html-minifier-terser';
import { REDIRECTS, redirectPage } from './redirects.mjs';
import { inlineLines } from './inline-lines.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DIST = `${ROOT}dist/`;

const COPIED = ['assets', 'design-system', 'favicon.svg', 'robots.txt', 'sitemap.xml', 'sitemap-main.xml', '.nojekyll'];
const PAGES = ['index.html', '404.html', 'mentions-legales.html'];
const STYLES = ['assets/css/style.css', 'design-system/ds.css'];
const SCRIPTS = ['design-system/lines.js', 'design-system/sign-wordpress.js'];

const minifyJsonLd = (html) =>
  html.replace(
    /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g,
    (_, open, json, close) => open + JSON.stringify(JSON.parse(json)) + close,
  );

export async function build() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST);
  // The design system's generators stay in the repo, only what pages load is published
  const published = (src) => !src.includes('/design-system/tools');
  await Promise.all(COPIED.map((path) => cp(ROOT + path, DIST + path, { recursive: true, filter: published })));

  for (const page of PAGES) {
    const html = await readFile(ROOT + page, 'utf8');
    const minified = await minify(inlineLines(minifyJsonLd(html)), {
      collapseWhitespace: true,
      conservativeCollapse: true,
      removeComments: true,
      minifyCSS: true,
      minifyJS: { module: true },
    });
    await writeFile(DIST + page, minified);
  }

  for (const style of STYLES) {
    const css = await readFile(ROOT + style, 'utf8');
    const { code } = await transform(css, { loader: 'css', minify: true });
    await writeFile(DIST + style, code);
  }

  for (const script of SCRIPTS) {
    const js = await readFile(ROOT + script, 'utf8');
    const { code } = await transform(js, { loader: 'js', format: 'esm', minify: true });
    await writeFile(DIST + script, code);
  }

  for (const [from, to] of Object.entries(REDIRECTS)) {
    await mkdir(DIST + from, { recursive: true });
    await writeFile(`${DIST}${from}index.html`, redirectPage(to));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build();
  console.log('Site construit dans dist/');
}
