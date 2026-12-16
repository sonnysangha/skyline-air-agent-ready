// Skyline Air (modern build). No frameworks, no dependencies.
const { AIRPORTS, CABINS, search } = window.SkylineData;
const $ = (id) => document.getElementById(id);

// Store only checklist ticks. Keep the native controls usable if storage is blocked.
const checklist = $('checklist').querySelector('form');
for (const item of checklist.querySelectorAll('input[type="checkbox"]')) {
  const key = `skyline.checklist.${item.name}`;
  try {
    item.checked = localStorage.getItem(key) === '1';
  } catch {
    continue;
  }

  const save = (checked) => {
    try {
      if (checked) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch {
      // Storage may be disabled or full.
    }
  };
  item.addEventListener('change', () => save(item.checked));
  checklist.addEventListener('reset', () => save(false));
}

const state = {
  outbound: [], inbound: [], query: null,
  filters: { nonstopOnly: false, departAfter: 0, cabin: 'economy', maxPrice: CABINS.economy.maxPrice, sort: 'price' },
  selected: { outbound: null, inbound: null }, // flight id whose card is expanded, per leg
};
const fare = (x, cabin = state.filters.cabin) => x.fares[cabin];

// Airport suggestions
$('airports').append(
  ...Object.entries(AIRPORTS).map(([code, name]) => new Option(name, code)),
  ...['LON', 'PAR', 'TYO', 'NYC'].map((c) => new Option(`${c} (all airports)`, c)),
);

// Default dates: two weeks out, return ten days later
const iso = (d) => d.toISOString().slice(0, 10);
const today = new Date();
$('depart').min = $('return').min = iso(today);
$('depart').value = iso(new Date(today.getTime() + 14 * 864e5));
$('return').value = iso(new Date(today.getTime() + 24 * 864e5));

const fmtDuration = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function filterAndSort(flights) {
  const f = state.filters;
  const list = flights.filter((x) => (!f.nonstopOnly || x.stops === 0) && x.departMin >= f.departAfter * 60 && fare(x) <= f.maxPrice);
  const key = { price: (x) => fare(x), depart: (x) => x.departMin, duration: (x) => x.durationMin }[f.sort];
  return list.toSorted((a, b) => key(a) - key(b));
}
const visibleFlights = () => ({ outbound: filterAndSort(state.outbound), inbound: filterAndSort(state.inbound) });

function fareDetails(x, leg) {
  const pax = state.query?.passengers ?? 1;
  const tiers = Object.entries(CABINS).map(([key, c]) => {
    const seats = x.seatsLeft[key];
    return `<li class="fare${key === state.filters.cabin ? ' is-active' : ''}">
      <h4>${c.name}</h4>
      <div class="amt">${currency.format(x.fares[key])}<small>per person · ${currency.format(x.fares[key] * pax)} total</small></div>
      <ul>${c.perks.map((p) => `<li>${p}</li>`).join('')}</ul>
      <p class="seats${seats ? '' : ' sold-out'}">${seats ? `${seats} seat${seats > 1 ? 's' : ''} left` : 'Sold out'}</p>
    </li>`;
  });
  return `<ul class="fares" id="fares-${leg}-${x.id}" aria-label="Fares for flight ${x.id}">${tiers.join('')}</ul>`;
}

function renderList(listEl, list, leg) {
  const pax = state.query?.passengers ?? 1;
  const cabin = CABINS[state.filters.cabin].name;
  const items = list.map((x) => {
    const open = state.selected[leg] === x.id;
    const li = document.createElement('li');
    li.className = `flight${open ? ' is-selected' : ''}`;
    li.dataset.id = x.id;
    li.innerHTML = `<div><div class="times">${x.depart} – ${x.arrive}${x.nextDay ? '<sup>+1</sup>' : ''}</div>
      <div class="sub">${x.carrier} · ${x.id} · ${x.from} → ${x.to} · ${fmtDuration(x.durationMin)}</div>
      <div class="stops ${x.stops ? '' : 'nonstop'}">${x.stops ? `${x.stops} stop${x.stops > 1 ? 's' : ''}` : 'Nonstop'}</div></div>
      <div class="price">${currency.format(fare(x))}<small>${cabin} · per person · ${currency.format(fare(x) * pax)} total</small></div>
      <button class="btn select" type="button" aria-expanded="${open}" aria-controls="fares-${leg}-${x.id}">${open ? 'Hide fares' : 'Select'}</button>
      ${open ? fareDetails(x, leg) : ''}`;
    li.querySelector('button').setAttribute('aria-label', `${open ? 'Hide fares for' : 'Select'} ${x.carrier} ${x.id} ${x.depart} flight, ${cabin} ${currency.format(fare(x))}`);
    return li;
  });
  listEl.replaceChildren(...items);
  if (!items.length) listEl.innerHTML = '<li class="empty">No flights match these filters.</li>';
}

function render() {
  const { outbound, inbound } = visibleFlights();
  const q = state.query;
  $('result-meta').textContent = `${outbound.length} of ${state.outbound.length} flights · ${q.origin} to ${q.destination} · ${longDate.format(new Date(q.departDate))}`;
  renderList($('flight-list'), outbound, 'outbound');
  $('return-leg').hidden = !q.returnDate;
  if (q.returnDate) {
    $('return-meta').textContent = `${inbound.length} of ${state.inbound.length} flights · ${q.destination} to ${q.origin} · ${longDate.format(new Date(q.returnDate))}`;
    renderList($('return-list'), inbound, 'inbound');
  }
  return { outbound, inbound };
}

function runSearch({ origin, destination, departDate, returnDate = null, passengers = 1 }) {
  if (returnDate && returnDate < departDate) throw new Error('returnDate must be on or after departDate.');
  state.query = { origin: origin.toUpperCase(), destination: destination.toUpperCase(), departDate, returnDate, passengers: Number(passengers) };
  state.outbound = search(origin, destination, departDate);
  state.inbound = returnDate ? search(destination, origin, returnDate) : [];
  state.selected = { outbound: null, inbound: null };
  $('results').hidden = false;
  return render();
}

function applyFilters(next) {
  const f = state.filters;
  if (next.cabin !== undefined && !CABINS[next.cabin]) throw new Error(`Unknown cabin "${next.cabin}". Use economy, business or first.`);
  if (next.sort !== undefined && !['price', 'depart', 'duration'].includes(next.sort)) throw new Error(`Unknown sort "${next.sort}". Use price, depart or duration.`);
  const cabinChanged = next.cabin !== undefined && next.cabin !== f.cabin;
  for (const k of ['nonstopOnly', 'departAfter', 'cabin', 'maxPrice', 'sort']) if (next[k] !== undefined && next[k] !== null) f[k] = next[k];
  const cap = CABINS[f.cabin].maxPrice;
  // A new cabin starts with its full price range unless a max price was given too.
  if (cabinChanged && next.maxPrice == null) f.maxPrice = cap;
  f.nonstopOnly = Boolean(f.nonstopOnly);
  f.departAfter = Math.min(23, Math.max(0, Math.round(Number(f.departAfter) || 0)));
  f.maxPrice = Math.min(cap, Math.max(100, Math.round(Number(f.maxPrice) || cap)));
  $('nonstop').checked = f.nonstopOnly;
  $('depart-after').value = f.departAfter;
  $('cabin').value = f.cabin;
  $('max-price').max = cap;
  $('max-price').value = f.maxPrice;
  $('sort').value = f.sort;
  $('depart-after-out').value = `${String(f.departAfter).padStart(2, '0')}:00`;
  $('max-price-out').value = currency.format(f.maxPrice);
  return state.query ? render() : { outbound: [], inbound: [] };
}

// Expands one flight's card to show its cabin fares. Pass null to close the card on that leg.
function selectFlight(flightId, leg = 'outbound') {
  if (!state.query) throw new Error('No search yet. Call search_flights first.');
  if (leg === 'return') leg = 'inbound';
  if (!['outbound', 'inbound'].includes(leg)) throw new Error('leg must be "outbound" or "return".');
  if (leg === 'inbound' && !state.query.returnDate) throw new Error('This is a one-way search, so there is no return leg.');
  const id = flightId == null ? null : String(flightId).toUpperCase();
  const flight = id && visibleFlights()[leg].find((x) => x.id === id);
  if (id && !flight) throw new Error(`Flight ${id} is not in the current ${leg === 'inbound' ? 'return' : 'outbound'} results. Check the filters or call list_flights.`);
  state.selected[leg] = id;
  render();
  if (flight) {
    const card = $(leg === 'inbound' ? 'return-list' : 'flight-list').querySelector(`[data-id="${id}"]`);
    card?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }
  return flight;
}

for (const [listId, leg] of [['flight-list', 'outbound'], ['return-list', 'inbound']]) {
  $(listId).addEventListener('click', (e) => {
    const card = e.target.closest('button.select')?.closest('.flight');
    if (!card) return;
    selectFlight(state.selected[leg] === card.dataset.id ? null : card.dataset.id, leg);
    card.isConnected || $(listId).querySelector(`[data-id="${card.dataset.id}"] button.select`)?.focus();
  });
}

$('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(e.target);
  const isReturn = d.get('trip') === 'return';
  runSearch({ origin: d.get('origin'), destination: d.get('destination'), departDate: d.get('depart'), returnDate: isReturn ? d.get('return') || null : null, passengers: d.get('passengers') });
  $('results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

document.querySelectorAll('input[name=trip]').forEach((r) => r.addEventListener('change', () => {
  const oneWay = document.querySelector('input[name=trip]:checked').value === 'oneway';
  $('return').disabled = oneWay;
}));

$('filters').addEventListener('input', (e) => applyFilters({
  nonstopOnly: $('nonstop').checked,
  departAfter: $('depart-after').valueAsNumber,
  cabin: $('cabin').value,
  maxPrice: e.target.id === 'cabin' ? null : $('max-price').valueAsNumber,
  sort: $('sort').value,
}));

// Manage booking. Also a declarative WebMCP tool (see toolname on the form).
function findBooking(ref, lastName) {
  return ref.toUpperCase() === 'SKY123'
    ? `Booking ${ref.toUpperCase()} for ${lastName}: DXB → LHR, 18 Dec, 3 passengers, seats 14A–C.`
    : `No booking found for ${ref.toUpperCase()} / ${lastName}. Check the reference and try again.`;
}
$('booking-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(e.target);
  const message = findBooking(String(d.get('ref')), String(d.get('lastName')));
  $('booking-result').textContent = message;
  if (e.agentInvoked) e.respondWith(Promise.resolve(message));
});

// WebMCP imperative tools. Feature-detected, so other browsers are unaffected.
const brief = (list) => list.slice(0, 10).map((x) =>
  ({ id: x.id, carrier: x.carrier, from: x.from, to: x.to, depart: x.depart, arrive: x.arrive, stops: x.stops, cabin: state.filters.cabin, pricePerPerson: fare(x), duration: fmtDuration(x.durationMin) }));
// Tool errors come back as text the agent can read, instead of a failed invocation.
const safe = (fn) => async (input = {}) => {
  try { return await fn(input ?? {}); } catch (err) { return `Error: ${err.message}`; }
};
const summarize = ({ outbound, inbound }) => JSON.stringify(state.query?.returnDate
  ? { outbound: brief(outbound), return: brief(inbound) }
  : { outbound: brief(outbound) });
const isEmpty = ({ outbound, inbound }) => !outbound.length && (!state.query?.returnDate || !inbound.length);

if (!('modelContext' in document)) {
  console.warn('WebMCP not available: enable chrome://flags/#enable-webmcp-testing and relaunch Chrome.');
} else {
  const mc = document.modelContext;
  await mc.registerTool({
    name: 'search_flights',
    description: 'Search Skyline Air flights and show them on the page. For a return trip, pass both departDate (outbound) and returnDate (the flight back). For one way, leave returnDate out. Accepts airport codes (DXB, LHR) or city codes (LON, PAR, TYO, NYC). Returns up to 10 outbound and 10 return flights, cheapest first, priced in the cabin set by set_filters (Economy by default).',
    inputSchema: {
      type: 'object',
      properties: {
        origin: { type: 'string', description: 'Where the trip starts: airport or city code, e.g. DXB' },
        destination: { type: 'string', description: 'Where the trip goes: airport or city code, e.g. LON' },
        departDate: { type: 'string', format: 'date', description: 'Outbound flight date, YYYY-MM-DD' },
        returnDate: { type: 'string', format: 'date', description: 'Return flight date, YYYY-MM-DD. Only for return trips. Must be on or after departDate.' },
        passengers: { type: 'integer', minimum: 1, maximum: 6, default: 1 },
      },
      required: ['origin', 'destination', 'departDate'],
    },
    annotations: { readOnlyHint: true },
    execute: safe(async (input) => {
      const returnDate = input.returnDate || null;
      if (returnDate && returnDate < input.departDate) return 'returnDate must be on or after departDate. Nothing was changed.';
      $('origin').value = input.origin;
      $('destination').value = input.destination;
      $('depart').value = input.departDate;
      document.querySelector(`input[name=trip][value=${returnDate ? 'return' : 'oneway'}]`).checked = true;
      $('return').disabled = !returnDate;
      if (returnDate) $('return').value = returnDate;
      $('passengers').value = String(input.passengers ?? 1);
      const result = runSearch({ ...input, returnDate });
      return isEmpty(result) ? 'No flights found for that route and date.' : summarize(result);
    }),
  });
  await mc.registerTool({
    name: 'set_filters',
    description: 'Filter and sort the current flight results (applies to both the outbound and return lists). Call search_flights first. Only the fields you pass change. Prices and maxPrice use the chosen cabin; switching cabin without a maxPrice resets maxPrice to that cabin\'s top fare (Economy $700, Business $2200, First $4000). Returns the matching flights.',
    inputSchema: {
      type: 'object',
      properties: {
        nonstopOnly: { type: 'boolean' },
        departAfter: { type: 'integer', minimum: 0, maximum: 23, description: 'Earliest departure hour, 0-23' },
        cabin: { type: 'string', enum: ['economy', 'business', 'first'], description: 'Cabin class used for prices and the price filter' },
        maxPrice: { type: 'integer', minimum: 100, maximum: 4000, description: 'Maximum price per person in USD, in the chosen cabin' },
        sort: { type: 'string', enum: ['price', 'depart', 'duration'] },
      },
    },
    annotations: { readOnlyHint: true },
    execute: safe(async (input) => {
      if (!state.query) return 'No search yet. Call search_flights first.';
      const result = applyFilters(input);
      return isEmpty(result) ? 'No flights match these filters.' : summarize(result);
    }),
  });
  await mc.registerTool({
    name: 'select_flight',
    description: 'Select a flight from the current results. This expands its card on the page to show the Economy, Business and First fares, with what each includes and seats left. Use a flight id from search_flights or list_flights, e.g. SK104. Nothing is booked.',
    inputSchema: {
      type: 'object',
      properties: {
        flightId: { type: 'string', description: 'Flight id, e.g. SK104' },
        leg: { type: 'string', enum: ['outbound', 'return'], default: 'outbound', description: 'Which list the flight is in' },
      },
      required: ['flightId'],
    },
    annotations: { readOnlyHint: true },
    execute: safe(async ({ flightId, leg = 'outbound' }) => {
      const x = selectFlight(flightId, leg);
      const pax = state.query.passengers;
      return JSON.stringify({
        selected: { id: x.id, leg, carrier: x.carrier, from: x.from, to: x.to, depart: x.depart, arrive: x.arrive, stops: x.stops, duration: fmtDuration(x.durationMin) },
        fares: Object.fromEntries(Object.entries(CABINS).map(([key, c]) => [key, {
          name: c.name, pricePerPerson: x.fares[key], total: x.fares[key] * pax, seatsLeft: x.seatsLeft[key], includes: c.perks,
        }])),
        note: 'Demo only. Nothing has been booked.',
      });
    }),
  });
  await mc.registerTool({
    name: 'list_flights',
    description: 'List the flights currently shown on the page, with the active filters and any selected flights.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    execute: safe(async () => JSON.stringify({
      query: state.query, filters: state.filters,
      selected: { outbound: state.selected.outbound, return: state.selected.inbound },
      ...JSON.parse(summarize(visibleFlights())),
    })),
  });
  console.info('WebMCP tools registered:', (await mc.getTools()).map((t) => t.name).join(', '));
}
