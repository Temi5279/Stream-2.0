// Registers WatchStream's service worker and auto-applies updates without manual cache clearing.
(function () {
  if (!("serviceWorker" in navigator)) return;

  var SW_URL = "/sw.js?v=2027.01.03";
  var hadController = !!navigator.serviceWorker.controller;
  var refreshing = false;

  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register(SW_URL, { updateViaCache: "none" })
    .then(function (reg) {
      if (reg && typeof reg.update === "function") {
        reg.update().catch(function () {});
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") {
            reg.update().catch(function () {});
          }
        });
      }
    })
    .catch(function () {});
})();
