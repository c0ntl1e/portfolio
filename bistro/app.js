const MENU = {
  przystawki: [
    ['Tatar z polędwicy', 'marynowane grzybki, żółtko, grzanka', 42],
    ['Chłodnik litewski', 'botwinka, ogórek, jajko', 19, true],
    ['Śledź w trzech odsłonach', 'w oleju, w śmietanie, z jabłkiem', 28],
    ['Sałatka z kozim serem', 'buraki, orzechy, miód gryczany', 31, true]
  ],
  dania: [
    ['Pierogi z kaszanką', 'cebula, jabłko, majeranek', 34],
    ['Sandacz z Narwi', 'puree z pietruszki, masło szałwiowe', 64],
    ['Policzki wołowe', 'kasza pęczak, sos z czerwonego wina', 58],
    ['Kopytka z boczniakami', 'sos śmietanowy, natka', 36, true]
  ],
  desery: [
    ['Tarta z wiśniami', 'kruche ciasto, lody waniliowe', 22, true],
    ['Sernik baskijski', 'sos z czarnej porzeczki', 21, true],
    ['Racuchy z jabłkami', 'cukier puder, cynamon', 18, true]
  ],
  napoje: [
    ['Lemoniada domowa', 'mięta, cytryna, 0,4 l', 14, true],
    ['Kompot z suszu', '0,3 l', 9, true],
    ['Kawa z ekspresu', 'espresso / cappuccino / latte', 10, true],
    ['Piwo regionalne', 'browar z Łomży, 0,5 l', 15, true]
  ]
};

const list = document.getElementById('menu-list');
const pln = (n) => n.toFixed(2).replace('.', ',') + ' zł';

function renderMenu(key) {
  list.innerHTML = '';
  for (const [i, [name, desc, price, veg]] of MENU[key].entries()) {
    const el = document.createElement('div');
    el.className = 'dish';
    el.style.setProperty('--i', i);
    el.innerHTML = `<div><h3></h3><p></p></div><span class="price"></span>`;
    el.querySelector('h3').textContent = name + (veg ? ' 🌱' : '');
    el.querySelector('p').textContent = desc;
    el.querySelector('.price').textContent = pln(price);
    list.appendChild(el);
  }
}

document.querySelectorAll('.tabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', 'false'));
    btn.setAttribute('aria-selected', 'true');
    moveInk(btn);
    renderMenu(btn.dataset.tab);
  });
});
renderMenu('przystawki');

// Sliding pill under the selected menu tab
const ink = document.querySelector('.tab-ink');
function moveInk(btn) {
  ink.style.width = btn.offsetWidth + 'px';
  ink.style.transform = `translateX(${btn.offsetLeft}px)`;
}
const selectedTab = () => document.querySelector('.tabs [aria-selected="true"]');
window.addEventListener('load', () => moveInk(selectedTab()));
window.addEventListener('resize', () => moveInk(selectedTab()));
document.fonts?.ready.then(() => moveInk(selectedTab()));

// ---------- Motion ----------
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Headline: wrap each word so it can rise from a mask, keep the <br>
const h1 = document.querySelector('.hero h1');
let wordIndex = 0;
for (const node of [...h1.childNodes]) {
  if (node.nodeType !== Node.TEXT_NODE) continue;
  const frag = document.createDocumentFragment();
  node.textContent.split(/(\s+)/).forEach((part) => {
    if (!part) return;
    if (/^\s+$/.test(part)) { frag.append(' '); return; }
    const outer = document.createElement('span');
    outer.className = 'word';
    const inner = document.createElement('span');
    inner.textContent = part;
    inner.style.setProperty('--i', wordIndex++);
    outer.append(inner);
    frag.append(outer);
  });
  node.replaceWith(frag);
}
h1.classList.add('split');

// Stagger children inside [data-stagger] containers
document.querySelectorAll('[data-stagger]').forEach((group) => {
  [...group.children].forEach((child, i) => child.style.setProperty('--delay', `${i * 0.12}s`));
});

// Count numbers up from zero
function countUp(el) {
  const target = parseFloat(el.dataset.count);
  const decimals = Number(el.dataset.decimals || 0);
  const fmt = (n) => n.toFixed(decimals).replace('.', ',');
  if (reduceMotion) { el.textContent = fmt(target); return; }
  const start = performance.now();
  const dur = 1600;
  const tick = (now) => {
    const t = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(target * eased);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Reveal blocks when they scroll into view
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('in');
    entry.target.querySelectorAll('[data-count]').forEach(countUp);
    io.unobserve(entry.target);
  }
}, { threshold: 0, rootMargin: '0px 0px -12% 0px' }); // 0, not a ratio: Chrome counts clip-path, so a "wipe" item reports 0% until revealed
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

// Scroll-driven effects: nav state, progress bar, parallax
const nav = document.querySelector('.nav');
const progress = document.querySelector('.progress');
const heroBg = document.querySelector('.hero-bg');
const galleryImgs = [...document.querySelectorAll('.gallery img')];
let ticking = false;

function onScroll() {
  const y = scrollY;
  nav.classList.toggle('scrolled', y > 40);
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  if (!reduceMotion) {
    if (y < innerHeight) heroBg.style.transform = `translateY(${y * 0.3}px)`;
    for (const img of galleryImgs) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const offset = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.style.setProperty('--py', `${(offset * -30).toFixed(1)}px`);
    }
  }
  ticking = false;
}
addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();

// Mobile menu
const burger = document.querySelector('.burger');
const links = document.querySelector('.links');
burger.addEventListener('click', () => {
  const open = links.classList.toggle('open');
  burger.setAttribute('aria-expanded', String(open));
});
links.addEventListener('click', (e) => {
  if (e.target.tagName === 'A') links.classList.remove('open');
});

// Booking form
const form = document.getElementById('booking-form');
const msg = form.querySelector('.form-msg');
const dateInput = form.date;
const timeSelect = form.time;

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
dateInput.min = iso(today);
const max = new Date(today); max.setDate(max.getDate() + 60);
dateInput.max = iso(max);

function fillTimes() {
  const d = dateInput.value ? new Date(dateInput.value) : today;
  const day = d.getDay();
  const close = day === 0 ? 19 : day >= 5 ? 22 : 21; // last booking an hour before closing
  timeSelect.innerHTML = '';
  for (let h = 12; h <= close; h++) {
    for (const m of ['00', '30']) {
      if (h === close && m === '30') continue;
      const opt = document.createElement('option');
      opt.textContent = `${h}:${m}`;
      timeSelect.appendChild(opt);
    }
  }
}
dateInput.addEventListener('change', fillTimes);
fillTimes();

form.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  for (const field of form.querySelectorAll('input[required], select[required]')) {
    const valid = field.checkValidity();
    field.classList.toggle('invalid', !valid);
    if (!valid) ok = false;
  }
  if (!ok) {
    msg.className = 'form-msg err';
    msg.textContent = 'Uzupełnij poprawnie zaznaczone pola.';
    return;
  }
  msg.className = 'form-msg ok';
  msg.textContent = `Dziękujemy, ${form.name.value.split(' ')[0]}! Rezerwacja na ${form.date.value} o ${form.time.value} (${form.guests.value} os.) została przyjęta. (Demo — dane nie są nigdzie wysyłane.)`;
  form.reset();
  fillTimes();
});
