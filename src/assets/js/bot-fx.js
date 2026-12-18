/* Movimiento del bot.
   Escritorio: se inclina hacia el cursor y con el scroll.
   Todos: si el visitante se queda leyendo, el bot se cambia de lugar (máx. 2 cambios por visita):
     1) lee "Lola"        → izquierda, a 1/3 de la altura (desde abajo)
     2) lee otra sección  → derecha, arriba (a 2/8 desde el borde superior)   [solo escritorio]
   En celular solo hace el paso 1 y se queda abajo. Al abrir el chat vuelve a su lugar original. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var desktop = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").matches;

  function init() {
    var widget = document.getElementById("chat-widget");
    var bot = widget && widget.querySelector(".chat-toggle");
    var win = widget && widget.querySelector(".chat-window");
    if (!bot) return false;
    var isOpen = function () { return win && !win.hidden; };
    var opened = false, hovering = false;

    widget.style.transition = "translate .35s ease-out, right 1.1s cubic-bezier(.5,0,.2,1), bottom 1.1s cubic-bezier(.5,0,.2,1)";

    /* ─── Inclinación (solo escritorio) ─── */
    if (desktop) {
      document.addEventListener("pointermove", function (e) {
        if (isOpen()) { widget.style.translate = ""; return; }
        var r = bot.getBoundingClientRect();
        var vx = e.clientX - (r.left + r.width / 2), vy = e.clientY - (r.top + r.height / 2);
        var d = Math.hypot(vx, vy) || 1, k = Math.min(d / 500, 1) * 10;
        widget.style.translate = ((vx / d) * k).toFixed(1) + "px " + ((vy / d) * k).toFixed(1) + "px";
      }, { passive: true });
      bot.addEventListener("pointerenter", function () { hovering = true; });
      bot.addEventListener("pointerleave", function () { hovering = false; });

      var lastY = window.scrollY, tilt = 0, ticking = false;
      var decay = function () {
        tilt *= 0.86;
        if (Math.abs(tilt) < 0.2) tilt = 0;
        if (!bot.classList.contains("bot-act")) bot.style.rotate = tilt ? tilt.toFixed(1) + "deg" : "";
        if (tilt) requestAnimationFrame(decay); else ticking = false;
      };
      window.addEventListener("scroll", function () {
        var dy = window.scrollY - lastY; lastY = window.scrollY;
        tilt = Math.max(-14, Math.min(14, tilt + dy * 0.15));
        if (!ticking) { ticking = true; requestAnimationFrame(decay); }
      }, { passive: true });
    }

    /* ─── Posiciones ─── */
    var cs = getComputedStyle(widget);
    var spot = 0; // 0 original · 1 izquierda 1/3 · 2 derecha arriba
    function place() {
      var baseR = parseFloat(cs.right) || 24, w = bot.offsetWidth, h = bot.offsetHeight;
      var leftRight = (window.innerWidth - baseR - w) + "px";
      widget.classList.toggle("bot-left", spot === 1);
      widget.classList.toggle("bot-top", spot === 2);
      if (spot === 1) {
        widget.style.right = leftRight;
        widget.style.bottom = desktop ? Math.round(window.innerHeight / 3 - h / 2) + "px" : "";
      } else if (spot === 2) {
        widget.style.right = "";
        widget.style.bottom = Math.round(window.innerHeight * 0.75 - h / 2) + "px";
      } else { widget.style.right = ""; widget.style.bottom = ""; }
    }
    function go(n, quiet) {
      spot = n; place();
      if (quiet) return;
      bot.style.rotate = "";
      bot.classList.add("bot-act", "bot-hop");
      bot.addEventListener("animationend", function done(e) {
        if (e.target !== bot) return;
        bot.classList.remove("bot-act", "bot-hop");
        bot.removeEventListener("animationend", done);
      });
    }
    window.addEventListener("resize", place);

    /* Al abrir el chat (por el botón, el globito o un enlace) vuelve a su lugar */
    function home() { opened = true; widget.style.translate = ""; if (spot) go(0, true); }
    bot.addEventListener("click", home);
    if (win && "MutationObserver" in window) {
      new MutationObserver(function () { if (isOpen()) home(); }).observe(win, { attributes: true, attributeFilter: ["hidden", "class"] });
    }

    /* ─── Detectar que se quedó leyendo (≥ 2 s con la sección a la vista) ─── */
    if ("IntersectionObserver" in window) {
      var timers = {};
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var id = e.target.id || "hero";
          clearTimeout(timers[id]);
          if (!e.isIntersecting) return;
          timers[id] = setTimeout(function () { dwell(id); }, 2000);
        });
      }, { threshold: 0.55 });
      ["como", "prospekto", "demo", "lola", "casos", "servicios", "calculadora", "faq"].forEach(function (id) {
        var el = document.getElementById(id); if (el) io.observe(el);
      });
    }
    function dwell(id) {
      if (document.hidden || isOpen() || opened || hovering) return;
      if (spot === 0 && id === "lola") go(1);
      else if (spot === 1 && id !== "lola" && desktop) go(2);
    }
    return true;
  }

  var tries = 0;
  (function wait() { if (!init() && tries++ < 20) setTimeout(wait, 300); })();
})();
