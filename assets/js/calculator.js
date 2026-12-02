/* Калькулятор доп. выручки от динамических цен.
   Логика перенесена из прототипа prototype_-calculator_landingpage без изменений формул. */
(function () {
  'use strict';

  var DEFAULT_PRODUCTS = [
    { name: 'Лагер',     price: 110, qty: 250 },
    { name: 'Пилснер',   price: 140, qty: 140 },
    { name: 'Пшеничное', price: 125, qty: 210 }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  var fmt1 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var fmtInt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

  var mode = 'revenue';

  function money(v) { return fmt.format(Math.round(v * 100) / 100) + ' ₽'; }
  function parse(input) {
    var raw = String(input.value).replace(/[\s ]/g, '').replace(',', '.');
    if (raw === '') return NaN;
    return Number(raw);
  }
  function check(input, min) {
    var v = parse(input);
    var ok = isFinite(v) && v >= min;
    input.classList.toggle('invalid', !ok);
    return ok ? v : NaN;
  }
  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  // ---- Товары (режим «По товарам») ----
  var prodRows = $('prodRows');
  function addProduct(p) {
    p = p || { name: '', price: '', qty: '' };
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td><input type="text" class="p-name" placeholder="Название" aria-label="Товар"></td>' +
      '<td class="c-price"><input type="text" inputmode="decimal" class="num p-price" aria-label="Цена, ₽ за литр"></td>' +
      '<td class="c-qty"><input type="text" inputmode="decimal" class="num p-qty" aria-label="Литров за смену"></td>' +
      '<td><button type="button" class="del" aria-label="Удалить товар" title="Удалить">×</button></td>';
    tr.querySelector('.p-name').value = p.name;
    tr.querySelector('.p-price').value = p.price;
    tr.querySelector('.p-qty').value = p.qty;
    tr.querySelector('.del').addEventListener('click', function () { tr.remove(); syncDel(); recalc(); });
    prodRows.appendChild(tr);
    syncDel();
    return tr;
  }
  function syncDel() {
    var rows = prodRows.querySelectorAll('tr');
    rows.forEach(function (r) { r.querySelector('.del').disabled = rows.length <= 1; });
  }

  // ---- Выручка за смену и средняя цена литра (если известна) ----
  function readRevenue() {
    if (mode === 'revenue') {
      return { revenue: check($('revenue'), 0), avgPrice: NaN };
    }
    var sum = 0, liters = 0, ok = true;
    prodRows.querySelectorAll('tr').forEach(function (tr) {
      var price = check(tr.querySelector('.p-price'), 0);
      var qty = check(tr.querySelector('.p-qty'), 0);
      if (isFinite(price) && isFinite(qty)) { sum += price * qty; liters += qty; } else { ok = false; }
    });
    $('prodRevenue').textContent = ok ? money(sum) : '—';
    return { revenue: ok ? sum : NaN, avgPrice: ok && liters > 0 ? sum / liters : NaN };
  }

  function setPct(v, from) {
    if (from !== 'input') $('pct').value = fmt.format(v);
    if (from !== 'range') $('pctRange').value = Math.min(20, Math.max(1, v));
    document.querySelectorAll('#pctChips .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(Number(c.dataset.pct) === v));
    });
  }
  function syncShiftChips(v) {
    document.querySelectorAll('#shiftChips .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(Number(c.dataset.shifts) === v));
    });
  }

  function dash() {
    ['rBase', 'rDyn', 'rExtra', 'rPct', 'rNetMonth', 'rNetYear'].forEach(function (id) { $(id).textContent = '—'; });
    $('netTitle').textContent = 'Вся сеть';
  }

  // ---- Расчёт: при любом изменении ----
  function recalc() {
    var r = readRevenue();
    var pct = check($('pct'), 0);
    var points = check($('points'), 1);
    var shifts = check($('shifts'), 0);
    syncShiftChips(shifts);

    var avg = r.avgPrice;
    $('pctRub').textContent = isFinite(avg) && isFinite(pct)
      ? '≈ +' + money(avg * pct / 100) + ' к цене литра'
      : '';

    window.orbitaCalc = null;
    if (!isFinite(r.revenue) || !isFinite(pct)) { dash(); return; }

    var base = r.revenue;
    var extra = base * pct / 100;
    $('rBase').textContent = money(base);
    $('rDyn').textContent = money(base + extra);
    $('rExtra').textContent = (extra > 0 ? '+' : '') + money(extra);
    $('rPct').textContent = (pct > 0 ? '+' : '') + fmt1.format(pct) + '%';

    if (!isFinite(points) || !isFinite(shifts)) {
      ['rNetMonth', 'rNetYear'].forEach(function (id) { $(id).textContent = '—'; });
      $('netTitle').textContent = 'Вся сеть';
      return;
    }
    var month = extra * points * shifts;
    $('rNetMonth').textContent = money(month);
    $('rNetYear').textContent = money(month * 12);
    window.orbitaCalc = { revenue: base, pct: pct, points: points, shifts: shifts, extraShift: extra, month: month, year: month * 12,
      yearText: money(month * 12), monthText: money(month) };
    document.dispatchEvent(new CustomEvent('orbita:calc', { detail: window.orbitaCalc }));
    $('netTitle').textContent = 'Вся сеть · ' +
      fmtInt.format(points) + ' ' + plural(points, 'точка', 'точки', 'точек') + ' · ' +
      fmtInt.format(shifts) + ' ' + plural(shifts, 'смена', 'смены', 'смен') + ' в месяц';
  }

  // ---- События ----
  document.querySelectorAll('.calc-layout .seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.mode;
      document.querySelectorAll('.calc-layout .seg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      document.querySelectorAll('.calc-layout .mode-panel').forEach(function (p) { p.hidden = p.dataset.panel !== mode; });
      recalc();
    });
  });

  $('pctChips').addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    setPct(Number(c.dataset.pct)); recalc();
  });
  $('pctRange').addEventListener('input', function () { setPct(Number(this.value), 'range'); recalc(); });
  $('pct').addEventListener('input', function () {
    var v = parse(this); if (isFinite(v)) setPct(v, 'input'); recalc();
  });

  document.querySelectorAll('.calc-layout [data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var inp = $(b.dataset.step);
      var v = parse(inp); if (!isFinite(v)) v = 0;
      var min = b.dataset.step === 'points' ? 1 : 0;
      inp.value = Math.max(min, Math.round(v) + Number(b.dataset.delta));
      recalc();
    });
  });
  $('shiftChips').addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    $('shifts').value = c.dataset.shifts; recalc();
  });

  $('addProd').addEventListener('click', function () { addProduct().querySelector('.p-name').focus(); recalc(); });

  // Любой ввод в поля — сразу пересчёт; выручку красиво форматируем при выходе из поля
  document.querySelector('.calc-layout').addEventListener('input', function (e) {
    if (e.target.matches('#revenue, #points, #shifts, .p-price, .p-qty')) recalc();
  });
  $('revenue').addEventListener('blur', function () {
    var v = parse(this); if (isFinite(v)) this.value = fmtInt.format(v);
  });

  DEFAULT_PRODUCTS.forEach(addProduct);
  setPct(5);
  recalc();
})();
