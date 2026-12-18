/* Demo de conversación + calculadora de ROI */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ─── Demo de chat ─── */
  var chat = document.getElementById("demo-chat");
  if (chat) {
    var alertEl = document.getElementById("demo-alert"), status = document.getElementById("demo-status");
    var script = [
      ["in", "Hola, ¿tienen el kit de instalación en existencia?"],
      ["out", "¡Hola! 👋 Sí, tenemos el kit de 3 piezas. ¿Lo necesitas para casa o para obra?"],
      ["in", "Para casa. ¿Cuánto cuesta y hacen envíos?"],
      ["out", "Cuesta $1,290 con envío incluido en Monterrey, llega mañana. ¿Te paso el link de pago?"],
      ["in", "Sí, porfa"],
      ["out", "Listo ✅ Aquí tienes tu link seguro. Avísame si necesitas factura."],
      ["in", "Ya pagué 🙌"]
    ];
    var timers = [], running = false, started = false;
    var wait = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
    var add = function (who, text) {
      var m = document.createElement("div");
      m.className = "bub bub--" + who; m.textContent = text;
      chat.appendChild(m); chat.scrollTop = chat.scrollHeight;
    };
    var typing = function () {
      var t = document.createElement("div");
      t.className = "bub bub--out bub--typing"; t.innerHTML = "<span></span><span></span><span></span>";
      chat.appendChild(t); chat.scrollTop = chat.scrollHeight; return t;
    };
    function play() {
      timers.forEach(clearTimeout); timers = [];
      chat.innerHTML = ""; alertEl.classList.remove("on"); status.textContent = "en línea";
      if (reduce) { script.forEach(function (s) { add(s[0], s[1]); }); alertEl.classList.add("on"); return; }
      var t = 500;
      script.forEach(function (s) {
        if (s[0] === "in") { wait(function () { add("in", s[1]); }, t); t += 1300; }
        else {
          wait(function () { status.textContent = "escribiendo…"; }, t);
          var box; wait(function () { box = typing(); }, t);
          t += 1200;
          wait(function () { if (box) box.remove(); status.textContent = "en línea"; add("out", s[1]); }, t);
          t += 1100;
        }
      });
      wait(function () { alertEl.classList.add("on"); document.dispatchEvent(new CustomEvent("ranking:venta", { detail: { n: 1, amount: 1290 } })); }, t + 300);
    }
    new IntersectionObserver(function (en, o) {
      if (en[0].isIntersecting && !started) { started = true; play(); o.disconnect(); }
    }, { threshold: 0.4 }).observe(chat);
    document.getElementById("demo-replay").addEventListener("click", play);
    document.getElementById("demo-try").addEventListener("click", function () {
      var b = document.querySelector(".chat-toggle");
      if (b) b.click();
    });
  }

  /* ─── Calculadora ─── */
  var sec = document.getElementById("calculadora");
  if (sec) {
    var $ = function (id) { return document.getElementById(id); };
    var money = function (n) { return "$" + Math.round(n).toLocaleString("es-MX"); };
    var shown = 0, target = 0, raf;
    function animate() {
      cancelAnimationFrame(raf);
      (function step() {
        shown += (target - shown) * 0.18;
        if (Math.abs(target - shown) < 1 || reduce) shown = target;
        $("roi-total").textContent = money(shown);
        if (shown !== target) raf = requestAnimationFrame(step);
      })();
    }
    function calc() {
      var leads = +$("roi-leads").value, ticket = +$("roi-ticket").value, lost = +$("roi-lost").value, conv = +$("roi-conv").value;
      $("roi-o1").textContent = leads.toLocaleString("es-MX");
      $("roi-o2").textContent = money(ticket);
      $("roi-o3").textContent = lost + "%";
      $("roi-o4").textContent = conv + "%";
      var sales = leads * (lost / 100) * (conv / 100);
      target = sales * ticket;
      $("roi-year").textContent = "≈ " + Math.round(sales) + " ventas perdidas al mes · " + money(target * 12) + " al año";
      var msg = "Hola, hice la calculadora de Ranking: recibo ~" + leads + " mensajes al mes con ticket de " + money(ticket) +
        " y quiero recuperar ventas perdidas (~" + money(target) + "/mes).";
      $("roi-cta").href = "https://wa.me/" + sec.dataset.wa + "?text=" + encodeURIComponent(msg);
      animate();
    }
    ["roi-leads", "roi-ticket", "roi-lost", "roi-conv"].forEach(function (id) {
      var el = $(id);
      el.addEventListener("input", function () {
        el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min) * 100) + "%");
        calc();
      });
      el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min) * 100) + "%");
    });
    calc();
  }
})();
