# כמה עולה עוגה לשישי?

[הריל עם קריינות עברית](raben-reel-voiced.mp4) · [כיתוב לגרסה עם קריינות](caption-voiced.txt)

[העריכה המוזיקלית](raben-reel.mp4) · [כיתוב לפוסט](caption.txt)

עריכה מוזיקלית בת 15 שניות עם כותרות בעברית, צלילי הקשה ופסקול מקורי. בשוט ההדגמה מופיע רכיב המאפייה המקומי בשני מצבים. בחירת 6–8 אורחים מציגה 120 ₪ ובחירת 10–12 מציגה 165 ₪.

![פריים הפתיחה](cover.jpg)

## רינדור

מתוך התיקייה הנוכחית, עם Node.js, ‏Playwright Core, ‏Google Chrome ו־FFmpeg, מריצים

```sh
node render.cjs
./finish.sh
```

אם Playwright Core מותקן במיקום חיצוני, מגדירים את המשתנה PLAYWRIGHT_CORE לנתיב החבילה. העריכה והטיפוגרפיה נמצאות בקובץ composition.html. הסקריפט render.cjs פותח את האתר המקומי, בוחר שתי מידות ומצלם את רכיב המאפייה לפני יצירת הפריימים. הפסקול זמין כ־score.wav ואפשר לשחזר אותו באמצעות python3 score.py. הקובץ הסופי מכיל וידאו H.264 אנכי ב־1080×1920, ‏30 פריימים בשנייה ושמע AAC בסטריאו.

## הגרסה עם קריינות

הדיבור מחולק לשבעה משפטים. זמני הכניסה והיציאה שמורים ב־`voice-timing.json`. כדי לעדכן את המיקס, מריצים `python3 mix_voice.py` ואז `./finish-voiced.sh`. הייצוא משתמש בווידאו של העריכה המוזיקלית ומחליף את ערוץ השמע במיקס הקריינות.

הקול שנבחר הוא [Noa של Piper](https://huggingface.co/thewh1teagle/piper-he-noa), מאת thewh1teagle, ברישיון [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). השאלה הפותחת משתמשת ישירות [בדגימה מספר 2](auditions/round-2/piper-noa-hebrew.mp3).
