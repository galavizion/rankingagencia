const PROJECT_ID  = "e6n3tgu1";
const DATASET     = "dev";
const API_VERSION = "2025-01-01";

// El cerebro (systemPrompt) NO se lee aquí: lo lee api/chat.js en cada conversación.
const QUERY = encodeURIComponent(`*[_type == "botConfig"][0]{
  name, avatar, greeting, voiceEnabled
}`);

const DEFAULTS = {
  name:         "Asesor Ranking",
  avatar:       "⚡",
  greeting:     "Hola, soy el asesor de Ranking. ¿Qué vendes y dónde te están escribiendo tus clientes?",
  voiceEnabled: true,
};

module.exports = async function () {
  try {
    const url  = `https://${PROJECT_ID}.api.sanity.io/v${API_VERSION}/data/query/${DATASET}?query=${QUERY}`;
    const res  = await fetch(url);
    const data = await res.json();
    const doc  = data.result;

    if (!doc) return DEFAULTS;

    return {
      name:         (doc.name || DEFAULTS.name).trim(),
      avatar:       doc.avatar       || DEFAULTS.avatar,
      greeting:     doc.greeting     || DEFAULTS.greeting,
      voiceEnabled: doc.voiceEnabled ?? DEFAULTS.voiceEnabled,
    };
  } catch {
    return DEFAULTS;
  }
};
