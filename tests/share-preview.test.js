const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('the homepage publishes a Hebrew share card that points to a bundled JPEG', () => {
  const dist = path.join(__dirname, '..', 'dist');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const metadata = new Map(
    Array.from(head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)">/g),
      ([, name, content]) => [name, content])
  );

  assert.equal(metadata.get('og:locale'), 'he_IL');
  assert.equal(metadata.get('og:image:type'), 'image/jpeg');
  assert.equal(metadata.get('twitter:card'), 'summary_large_image');
  for (const field of ['title', 'description', 'image:alt']) {
    assert.match(metadata.get(`og:${field}`) ?? '', /\p{Script=Hebrew}/u);
  }

  const imageUrl = new URL(metadata.get('og:image'));
  assert.equal(imageUrl.origin, new URL(metadata.get('og:url')).origin);
  assert.match(imageUrl.pathname, /^\/assets\/[^/]+\.jpg$/);
  const asset = fs.readFileSync(path.join(dist, imageUrl.pathname));
  assert.equal(asset.readUInt16BE(0), 0xffd8);
});
