#!/usr/bin/env bash
set -euo pipefail
demo='dist/assets/projects/bookeasy/demo/demo.js'
catalog='dist/assets/projects/catalog.json'
project='dist/assets/projects/bookeasy/index.html'
old='name:"סטודיו נייר",description:"סדנאות הדפס וכריכה. בחרו סדנה והתנסו בקביעת מועד עם BookEasy.",coverTone:"teal",businessIcon:"wand",coverTitle:"הסדנאות שלנו",defaultLanguage:"he"},services:[{id:"print",name:"הדפס רשת",description:"יוצרים הדפס מקורי בשני צבעים.",price:160,durationMinutes:90,isActive:!0},{id:"book",name:"כריכת מחברת",description:"עובדים עם נייר, חוט וכלי כריכה מסורתיים.",price:120,durationMinutes:60,isActive:!0}]'
new='name:"ברבר סטודיו",description:"מספרה לדוגמה. בחרו תספורת או עיצוב זקן והתנסו בקביעת תור עם BookEasy.",coverTone:"teal",businessIcon:"scissors",coverTitle:"התספורות שלנו",defaultLanguage:"he"},services:[{id:"haircut",name:"תספורת גבר",description:"תספורת במספריים או במכונה, בהתאמה אישית.",price:90,durationMinutes:45,isActive:!0},{id:"haircut-beard",name:"תספורת ועיצוב זקן",description:"תספורת מלאה ועיצוב קווי הזקן.",price:135,durationMinutes:60,isActive:!0}]'
# Replace only the pinned synthetic data fixture, never the booking engine.
test "$(grep -Fc "$old" "$demo")" -eq 1
pattern=$(printf '%s' "$old" | sed 's/[][\\.^$*]/\\&/g')
sed -i "s|$pattern|$new|" "$demo"
grep -Fq "$new" "$demo"
test "$(grep -Fl 'בחרו סדנה, מצאו שעה פנויה וראו את האישור שמקבל הלקוח.' "$catalog" "$project" | wc -l)" -eq 2
sed -i \
  -e 's/בחרו סדנה, מצאו שעה פנויה וראו את האישור שמקבל הלקוח\./בחרו תספורת, מצאו שעה פנויה וראו את האישור שמקבל הלקוח./g' \
  -e 's/דף ההזמנות של סטודיו נייר, עסק לדוגמה\. לצד הסדנאות מופיעים המחיר, משך הפעילות והבחירה הנוכחית\./דף ההזמנות של ברבר סטודיו, מספרה לדוגמה. לצד כל שירות מופיעים המחיר ומשך התור./g' \
  "$catalog" "$project"
