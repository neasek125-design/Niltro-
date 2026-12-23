// קטלוג לדוגמה: כאן משנים שמות, מחירים וצבעים.
export const FRAMES = {
  gold: { name: 'זהב', color: '#f6cf90', metal: 1, rough: .09 },
  steel: { name: 'פלדה', color: '#d3d6da', metal: 1, rough: .1 },
  black: { name: 'שחור מבריק', color: '#070708', metal: 0, rough: .16 },
  tortoise: { name: 'קוניאק', color: '#6a2a12', metal: 0, rough: .16, tortoise: true },
  red: { name: 'אדום', color: '#8f0d0a', metal: 0, rough: .16 },
};
// through: צבע האור שעובר בעדשה. mirror ו-reflect: גוון ועוצמת ציפוי המראה.
export const LENSES = {
  petrol: { name: 'פטרול', color: '#2f8f98', through: '#2b5654', mirror: '#8fe6e4', reflect: .24 },
  ember: { name: 'גחלת', color: '#ff5a26', through: '#8c4a2c', mirror: '#ff7a30', reflect: .5 },
  smoke: { name: 'עשן', color: '#4a4e57', through: '#4c4f52', mirror: '#ffffff', reflect: .07 },
  honey: { name: 'דבש', color: '#e8982c', through: '#b9792c', mirror: '#fff0d8', reflect: .07 },
  ice: { name: 'קרח', color: '#a9d8ee', through: '#6d8ca0', mirror: '#cfe9ff', reflect: .34 },
};
export const MODELS = [
  { id: 'sirocco', kind: 'aviator', name: 'Sirocco', he: 'טייסים עם גשר כפול', price: 690, frame: 'gold', lens: 'petrol', width: 142, weight: 26 },
  { id: 'comet', kind: 'shield', name: 'Comet', he: 'עדשה אחת, שדה ראייה מלא', price: 840, frame: 'black', lens: 'ember', width: 148, weight: 31 },
  { id: 'halo', kind: 'round', name: 'Halo', he: 'עגולים ממתכת דקה', price: 620, frame: 'steel', lens: 'ice', width: 138, weight: 22 },
  { id: 'apex', kind: 'angular', name: 'Apex', he: 'אצטט חתוך בזווית', price: 590, frame: 'tortoise', lens: 'smoke', width: 145, weight: 34 },
];
