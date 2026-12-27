/**
 * ESMA v2 — solo lectura.
 * Lee Firebase igual que la app actual. Toda escritura a Firebase,
 * Google Sheets e imgbb queda en no-op con aviso visible.
 */
(function () {
  "use strict";
  window.V2_SOLO_LECTURA = true;

  var AVISO = "Modo prueba: no se guardan cambios";
  var _avisoTimer = 0;

  function aviso() {
    try {
      if (typeof _showSaveToast === "function") _showSaveToast(AVISO, "warning");
      else {
        var t = document.getElementById("_v2Aviso");
        if (!t) {
          t = document.createElement("div");
          t.id = "_v2Aviso";
          t.style.cssText = "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:10060;background:#d97706;color:#fff;padding:10px 16px;border-radius:12px;font:700 13px Barlow,system-ui,sans-serif;";
          document.body.appendChild(t);
        }
        t.textContent = AVISO;
        t.style.display = "";
        clearTimeout(_avisoTimer);
        _avisoTimer = setTimeout(function () { t.style.display = "none"; }, 2800);
      }
    } catch (e) {}
    console.warn("[ESMA v2]", AVISO);
  }
  window._v2AvisoNoGuardar = aviso;

  function noopWrite() {
    aviso();
    return Promise.resolve();
  }

  function wrapRefProto(ref) {
    if (!ref) return;
    var proto = Object.getPrototypeOf(ref);
    if (!proto || proto._v2Wrapped) return;
    proto._v2Wrapped = true;
    ["set", "update", "remove", "setWithPriority", "setPriority", "transaction"].forEach(function (m) {
      if (typeof proto[m] !== "function") return;
      proto[m] = function () { return noopWrite(); };
    });
    if (typeof proto.push === "function") {
      proto.push = function () {
        aviso();
        var fake = { key: "v2-readonly", set: noopWrite, update: noopWrite, remove: noopWrite };
        return fake;
      };
    }
  }

  function wrapFsDoc(doc) {
    if (!doc || doc._v2Wrapped) return doc;
    doc._v2Wrapped = true;
    ["set", "update", "delete"].forEach(function (m) {
      if (typeof doc[m] === "function") doc[m] = function () { return noopWrite(); };
    });
    if (doc.collection) {
      var origCol = doc.collection.bind(doc);
      doc.collection = function () { return wrapFsCol(origCol.apply(null, arguments)); };
    }
    return doc;
  }

  function wrapFsCol(col) {
    if (!col || col._v2Wrapped) return col;
    col._v2Wrapped = true;
    if (typeof col.add === "function") col.add = function () { aviso(); return Promise.resolve({ id: "v2-readonly" }); };
    if (typeof col.doc === "function") {
      var origDoc = col.doc.bind(col);
      col.doc = function () { return wrapFsDoc(origDoc.apply(null, arguments)); };
    }
    return col;
  }

  function wrapFirestore(fs) {
    if (!fs || fs._v2Wrapped) return fs;
    fs._v2Wrapped = true;
    var origCol = fs.collection.bind(fs);
    fs.collection = function () { return wrapFsCol(origCol.apply(null, arguments)); };
    if (typeof fs.batch === "function") {
      var origBatch = fs.batch.bind(fs);
      fs.batch = function () {
        var b = origBatch();
        ["set", "update", "delete"].forEach(function (m) {
          if (typeof b[m] === "function") b[m] = function () { return b; };
        });
        b.commit = function () { return noopWrite(); };
        return b;
      };
    }
    if (typeof fs.doc === "function") {
      var origDoc = fs.doc.bind(fs);
      fs.doc = function () { return wrapFsDoc(origDoc.apply(null, arguments)); };
    }
    return fs;
  }

  function installFirebaseGuards() {
    if (typeof firebase === "undefined") return;
    try {
      if (firebase.apps && firebase.apps.length) {
        wrapRefProto(firebase.database().ref());
        wrapFirestore(firebase.firestore());
      }
    } catch (e) {}
    if (!firebase._v2InitWrapped && typeof firebase.initializeApp === "function") {
      firebase._v2InitWrapped = true;
      var origInit = firebase.initializeApp.bind(firebase);
      firebase.initializeApp = function () {
        var app = origInit.apply(null, arguments);
        try {
          wrapRefProto(firebase.database().ref());
          wrapFirestore(firebase.firestore());
        } catch (e) {}
        return app;
      };
    }
  }

  installFirebaseGuards();
  var tries = 0;
  var iv = setInterval(function () {
    installFirebaseGuards();
    if (++tries > 40) clearInterval(iv);
  }, 250);

  var origFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (/api\.imgbb\.com/i.test(url) || /script\.google\.com/i.test(url) || /sheets\.googleapis\.com/i.test(url)) {
      aviso();
      return Promise.resolve(new Response(JSON.stringify({ success: false, error: { message: AVISO } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }));
    }
    if (method !== "GET" && method !== "HEAD" && /firebaseio\.com|firestore\.googleapis\.com/i.test(url)) {
      aviso();
      return Promise.resolve(new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }));
    }
    return origFetch.apply(this, arguments);
  };

  function patchNamedFns() {
    if (typeof save === "function" && !save._v2) {
      var _save = save;
      window.save = function () {
        aviso();
        try {
          if (db && db.projects) db.projects.forEach(function (p) {
            if (p.photos && p.photos.length && typeof savePhotos === "function") savePhotos(p.id, p.photos);
          });
        } catch (e) {}
      };
      window.save._v2 = true;
      window.save._orig = _save;
    }
    ["_fbPush", "gsPush", "saveProject", "deleteProject", "saveQuote", "deleteQuote", "saveFlujoStage", "_syncVentaAutorizada", "_apGuardar"].forEach(function (name) {
      try {
        var fn = window[name];
        if (typeof fn === "function" && !fn._v2) {
          window[name] = function () { aviso(); return Promise.resolve(); };
          window[name]._v2 = true;
        }
      } catch (e) {}
    });
    if (typeof uploadToImgbb === "function" && !uploadToImgbb._v2) {
      window.uploadToImgbb = function () { aviso(); return Promise.reject(new Error(AVISO)); };
      window.uploadToImgbb._v2 = true;
    }
    if (typeof gsPullOnBoot === "function" && !gsPullOnBoot._v2) {
      var _pull = gsPullOnBoot;
      window.gsPullOnBoot = async function () {
        await _initFirebase();
        installFirebaseGuards();
        if (!_fbReady) {
          syncStatusUpdate("⚠ Firebase no disponible", "orange");
          return;
        }
        syncStatusUpdate("Conectando...", "orange");
        try {
          var snap = await _fbDb.ref(FB_PATH).once("value");
          var data = snap.val();
          if (data && data.projects) {
            applyRemoteData(data);
            syncStatusUpdate("↓ Sincronizado (solo lectura)", "green");
          } else {
            syncStatusUpdate("Sin datos en la nube", "orange");
          }
          _startRealtimeListener();
        } catch (e) {
          console.error("Firebase pull error:", e);
          syncStatusUpdate("⚠ Sin conexión", "orange");
        }
      };
      window.gsPullOnBoot._v2 = true;
      window.gsPullOnBoot._orig = _pull;
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(patchNamedFns, 0); });
  else setTimeout(patchNamedFns, 0);
  window.addEventListener("load", function () { patchNamedFns(); installFirebaseGuards(); });
})();
