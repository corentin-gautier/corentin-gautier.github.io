#!/bin/zsh
# Renders the images set with the site's design system, as JPEG:
#   og-image.html    1200 × 630    assets/img/og-image.jpg (Open Graph, structured data)
#   gbp-cover.html   1920 × 1080   design/google-business/cover.jpg (Google Business Profile, not published)
#   gbp-logo.html    720 × 720     design/google-business/logo.jpg
#   tools/images/build.sh
# Needs: Python 3, npx playwright (Chromium), sips.
set -e
here=${0:A:h}
repo=${here:h:h}
work=$(mktemp -d)
port=8798
trap 'kill $server 2>/dev/null; rm -rf $work' EXIT

ln -s $repo/design-system $work/design-system
cp $here/*.html $work/
python3 -m http.server $port -d $work >/dev/null 2>&1 &
server=$!
sleep 1
mkdir -p $repo/design/google-business

render() { # page, size, output
  npx -y playwright screenshot --viewport-size=$2 --wait-for-timeout=800 http://localhost:$port/$1 $work/shot.png >/dev/null
  sips -s format jpeg -s formatOptions 75 $work/shot.png --out $repo/$3 >/dev/null
  print "$3: $(( $(stat -f %z $repo/$3) / 1024 )) KB"
}
render og-image.html 1200,630 assets/img/og-image.jpg
render gbp-cover.html 1920,1080 design/google-business/cover.jpg
render gbp-logo.html 720,720 design/google-business/logo.jpg
