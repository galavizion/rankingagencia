(function () {
  const CONFIG = window.BOT_CONFIG || {};
  const NAME   = (CONFIG.name || "Asesor Ranking").trim();
  const GREETING  = CONFIG.greeting || "Hola, ¿en qué te puedo ayudar?";
  const VOICE_ON  = CONFIG.voiceEnabled !== false;
  const REDUCED   = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Personalidad ──────────────────────────────────────────────────────────
  // Antes de que el visitante interactúe: frases ingeniosas.
  // En cuanto interactúa (abre el chat, escribe o da clic en algo): bromas.
  const LINES = {
    hero: {
      wit:  ["Tus clientes te escriben a las 2 am. Tú duermes. Yo no.", "Pssst. Aquí abajo. ¿Vendes por mensajes?"],
      joke: ["Soy el único empleado que no pide aumento. Ni café.", "Prometo no robarte la silla de la oficina."],
    },
    como: {
      wit:  ["Encontrar, contestar, avisar. Tres verbos y cero drama."],
      joke: ["Tres pasos. Más fácil que armar un mueble de IKEA."],
    },
    prospekto: {
      wit:  ["Ese es Prospekto: trabaja de noche y no cobra extras."],
      joke: ["Prospekto contesta más rápido de lo que tú encuentras el celular."],
    },
    lola: {
      wit:  ["Ella es Lola. Sí, tiene cara. No, no juzga tus ventas."],
      joke: ["Lola y yo somos compañeros. Ella mira, yo hablo. Trabajo en equipo."],
    },
    casos: {
      wit:  ["Estos no son cuentos: son clientes de Monterrey con resultados."],
      joke: ["Cero fotos de stock sonriendo con una laptop. Lo juro."],
    },
    servicios: {
      wit:  ["¿Ya sabes por cuál empezar? Yo te ayudo a escoger."],
      joke: ["Escoge con calma. Yo no me voy a ninguna parte (literal)."],
    },
    faq: {
      wit:  ["¿Una duda? Tengo respuestas y paciencia infinita."],
      joke: ["Si tu duda no está aquí, pregúntamela. Me emociono."],
    },
    blog: {
      wit:  ["Si algo del artículo te dejó dudas, aquí estoy."],
      joke: ["Leer es de valientes. Preguntar, de gente lista."],
    },
  };
  const CLICK_REACTIONS = ["¡Buena elección!", "Ese clic me gustó.", "Vas bien. Sigue así."];
  const CHIPS = [
    "Quiero que me encuentren en Google",
    "Quiero atender mis mensajes",
    "¿Qué hace Lola?",
  ];

  const GREETING_BY_INTEREST = {
    lola:      "Veo que te llamó la atención Lola. ¿Ya vendes en línea o te escriben mucho por mensajes?",
    prospekto: "Veo que estuviste viendo Prospekto. ¿Por qué canal te escriben más tus clientes?",
    servicios: "¿Buscas que te encuentren más, una web nueva o que alguien conteste tus mensajes?",
    casos:     "Viste algunos de nuestros casos. ¿Tu negocio vende productos o servicios?",
  };
  function pickGreeting() {
    const top = window.RankingInterest && window.RankingInterest.topSection();
    return (top && GREETING_BY_INTEREST[top]) || GREETING;
  }

  // ── HTML ──────────────────────────────────────────────────────────────────
  const FACE = `<span class="bot-face"><span class="bot-eyes"><span class="bot-eye"></span><span class="bot-eye"></span></span><span class="bot-mouth"></span></span>`;

  const widget = document.createElement("div");
  widget.id = "chat-widget";
  widget.innerHTML = `
    <div class="chat-teaser" role="status" aria-live="polite" hidden>
      <span class="chat-teaser__text"></span>
      <button class="chat-teaser__x" aria-label="Callar al asistente">✕</button>
    </div>
    <button class="chat-toggle" aria-label="Hablar con ${NAME}" title="Hablar con ${NAME}">
      ${FACE}
      <span class="chat-toggle__dot" hidden></span>
    </button>
    <div class="chat-window" role="dialog" aria-label="Chat con ${NAME}" hidden>
      <div class="chat-header">
        <span class="chat-header__avatar">${FACE}</span>
        <div class="chat-header__info">
          <strong>${NAME}</strong>
          <span class="chat-status">En línea · atento</span>
        </div>
        <button class="chat-close" aria-label="Cerrar chat">✕</button>
      </div>
      <div class="chat-messages" id="chat-messages"></div>
      <div class="chat-chips"></div>
      <div class="chat-input-row">
        ${VOICE_ON ? `<button class="chat-mic" aria-label="Hablar por voz" title="Modo voz">🎤</button>` : ""}
        <input class="chat-input" type="text" placeholder="Escribe tu mensaje..." autocomplete="off" />
        <button class="chat-send" aria-label="Enviar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
        </button>
      </div>
      <p class="chat-privacy">Usamos lo que ves en este sitio para ayudarte mejor. <a href="/privacidad/">Privacidad</a></p>
    </div>
  `;
  document.body.appendChild(widget);

  // ── Referencias ───────────────────────────────────────────────────────────
  const toggleBtn  = widget.querySelector(".chat-toggle");
  const dotEl      = widget.querySelector(".chat-toggle__dot");
  const teaserEl   = widget.querySelector(".chat-teaser");
  const teaserText = widget.querySelector(".chat-teaser__text");
  const teaserX    = widget.querySelector(".chat-teaser__x");
  const closeBtn   = widget.querySelector(".chat-close");
  const chatWindow = widget.querySelector(".chat-window");
  const messagesEl = widget.querySelector("#chat-messages");
  const chipsEl    = widget.querySelector(".chat-chips");
  const inputEl    = widget.querySelector(".chat-input");
  const sendBtn    = widget.querySelector(".chat-send");
  const micBtn     = widget.querySelector(".chat-mic");

  let history      = [];
  let isOpen       = false;
  let isLoading    = false;
  let recognition  = null;
  let micActive    = false;
  let greetingDone = false;
  let touched      = false; // ¿ya interactuó el visitante? → pasa de ingenio a bromas

  // ── Vida: ánimo, ojos y parpadeo ──────────────────────────────────────────
  let moodTimer = null;
  function mood(name, ms) {
    ["wow", "happy", "wink"].forEach((m) => toggleBtn.classList.remove("bot--" + m));
    clearTimeout(moodTimer);
    if (!name) return;
    toggleBtn.classList.add("bot--" + name);
    moodTimer = setTimeout(() => toggleBtn.classList.remove("bot--" + name), ms || 1600);
  }

  // Los ojos siguen el cursor; si no hay movimiento, mira a los lados solo
  let lastMove = 0;
  function look(dx, dy) {
    toggleBtn.style.setProperty("--ex", dx.toFixed(1) + "px");
    toggleBtn.style.setProperty("--ey", dy.toFixed(1) + "px");
  }
  if (!REDUCED) {
    let raf = 0;
    document.addEventListener("pointermove", (e) => {
      lastMove = Date.now();
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r  = toggleBtn.getBoundingClientRect();
        const vx = e.clientX - (r.left + r.width / 2);
        const vy = e.clientY - (r.top + r.height / 2);
        const d  = Math.hypot(vx, vy) || 1;
        const k  = Math.min(d / 160, 1) * 3.5;
        look((vx / d) * k, (vy / d) * k);
      });
    }, { passive: true });

    setInterval(() => {
      if (isOpen || Date.now() - lastMove < 4000) return;
      look((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 4);
    }, 2600);
  }

  toggleBtn.addEventListener("pointerenter", () => mood("wow", 1200));

  // ── Globito ───────────────────────────────────────────────────────────────
  let teaserTimer = null;
  let teasersShown = 0;
  let lastTeaser = 0;
  let silenced = false;
  const used = new Set();

  function hideTeaser() {
    teaserEl.classList.remove("chat-teaser--show");
    setTimeout(() => { if (!teaserEl.classList.contains("chat-teaser--show")) teaserEl.hidden = true; }, 260);
  }

  function say(text, moodName) {
    if (silenced || isOpen || !text) return;
    teaserText.textContent = text;
    teaserEl.hidden = false;
    requestAnimationFrame(() => teaserEl.classList.add("chat-teaser--show"));
    dotEl.hidden = false;
    mood(moodName || (touched ? "wink" : "happy"), 1400);
    teasersShown++;
    lastTeaser = Date.now();
    clearTimeout(teaserTimer);
    teaserTimer = setTimeout(hideTeaser, 7000);
  }

  function sayForSection(key) {
    const set = LINES[key];
    if (!set || teasersShown >= 7 || Date.now() - lastTeaser < 14000) return;
    const pool = (touched ? set.joke : set.wit).filter((l) => !used.has(l));
    if (!pool.length) return;
    const line = pool[Math.floor(Math.random() * pool.length)];
    used.add(line);
    say(line);
    document.dispatchEvent(new CustomEvent("bot:comment", { detail: { key } }));
  }

  teaserEl.addEventListener("click", (e) => {
    if (e.target === teaserX) return;
    openChat(true);
  });
  teaserX.addEventListener("click", () => { silenced = true; hideTeaser(); dotEl.hidden = true; });

  // Observa la sección que el visitante tiene delante y comenta (tras 1.5 s para no ser pesado)
  (function watchSections() {
    const path = location.pathname;
    if (path.indexOf("/privacidad") === 0) return;
    if (path.indexOf("/blog") === 0) { setTimeout(() => sayForSection("blog"), 6000); return; }

    const targets = [["hero", document.querySelector(".hero")]]
      .concat(["como", "prospekto", "lola", "casos", "servicios", "faq"].map((id) => [id, document.getElementById(id)]))
      .filter((t) => t[1]);
    if (!("IntersectionObserver" in window)) return;

    let pending = null;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const key = targets.find((t) => t[1] === e.target)[0];
        clearTimeout(pending);
        pending = setTimeout(() => sayForSection(key), key === "hero" ? 3500 : 1500);
      });
    }, { threshold: 0.55 });
    targets.forEach((t) => io.observe(t[1]));
  })();

  // Reacciona cuando el visitante da clic en botones importantes de la página
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-interest]");
    if (!el || isOpen) return;
    touched = true;
    mood("happy", 1500);
    if (!silenced && Date.now() - lastTeaser > 6000) {
      say(CLICK_REACTIONS[Math.floor(Math.random() * CLICK_REACTIONS.length)], "happy");
    }
  });

  // El juguete "Hazme una venta": el bot celebra (ignora el límite de globitos)
  const VENTA_LINES = [
    "¡Venta! Y yo sin comisión.",
    "Otra más. Esto se está poniendo bueno.",
    "Ya perdí la cuenta. Qué problema tan bonito.",
    "¡Cha-ching! Lola lo vio y está feliz.",
    "Así de fácil te enteras. Sin refrescar nada.",
    "Si fuera real, ya estarías brindando."
  ];
  document.addEventListener("ranking:venta", (e) => {
    touched = true;
    mood("wow", 900);
    setTimeout(() => {
      if (silenced || isOpen) { mood("happy", 1500); return; }
      const n = (e.detail && e.detail.n) || 1;
      say(VENTA_LINES[Math.min(n - 1, VENTA_LINES.length - 1) % VENTA_LINES.length], "happy");
    }, 450);
  });

  // ── Abrir / cerrar ────────────────────────────────────────────────────────
  function renderChips() {
    chipsEl.innerHTML = "";
    CHIPS.forEach((txt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chat-chip";
      b.textContent = txt;
      b.addEventListener("click", () => sendMessage(txt));
      chipsEl.appendChild(b);
    });
  }

  function openChat(autoSpeak) {
    isOpen = true;
    touched = true;
    clearTimeout(teaserTimer);
    hideTeaser();
    dotEl.hidden = true;
    chatWindow.hidden = false;
    chatWindow.classList.add("chat-window--open");
    toggleBtn.classList.add("bot--open");
    mood("happy", 1200);
    inputEl.focus();

    if (history.length === 0) {
      const speakNow = VOICE_ON && autoSpeak && !greetingDone;
      greetingDone = true;
      const hello = pickGreeting();
      history.push({ role: "assistant", content: hello });
      addMessageTyped("bot", hello, speakNow);
      renderChips();
    }
  }

  function closeChat() {
    isOpen = false;
    chatWindow.classList.remove("chat-window--open");
    toggleBtn.classList.remove("bot--open");
    setTimeout(() => { chatWindow.hidden = true; }, 280);
  }

  toggleBtn.addEventListener("click", () => isOpen ? closeChat() : openChat(true));
  closeBtn.addEventListener("click", closeChat);

  // ── Mensajes ──────────────────────────────────────────────────────────────
  function addMessage(role, text) {
    const div = document.createElement("div");
    div.className = `chat-msg chat-msg--${role}`;
    div.innerHTML = `<div class="chat-bubble">${escapeHtml(text)}</div>`;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  // Typewriter: escribe letra por letra mientras habla en voz alta
  function addMessageTyped(role, text, withVoice) {
    const div    = document.createElement("div");
    div.className = `chat-msg chat-msg--${role}`;
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    div.appendChild(bubble);
    messagesEl.appendChild(div);

    if (VOICE_ON && withVoice) speak(text);

    const escaped = escapeHtml(text);
    let i = 0;
    const speed = 28;

    (function type() {
      if (i <= escaped.length) {
        bubble.innerHTML = escaped.slice(0, i) +
          (i < escaped.length ? '<span class="cursor">|</span>' : "");
        messagesEl.scrollTop = messagesEl.scrollHeight;
        i++;
        setTimeout(type, speed);
      }
    })();

    return div;
  }

  function addTyping() {
    const div = document.createElement("div");
    div.className = "chat-msg chat-msg--bot chat-msg--typing";
    div.innerHTML = `<div class="chat-bubble"><span></span><span></span><span></span></div>`;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");
  }

  // ── Enviar mensaje ────────────────────────────────────────────────────────
  async function sendMessage(text) {
    if (!text.trim() || isLoading) return;
    isLoading = true;
    chipsEl.innerHTML = "";

    addMessage("user", text);
    history.push({ role: "user", content: text });
    inputEl.value = "";

    const typing = addTyping();
    mood("wow", 900);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          interest: window.RankingInterest ? window.RankingInterest.summary() : null,
        }),
      });

      const data = await res.json();
      typing.remove();

      const reply = data.reply || "Lo siento, no pude procesar tu mensaje.";
      history.push({ role: "assistant", content: reply });
      addMessageTyped("bot", reply, VOICE_ON && micActive);
      mood("happy", 1200);
    } catch {
      typing.remove();
      addMessage("bot", "Hubo un error de conexión. Intenta de nuevo.");
    }

    isLoading = false;
  }

  sendBtn.addEventListener("click", () => sendMessage(inputEl.value));
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputEl.value);
    }
  });

  // ── Voz: Speech-to-Text ───────────────────────────────────────────────────
  if (VOICE_ON && micBtn) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = "es-MX";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        inputEl.value = transcript;
        sendMessage(transcript);
      };

      recognition.onend = () => {
        micActive = false;
        micBtn.classList.remove("chat-mic--active");
      };

      recognition.onerror = () => {
        micActive = false;
        micBtn.classList.remove("chat-mic--active");
      };

      micBtn.addEventListener("click", () => {
        if (micActive) {
          recognition.stop();
        } else {
          micActive = true;
          micBtn.classList.add("chat-mic--active");
          recognition.start();
        }
      });
    } else {
      micBtn.title = "Tu navegador no soporta voz. Usa Chrome.";
      micBtn.style.opacity = "0.4";
      micBtn.disabled = true;
    }
  }

  // ── Voz: Text-to-Speech ───────────────────────────────────────────────────
  function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    function doSpeak() {
      const utt  = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();

      // Prioridad: español latino (México primero), voces "naturales/online" antes que las básicas.
      // Nunca España salvo que no haya otra.
      const LATAM = /^es[-_](mx|us|419|ar|co|cl|pe|ve|uy|ec|gt|cu|bo|do|hn|ni|pa|pr|py|sv|cr)/i;
      const es = voices.filter(function (v) { return /^es/i.test(v.lang); });
      function score(v) {
        let s = 0;
        if (/^es[-_]mx/i.test(v.lang)) s += 100;
        else if (LATAM.test(v.lang)) s += 60;
        else if (/^es[-_]es/i.test(v.lang)) s -= 50;
        if (/natural|online|neural/i.test(v.name)) s += 30;
        if (/dalia|paulina|sabina|google|jorge|salome|elena/i.test(v.name)) s += 10;
        return s;
      }
      const preferred = es.sort(function (a, b) { return score(b) - score(a); })[0];

      if (preferred) { utt.voice = preferred; utt.lang = preferred.lang; }
      else utt.lang = "es-MX";
      utt.rate  = 1.0;
      utt.pitch = 1.05;
      window.speechSynthesis.speak(utt);
    }

    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak();
    } else {
      window.speechSynthesis.addEventListener("voiceschanged", doSpeak, { once: true });
    }
  }

  // El bot ya no se abre solo: aparece, mira, comenta según la sección y espera a que lo busques.
})();
