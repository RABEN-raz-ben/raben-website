#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
# The deployment branch previously unpacked an archive. main tracks the published files directly.
for page in index.html en/index.html projects/index.html websites/index.html business-apps/index.html website-cost/index.html guides.css robots.txt sitemap.xml bookeasy/index.html bookeasy/join/index.html privacy/index.html accessibility/index.html thank-you/index.html thank-you/receipt.js; do
  test -s "dist/$page"
done
