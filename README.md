# RABEN · הסטודיו של רז ובן

אתר הסטודיו של רז ובן. בעמוד הבית אפשר להכיר את השותפים, לעיין בשישה פרויקטים ולשלוח להם פנייה. שלוש הדגמות של בית מלאכה דמיוני לקרמיקה מאפשרות לבחור כלי מקטלוג, לארוז הזמנה ולחשב עלות ייצור. בתיק העבודות כל קישור מציין אם הוא מוביל להתנסות, למסכי מוצר או לאתר חיצוני.

![מסך הבית במחשב](docs/screenshots/desktop.png)

[מסך הבית בנייד](docs/screenshots/mobile.png) · [לוח הפרויקטים](docs/screenshots/projects-board.png) · [הטופס במחשב](docs/screenshots/contact.png) · [הטופס בנייד](docs/screenshots/contact-mobile.png) · [התצוגה המקדימה של BookEasy בנייד](docs/screenshots/bookeasy-join.png)

## הרצה מקומית

מתוך תיקיית הריפו מריצים את השרת ופותחים את [התצוגה המקומית](http://127.0.0.1:4387/).

```sh
python3 -m http.server 4387 --bind 127.0.0.1 --directory dist
```

## מפת הקוד

| תחום | מיקום |
| --- | --- |
| עמוד הסטודיו, תוכן עברי וניווט | `dist/index.html` |
| עיצוב הסטודיו, התאמות נייד וסימון הסעיף הנוכחי | `dist/studio.css`, `dist/mobile.css`, `dist/navigation.js` |
| הגופן העברי Assistant והרישיון | `dist/typography.css`, `dist/assets/fonts/` |
| שלוש ההדגמות | `dist/showroom.js`, `dist/showroom.css` |
| לוח הפרויקטים, צילומי מסך ודמואים | `dist/projects.js`, `dist/projects.css`, `dist/assets/projects/` |
| תוכן ששת הפרויקטים | `dist/assets/projects/catalog.json`. הקישורים הישירים מופיעים גם ב־HTML |
| פניות לסטודיו ובקשות הצטרפות | `dist/contact.js`, `dist/contact.css`, `dist/bookeasy/join/` |
| עמוד המוצר והעיצוב של BookEasy | `dist/bookeasy/index.html`, `dist/bookeasy/ocean.css` |
| פרטיות ונגישות | `dist/privacy/`, `dist/accessibility/` |

פנייה מתוך הדגמה או פרויקט מוסיפה נושא שאפשר לערוך. שני הטפסים שולחים את הפרטים דרך Formspree. הקישור לפרטיות ליד כפתור השליחה נפתח בלשונית נפרדת כדי לשמור על הטיוטה. אחרי כשל אפשר לנסות שוב או לפנות באינסטגרם. שינוי שנכתב בזמן השליחה נשאר בטופס כשהתשובה מגיעה.

תצוגת הקטלוג בפתיח משלבת טקסט חי עם צילום של המוצר. צילומי המסכים של הפרויקטים מוגשים לפי רוחב התצוגה וצפיפות הפיקסלים.

## בדיקות

```sh
bash build-static.sh
node --test tests/project-verifier.test.js
```

כשהשרת המקומי פועל, אפשר להריץ את בדיקות הדפדפן עם Playwright CLI ו־Chrome. בדיקות הטפסים מיירטות את הבקשות לספק ועונות מקומית.

```sh
playwright-cli open http://127.0.0.1:4387/ --browser chrome
playwright-cli run-code --filename=tests/studio.browser.js
playwright-cli run-code --filename=tests/orientation.browser.js
playwright-cli run-code --filename=tests/project-loading.browser.js
playwright-cli run-code --filename=tests/forms.browser.js
playwright-cli run-code --filename=tests/image-clarity.browser.js
playwright-cli run-code --filename=tests/home-performance.browser.js
```

[תוצאות הבדיקות והשוואת הביצועים](docs/DESIGN-VERIFICATION.md). הקובץ `tests/gallery.browser.js` מתעד את הגלריה מהגרסה הקודמת.

## פרסום

Render מגיש את תיקיית `dist` מהענף `main`. הפקודה `bash build-static.sh` בודקת את דפי הכניסה הנדרשים לפריסה. הודעת הצלחה בטופס מעידה ששירות הטפסים קיבל את הבקשה. אימות מסירת מייל מתבצע באמצעות פנייה מסומנת מהאתר החי ובדיקת ההודעה בתיבת הסטודיו.

[אתר הסטודיו](https://raben-studio.onrender.com/) · [ריל ההיכרות וקובצי ההפקה](reel/README.md)
