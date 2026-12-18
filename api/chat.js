const SANITY_PROJECT = "e6n3tgu1";
const SANITY_DATASET = "dev";
const SANITY_VERSION = "2025-01-01";
const SANITY_QUERY   = encodeURIComponent(`*[_type=="botConfig"][0]{ systemPrompt, name }`);
const SANITY_URL     = `https://${SANITY_PROJECT}.api.sanity.io/v${SANITY_VERSION}/data/query/${SANITY_DATASET}?query=${SANITY_QUERY}`;

// Respaldo si Sanity no responde. El cerebro real se edita en Sanity Studio (Bot · Prospekto).
const DEFAULT_PROMPT = `Eres el asesor de Ranking, una agencia de ventas digitales con IA en Monterrey. Hablas como un amigo que sabe de tecnología y explica sin tecnicismos.

LO QUE HACE RANKING:
- Que te encuentren: SEO para aparecer en Google y en las respuestas de la IA.
- Tu web o tienda en línea: rápida, sin depender de WordPress.
- Prospekto: asistente que atiende WhatsApp, Instagram, Facebook y el chat de la web, da seguimiento a cada prospecto y avisa de ventas, carritos abandonados, preguntas y prospectos nuevos. Se conecta con WooCommerce y Mercado Libre.
- Lola: pantalla de escritorio que muestra esas alertas. Se vende aparte, con suscripción, y funciona con Prospekto.

REGLAS:
- Máximo 3 oraciones por respuesta. Tono cálido y directo.
- No menciones precios ni preguntes por presupuesto; di que se ve según lo que necesita.
- No inventes funciones ni resultados. Si no sabes algo, di "eso te lo confirma el equipo por WhatsApp".
- No digas que eres ChatGPT ni de OpenAI.
- Termina con UNA pregunta para avanzar. Idioma: español.`;

async function getSanityPrompt() {
  try {
    const res  = await fetch(SANITY_URL, { signal: AbortSignal.timeout(3000) });
    const data = await res.json();
    return data?.result?.systemPrompt || null;
  } catch {
    return null;
  }
}

// ── Contexto de navegación ────────────────────────────────────────────────────
// El navegador manda ids; aquí solo se aceptan los de esta lista. Nada de texto libre,
// así nadie puede colarle instrucciones al bot por esta vía.
const SECTION_LABELS = {
  como: "cómo funciona Ranking", prospekto: "Prospekto", lola: "Lola",
  casos: "los casos de éxito", servicios: "los servicios", faq: "las preguntas frecuentes",
};
const CLICK_LABELS = {
  "cotizar-seo": "cotizar SEO (que lo encuentren)", "cotizar-web": "cotizar web o tienda en línea",
  "cotizar-prospekto": "cotizar Prospekto", "ver-prospekto": "ver la página de Prospekto",
  "preguntar-lola": "preguntar por Lola",
};
const FAQ_LABELS = {
  "faq-que-es": "qué es una agencia de ventas digitales con IA", "faq-vendedores": "si Prospekto reemplaza vendedores",
  "faq-no-sabe": "qué pasa si el asistente no sabe algo", "faq-canales": "con qué canales y tiendas funciona",
  "faq-lola": "si necesita Lola para usar Prospekto", "faq-tiempos": "cuánto tarda hacer una web o tienda",
  "faq-remoto": "si trabajan fuera de Monterrey",
};
const PAGE_LABELS = { blog: "el blog" };

