/* Animaciones e interacciones: reveal al scroll, contadores, tilt, parallax y alertas en vivo. */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  if (reduce || !("IntersectionObserver" in window)) return;

  document.documentElement.classList.add("fx");

  /* ─── 1. Reveal al hacer scroll (escalonado dentro de cada grupo) ─── */
  var groups = [".como__grid > *", ".casos__grid > *", ".servicios__grid > *", ".prospekto__pillars > *",
    ".alert-table > *", ".faq__list > *", ".caso-card__metrics > *"];
  var singles = [".section__label", ".section__title", ".section__subtitle", ".prospekto__visual",
    ".lola__device", ".lola__note", ".cta-final__card"];

  groups.forEach(function (sel) {
    var parents = [];
    $$(sel).forEach(function (el) {
      var p = el.parentNode, i = parents.indexOf(p);
      if (i < 0) { parents.push(p); i = parents.length - 1; el.__n = 0; p.__n = 0; }
      el.classList.add("reveal");
      el.style.setProperty("--d", (p.__n++ * 90) + "ms");
    });
  });
  singles.forEach(function (sel) {
    $$(sel).forEach(function (el) { if (!el.classList.contains("reveal")) el.classList.add("reveal"); });
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      io.unobserve(e.target);
      setTimeout(function () { e.target.classList.add("reveal-done"); }, 1100);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach(function (el) { io.observe(el); });

  /* ─── 3. Contadores en las métricas ─── */
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      var el = e.target, m = el.textContent.trim().match(/^(\d+)(%?)$/);
      if (!m) return;
      var end = +m[1], suf = m[2], t0 = performance.now(), dur = 1400;
      (function tick(t) {
        var p = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
        el.textContent = v + suf;
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.6 });
  $$(".metric__val").forEach(function (el) {
    if (/^(\d{2,}|[2-9])%?$/.test(el.textContent.trim())) { el.textContent = "0" + (/%/.test(el.textContent) ? "%" : ""); cio.observe(el); }
  });

  /* ─── Barra de progreso de scroll ─── */
  var bar = document.createElement("div");
  bar.className = "scroll-progress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var tick = false;
  function prog() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, window.scrollY / h) : 0) + ")";
    tick = false;
  }
  window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(prog); } }, { passive: true });
  prog();

  /* ─── 5. Tilt 3D + brillo que sigue al cursor ─── */
  if (fine) {
    $$(".caso-card, .servicio-card, .paso, .pillar").forEach(function (card) {
      card.classList.add("tilt");
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * 6).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * 8).toFixed(2) + "deg) translateY(-3px)";
        card.style.setProperty("--mx", (x * 100) + "%");
        card.style.setProperty("--my", (y * 100) + "%");
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });

    /* Botones magnéticos */
    $$(".btn--lg, .cta-final .btn").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + "px";
      });
      b.addEventListener("pointerleave", function () { b.style.translate = ""; });
    });

    /* ─── 2a. Parallax del mockup del hero ─── */
    var hero = document.querySelector(".hero"), mock = document.querySelector(".hero__mockup");
    if (hero && mock) {
      hero.addEventListener("pointermove", function (e) {
        var r = hero.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        mock.style.translate = (x * -18).toFixed(1) + "px " + (y * -12).toFixed(1) + "px";
        mock.style.rotate = (x * 1.2).toFixed(2) + "deg";
      });
      hero.addEventListener("pointerleave", function () { mock.style.translate = ""; mock.style.rotate = ""; });
    }
  }

  /* ─── 2b. Alertas que llegan solas en el hero ─── */
  var body = document.querySelector(".alerts__body");
  if (body) {
    var feed = [
      ["alert--lead", "✨", "Lead nuevo", "Te escribieron por WhatsApp"],
      ["alert--carrito", "🛒", "Carrito abandonado", "30 min sin pagar · tu tienda"],
      ["alert--pregunta", "❓", "Pregunta", "Alguien preguntó en tu anuncio"],
      ["alert--venta", "💰", "Venta", "Pedido pagado · tu tienda en línea"],
      ["alert--lead", "✨", "Lead nuevo", "Te escribieron por Facebook"]
    ], i = 0, visible = true;
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(body);
    setTimeout(function () {
      setInterval(function () {
        if (!visible || document.hidden) return;
        var f = feed[i++ % feed.length], el = document.createElement("div");
        el.className = "alert " + f[0] + " alert--new";
        el.innerHTML = '<span class="alert__icon">' + f[1] + '</span><div><strong>' + f[2] + '</strong><small>' + f[3] + '</small></div><span class="alert__time">ahora</span>';
        body.insertBefore(el, body.firstChild);
        while (body.children.length > 5) body.removeChild(body.lastChild);
      }, 5200);
    }, 4500);
  }
})();
