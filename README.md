# RABEN · בניית אתרים לעסקים

אתר הסטודיו של רז ובן. דף הבית מציג את שירות בניית האתרים, דוגמאות אמיתיות של הממשקים והתהליך מהפנייה להצעת מחיר. הדוגמאות המובילות הן עץ ומלואו, חנות פעילה, ו־BookEasy, מערכת לקביעת תורים לעסקים עם דמו של מספרה. תיק העבודות כולל גם את שועון, MyShift, GearGuard ו־SayBack.

![פתיח דף הבית במחשב](docs/screenshots/desktop.png)

[פתיח בנייד](docs/screenshots/mobile.png) · [דוגמאות לאתרים](docs/screenshots/examples.png) · [טופס במחשב](docs/screenshots/contact.png) · [טופס בנייד](docs/screenshots/contact-mobile.png) · [הצטרפות ל־BookEasy בנייד](docs/screenshots/bookeasy-join.png)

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
| בקשות הצעת מחיר והצטרפות ל־BookEasy | `dist/contact.js`, `dist/contact.css`, `dist/bookeasy/join/` |
| עמוד הבית של BookEasy | `dist/bookeasy/index.html` למבנה, `plans.css` לעיצוב, `catalog-motion.css` לתנועה ו־`catalog.js` לתפריט הנייד, לבחירת שעה ולחישוב המחירים |
| הצטרפות ותמחור ב־BookEasy | `dist/bookeasy/join/`, `team.js`, `team.css` ו־`ocean.css` |
| תנועה משותפת וקישורי ההדגמות | `dist/bookeasy/entrances.js`, `dist/bookeasy/landing-motion.js`, `dist/bookeasy/motion.css`, `dist/bookeasy/demo/` |
| הדגמות Basic, Plus ו־Premium | `dist/b/` לדפי הכניסה, `dist/bookeasy/sandbox/` לממשק ולמדריך |
| פתיח המספרה ב־Plus | `dist/b/plus/index.html` לטעינה המוקדמת, `dist/bookeasy/sandbox/plus-hero.js` ו־`plus-hero.css` לתזמון התמונה והטקסט |
| זמינות שבועית ורשימת המתנה בהדגמות | `dist/bookeasy/sandbox/week.js` ו־`week.css` |
| הדגמות נפרדות בתיק העבודות ובאתר השטיפה | `dist/assets/projects/bookeasy/demo/`, `dist/bookeasy/wash/` |
| פרטיות ונגישות | `dist/privacy/`, `dist/accessibility/` |

פנייה מתוך דוגמה יכולה להוסיף נושא לעריכה. קישורי BookEasy ישנים עם `?product=bookeasy` עדיין פותחים את דף הבית עם נוסח פנייה מותאם, ודף ההצטרפות נגיש ב־`/bookeasy/join/`. שני הטפסים משתמשים ב־Formspree. אחרי כשל אפשר לנסות שוב או לפנות באינסטגרם. שינויים שנכתבו בזמן השליחה נשמרים כשהתשובה מגיעה.

## עמוד הבית וההדגמות של BookEasy

[פתיח במחשב](docs/screenshots/bookeasy-home.jpg) · [פתיח בנייד](docs/screenshots/bookeasy-home-mobile.jpg) · [השוואת המסלולים](docs/screenshots/bookeasy-plans.jpg)

תמונת המספרה בפתיח (`dist/bookeasy/salon.webp`) נוצרה באמצעות בינה מלאכותית להמחשה. בחירת שעה בפתיח מציגה משוב מקומי בלבד. שלושת המסלולים מוצגים זה לצד זה במחשב ובטור אחד בנייד. שינוי מספר העובדים מעדכן את המחירים ואת הקישורים לטופס ההצטרפות.

[מדריך ההזמנה בנייד](docs/screenshots/bookeasy-guide.png) · [השבוע בנייד](docs/screenshots/bookeasy-week.png) · [רשימת המתנה](docs/screenshots/bookeasy-waitlist.png)

