// Diagnostic du fournisseur LLM. Usage (dans backend) : node src/scripts/test-llm.js
try {
  await import('../config/env.js');
} catch (err) {
  console.error('Attention, env.js non chargé :', err.message);
}

try {
  process.loadEnvFile(); // ne remplace pas les variables déjà définies
} catch {
  // Pas de fichier .env dans le dossier courant
}

const { LLM_BASE_URL, LLM_MODEL, LLM_API_KEY } = process.env;
const TIMEOUT = Number(process.env.LLM_TIMEOUT_MS) || 30000;

if (!LLM_BASE_URL || !LLM_MODEL || !LLM_API_KEY) {
  console.error('LLM_BASE_URL, LLM_MODEL ou LLM_API_KEY manque.');
  process.exit(1);
}

const URL_CHAT = `${LLM_BASE_URL.replace(/\/+$/, '')}/chat/completions`;
const masquer = (texte) => String(texte).replaceAll(LLM_API_KEY, '[CLE]');

const question = {
  role: 'user',
  content: 'Je cherche un dentiste à Sfax. Réponds en une phrase.',
};

const tools = [
  {
    type: 'function',
    function: {
      name: 'chercher_medecins',
      description: 'Cherche des médecins par ville et spécialité.',
      parameters: {
        type: 'object',
        properties: {
          ville: { type: 'string' },
          specialite: { type: 'string' },
        },
        required: ['ville'],
      },
    },
  },
];

async function appeler(titre, corps) {
  console.log(`\n=== ${titre} ===`);
  const debut = Date.now();
  try {
    const reponse = await fetch(URL_CHAT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({ model: LLM_MODEL, ...corps }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    console.log('Code HTTP :', reponse.status);
    console.log('Durée (ms) :', Date.now() - debut);

    const json = await reponse.json();
    if (!reponse.ok) {
      const erreur = Array.isArray(json) ? json[0]?.error : json?.error;
      console.log('Erreur :', masquer(erreur?.message ?? 'sans message').slice(0, 300));
      return null;
    }

    const choix = json.choices?.[0];
    if (!choix) {
      console.log('Aucun choix (choices vide ou absent).');
      return null;
    }

    const message = choix.message;
    console.log('finish_reason :', choix.finish_reason);
    console.log('content présent :', Boolean(message?.content));
    for (const appel of message?.tool_calls ?? []) {
      console.log('Outil :', appel.function?.name);
      console.log('  arguments :', masquer(appel.function?.arguments ?? '(absents)'));
      console.log('  id présent :', Boolean(appel.id));
      console.log(
        '  signature présente :',
        Boolean(appel.extra_content?.google?.thought_signature),
      );
    }
    return message ?? null;
  } catch (err) {
    console.log('Échec :', err.name, masquer(err.message).slice(0, 300));
    return null;
  }
}

await appeler('A : sans outil', { messages: [question] });
const messageB = await appeler('B : avec outil', { messages: [question], tools });

if (messageB?.tool_calls?.length) {
  const resultats = messageB.tool_calls.map((appel) => ({
    role: 'tool',
    tool_call_id: appel.id,
    content: JSON.stringify({ medecins: [{ nom: 'Dr Test', ville: 'Sfax' }] }),
  }));

  await appeler('C : retour outil, message assistant intact', {
    messages: [question, messageB, ...resultats],
    tools,
  });

  const sansSignature = {
    ...messageB,
    tool_calls: messageB.tool_calls.map(({ extra_content, ...reste }) => reste),
  };
  await appeler('D : retour outil, SANS extra_content', {
    messages: [question, sansSignature, ...resultats],
    tools,
  });
} else {
  console.log("\nPas d'appel d'outil en B : essais C et D ignorés.");
}