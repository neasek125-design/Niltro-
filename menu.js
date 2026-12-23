// Opening screen: device choice, loading and main menu as one continuous scene.
// While the world is being generated the main thread is busy, so the loading beams
// use CSS transitions (compositor); GSAP handles the choreographed moments.
const { gsap } = window;
gsap.ticker.lagSmoothing(1500, 200); // on slow devices drop frames instead of stretching the animation
const $ = (id) => document.getElementById(id);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

let stones = [], onHighlight = () => {}, userPicked = false, choseHere = false;

function setState(s) {
  $('menu').dataset.state = s;
  $('pick').classList.toggle('hidden', s !== 'pick');
  $('loading').classList.toggle('hidden', s !== 'loading');
  $('menuBody').classList.toggle('hidden', s !== 'ready' && s !== 'paused');
}

function selectStone(i) {
  const st = stones[i];
  $('gems').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('gemName').textContent = st.name;
  $('gemDesc').textContent = st.desc;
  $('gemInfo').style.setProperty('--c', css(st.color));
}

function lightStones(test) {
  $('gems').querySelectorAll('button').forEach((b, i) => b.classList.toggle('lit', test(i)));
  $('beams').querySelectorAll('i').forEach((b, i) => b.classList.toggle('lit', test(i)));
}

// horizontal centre of each stone, 0..1 of the screen width
export const gemCentres = () => [...$('gems').children].map((b) => { const r = b.getBoundingClientRect(); return (r.left + r.width / 2) / innerWidth; });
function alignBeams() { gemCentres().forEach((u, i) => $('beams').children[i].style.setProperty('--x', u * 100 + '%')); }

export function initMenu(list) {
  stones = list;
  stones.forEach((st, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.setProperty('--c', css(st.color));
    b.setAttribute('aria-label', `${st.name}: ${st.desc}`);
    b.innerHTML = `<svg viewBox="0 0 24 34" aria-hidden="true"><path d="M12 1 23 12 12 16 1 12Z"/><path d="M1 12 12 16V33Z"/><path d="M23 12 12 16V33Z"/></svg><span>${st.name.replace('אבן ', '')}</span>`;
    const pick = () => { userPicked = true; selectStone(i); onHighlight(i); };
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(); });
    b.addEventListener('focus', pick);
    b.addEventListener('click', pick);
    $('gems').append(b);
    const beam = document.createElement('i');
    beam.style.setProperty('--c', css(st.color));
    $('beams').append(beam);
  });
  $('gems').addEventListener('pointerleave', () => onHighlight(-1));
  $('gems').addEventListener('focusout', () => onHighlight(-1));
  selectStone(0);
  alignBeams();
  addEventListener('resize', alignBeams);
  if (!reducedMotion()) {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('.stage', { scale: 1.08, duration: 2.6 }, 0)
      .from('#menu h1', { yPercent: 38, clipPath: 'inset(0 0 100% 0)', duration: 1.5, clearProps: 'all' }, 0.15)
      .from('#menu .lede, #steps', { y: 18, opacity: 0, duration: 1, stagger: 0.1, clearProps: 'all' }, 0.6)
      .from('#gems button', { y: 26, opacity: 0, duration: 0.9, stagger: 0.06, clearProps: 'transform,opacity' }, 0.7);
  }
}

// first screen: which version to run. The one that fits this device leads.
export function chooseDevice() {
  setState('pick');
  const guess = matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop';
  const buttons = [...document.querySelectorAll('#deviceChoices button')];
  buttons.forEach((b) => b.classList.toggle('primary', b.dataset.device === guess));
  return new Promise((resolve) => buttons.forEach((b) => { b.onclick = () => { choseHere = true; resolve(b.dataset.device); }; }));
}

export function startLoading() { setState('loading'); }
export function setLoadText(t) { $('loadText').textContent = t; }

// each sixth of the work lights one stone and introduces its power
export function setProgress(p) {
  $('loadPct').textContent = Math.round(p * 100) + '%';
  $('loading').style.setProperty('--p', p);
  const n = Math.floor(p * stones.length + 1e-6);
  lightStones((i) => i < n);
  if (!userPicked && n > 0) selectStone(n - 1);
}

// the live world is rendering behind the still picture: dissolve into it
export function revealWorld(highlight) {
  onHighlight = highlight;
  setState('ready');
  if (choseHere) $('startBtn').focus({ preventScroll: true });
  const done = () => $('backdrop').classList.add('hidden');
  if (reducedMotion()) { done(); return; }
  gsap.timeline({ defaults: { ease: 'power2.inOut' } })
    .to('#backdrop', { opacity: 0, duration: 1.8, onComplete: done }, 0.3)
    .from('#menuBody > *', { y: 16, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out', clearProps: 'all' }, 0);
}

export function showPaused(owned) {
  setState('paused');
  lightStones((i) => owned[i]);
  $('startBtn').textContent = 'המשך';
  gsap.killTweensOf('#menu');
  gsap.set('#menu', { clearProps: 'opacity,visibility' });
  $('menu').classList.remove('hidden');
}

export function hideMenu(animated) {
  onHighlight(-1);
  const done = () => { $('menu').classList.add('hidden'); gsap.set('#menu', { clearProps: 'opacity' }); };
  if (!animated || reducedMotion()) { done(); return; }
  gsap.to('#menu', { opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: done });
}

// drives the flight from the opening shot to the player
export function flight(onUpdate, onComplete) {
  const s = { k: 0 };
  gsap.to(s, { k: 1, duration: 2.8, ease: 'power3.inOut', onUpdate: () => onUpdate(s.k), onComplete });
}
