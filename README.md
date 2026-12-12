# RABEN · בניית אתרים לעסקים

אתר הסטודיו של רז ובן. דף הבית מציג את שירות בניית האתרים, דוגמאות אמיתיות של הממשקים והתהליך מהפנייה להצעת מחיר. הדוגמאות המובילות הן עץ ומלואו, חנות פעילה, ושועון, יומן משמרות ואומדן שכר לעובדים לפי שעה. ״חומר״ הוא עסק דמיוני המשמש להדגמת קטלוג קרמיקה, עמדת אריזה ומחשבון תמחור. הדגמות היכולות נפתחות לפי בחירה באזור הדוגמאות. תיק העבודות כולל גם את BookEasy, MyShift, GearGuard ו־SayBack.

![פתיח דף הבית במחשב](docs/screenshots/desktop.png)

[פתיח בנייד](docs/screenshots/mobile.png) · [דוגמאות לאתרים](docs/screenshots/examples.png) · [טופס במחשב](docs/screenshots/contact.png) · [טופס בנייד](docs/screenshots/contact-mobile.png) · [BookEasy בנייד](docs/screenshots/bookeasy-join.png)

[תיק הפרויקטים במחשב](docs/screenshots/portfolio-desktop.jpg) · [תיק הפרויקטים בנייד](docs/screenshots/portfolio-mobile.jpg)

## הרצה מקומית

