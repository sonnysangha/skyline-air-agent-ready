/* Skyline Air: search, filters, deals and booking lookup. Uses window.SkylineData from flights-data.js. */
(function () {
  'use strict';

  var D = window.SkylineData;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  // Friendly names that people type in the From / To fields, mapped to codes
  var NAME_TO_CODE = {
    'dubai': 'DXB', 'abu dhabi': 'AUH', 'doha': 'DOH', 'mumbai': 'BOM', 'singapore': 'SIN',
    'london': 'LON', 'paris': 'PAR', 'tokyo': 'TYO', 'new york': 'NYC', 'newyork': 'NYC', 'nyc': 'NYC'
  };

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(n) {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }
  function fmtDate(iso) {
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return WEEK[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtDur(mins) { return Math.floor(mins / 60) + 'h ' + pad(mins % 60) + 'm'; }
  function money(n) { return '$' + n; }

  // Turns typed text ("DXB", "Dubai", "london", "Heathrow") into a code, or null if unknown
  function resolve(text) {
    var t = String(text || '').trim();
    if (!t) return null;
    var up = t.toUpperCase();
    if (D.CITIES[up] || D.AIRPORTS[up]) return up;
    var low = t.toLowerCase().replace(/\s+/g, ' ');
    if (NAME_TO_CODE[low]) return NAME_TO_CODE[low];
    var codes = Object.keys(D.AIRPORTS);
    for (var i = 0; i < codes.length; i++) {
      if (D.AIRPORTS[codes[i]].toLowerCase().indexOf(low) !== -1) return codes[i];
    }
    return null;
  }

  var els = {
    form: $('search-form'),
    from: $('from'),
    to: $('to'),
    depart: $('depart'),
    ret: $('return'),
    returnField: $('return-field'),
    fields: $('fields'),
    pax: $('pax'),
    error: $('form-error'),
    results: $('results'),
    meta: $('result-meta'),
    list: $('flight-list'),
    empty: $('empty'),
    nonstop: $('nonstop'),
    departAfter: $('depart-after'),
    departAfterVal: $('depart-after-val'),
    maxPrice: $('max-price'),
    maxPriceVal: $('max-price-val'),
    sort: $('sort'),
    cabin: $('cabin'),
    returnLeg: $('return-leg'),
    returnMeta: $('return-meta'),
    returnList: $('return-list'),
    returnEmpty: $('return-empty'),
    selectStatus: $('select-status'),
    manage: $('manage-form'),
    ref: $('ref'),
    last: $('last'),
    bookingResult: $('booking-result'),
    notice: $('notice'),
    signin: $('signin')
  };

  var today = isoDate(new Date());
  var current = null; // { list, back, from, to, date, ret, pax }
  var openId = { out: null, back: null }; // which card is expanded in each list

  function setError(msg) { els.error.textContent = msg || ''; }

  function isReturn() {
    return document.querySelector('input[name="trip"]:checked').value === 'return';
  }

  function syncTrip() {
    var r = isReturn();
    els.returnField.hidden = !r;
    els.fields.classList.toggle('is-oneway', !r);
  }

  // Defaults: depart in 14 days, return in 24 days
  els.depart.min = today;
  els.depart.value = addDays(14);
  els.ret.min = els.depart.value;
  els.ret.value = addDays(24);

  els.depart.addEventListener('change', function () {
    if (!els.depart.value) return;
    els.ret.min = els.depart.value;
    if (els.ret.value && els.ret.value < els.depart.value) els.ret.value = els.depart.value;
  });

  Array.prototype.forEach.call(document.querySelectorAll('input[name="trip"]'), function (radio) {
    radio.addEventListener('change', syncTrip);
  });
  syncTrip();

  function fareBox(f, key) {
    var c = D.CABINS[key];
    var box = document.createElement('div');
    box.className = 'fare' + (key === els.cabin.value ? ' current' : '');
    var h = document.createElement('h4');
    h.textContent = c.name;
    var amt = document.createElement('div');
    amt.className = 'amt';
    amt.appendChild(document.createTextNode(money(f.fares[key])));
    var each = document.createElement('small');
    each.textContent = 'per person · ' + money(f.fares[key] * current.pax) + ' total';
    amt.appendChild(each);
    var ul = document.createElement('ul');
    for (var i = 0; i < c.perks.length; i++) {
      var li = document.createElement('li');
      li.textContent = c.perks[i];
      ul.appendChild(li);
    }
    var seats = document.createElement('p');
    var n = f.seatsLeft[key];
    seats.className = 'seats' + (n ? '' : ' none');
    seats.textContent = n ? n + (n === 1 ? ' seat left' : ' seats left') : 'Sold out';
    box.appendChild(h);
    box.appendChild(amt);
    box.appendChild(ul);
    box.appendChild(seats);
    return box;
  }

  function flightCard(f, leg) {
    var li = document.createElement('li');
    var isOpen = openId[leg] === f.id;
    li.className = 'flight' + (isOpen ? ' is-open' : '');

    var left = document.createElement('div');

    var times = document.createElement('div');
    times.className = 'times';
    times.appendChild(document.createTextNode(f.depart + ' – ' + f.arrive));
    if (f.nextDay) {
      var sup = document.createElement('sup');
      sup.textContent = '+1';
      times.appendChild(sup);
    }

    var sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = f.carrier + ' · ' + f.from + ' → ' + f.to + ' · ' + fmtDur(f.durationMin);

    var stops = document.createElement('div');
    stops.className = 'stops' + (f.stops === 0 ? ' nonstop' : '');
    stops.textContent = f.stops === 0 ? 'Nonstop' : f.stops + (f.stops === 1 ? ' stop' : ' stops');

    left.appendChild(times);
    left.appendChild(sub);
    left.appendChild(stops);

    var cabin = els.cabin.value;
    var cost = f.fares[cabin];
    var price = document.createElement('div');
    price.className = 'price';
    price.appendChild(document.createTextNode(money(cost)));
    var small = document.createElement('small');
    small.textContent = D.CABINS[cabin].name + ' · per person · ' + money(cost * current.pax) + ' total';
    price.appendChild(small);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn select';
    btn.textContent = isOpen ? 'Hide fares' : 'Select';
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    btn.setAttribute('aria-label', (isOpen ? 'Hide fares for ' : 'Select ') + f.carrier + ' ' + f.id + ' departing ' + f.depart);
    btn.addEventListener('click', function () {
      if (openId[leg] === f.id) {
        openId[leg] = null;
        els.selectStatus.textContent = '';
      } else {
        openId[leg] = f.id;
        els.selectStatus.textContent = 'Selected ' + f.carrier + ' ' + f.id + ', departing ' + f.depart +
          ' from ' + f.from + ' to ' + f.to + '. See the cabin fares below. This is a demo, so nothing has been booked.';
      }
      render();
    });

    li.appendChild(left);
    li.appendChild(price);
    li.appendChild(btn);
    if (isOpen) {
      var fares = document.createElement('div');
      fares.className = 'fares';
      fares.appendChild(fareBox(f, 'economy'));
      fares.appendChild(fareBox(f, 'business'));
      fares.appendChild(fareBox(f, 'first'));
      li.appendChild(fares);
    }
    return li;
  }

  function filterRows(list, hour, max, cabin) {
    var rows = list.filter(function (f) {
      return (!els.nonstop.checked || f.stops === 0) &&
        f.departMin >= hour * 60 &&
        f.fares[cabin] <= max;
    });

    var key = els.sort.value;
    rows.sort(function (a, b) {
      if (key === 'depart') return a.departMin - b.departMin;
      if (key === 'duration') return a.durationMin - b.durationMin;
      return (a.fares[cabin] - b.fares[cabin]) || (a.departMin - b.departMin);
    });
    return rows;
  }

  function render() {
    if (!current) return;
    var hour = +els.departAfter.value;
    var max = +els.maxPrice.value;
    var cabin = els.cabin.value;
    els.departAfterVal.textContent = pad(hour) + ':00';
    els.maxPriceVal.textContent = money(max);

    var rows = filterRows(current.list, hour, max, cabin);

    els.meta.textContent = rows.length + ' of ' + current.list.length + ' flights · ' +
      current.from + ' to ' + current.to + ' · ' + fmtDate(current.date) + ' · ' +
      current.pax + (current.pax === 1 ? ' passenger' : ' passengers') + ' · ' + D.CABINS[cabin].name;

    els.list.textContent = '';
    rows.forEach(function (f) { els.list.appendChild(flightCard(f, 'out')); });
    els.empty.hidden = rows.length > 0;

    els.returnLeg.hidden = !current.ret;
    if (current.ret) {
      var back = filterRows(current.back, hour, max, cabin);
      els.returnMeta.textContent = back.length + ' of ' + current.back.length + ' flights · ' +
        current.to + ' to ' + current.from + ' · ' + fmtDate(current.ret);
      els.returnList.textContent = '';
      back.forEach(function (f) { els.returnList.appendChild(flightCard(f, 'back')); });
      els.returnEmpty.hidden = back.length > 0;
    }
  }

  els.form.addEventListener('submit', function (e) {
    e.preventDefault();
    setError('');

    var from = resolve(els.from.value);
    var to = resolve(els.to.value);
    var date = els.depart.value;
    var ret = els.ret.value;
    var roundTrip = isReturn();
    var msg = '';

    if (!from) msg = 'We don’t recognise the departure airport. Try DXB or Dubai.';
    else if (!to) msg = 'We don’t recognise that destination. Try London, Paris, Tokyo, New York or an airport code.';
    else if (from === to) msg = 'Choose a destination that is different from where you are flying from.';
    else if (!date) msg = 'Choose a departure date.';
    else if (date < today) msg = 'The departure date can’t be in the past.';
    else if (roundTrip && !ret) msg = 'Choose a return date.';
    else if (roundTrip && ret < date) msg = 'The return date must be on or after the departure date.';

    if (msg) {
      setError(msg);
      return;
    }

    current = {
      list: D.search(from, to, date),
      back: roundTrip ? D.search(to, from, ret) : [],
      from: from,
      to: to,
      date: date,
      ret: roundTrip ? ret : null,
      pax: parseInt(els.pax.value, 10) || 1
    };
    els.selectStatus.textContent = '';
    openId = { out: null, back: null };
    els.results.hidden = false;
    render();
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Changing cabin resets the price slider to that cabin's range
  els.cabin.addEventListener('change', function () {
    var top = D.CABINS[els.cabin.value].maxPrice;
    els.maxPrice.max = top;
    els.maxPrice.value = top;
    render();
  });

  ['nonstop', 'depart-after', 'max-price', 'sort'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('input', render);
    el.addEventListener('change', render);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.deal'), function (btn) {
    btn.addEventListener('click', function () {
      els.to.value = btn.getAttribute('data-city');
      setError('');
      $('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
      els.to.focus({ preventScroll: true });
    });
  });

  els.signin.addEventListener('click', function () {
    els.notice.textContent = 'Sign-in is not part of this demo.';
    els.notice.hidden = false;
  });

  els.manage.addEventListener('submit', function (e) {
    e.preventDefault();
    var ref = els.ref.value.trim().toUpperCase();
    var last = els.last.value.trim();
    var out;

    if (ref === 'SKY123' && last) {
      out = 'Booking SKY123 for ' + last + ': DXB → LHR, 18 Dec, 3 passengers, seats 14A–C.';
    } else if (ref === 'SKY123') {
      out = 'Enter the last name on the booking to see its details.';
    } else {
      out = 'We couldn’t find a booking with that reference and last name. Check the details and try again.';
    }
    els.bookingResult.textContent = out;
  });
})();
