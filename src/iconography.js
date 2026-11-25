// Loads the Lucide icon set from this app's own origin (copied into /assets/icons by angular.json).
// The "without API" build of Iconify never calls iconify.design or anywhere else, and nothing comes from GitHub,
// so a strict Content-Security-Policy holds (script-src 'self', connect-src 'self' plus the API).
// This runs in the background: the app paints straight away and icons fill in once the set has arrived.
(function () {
  if (typeof Iconify === 'undefined' || typeof fetch === 'undefined') return;

  fetch('/assets/icons/icons.json')
    .then(function (response) { return response.json(); })
    .then(function (iconSet) {
      Iconify.addCollection(iconSet);
      Iconify.scan(); // icons rendered before the set arrived
    })
    .catch(function () { /* icons stay blank; buttons keep their text or aria-labels */ });
})();
