export type Lang = "en" | "he";
export type L = Record<Lang, string>;
export const LANGS: Lang[] = ["he", "en"];

const en = {
  meta: { title: "NEITHER, shoes for the moment between steps", desc: "When you run, there is an instant in every stride when neither foot is on the ground. NEITHER makes shoes for it." },
  nav: { shop: "Shop", drops: "Drops", compare: "Weigh", story: "Story", search: "Search", saved: "Saved", bag: "Bag", menu: "Menu", close: "Close", skip: "Skip to content", home: "NEITHER, home", lang: "עברית", langLabel: "עבור לעברית", sound: "Sound", on: "on", off: "off" },
  hero: { line: "Neither foot on the ground.", sub: "Running is a series of small jumps. We make shoes for the part in the air.", hold: "Press and hold to lift off", release: "Let go to land", shop: "Shop all shoes", tilt: "Tilt with my phone", record: "Longest hold" },
  instant: { a: "Every stride has an instant", b: "when nothing", c: "is touching", d: "the ground.", note: "Drag across the frames. Each one is the same shoe, a fraction of a second later.", phases: ["Heel strike", "Loading", "Mid-stance", "Push-off", "Flight", "Flight", "Flight", "Reach", "Contact"] },
  anatomy: { title: "Taken apart in the air", body: "Ten pieces, one pattern. Pick any part to see what it does.", all: "Whole shoe",
    parts: {
      laces: ["Laces", "Flat ribbed webbing, so a bow stays tied."],
      tongue: ["Tongue", "Padded only where the laces press."],
      eyestay: ["Lacing cage", "Pulls from the midfoot, not from the eyelets."],
      upper: ["Upper", "One continuous knit. There is no side seam to rub."],
      counter: ["Heel shell", "Moulded, and the only rigid part above the sole."],
      insole: ["Sockliner", "Looped terry. Lifts out to dry."],
      midsole_up: ["Upper deck", "The foam your foot stands on."],
      plate: ["Plate", "Curved so the heel springs open as you leave."],
      midsole_low: ["Lower deck", "Lands first, then closes the gap."],
      outsole: ["Outsole", "Our fingerprint, cut in rubber."],
    } as Record<string, [string, string]> },
  lines: { title: "Four ways off the ground", view: "See the {n}", from: "from {p}" },
  arrivals: { title: "Just landed", all: "Everything in the shop", hint: "Swipe to see the next pair" },
  trending: { title: "On most feet this month", body: "The bigger the shoe, the more pairs went out. Drag the line along." },
  drops: { title: "Drops", lead: "Small numbered runs, released Thursdays at 20:00.", next: "Next release", pairs: "{n} pairs", days: "days", hours: "hours", mins: "minutes", secs: "seconds", ics: "Add to calendar", live: "Out now", see: "See the shoe", locked: "On sale {d}", unlocked: "The run is numbered on the insole. When it is gone we do not remake it." },
  weigh: { title: "Weigh two shoes", body: "Put a shoe on each side. The beam tips by the real difference in grams.", left: "Left pan", right: "Right pan", swap: "Swap sides", heavier: "{n} is {g} g heavier", equal: "They weigh the same", weight: "Weight", heel: "Heel height", drop: "Drop", gap: "Air gap", price: "Price", pick: "Choose a shoe", note: "Weights are for one shoe in EU 42." },
  story: { title: "The part nobody photographs", 
    p: [
      "In 1882 the physiologist Etienne-Jules Marey photographed people running, many exposures on one plate. The pictures showed something the eye misses: for part of every stride, a runner is not standing on anything.",
      "Most shoes are designed for the other part. They are built around impact, so they start from the ground and work up.",
      "We started from the gap. Each NEITHER sole is two decks with air between them at the heel. When you land, the air closes. When you leave, it opens. Standing still, you can see daylight through it.",
      "The tread is drawn once and shared by every shoe: two whorls, heel and ball, like a fingerprint. If you walk on wet sand, that is our logo.",
    ],
    teaser: "Why there is a hole in the heel", read: "Read the story", capPrint: "Tread, printed in sand", capGap: "The gap at the heel of the Interval", capPair: "Apogee, Cobalt", capLace: "Lacing cage on the Interval" },
  shop: { title: "Shop", results: "{n} shoes", one: "1 shoe", filter: "Filter", sort: "Sort", clear: "Clear filters", none: "Nothing matches all of that.", noneHint: "Remove one filter to see more.", floor: "Floor", index: "Index", use: "Made for", tone: "Colour", size: "Size", price: "Price up to", limited: "Limited runs only",
    uses: { run: "Running", street: "Street", trail: "Trail" } as Record<string, string>, tones: { red: "Red", white: "White", black: "Black", green: "Green", blue: "Blue", sand: "Sand" } as Record<string, string>,
    sorts: { featured: "Featured", newest: "Newest", low: "Price, low to high", high: "Price, high to low", light: "Lightest" } as Record<string, string>, quick: "Quick look", save: "Save", unsave: "Remove from saved", spin: "Drag to turn", apply: "Show {n}" },
  product: { drag: "Drag to turn it", explode: "Take it apart", assemble: "Put it back", walk: "Views", views: { side: "Side", front: "Front", top: "Above", sole: "Sole", back: "Heel" } as Record<string, string>, colours: "Colour", dye: "Dye it yourself", dyeBody: "Six zones, fourteen dyes. Changes show on the shoe straight away.", zones: { upper: "Upper", overlay: "Overlays", sole: "Midsole", tread: "Tread", plate: "Plate", laces: "Laces" } as Record<string, string>, factory: "Reset colours", share: "Copy link to this build", shared: "Link copied", custom: "Your colours",
    size: "Size", sizeHint: "Slide along the ruler", foot: "Fits a foot of {n} cm", gone: "Sold out in {n}", choose: "Choose a size", add: "Add to bag", added: "In your bag", save: "Save", saved: "Saved", locked: "On sale {d}", specs: "Measured", made: "Made of", similar: "Next to it on the shelf", compare: "Weigh it against another", edition: "Numbered run of {n}", mm: "mm", g: "g" },
  bag: { title: "Bag", empty: "Nothing in here yet.", emptyHint: "Find a pair", size: "EU {n}", remove: "Remove", less: "One fewer", more: "One more", total: "Total", vat: "VAT included. Delivery is free in Israel.", checkout: "Go to checkout", custom: "Dyed to order", weightless: "Bag weight {g} g" },
  saved: { title: "Saved", empty: "You have not saved anything.", hint: "Press the mark on any shoe and it waits for you here, on this device.", go: "Go to the shop" },
  search: { ph: "Shoe, colour, or what it is for", none: "No shoe matches \u201c{q}\u201d.", hint: "Try a colour, such as red, or a use, such as trail.", try: "Try", tries: ["red", "trail", "leather", "Apogee"], pages: "Pages" },
  checkout: { title: "Checkout", steps: ["Contact", "Delivery", "Payment"], email: "Email", phone: "Mobile phone", first: "First name", last: "Last name", street: "Street and number", city: "City", zip: "Postal code", how: "How should it arrive?", courier: "Courier to the door", courierT: "2 to 4 business days", pickup: "Pickup point", pickupT: "3 to 5 business days", free: "Free", next: "Continue", back: "Back", pay: "Place test order", 
    payTitle: "Payment is not connected", payBody: "This store has no payment provider yet, so it never asks for a card. To take real orders, connect a provider such as Tranzila, Grow or Stripe here. A test order charges nothing and sends nothing.", 
    err: { email: "Enter an email address like name@example.com", phone: "Enter an Israeli mobile number, 10 digits starting with 05", req: "Fill this in to continue", zip: "Postal codes in Israel have 7 digits" }, summary: "Your order", done: "Test order placed", doneBody: "Nothing was charged and no order was sent. This is where a customer would see their confirmation.", order: "Order {n}", again: "Back to the shop", empty: "Your bag is empty, so there is nothing to check out." },
  footer: { line: "And back down.", top: "Take off again", rights: "NEITHER is a concept store. The shoes were designed and rendered for it.", shop: "Shop", house: "House" },
  misc: { viewer: "3D view of the shoe. Drag, or use the arrow keys, to turn it.", loading: "Loading", notfound: "There is no page here.", notfoundHint: "Neither of us knows where it went.", quick: "Quick look", full: "Open full page", progress: "Jump through the page" },
  acts: ["Lift", "Instant", "Anatomy", "Four lines", "Landed", "Most worn", "Drops", "Weigh", "Story"],
};

