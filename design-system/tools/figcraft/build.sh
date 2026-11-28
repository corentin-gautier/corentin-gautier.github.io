#!/bin/zsh
# Rebuilds design/portfolio.figcraft from the site itself: the design system page (tokens as variables,
# text styles, signs, hero drawings, components) and the portfolio at 1440 and 390, as editable layers.
#   design-system/tools/figcraft/build.sh
# Needs: Node, Python 3, figcraft-cli. Installs Playwright, svgpathtools and numpy in a temp folder.
set -e
here=${0:A:h}
repo=${here:h:h:h}
work=$(mktemp -d)
trap 'pkill -f "http.server 8799" 2>/dev/null; rm -rf $work' EXIT

python3 -m venv $work/venv && $work/venv/bin/pip -q install svgpathtools numpy
(cd $work && npm init -y >/dev/null && npm i -s playwright >/dev/null && npx playwright install chromium >/dev/null)
cp $here/extract.mjs $here/extract.js $work/
(cd $repo && npm run build >/dev/null)
(cd $repo/dist && python3 -m http.server 8799 >/dev/null 2>&1 &)
sleep 1

# The hero drawings of every site, on one page
mkdir -p $work/heroes && ln -s $repo/dist/design-system $work/heroes/design-system
print -r -- '<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/design-system/ds.css"><style>body{padding:30px;display:grid;grid-template-columns:1fr 1fr;gap:24px}svg{width:100%;height:auto;aspect-ratio:720/500}</style></head><body><main style="display:contents"><figure><svg data-waves></svg></figure><figure><svg data-waves="noise"></svg></figure><figure><svg data-waves="cookie"></svg></figure><figure><svg data-waves="blocks"></svg></figure><figure><svg data-waves="snap"></svg></figure></main><script type="module" src="/design-system/lines.js"></script></body></html>' > $work/heroes/index.html

cd $work
node extract.mjs http://localhost:8799/ 1440 $work/pf-1440.json
node extract.mjs http://localhost:8799/ 390 $work/pf-390.json
node extract.mjs http://localhost:8799/design-system/ 1440 $work/ds-1440.json
pkill -f "http.server 8799" || true
(cd $work/heroes && python3 -m http.server 8799 >/dev/null 2>&1 &)
sleep 1
node extract.mjs http://localhost:8799/ 1400 $work/heroes.json

$work/venv/bin/python $here/gen.py $work
mkdir -p $repo/design
figcraft-cli run $work/build.json --out $repo/design/portfolio.figcraft \
  --automation-read-root $work --automation-read-root $repo/assets --automation-write-root $repo/design | tail -1
