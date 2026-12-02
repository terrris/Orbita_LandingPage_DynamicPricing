/* Orbita — лендинг динамических цен. Только frontend, без зависимостей. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Мобильное меню ---------- */
  var burger = $('burger'), nav = $('nav');
  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') {
      nav.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
    }
  });

  /* ---------- Демо на первом экране: экран меню + спрос по часам ---------- */
  var HERO_PCT = 5;
  var MENU = [
    { name: 'Капучино', size: '0,3 л', price: 250 },
    { name: 'Латте', size: '0,4 л', price: 290 },
    { name: 'Раф ванильный', size: '0,3 л', price: 320 },
    { name: 'Круассан', size: '1 шт', price: 180 }
  ];
  // Условный спрос по часам 7:00–22:00 (0–100) и пиковые часы
  var DEMAND = { 7: 45, 8: 92, 9: 88, 10: 55, 11: 40, 12: 62, 13: 90, 14: 70, 15: 32, 16: 30, 17: 48, 18: 84, 19: 95, 20: 72, 21: 40, 22: 22 };
  var PEAK = { 8: 1, 9: 1, 13: 1, 18: 1, 19: 1 };
  var HOURS = Object.keys(DEMAND).map(Number);

  var boardMenu = $('boardMenu'), bars = $('dayBars');
  var priceEls = [];
  MENU.forEach(function (m) {
    var li = document.createElement('li');
    li.innerHTML = '<span class="bm-name">' + m.name + '<small>' + m.size + '</small></span>' +
      '<span class="bm-price"><s></s><b></b></span>';
    boardMenu.appendChild(li);
    priceEls.push({ li: li, old: li.querySelector('s'), now: li.querySelector('b'), base: m.price });
  });
  HOURS.forEach(function (h) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'bar' + (PEAK[h] ? ' peak' : '');
    b.style.setProperty('--h', DEMAND[h] + '%');
    b.dataset.hour = h;
    b.setAttribute('aria-label', h + ':00' + (PEAK[h] ? ', пик' : ''));
    b.innerHTML = '<i></i><span>' + h + '</span>';
    bars.appendChild(b);
  });
  $('heroPct').textContent = HERO_PCT;

  function roundTo5(v) { return Math.round(v / 5) * 5; }

  var hourIdx = 0, curPeak = null;
  function showHour(h) {
    var peak = !!PEAK[h];
    $('boardClock').textContent = (h < 10 ? '0' : '') + h + ':00';
    bars.querySelectorAll('.bar').forEach(function (b) { b.classList.toggle('active', Number(b.dataset.hour) === h); });
    if (peak === curPeak) return;
    curPeak = peak;
    $('board').classList.toggle('is-peak', peak);
    $('boardMode').textContent = peak ? 'Час пик · +' + HERO_PCT + '%' : 'Обычные цены';
    priceEls.forEach(function (p, i) {
      var val = peak ? roundTo5(p.base * (1 + HERO_PCT / 100)) : p.base;
      setTimeout(function () {
        p.li.classList.remove('flip'); void p.li.offsetWidth; p.li.classList.add('flip');
        p.now.textContent = val + ' ₽';
        p.old.textContent = peak ? p.base + ' ₽' : '';
      }, reduceMotion ? 0 : i * 90);
    });
  }

  var timer = null;
  function tick() { hourIdx = (hourIdx + 1) % HOURS.length; showHour(HOURS[hourIdx]); }
  function play(on) {
    clearInterval(timer); timer = null;
    if (on) timer = setInterval(tick, 1300);
    var btn = $('dayPlay');
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '❚❚ пауза' : '▶ запустить';
  }
  bars.addEventListener('click', function (e) {
    var b = e.target.closest('.bar'); if (!b) return;
    play(false);
    hourIdx = HOURS.indexOf(Number(b.dataset.hour));
    showHour(HOURS[hourIdx]);
  });
  $('dayPlay').addEventListener('click', function () { play(!timer); });
  showHour(HOURS[0]);
  play(!reduceMotion);
  // Не крутим анимацию, когда демо не видно
  if ('IntersectionObserver' in window) {
    var wasPlaying = true;
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) { wasPlaying = !!timer; play(false); }
        else if (wasPlaying && !reduceMotion) play(true);
      });
    }).observe($('board'));
  }

  /* ---------- Сценарии по сегментам ---------- */
  var SCEN = {
    coffee: {
      img: 'assets/img/coffee-board.jpg', alt: 'Меню кофейни на цифровом экране',
      title: 'Кофейни: утро и обед',
      rules: [['Пн–Пт 8:00–10:00', 'Кофе с собой', '+5%'], ['Пн–Пт 13:00–14:00', 'Кофе + десерт', '+3%'], ['Ежедневно 15:00–17:00', '«Кофе и выпечка»', '−20%']],
      note: 'Утренний кофе покупают по пути — гость не будет искать другую кофейню ради 10–15 ₽. Днём скидка на выпечку разгружает очередь и продаёт остатки.'
    },
    fast: {
      img: 'assets/img/sc-lunch.jpg', alt: 'Экран «Время обеда» в кафе',
      title: 'Фастфуд: бизнес-ланч и вечер',
      rules: [['Пн–Пт 12:00–15:00', 'Основное меню', '+5%'], ['Пт–Сб 19:00–22:00', 'Комбо и напитки', '+7%'], ['Пн–Чт 16:00–18:00', 'Блюдо дня', '−15%']],
      note: 'Комбо и большие порции выделяются на экране именно в пик — растёт и цена, и количество позиций в чеке.'
    },
    beer: {
      img: 'assets/img/install-wide.jpg', alt: 'Меню разливных напитков на экранах',
      title: 'Разливные напитки: пятница, суббота, праздники',
      rules: [['Пт–Сб 18:00–23:00', 'Разливное', '+5%'], ['Праздники и матчи', 'Весь ассортимент', '+8%'], ['Вт–Ср весь день', 'Снеки к пиву', '−10%']],
      note: 'Тот самый сценарий из калькулятора: 8 пиковых смен в месяц дают основную долю выручки — и основной потенциал наценки.'
    },
    retail: {
      img: 'assets/img/install-foodcourt.jpg', alt: 'Экраны с ценами в продуктовом магазине',
      title: 'Магазины у дома: вечерний пик',
      rules: [['Пн–Пт 18:00–21:00', 'Готовая еда, напитки', '+4%'], ['Ежедневно с 20:00', 'Короткий срок годности', '−30%'], ['Снег / дождь', 'Сезонные товары', '+5%']],
      note: 'Цена на экране и на кассе меняется одновременно — без переклейки ценников и ошибок персонала.'
    }
  };
  var scenPanel = $('scenPanel');
  function renderScen(key) {
    var s = SCEN[key];
    var rows = s.rules.map(function (r) {
      var up = r[2].charAt(0) === '+';
      return '<li><span class="sr-when">' + r[0] + '</span><span class="sr-what">' + r[1] + '</span><span class="sr-pct ' + (up ? 'up' : 'down') + '">' + r[2] + '</span></li>';
    }).join('');
    scenPanel.innerHTML =
      '<img src="' + s.img + '" alt="' + s.alt + '">' +
      '<div class="scen-body"><h3>' + s.title + '</h3><ul class="scen-rules">' + rows + '</ul><p>' + s.note + '</p>' +
      '<a href="#calc" class="link-arrow">Посчитать для своей сети →</a></div>';
  }
  document.querySelectorAll('.scen-tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.scen-tabs button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      renderScen(b.dataset.scen);
    });
  });
  renderScen('coffee');

  /* ---------- Связка калькулятор → форма ---------- */
  function pointsBucket(n) { return n <= 5 ? '1–5' : n <= 20 ? '6–20' : n <= 100 ? '21–100' : 'Более 100'; }
  function syncLead() {
    var c = window.orbitaCalc;
    if (!c) { $('leadCalc').hidden = true; $('fCalc').value = ''; return; }
    $('leadCalc').hidden = false;
    $('leadCalcValue').textContent = '+' + c.yearText + ' в год';
    $('fCalc').value = JSON.stringify(c);
  }
  document.addEventListener('orbita:calc', syncLead);
  $('calcCta').addEventListener('click', function () {
    var c = window.orbitaCalc;
    if (c) $('fPoints').value = pointsBucket(c.points);
    syncLead();
  });
  syncLead();

  /* ---------- Форма заявки (без backend) ---------- */
  var form = $('leadForm'), msg = $('formMsg');
  var phone = $('fPhone');
  phone.addEventListener('input', function () {
    var d = phone.value.replace(/\D/g, '');
    if (!d) { phone.value = ''; return; }
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    var out = '+7';
    if (d.length > 1) out += ' (' + d.slice(1, 4);
    if (d.length >= 4) out += ')';
    if (d.length > 4) out += ' ' + d.slice(4, 7);
    if (d.length > 7) out += '-' + d.slice(7, 9);
    if (d.length > 9) out += '-' + d.slice(9, 11);
    phone.value = out;
  });

  function invalid(el, bad) { el.classList.toggle('invalid', bad); el.setAttribute('aria-invalid', String(bad)); return bad; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = false;
    bad = invalid($('fName'), $('fName').value.trim().length < 2) || bad;
    bad = invalid(phone, phone.value.replace(/\D/g, '').length !== 11) || bad;
    var em = $('fEmail').value.trim();
    bad = invalid($('fEmail'), em !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) || bad;
    bad = invalid($('fConsent'), !$('fConsent').checked) || bad;
    if (bad) {
      msg.className = 'form-msg err';
      msg.textContent = 'Проверьте имя, телефон и согласие на обработку данных.';
      var first = form.querySelector('.invalid'); if (first) first.focus();
      return;
    }
    var data = Object.fromEntries(new FormData(form).entries());
    // Backend не подключён: здесь место для отправки заявки (CRM, почта, Telegram-бот и т.п.).
    // Например: fetch('/api/lead', { method: 'POST', body: JSON.stringify(data) })
    console.info('[Orbita] Заявка (демо, не отправлена):', data);
    form.classList.add('sent');
    msg.className = 'form-msg ok';
    msg.textContent = 'Спасибо! Заявка принята — мы свяжемся с вами в течение рабочего дня.';
    form.querySelector('button[type=submit]').disabled = true;
  });
  form.addEventListener('input', function (e) { if (e.target.classList.contains('invalid')) invalid(e.target, false); });

  $('year').textContent = new Date().getFullYear();
})();