type Dict = typeof en;

const he: Dict = {
  meta: { title: "NEITHER, נעליים לרגע שבין צעד לצעד", desc: "בכל צעד ריצה יש רגע שבו אף רגל לא נוגעת בקרקע. NEITHER עושה נעליים לרגע הזה." },
  nav: { shop: "חנות", drops: "השקות", compare: "שקילה", story: "הסיפור", search: "חיפוש", saved: "שמורים", bag: "סל", menu: "תפריט", close: "סגירה", skip: "דילוג לתוכן", home: "NEITHER, לדף הבית", lang: "English", langLabel: "Switch to English", sound: "צליל", on: "פועל", off: "כבוי" },
  hero: { line: "אף רגל על הקרקע.", sub: "ריצה היא רצף של קפיצות קטנות. אנחנו עושים נעליים לחלק שבאוויר.", hold: "לחיצה ארוכה כדי להמריא", release: "לשחרר כדי לנחות", shop: "לכל הנעליים", tilt: "להטות עם הטלפון", record: "הריחוף הארוך ביותר" },
  instant: { a: "בכל צעד יש רגע", b: "ששום דבר", c: "לא נוגע", d: "בקרקע.", note: "גררו לאורך הפריימים. זו אותה נעל, שבריר שנייה אחר כך.", phases: ["פגיעת עקב", "העמסה", "אמצע עמידה", "דחיפה", "ריחוף", "ריחוף", "ריחוף", "הושטה", "מגע"] },
  anatomy: { title: "מפורקת באוויר", body: "עשרה חלקים, גזרה אחת. בחרו חלק כדי לראות מה הוא עושה.", all: "הנעל השלמה",
    parts: {
      laces: ["שרוכים", "רצועה שטוחה ומצולעת, כדי שהקשר יישאר קשור."],
      tongue: ["לשון", "מרופדת רק היכן שהשרוכים לוחצים."],
      eyestay: ["כלוב שרוכים", "מושך מאמצע כף הרגל, לא מהלולאות."],
      upper: ["גפה", "סריג אחד רציף. אין תפר צד שמשפשף."],
      counter: ["מעטפת עקב", "יצוקה, והחלק הקשיח היחיד מעל הסוליה."],
      insole: ["מדרס", "בד מגבת. נשלף לייבוש."],
      midsole_up: ["סיפון עליון", "הקצף שכף הרגל עומדת עליו."],
      plate: ["פלטה", "מעוקלת, כדי שהעקב ייפתח ברגע הניתוק."],
      midsole_low: ["סיפון תחתון", "נוחת ראשון, ואז סוגר את המרווח."],
      outsole: ["סוליה", "טביעת האצבע שלנו, חתוכה בגומי."],
    } },
  lines: { title: "ארבע דרכים לעזוב את הקרקע", view: "לצפייה ב־{n}", from: "החל מ־{p}" },
  arrivals: { title: "נחתו עכשיו", all: "לכל מה שיש בחנות", hint: "החליקו לזוג הבא" },
  trending: { title: "על הכי הרבה רגליים החודש", body: "ככל שהנעל גדולה יותר, כך יצאו ממנה יותר זוגות. גררו לאורך השורה." },
  drops: { title: "השקות", lead: "סדרות קטנות וממוספרות, בימי חמישי ב־20:00.", next: "ההשקה הבאה", pairs: "{n} זוגות", days: "ימים", hours: "שעות", mins: "דקות", secs: "שניות", ics: "הוספה ליומן", live: "כבר במכירה", see: "לנעל", locked: "במכירה מ־{d}", unlocked: "המספר מוטבע על המדרס. כשהסדרה נגמרת, אנחנו לא מייצרים אותה שוב." },
  weigh: { title: "לשקול שתי נעליים", body: "שימו נעל בכל צד. הקורה נוטה לפי ההבדל האמיתי בגרמים.", left: "כף ראשונה", right: "כף שנייה", swap: "החלפת צדדים", heavier: "{n} כבדה יותר ב־{g} גרם", equal: "הן שוקלות אותו דבר", weight: "משקל", heel: "גובה עקב", drop: "הפרש גובה", gap: "מרווח אוויר", price: "מחיר", pick: "בחירת נעל", note: "המשקל הוא של נעל אחת במידה 42." },
  story: { title: "החלק שאף אחד לא מצלם",
    p: [
      "ב־1882 צילם הפיזיולוג אטיין־ז׳ול מארה אנשים רצים, חשיפות רבות על לוח אחד. הצילומים הראו משהו שהעין מפספסת: בחלק מכל צעד, הרץ לא עומד על שום דבר.",
      "רוב הנעליים מתוכננות לחלק האחר. הן נבנות סביב הפגיעה, ולכן מתחילות מהקרקע ועולות.",
      "אנחנו התחלנו מהמרווח. כל סוליה של NEITHER היא שני סיפונים שביניהם אוויר בעקב. בנחיתה האוויר נסגר. בניתוק הוא נפתח. בעמידה רואים דרכו אור יום.",
      "הדוגמה בסוליה צוירה פעם אחת ומשותפת לכל הנעליים: שתי מערבולות, בעקב ובכרית, כמו טביעת אצבע. אם תלכו על חול רטוב, זה הלוגו שלנו.",
    ],
    teaser: "למה יש חור בעקב", read: "לסיפור המלא", capPrint: "הסוליה, מוטבעת בחול", capGap: "המרווח בעקב של Interval", capPair: "Apogee, קובלט", capLace: "כלוב השרוכים של Interval" },
  shop: { title: "חנות", results: "{n} נעליים", one: "נעל אחת", filter: "סינון", sort: "מיון", clear: "ניקוי הסינון", none: "שום נעל לא מתאימה לכל זה.", noneHint: "הסירו סינון אחד כדי לראות עוד.", floor: "רצפה", index: "רשימה", use: "מיועדת ל", tone: "צבע", size: "מידה", price: "מחיר עד", limited: "רק סדרות מוגבלות",
    uses: { run: "ריצה", street: "רחוב", trail: "שטח" }, tones: { red: "אדום", white: "לבן", black: "שחור", green: "ירוק", blue: "כחול", sand: "חול" },
    sorts: { featured: "מומלצים", newest: "החדשים ביותר", low: "מחיר, מהנמוך לגבוה", high: "מחיר, מהגבוה לנמוך", light: "הקלות ביותר" }, quick: "מבט מהיר", save: "שמירה", unsave: "הסרה מהשמורים", spin: "גררו כדי לסובב", apply: "להציג {n}" },
  product: { drag: "גררו כדי לסובב", explode: "לפרק אותה", assemble: "להרכיב בחזרה", walk: "זוויות", views: { side: "צד", front: "חזית", top: "מלמעלה", sole: "סוליה", back: "עקב" }, colours: "צבע", dye: "לצבוע לבד", dyeBody: "שישה אזורים, ארבעה־עשר צבעים. השינוי מופיע על הנעל מיד.", zones: { upper: "גפה", overlay: "חיפויים", sole: "סוליית ביניים", tread: "סוליה", plate: "פלטה", laces: "שרוכים" }, factory: "איפוס צבעים", share: "העתקת קישור לעיצוב", shared: "הקישור הועתק", custom: "הצבעים שלך",
    size: "מידה", sizeHint: "החליקו לאורך הסרגל", foot: "מתאימה לכף רגל של {n} ס״מ", gone: "אזלה במידה {n}", choose: "בחירת מידה", add: "הוספה לסל", added: "בסל שלך", save: "שמירה", saved: "נשמר", locked: "במכירה מ־{d}", specs: "מידות", made: "ממה היא עשויה", similar: "לידה על המדף", compare: "לשקול מול נעל אחרת", edition: "סדרה ממוספרת של {n}", mm: "מ״מ", g: "גרם" },
  bag: { title: "סל", empty: "אין כאן כלום עדיין.", emptyHint: "למצוא זוג", size: "מידה {n}", remove: "הסרה", less: "אחד פחות", more: "אחד יותר", total: "סך הכול", vat: "כולל מע״מ. המשלוח בישראל חינם.", checkout: "לקופה", custom: "נצבעת בהזמנה", weightless: "משקל הסל {g} גרם" },
  saved: { title: "שמורים", empty: "עוד לא שמרת כלום.", hint: "לחיצה על הסימן בכל נעל תשמור אותה כאן, במכשיר הזה.", go: "לחנות" },
  search: { ph: "נעל, צבע או שימוש", none: "אין נעל שמתאימה ל„{q}”.", hint: "נסו צבע, למשל אדום, או שימוש, למשל שטח.", try: "אפשר לנסות", tries: ["אדום", "שטח", "עור", "Apogee"], pages: "עמודים" },
  checkout: { title: "קופה", steps: ["פרטי קשר", "משלוח", "תשלום"], email: "אימייל", phone: "טלפון נייד", first: "שם פרטי", last: "שם משפחה", street: "רחוב ומספר", city: "עיר", zip: "מיקוד", how: "איך זה יגיע?", courier: "שליח עד הבית", courierT: "2 עד 4 ימי עסקים", pickup: "נקודת איסוף", pickupT: "3 עד 5 ימי עסקים", free: "חינם", next: "המשך", back: "חזרה", pay: "שליחת הזמנת בדיקה",
    payTitle: "התשלום לא מחובר", payBody: "לחנות הזאת אין עדיין ספק סליקה, ולכן היא לא מבקשת כרטיס אשראי. כדי לקבל הזמנות אמיתיות, מחברים כאן ספק כמו Tranzila, Grow או Stripe. הזמנת בדיקה לא מחייבת ולא נשלחת לשום מקום.",
    err: { email: "יש להזין אימייל כמו name@example.com", phone: "יש להזין מספר נייד ישראלי, 10 ספרות שמתחילות ב־05", req: "יש למלא כדי להמשיך", zip: "מיקוד בישראל הוא בן 7 ספרות" }, summary: "ההזמנה שלך", done: "הזמנת הבדיקה נקלטה", doneBody: "לא בוצע חיוב ולא נשלחה הזמנה. כאן לקוחות יראו את האישור שלהם.", order: "הזמנה {n}", again: "חזרה לחנות", empty: "הסל ריק, אז אין על מה לשלם." },
  footer: { line: "ובחזרה למטה.", top: "להמריא שוב", rights: "NEITHER היא חנות קונספט. הנעליים עוצבו ורונדרו עבורה.", shop: "חנות", house: "הבית" },
  misc: { viewer: "תצוגה תלת־ממדית של הנעל. אפשר לגרור או להשתמש במקשי החיצים כדי לסובב.", loading: "טוען", notfound: "אין כאן עמוד.", notfoundHint: "אף אחד מאיתנו לא יודע לאן הוא נעלם.", quick: "מבט מהיר", full: "לעמוד המלא", progress: "קפיצה בין חלקי העמוד" },
  acts: ["המראה", "הרגע", "אנטומיה", "ארבעה קווים", "נחתו", "הכי נעולות", "השקות", "שקילה", "הסיפור"],
};

export const dict: Record<Lang, Dict> = { en, he };
export type { Dict };
export const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
export const price = (n: number, lang: Lang) => new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-IL", { style: "currency", currency: "ILS", maximumFractionDigits: 0 }).format(n);
export const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", timeZone: "Asia/Jerusalem" }).format(new Date(iso + "T12:00:00Z"));
