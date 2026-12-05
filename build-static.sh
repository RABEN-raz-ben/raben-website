#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
# The deployment branch previously unpacked an archive. main tracks the published files directly.
for page in index.html en/index.html projects/index.html robots.txt sitemap.xml bookeasy/index.html bookeasy/join/index.html privacy/index.html accessibility/index.html; do
  test -s "dist/$page"
done
