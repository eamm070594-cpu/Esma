(function () {
  window.V2_SOLO_LECTURA = true;
  function aviso() {
    alert("Modo prueba: no se guardan cambios");
  }
  function wrap() {
    if (typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) return;
    try {
      var fs = firebase.firestore();
      if (fs._v2Wrapped) return;
      fs._v2Wrapped = true;
      var origCol = fs.collection.bind(fs);
      fs.collection = function () {
        var col = origCol.apply(null, arguments);
        var origDoc = col.doc.bind(col);
        col.doc = function () {
          var doc = origDoc.apply(null, arguments);
          ["set", "update", "delete"].forEach(function (m) {
            if (typeof doc[m] === "function") doc[m] = function () { aviso(); return Promise.resolve(); };
          });
          return doc;
        };
        if (typeof col.add === "function") col.add = function () { aviso(); return Promise.resolve({ id: "v2" }); };
        return col;
      };
    } catch (e) {}
  }
  wrap();
  setInterval(wrap, 400);
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.createElement("div");
    b.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:10050;background:#7c2d12;color:#fff;text-align:center;font:800 12px sans-serif;padding:7px;";
    b.textContent = "VERSIÓN 2 — PRUEBA · Modo prueba: no se guardan cambios";
    document.body.prepend(b);
  });
})();
