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
bash "$growth/bookeasy/barber-overlay.sh"
# Route only opt-in BookEasy requests to the existing studio contact form.
sed -i 's@<main id="demo"></main>@<main id="demo"></main><aside class="container-shell bookeasy-request" aria-labelledby="bookeasy-request-title"><div><h2 id="bookeasy-request-title">רוצים מערכת כזאת לעסק שלכם?</h2><p>מחיר השקה לעסקים: <strong>29 ₪ לחודש</strong>. השאירו פרטים ונחזור אליכם לגבי ההקמה. אין חיוב בשליחת הפנייה.</p></div><a href="/?product=bookeasy\#contact-room">אני רוצה כזה לעסק שלי</a></aside>@' "$demo/index.html"
cat "$growth/bookeasy/contact-prefill.js" >> dist/contact.js
grep -Fq '/?product=bookeasy#contact-room' "$demo/index.html"
cp "$growth/bookeasy/barber-cover.webp" dist/assets/projects/bookeasy/image.webp
cp "$growth/bookeasy/barber-mobile.webp" dist/assets/projects/mobile/bookeasy.webp
# Version the updated assets so returning visitors see the barber fixture and product prefill.
sed -i 's@src="./demo.js"@src="./demo.js?v=barber-2"@;s@href="./royal-aurora.css"@href="./royal-aurora.css?v=barber-2"@' "$demo/index.html"
sed -i 's@src="contact.js"@src="contact.js?v=bookeasy-2"@' dist/index.html
grep -Fq 'src="./demo.js?v=barber-2"' "$demo/index.html"
grep -Fq 'src="contact.js?v=bookeasy-2"' dist/index.html
# BookEasy has its own product-specific request screen; the legacy form route remains available.
sed -i 's@/?product=bookeasy#contact-room@/bookeasy/join/@g' "$demo/index.html"
mkdir -p dist/bookeasy/join
cp "$growth/bookeasy/ocean.css" dist/bookeasy/ocean.css
cp "$growth/bookeasy/join/index.html" "$growth/bookeasy/join/preview.js" dist/bookeasy/join/
sed -i 's/מחיר השקה לעסקים: /הטבה למצטרפים עכשיו: /g;s/royal-aurora.css?v=barber-2/royal-aurora.css?v=ocean-1/g;s@</strong>\. השאירו פרטים ונחזור אליכם לגבי ההקמה\.@</strong>, במחיר שנשמר לשנתיים ממועד תחילת המנוי בתשלום. השאירו פרטים ונחזור אליכם לגבי ההקמה.@g' "$demo/index.html"
grep -Fq 'href="/bookeasy/join/"' "$demo/index.html"
# An optional contact number is serialized by the existing studio form.
if ! grep -Fq 'type="tel"' dist/index.html; then
  sed -i '/<label for="contact-message">/i\            <label for="contact-phone">מספר טלפון לחזרה (לא חובה)<input id="contact-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" maxlength="32"></label>' dist/index.html
fi
grep -Fq 'id="contact-phone" name="phone" type="tel"' dist/index.html
grep -Fq 'id="contact-phone" name="phone" type="tel"' dist/bookeasy/join/index.html
# Put notices before data submission, not behind the submit button.
info='portfolio/growth/site-info'
mkdir -p dist/privacy dist/accessibility
cp "$info/privacy/index.html" dist/privacy/index.html
cp "$info/accessibility/index.html" dist/accessibility/index.html
sed -i '\@<p class="contact-note">הפרטים ישמשו למענה לפנייה בלבד. הטופס נשלח באמצעות Formspree.</p>@d' dist/index.html
sed -i 's@aria-label="שליחת פנייה לראבן"@aria-label="שליחת פנייה לראבן" aria-describedby="studio-privacy-note"@' dist/index.html
sed -i '/<button class="solid-link" type="submit">שלחו פנייה/i\            <p class="contact-note" id="studio-privacy-note">מסירת הפרטים היא לבחירתכם. בלי שדות החובה לא ניתן לשלוח את הטופס. ראבן תשתמש בפרטים כדי לחזור אליכם לגבי הפנייה. הפרטים נשלחים דרך Formspree ועשויים להיות מעובדים בארה״ב. אין לשלוח מידע רגיש או פרטי לקוחות. <a href="/privacy/">מידע על פרטיות, עיון ותיקון</a>.</p>' dist/index.html
sed -i '/<aside aria-label="מוצרי ראבן"/s@</aside>@ <span aria-hidden="true"> · </span><a href="/privacy/" style="color:inherit">פרטיות</a> <span aria-hidden="true"> · </span><a href="/accessibility/" style="color:inherit">נגישות</a></aside>@' dist/index.html
grep -Fq 'id="studio-privacy-note"' dist/index.html
grep -Fq 'id="bookeasy-privacy-note"' dist/bookeasy/join/index.html

# BookEasy opens its product homepage from every portfolio entry; demos require opt-in.
sed -i 's@href="assets/projects/bookeasy/index.html" data-project="bookeasy"\([^>]*\) aria-haspopup="dialog"@href="/bookeasy/" data-project="bookeasy"\1@g;s@src="projects.js"@src="projects.js?v=bookeasy-home-2"@' dist/index.html
[ "$(grep -o 'href="/bookeasy/" data-project="bookeasy"' dist/index.html | wc -l | tr -d ' ')" = 2 ]
sed -i '/link.setAttribute("aria-haspopup", "dialog");/s@link.setAttribute@if (original.dataset.project !== "bookeasy") link.setAttribute@' dist/projects.js
sed -i 's@if (!link || event.defaultPrevented@if (!link || link.dataset.project === "bookeasy" || event.defaultPrevented@' dist/projects.js
grep -Fq 'link.dataset.project === "bookeasy" || event.defaultPrevented' dist/projects.js
sed -i 's@<main id="demo"></main>@<a class="container-shell bookeasy-home-link" href="/bookeasy/" style="display:block;padding-block:.6rem;color:#9eefff">חזרה לדף הבית של BookEasy</a><main id="demo"></main>@' "$demo/index.html"
grep -Fq 'href="/bookeasy/"' "$demo/index.html"