מעמוד [BookEasy המקומי](http://127.0.0.1:4388/bookeasy/#plans) אפשר לפתוח את שלוש ההדגמות. ב־Basic הטופס נמצא בעמוד עצמו. ב־Plus ובארבעת עמודי Premium הוא נפתח בחלון. השתמשו בפרטים פיקטיביים בלבד. ההזמנה בהדגמה נשארת בלשונית ומופיעה בתצוגת הניהול שלה.

אחרי בחירת שירות מוצגים שבעה ימים לפי שעון ישראל. השבוע מתחיל היום ועובר למחר אחרי שעת התור האחרונה של היום. החצים מדפדפים בשבועות, ולחיצה על סימן הפלוס מציגה את יתר השעות הפנויות באותו יום. `readDemoWeek` ב־`demo.js` קוראת את נתוני ההדגמה פעם אחת לכל השבוע ומחשבת את הזמינות לפי השירות. שעות שחלפו או שכבר הוזמנו מוסתרות.

בימי שני וחמישי אפשר לנסות את ״רשימת המתנה״. לחיצה על ״הדמיית ביטול״ חושפת שעה פנויה שאפשר לבחור כדי להמשיך בהזמנה. ההדמיה נשמרת בלשונית לפי עסק, שירות ותאריך. היא אינה שולחת הודעות או משנה הזמנות קיימות. שבת מסומנת כיום סגור.

הקובץ `dist/bookeasy/entrances.js` מכין להנפשה רק רכיבים שנמצאים מתחת למסך. כל רכיב נכנס פעם אחת ונשאר גלוי גם בגלילה חזרה ובמעבר בין שלבי ההזמנה. זמני התנועה והמרחקים מוגדרים ב־`dist/bookeasy/motion.css`. בתוך `dist/bookeasy/sandbox/`, הקובץ `showcase-motion.js` מטפל בכניסת רכיבים ובגלריה, ו־`motion.css` במשוב ובמעברים. הפונקציות `useDemoGuide` ו־`scrollToDemoStep` ב־`demo.js` מסנכרנות את המדריך, המיקוד והגלילה. מגע, גלגלת או מקש עוצרים את הגלילה האוטומטית. בהעדפת תנועה מופחתת המיקוד עובר מיד.

## שיוך פניות ומדידה

טופס דף הבית מצרף עד 120 תווים לכל אחד מחמשת שדות השיוך המורשים שיש בכתובת הדף בעת הביקור. אין אחסון לשיוך בדפדפן. שם, מייל, טלפון ותוכן הטופס נשלחים ל־Formspree בגוף הבקשה. האתר משלב את Cloudflare Web Analytics למדידת תנועה וביצועים. פרטי הטופס נשלחים לספק הטפסים בלבד.

טופס הצעת המחיר מפנה אל `/thank-you/` אחרי אישור Formspree. העמוד צורך אישור חד־פעמי מהלשונית ומנקה את הכתובת לפני טעינת תג מדידה. כאשר אחסון הלשונית חסום, עמוד התודה עדיין מוצג והמדידה נשארת כבויה. טיוטה שנערכה בזמן השליחה זמינה בחזרה בדפדפן.

לאחר הסכמה, `dist/ads.js` טוען את `GTM-TFR33WTR`. תג Google Ads משייך את הקליק. פעולת `RABEN - Request Quote` מופעלת על ידי `raben_quote_confirmed` עם `transaction_id` מהאישור החד־פעמי. כניסה ישירה לעמוד התודה אינה יוצרת אירוע.

## בדיקות

```sh
bash build-static.sh
node --test tests/*.test.js
python3 tests/seo.py
python3 tests/ai-referrals.py
```

כשהשרת המקומי פועל, אפשר להריץ את בדיקות הדפדפן ב־Playwright CLI וב־Chrome. בדיקות הטפסים מיירטות את הבקשות לספק ועונות מקומית.

```sh
playwright-cli open http://127.0.0.1:4388/ --browser chrome
playwright-cli run-code --filename=tests/studio.browser.js
playwright-cli run-code --filename=tests/orientation.browser.js
playwright-cli run-code --filename=tests/project-loading.browser.js
playwright-cli run-code --filename=tests/portfolio-paths.browser.js
playwright-cli run-code --filename=tests/discovery.browser.js
playwright-cli run-code --filename=tests/ads.browser.js
playwright-cli run-code --filename=tests/forms.browser.js
playwright-cli run-code --filename=tests/image-clarity.browser.js
playwright-cli run-code --filename=tests/home-performance.browser.js
playwright-cli run-code --filename=tests/home-motion.browser.js
playwright-cli run-code --filename=tests/bookeasy-home.browser.js
playwright-cli run-code --filename=tests/bookeasy-demo-guide.browser.js
playwright-cli run-code --filename=tests/bookeasy-motion.browser.js
playwright-cli run-code --filename=tests/bookeasy-scroll.browser.js
playwright-cli run-code --filename=tests/bookeasy-plus-hero.browser.js
```

[תוצאות הבדיקות והשוואת הביצועים](docs/DESIGN-VERIFICATION.md). הקובץ `tests/gallery.browser.js` מתעד את הגלריה מהגרסה הקודמת.

לעדכון כרטיס השיתוף מרנדרים את `docs/share-card.html` ב־1200×630, שומרים כ־JPEG בשם חדש ומעדכנים את `og:image` בדף הבית כדי שסורקים יוכלו למשוך את הגרסה החדשה.

## תצוגת ההצעה לאורן רדה

התצוגה נשמרת ב־`proposals/oren-rada/`, מחוץ לתיקיית הפרסום של אתר הסטודיו. לתצוגה מקומית מריצים `python3 -m http.server 4389 --bind 127.0.0.1 --directory proposals/oren-rada` ופותחים את [עמוד ההצעה](http://127.0.0.1:4389/).

## פרסום

Render מגיש את תיקיית `dist` מהענף `main`. הפקודה `bash build-static.sh` בודקת את דפי הכניסה הנדרשים לפריסה. הודעת הצלחה מופיעה כאשר Formspree מחזיר אישור קבלה מפורש. אימות מסירה לתיבת הדואר מחייב פנייה מסומנת מהאתר החי באישור ובדיקה בתיבת הסטודיו.

[אתר הסטודיו](https://www.raben.co.il/)
