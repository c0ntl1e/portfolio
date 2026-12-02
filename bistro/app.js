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
  for (const [name, desc, price, veg] of MENU[key]) {
    const el = document.createElement('div');
    el.className = 'dish';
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
    renderMenu(btn.dataset.tab);
  });
});
renderMenu('przystawki');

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