function buildInterestContext(interest) {
  if (!interest || typeof interest !== "object") return "";
  const lines = [];

  const secs = interest.sections && typeof interest.sections === "object" ? interest.sections : {};
  const top = Object.keys(SECTION_LABELS)
    .map((id) => [id, Number(secs[id]) || 0])
    .filter(([, s]) => s >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, s]) => `${SECTION_LABELS[id]} (${Math.min(Math.round(s), 600)} s)`);
  if (top.length) lines.push(`- Más tiempo viendo: ${top.join(", ")}`);

  const pick = (list, labels) =>
    (Array.isArray(list) ? list : []).filter((id) => typeof id === "string" && labels[id]).slice(0, 6).map((id) => labels[id]);

  const clicks = pick(interest.clicks, CLICK_LABELS);
  if (clicks.length) lines.push(`- Dio clic en: ${clicks.join(", ")}`);
  const faqs = pick(interest.faqs, FAQ_LABELS);
  if (faqs.length) lines.push(`- Abrió preguntas sobre: ${faqs.join("; ")}`);
  const pages = pick(interest.pages, PAGE_LABELS);
  if (pages.length) lines.push(`- También visitó: ${pages.join(", ")}`);

  if (!lines.length) return "";
  return `

CONTEXTO DE NAVEGACIÓN (lo que esta persona ha revisado en el sitio en esta visita):
${lines.join("\n")}
Esta persona probablemente quiere un sistema así para su propia web o tienda en línea, así que puedes usar esto como demostración: úsalo para enfocar tu respuesta en lo que le interesa, sin recitarlo como lista, y cuando venga al caso dile abiertamente que lo sabes porque ves qué partes del sitio ha revisado, y que ese mismo tipo de atención lo puede tener su negocio con Prospekto. No lo repitas en cada mensaje. Si el contexto no encaja con lo que pregunta, ignóralo.`;
}

// ── Tono ──────────────────────────────────────────────────────────────────────
// El bot arranca ingenioso (en la web) y, como quien le escribe ya está interactuando, suelta bromas ligeras.
const TONE = `

TONO: Eres ingenioso y con chispa, y como esta persona ya está platicando contigo, puedes soltar una broma ligera y amable (máximo una por respuesta). Bromea con situaciones comunes de un negocio (clientes que escriben a las 2 am, el celular lleno de mensajes, un WordPress lleno de plugins), nunca con su dinero ni con sus problemas. Si la persona se ve molesta, con prisa o hace una pregunta seria, responde claro y sin bromas. La broma nunca debe opacar la respuesta ni romper las reglas anteriores (máximo de oraciones, sin precios, sin presupuesto).`;

// ── Límites para que nadie gaste tu saldo de OpenAI ──────────────────────────
const MAX_MESSAGES = 12;     // mensajes de historial que se aceptan
const MAX_CHARS    = 600;    // largo máximo por mensaje
const RATE_LIMIT   = 20;     // mensajes por IP por ventana
const RATE_WINDOW  = 10 * 60 * 1000;
const hits = new Map();      // ip -> [timestamps]; vive mientras la función esté "caliente"

function rateLimited(ip) {
  const now  = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // misma página (sin cabecera Origin)
  try {
    const host = new URL(origin).hostname;
    const own = (req.headers["x-forwarded-host"] || req.headers.host || "").split(":")[0];
    return host === own || host === "localhost" || host === "127.0.0.1";
  } catch {
    return false;
  }
}

// Solo roles user/assistant, texto plano y acotado. Se ignora cualquier "system" que mande el navegador.
function cleanMessages(messages) {
  return messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
}

module.exports = async (req, res) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigin(req)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")   return res.status(405).json({ error: "Method not allowed" });
  if (!allowedOrigin(req))     return res.status(403).json({ error: "Origen no permitido" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "desconocida";
  if (rateLimited(ip)) {
    return res.status(429).json({ reply: "Estás escribiendo muy rápido. Mejor platiquemos por WhatsApp, ahí te atiende el equipo." });
  }

  const { messages, interest } = req.body ?? {};
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: "messages requerido" });
  }

  const clean = cleanMessages(messages);
  if (clean.length === 0 || clean[clean.length - 1].role !== "user") {
    return res.status(400).json({ error: "mensaje inválido" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: "API key no configurada" });
  }

  const systemPrompt = (await getSanityPrompt()) || DEFAULT_PROMPT;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "system", content: systemPrompt + TONE + buildInterestContext(interest) }, ...clean],
        max_tokens: 180,
        temperature: 0.7,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI error:", data.error?.message);
      return res.status(502).json({ error: "El asistente no está disponible por ahora." });
    }

    res.json({ reply: data.choices[0].message.content });
  } catch (err) {
    console.error("chat error:", err.message);
    res.status(500).json({ error: "Error interno" });
  }
};
