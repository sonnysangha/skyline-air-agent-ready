/* Third-party style vendor bundle: tracking, A/B tests and polyfills, loaded synchronously in <head>. */
(function () {
  var start = Date.now();
  var junk = [];
  while (Date.now() - start < 900) { junk.push(Math.random().toString(36)); if (junk.length > 5000) junk = []; }
  window.__vendorReady = true;
  fetch('api/config.json').then(function (r) { if (!r.ok) throw new Error('Config failed to load: ' + r.status); return r.json(); })
    .catch(function (e) { console.error(e); });
})();
