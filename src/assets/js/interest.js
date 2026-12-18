/* Interés del visitante — vive solo en el navegador (sessionStorage).
   No guarda nada que identifique a la persona. Solo se envía al asistente cuando el visitante escribe en el chat.
   Respeta "No rastrear" (DNT) y Global Privacy Control. */
(function () {
  var KEY = "rk_interest_v1";
  var SECTIONS = ["como", "prospekto", "lola", "casos", "servicios", "faq"];

  var optedOut = navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;

  var state = { sections: {}, clicks: [], faqs: [], pages: [] };
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && typeof saved === "object") state = Object.assign(state, saved);
  } catch (e) {}

  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function addOnce(list, v) { if (list.indexOf(v) === -1 && list.length < 20) list.push(v); }

  if (!optedOut) {
    // Página vista (solo tipo de página, nunca la URL completa)
    var path = location.pathname;
    addOnce(state.pages, path.indexOf("/blog") === 0 ? "blog" : path.indexOf("/privacidad") === 0 ? "privacidad" : "home");

    // Tiempo en cada sección: cuenta 1 s por cada sección visible mientras la pestaña está activa
    var visible = {};
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      }, { threshold: 0.4 });
      SECTIONS.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) io.observe(el);
      });
    }
    setInterval(function () {
      if (document.hidden) return;
      SECTIONS.forEach(function (id) {
        if (visible[id]) state.sections[id] = Math.min((state.sections[id] || 0) + 1, 600);
      });
    }, 1000);
    setInterval(save, 5000);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);

    // Clics en botones marcados con data-interest
    document.addEventListener("click", function (e) {
      var el = e.target.closest && e.target.closest("[data-interest]");
      if (el) { addOnce(state.clicks, el.getAttribute("data-interest")); save(); }
    });

    // Preguntas frecuentes abiertas
    document.addEventListener("toggle", function (e) {
      var el = e.target;
      if (el && el.open && el.getAttribute && el.getAttribute("data-interest")) {
        addOnce(state.faqs, el.getAttribute("data-interest"));
        save();
      }
    }, true);
  }

  window.RankingInterest = {
    // Lo que se manda al servidor (ahí se valida contra una lista fija)
    summary: function () {
      if (optedOut) return null;
      return { sections: state.sections, clicks: state.clicks, faqs: state.faqs, pages: state.pages };
    },
    // Sección que más le interesó (mínimo 8 s), para personalizar el saludo
    topSection: function () {
      if (optedOut) return null;
      var best = null, max = 7;
      ["prospekto", "lola", "servicios", "casos"].forEach(function (id) {
        if ((state.sections[id] || 0) > max) { best = id; max = state.sections[id]; }
      });
      return best;
    },
  };
})();
