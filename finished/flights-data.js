/* Skyline Air mock flight data. Same file in both builds so results match. */
(function (root) {
  var AIRPORTS = {
    DXB: 'Dubai International', AUH: 'Abu Dhabi', DOH: 'Doha Hamad',
    LHR: 'London Heathrow', LGW: 'London Gatwick', STN: 'London Stansted', LCY: 'London City',
    CDG: 'Paris Charles de Gaulle', ORY: 'Paris Orly', NRT: 'Tokyo Narita', HND: 'Tokyo Haneda',
    JFK: 'New York JFK', EWR: 'Newark', BOM: 'Mumbai', SIN: 'Singapore Changi'
  };
  var CITIES = { LON: ['LHR', 'LGW', 'STN', 'LCY'], PAR: ['CDG', 'ORY'], TYO: ['NRT', 'HND'], NYC: ['JFK', 'EWR'] };
  var CARRIERS = ['Skyline Air', 'Northwind', 'Coral Airways', 'Meridian', 'Atlas Jet', 'Falcon Line'];
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function expand(code) { code = String(code || '').toUpperCase(); return CITIES[code] || (AIRPORTS[code] ? [code] : []); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function search(origin, destination, date) {
    var from = expand(origin), to = expand(destination), out = [];
    if (!from.length || !to.length || !date) return out;
    var r = rng(hash(from.join() + to.join() + date));
    for (var i = 0; i < 36; i++) {
      var dep = 300 + Math.floor(r() * 1140), stops = r() < 0.45 ? 0 : (r() < 0.75 ? 1 : 2);
      var dur = 440 + Math.floor(r() * 90) + stops * (90 + Math.floor(r() * 180));
      var arr = (dep + dur) % 1440;
      out.push({
        id: 'SK' + (100 + i), carrier: CARRIERS[Math.floor(r() * CARRIERS.length)],
        from: from[Math.floor(r() * from.length)], to: to[Math.floor(r() * to.length)],
        depart: pad(Math.floor(dep / 60)) + ':' + pad(dep % 60), departMin: dep,
        arrive: pad(Math.floor(arr / 60)) + ':' + pad(arr % 60), nextDay: dep + dur >= 1440,
        durationMin: dur, stops: stops, price: 139 + Math.floor(r() * 520) - stops * 25
      });
      var f = out[i];
      // Cabin fares per person. price stays the Economy fare.
      f.fares = { economy: f.price, business: Math.round(f.price * 3 + 200), first: Math.round(f.price * 5 + 600) };
      f.seatsLeft = { economy: 4 + Math.floor(r() * 40), business: 1 + Math.floor(r() * 9), first: Math.floor(r() * 5) };
    }
    return out;
  }
  var CABINS = {
    economy: { name: 'Economy', maxPrice: 700, perks: ['1 x 23 kg checked bag', 'Standard seat, 31 in pitch', 'Meal and drinks included'] },
    business: { name: 'Business', maxPrice: 2200, perks: ['2 x 32 kg checked bags', 'Lie-flat seat with aisle access', 'Lounge access and priority boarding'] },
    first: { name: 'First', maxPrice: 4000, perks: ['3 x 32 kg checked bags', 'Private suite with sliding door', 'Chauffeur transfer and fine dining'] }
  };
  root.SkylineData = { AIRPORTS: AIRPORTS, CITIES: CITIES, CABINS: CABINS, search: search, expand: expand };
})(window);
