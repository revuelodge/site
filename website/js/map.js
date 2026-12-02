/* Revue Lodge & Accommodation — Interactive Map */
(function (global) {
  'use strict';

  var mapInstance = null;
  var markers = {};

  function init(containerId, offlineNoticeId) {
    var container = document.getElementById(containerId);
    if (!container || mapInstance || !global.L) return;

    var L = global.L;
    mapInstance = L.map(container, {
      center: [-25.8968, 32.6426],
      zoom: 15,
      scrollWheelZoom: false,
    });

    var tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    tiles.on('tileerror', function () {
      var offlineEl = document.getElementById(offlineNoticeId);
      if (offlineEl) offlineEl.classList.remove('hidden');
    });

    tiles.addTo(mapInstance);

    global.RevueData.LANDMARKS.forEach(function (lm) {
      var icon = lm.isPrimary
        ? L.divIcon({
            className: 'revue-map-pin',
            html:
              '<div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">' +
              '<div style="background:#ffffff;border:2px solid #143B62;border-radius:10px;padding:5px 10px;box-shadow:0 6px 18px rgba(20,59,98,0.28);display:flex;align-items:center;justify-content:center;">' +
              '<img src="' +
              global.RevueData.assetUrl('images/logo-blue.png') +
              '" alt="Revue Lodge" style="height:30px;width:auto;display:block;object-fit:contain;" />' +
              '</div>' +
              '<div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:8px solid #143B62;margin-top:-1px;"></div>' +
              '</div>',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            popupAnchor: [0, -48],
          })
        : L.divIcon({
            className: 'revue-map-pin',
            html:
              '<div style="transform:translate(-50%,-50%);background:#fff;color:#143B62;padding:4px 9px;border-radius:6px;font-family:Arial,sans-serif;font-weight:700;font-size:11px;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,0.18);border:1px solid #cbd5e1;">' +
              lm.name +
              '</div>',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            popupAnchor: [0, -14],
          });

      var marker = L.marker([lm.lat, lm.lng], { icon: icon }).addTo(mapInstance);
      marker.bindPopup(
        lm.isPrimary
          ? '<div style="font-family:Arial,sans-serif;display:flex;align-items:center;gap:8px;">' +
              '<img src="' +
              global.RevueData.assetUrl('images/logo-mark-blue.png') +
              '" alt="" style="height:24px;width:auto;object-fit:contain;" />' +
              '<div><strong style="color:#143B62;font-size:13px;">' +
              lm.name +
              '</strong><br/><span style="font-size:12px;color:#475569;">' +
              lm.distance +
              '</span></div></div>'
          : '<div style="font-family:Arial,sans-serif;"><strong style="color:#143B62;">' +
              lm.name +
              '</strong><br/><span style="font-size:12px;color:#475569;">' +
              lm.distance +
              '</span></div>'
      );
      markers[lm.id] = marker;
    });

    if (markers.lodge) {
      markers.lodge.openPopup();
    }
  }

  function focusLandmark(lm) {
    if (!mapInstance) return;
    mapInstance.flyTo([lm.lat, lm.lng], lm.id === 'costa' ? 14 : 16, { duration: 0.5 });
    if (markers[lm.id]) {
      markers[lm.id].openPopup();
    }
  }

  global.RevueMap = {
    init: init,
    focusLandmark: focusLandmark,
  };
})(window);
