// קטלוג לדוגמה: כאן משנים שמות, מחירים וצבעים.
export const FRAMES = {
  gold: { name: 'זהב', color: '#e2b063', metal: 1, rough: .16 },
  steel: { name: 'פלדה', color: '#c9ced6', metal: 1, rough: .2 },
  black: { name: 'שחור מבריק', color: '#0a0a0c', metal: .1, rough: .12 },
  tortoise: { name: 'קוניאק', color: '#6a2a12', metal: .05, rough: .14 },
  red: { name: 'אדום', color: '#b3140f', metal: .25, rough: .16 },
};
export const LENSES = {
  petrol: { name: 'פטרול', color: '#2f8f98' },
  ember: { name: 'גחלת', color: '#ff5a26' },
  smoke: { name: 'עשן', color: '#4a4e57', opacity: .9 },
  honey: { name: 'דבש', color: '#e8982c', opacity: .8 },
  ice: { name: 'קרח', color: '#a9d8ee' },
};
export const MODELS = [
  { id: 'sirocco', kind: 'aviator', name: 'Sirocco', he: 'טייסים עם גשר כפול', price: 690, frame: 'gold', lens: 'petrol', width: 142, weight: 26, sun: '#ff3a1c', sky: '#0c0a10', haze: '#3a0d10' },
  { id: 'comet', kind: 'shield', name: 'Comet', he: 'עדשה אחת, שדה ראייה מלא', price: 840, frame: 'black', lens: 'ember', width: 148, weight: 31, sun: '#f2600c', sky: '#0f0a09', haze: '#4a1a08' },
  { id: 'halo', kind: 'round', name: 'Halo', he: 'עגולים ממתכת דקה', price: 620, frame: 'steel', lens: 'ice', width: 138, weight: 22, sun: '#4a90b8', sky: '#0a0e13', haze: '#25313b' },
  { id: 'apex', kind: 'angular', name: 'Apex', he: 'אצטט חתוך בזווית', price: 590, frame: 'red', lens: 'smoke', width: 145, weight: 34, sun: '#ff2b4e', sky: '#0e080d', haze: '#430a1c' },
];
