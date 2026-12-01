#!/bin/zsh
# Renders og.html (set with the site's design system) to assets/img/og-image.jpg, 1200 × 630.
#   tools/og-image/build.sh
# Needs: Python 3, npx playwright (Chromium), sips.
set -e
here=${0:A:h}
repo=${here:h:h}
work=$(mktemp -d)
port=8798
trap 'kill $server 2>/dev/null; rm -rf $work' EXIT

ln -s $repo/design-system $work/design-system
cp $here/og.html $work/index.html
python3 -m http.server $port -d $work >/dev/null 2>&1 &
server=$!
sleep 1

npx -y playwright screenshot --viewport-size=1200,630 --wait-for-timeout=800 http://localhost:$port/ $work/og.png >/dev/null
sips -s format jpeg -s formatOptions 75 $work/og.png --out $repo/assets/img/og-image.jpg >/dev/null
print "assets/img/og-image.jpg: $(( $(stat -f %z $repo/assets/img/og-image.jpg) / 1024 )) KB"