מתוך תיקיית הריפו מריצים את השרת ופותחים את [התצוגה המקומית](http://127.0.0.1:4388/).

```sh
python3 -m http.server 4388 --bind 127.0.0.1 --directory dist
```

## מפת הקוד

| תחום | מיקום |
| --- | --- |
| דף הבית, התוכן העברי, העוגנים ומטא־נתונים | `dist/index.html`, `dist/navigation.js`, `dist/robots.txt`, `dist/sitemap.xml` |
| תיק עבודות ועמודי פרויקט שנגישים ללא JavaScript | `dist/projects/index.html`, `dist/projects.css`, `dist/assets/projects/*/index.html` |
| סקירה באנגלית | `dist/en/index.html` |
| תחזוקת חיפוש ובקרת אינדוקס | [מדריך SEO](docs/SEO.md), `tests/seo.py` |
| צבעי מותג, ממשק דף הבית והתאמות לרוחב | `dist/studio.css`, `dist/mobile.css` |
| אייקון הלשונית | [פאביקון RABEN](dist/assets/favicon.png) |
| כרטיס שיתוף של דף הבית | [מקור הכרטיס](docs/share-card.html), [תמונת השיתוף](dist/assets/raben-website-share-v2.jpg), תגי Open Graph ב־`dist/index.html` |
| הגופן העברי Assistant והרישיון | `dist/typography.css`, `dist/assets/fonts/` |
| חלונות תצוגה והדגמה ולוח פרויקטים | `dist/projects.js` להתנהגות, `dist/projects.css` לעיצוב לפי צבעי המותג, `dist/assets/projects/catalog.json` לתוכן |
| שלוש הדגמות ״חומר״ | `dist/showroom.js`, `dist/showroom.css`, `dist/assets/ceramics/` |
| בקשות הצעת מחיר והצטרפות ל־BookEasy | `dist/contact.js`, `dist/contact.css`, `dist/bookeasy/join/` |
| עמוד המוצר של BookEasy | `dist/bookeasy/index.html`, `dist/bookeasy/ocean.css` |
| פרטיות ונגישות | `dist/privacy/`, `dist/accessibility/` |

פנייה מתוך דוגמה יכולה להוסיף נושא לעריכה. קישורי BookEasy ישנים עם `?product=bookeasy` עדיין פותחים את דף הבית עם נוסח פנייה מותאם, ודף ההצטרפות נגיש ב־`/bookeasy/join/`. שני הטפסים משתמשים ב־Formspree. אחרי כשל אפשר לנסות שוב או לפנות באינסטגרם. שינויים שנכתבו בזמן השליחה נשמרים כשהתשובה מגיעה.

## שיוך פניות ומדידה

טופס דף הבית מצרף עד 120 תווים לכל אחד מחמשת שדות השיוך המורשים שיש בכתובת הדף בעת הביקור. אין אחסון לשיוך בדפדפן. שם, מייל, טלפון ותוכן הטופס נשלחים ל־Formspree בגוף הבקשה. האתר משלב את Cloudflare Web Analytics למדידת תנועה וביצועים. פרטי הטופס נשלחים לספק הטפסים בלבד.

טופס הצעת המחיר מפנה אל `/thank-you/` אחרי אישור Formspree. העמוד צורך אישור חד־פעמי מהלשונית ומנקה את הכתובת לפני טעינת תג מדידה. כאשר אחסון הלשונית חסום, עמוד התודה עדיין מוצג והמדידה נשארת כבויה. טיוטה שנערכה בזמן השליחה זמינה בחזרה בדפדפן.

כדי להשלים מדידה ב־Google Ads נדרש מזהה תג מאומת של החשבון (`AW-…`). יש לחבר את תג הנחיתה לשיוך קליקים בהתאם להגדרות ההסכמה והפרטיות, ולהחריג את עמוד התודה מכל טעינה כללית של התג. בעמוד התודה נקודת החיבור היחידה היא `adsId` בקובץ `dist/thank-you/receipt.js`. יש להגדיר בחשבון פעולת המרה אחת מסוג צפייה בעמוד עם התאמה מדויקת ל־`https://www.raben.co.il/thank-you/` וספירה אחת לקליק. ההטמעה אינה שולחת אירוע המרה ידני, וכתובת העמוד למדידה נקייה מפרמטרים ומפרטי קשר.

## בדיקות

```sh
bash build-static.sh
node --test tests/*.test.js
python3 tests/seo.py
```

כשהשרת המקומי פועל, אפשר להריץ את בדיקות הדפדפן ב־Playwright CLI וב־Chrome. בדיקות הטפסים מיירטות את הבקשות לספק ועונות מקומית.

```sh
playwright-cli open http://127.0.0.1:4388/ --browser chrome
playwright-cli run-code --filename=tests/studio.browser.js
playwright-cli run-code --filename=tests/orientation.browser.js
playwright-cli run-code --filename=tests/project-loading.browser.js
playwright-cli run-code --filename=tests/forms.browser.js
playwright-cli run-code --filename=tests/image-clarity.browser.js
playwright-cli run-code --filename=tests/home-performance.browser.js
```

[תוצאות הבדיקות והשוואת הביצועים](docs/DESIGN-VERIFICATION.md). הקובץ `tests/gallery.browser.js` מתעד את הגלריה מהגרסה הקודמת.

לעדכון כרטיס השיתוף מרנדרים את `docs/share-card.html` ב־1200×630, שומרים כ־JPEG בשם חדש ומעדכנים את `og:image` בדף הבית כדי שסורקים יוכלו למשוך את הגרסה החדשה.

## תצוגת ההצעה לאורן רדה

התצוגה נשמרת ב־`proposals/oren-rada/`, מחוץ לתיקיית הפרסום של אתר הסטודיו. לתצוגה מקומית מריצים `python3 -m http.server 4389 --bind 127.0.0.1 --directory proposals/oren-rada` ופותחים את [עמוד ההצעה](http://127.0.0.1:4389/).

## פרסום

Render מגיש את תיקיית `dist` מהענף `main`. הפקודה `bash build-static.sh` בודקת את דפי הכניסה הנדרשים לפריסה. הודעת הצלחה מופיעה כאשר Formspree מחזיר אישור קבלה מפורש. אימות מסירה לתיבת הדואר מחייב פנייה מסומנת מהאתר החי באישור ובדיקה בתיבת הסטודיו.

[אתר הסטודיו](https://www.raben.co.il/)
