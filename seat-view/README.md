# Your Row (השורה שלך)

סקיצה אינטראקטיבית לבחירת מושב בבואינג 787-9, שהוכנה כהצעה לאל על. האתר באנגלית. יורדים מלמעלה, מעל העננים, אל מבט-על של התא הפתוח, בוחרים אחד מ-271 המושבים, יורדים אליו ומסתכלים מסביב ב-360 מעלות: יום, שקיעה ולילה, ופתיחה למיטה בעסקים.

## הרצה

```bash
python3 -m http.server 8000
# http://localhost:8000/seat-view/  (מתוך התיקייה הראשית של הריפו)
```

## מותג

הצילום בעמוד הפתיחה הוא של מטוס אמיתי של אל על, ברישיון חופשי. לוגו לכותרת מחליפים ב-`src/brand.js`, רק מקובץ שהחברה סיפקה או אישרה.

## מה מדויק ומה משוער

- **לפי מקורות שפורסמו:** מספרי השורות, המושבים החסרים, חלוקה 32/35/204, פריסות 1-2-1, 2-3-2 ו-3-3-3, סדר המושבים המדורג בעסקים, מרווחים, רוחבי מושב, ומושבים שדווחו כחסרי חלון.
- **משוער:** מיקום מדויק של כל חלון, שירותים ומטבחים, עיצוב המושבים והגימורים והנוף. פנים המטוס הוא הדמיה ולא צילום. מושב שאין לו תמונה משלו מוצג דרך מושב זהה באותו טור, והאתר כותב זאת. לפני שימוש מסחרי צריך לאמת מול ה-LOPA של החברה.

## קבצים

| קובץ | תוכן |
|---|---|
| `src/layout.js` | מושבים, דלתות, שירותים ומידע על כל מושב |
| `src/views.js` | איזו תמונה מתאימה לכל מושב |
| `src/pano.js` | הצגת הפנורמה: ערבוב שכבות האור, השמיים והכנף |
| `src/main.js` | מפה, מעבר למושב וממשק |
| `pano/` | הפנורמות המרונדרות, מפת התא, הכנף והצילומים |
| `render/` | סקריפטי Blender Cycles שיצרו את התמונות (`get.py` מוריד את החומרים) |

## רישיונות

- צילום המטוס: [Mitchul Hope](https://commons.wikimedia.org/wiki/File:El_Al_Israel_Airlines_4X-EDD_Boeing_787-9_Dreamliner_London_Heathrow_Airport_(LHR_EGLL)_(52677897188).jpg), CC BY-SA 2.0, נחתך והשמיים הוארכו (`pano/hero.jpg`).
- שמיים ביום: [Famartin](https://commons.wikimedia.org/wiki/File:2021-10-05_13_31_21_Cumulonimbus_clouds_over_northern_Arizona,_viewed_from_an_airplane_heading_for_Los_Angeles_International_Airport.jpg), CC BY-SA 4.0, הורחב לפנורמה (`pano/sky_day.jpg`).
- שמיים בשקיעה: [Hansueli Krapf](https://commons.wikimedia.org/wiki/File:Aerials_Ethiopia_2009-08-27_15-15-23.JPG), CC BY-SA 3.0, הורחב לפנורמה (`pano/sky_sunset.jpg`).
- ים ועננים מלמעלה: [0x010C](https://commons.wikimedia.org/wiki/File:2016-08_Paris_Montreal_flight_15.jpg), CC BY-SA 4.0, הצבעים הותאמו (`pano/sea.jpg`).
- תמונה במסכי המושבים: [Harry Knight / Unsplash](https://commons.wikimedia.org/wiki/File:In_flight_above_scattered_clouds_(Unsplash).jpg), CC0 (`render/screen.png`).
- חומרים ותאורה: Poly Haven, CC0. גופנים: Karantina ו-Assistant, SIL OFL.
