/**
 * aircraft_views.js
 * Aircraft image view references for MRO Component Explorer
 *
 * Each entry provides:
 *   img — path to the PNG view (relative to index.html)
 *   vb  — SVG viewBox string for overlay coordinate mapping
 *   imgScale / imgOffsetY / morph / morphR — optional rendering params
 */
(function () {
  "use strict";

  window.AIRCRAFT_SVG = {
    a320: {
      side:  { img: 'img/a320_side.png',  vb: '0 0 1232 868' },
      top:   { img: 'img/a320_top.png',   vb: '0 0 1232 868', imgScale: 0.9 },
      front: { img: 'img/a320_front.png', vb: '0 0 1232 868' }
    },
    b737: {
      side:  { img: 'img/b737_side.png',  vb: '0 0 1344 784' },
      top:   { img: 'img/b737_top.png',   vb: '0 0 1344 784' },
      front: { img: 'img/b737_front.png', vb: '0 0 1344 784', imgOffsetY: -40, morph: 'erode', morphR: 2.5 }
    }
  };

})();
