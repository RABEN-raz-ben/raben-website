#!/usr/bin/env bash
set -euo pipefail
temp=$(mktemp)
trap 'rm -f "$temp"' EXIT
cat release/part-* > "$temp"
echo "6be8ce51974ebb4b48fa8222710e68b7dc6e2f1ff5267fa705d86c3ad1bcff5a  $temp" | sha256sum --check --status
tar -xzf "$temp"
test -s dist/index.html
test -s dist/showroom.js
test -s dist/assets/projects/catalog.json
printf 'Verified RABEN v5 static release.\n'

# Install the SayBack portfolio card on the verified, pinned base release.
sayback='portfolio/sayback'
cp "$sayback/room-index.html" dist/index.html
cp "$sayback/sayback.css" dist/sayback.css
mkdir -p dist/assets/projects/sayback
cp "$sayback/index.html" "$sayback/image.webp" "$sayback/example.webp" dist/assets/projects/sayback/
catalog='dist/assets/projects/catalog.json'
test "$(tail -n 1 "$catalog")" = '}'
{
  sed '$d' "$catalog"
  printf ',\n'
  cat "$sayback/catalog.entry.json"
  printf '}\n'
} > "${catalog}.new"
mv "${catalog}.new" "$catalog"
printf 'Verified SayBack portfolio release overlay.\n'

# Reframe the original reception photograph and its 3D camera together.
entry='portfolio/wall-logo'
git apply --check "$entry/entry.patch"
git apply "$entry/entry.patch"
cp "$entry/entry-wall.webp" dist/assets/office/entry-doorway.webp
cp "$entry/entry-wall-mobile.webp" dist/assets/office/entry-doorway-mobile.webp
printf 'Verified RABEN reception wordmark framing.\n'

# Add the approved BookEasy landing page and public discovery assets.
growth='portfolio/growth'
git apply --check "$growth/home.patch"
git apply "$growth/home.patch"
mkdir -p dist/bookeasy dist/assets
cp "$growth/bookeasy/index.html" dist/bookeasy/index.html
cp "$growth/robots.txt" "$growth/sitemap.xml" dist/
cp "$growth/assets/"*.jpg dist/assets/
printf 'Verified RABEN BookEasy landing overlay.\n'
# Keep the original synthetic booking behavior and CSP; add an independent theme layer.
demo='dist/assets/projects/bookeasy/demo'
cp "$growth/bookeasy/demo-aurora.css" "$demo/royal-aurora.css"
sed -i 's@<link rel="stylesheet" href="./demo.css">@<link rel="stylesheet" href="./demo.css"><link rel="stylesheet" href="./royal-aurora.css">@' "$demo/index.html"
grep -Fq 'href="./royal-aurora.css"' "$demo/index.html"
