// Adaptateur unique pour les API « chat completions » compatibles OpenAI (fetch natif).
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { redactPii } from './redact.js';
/** Données transmises au fournisseur du modèle, et pourquoi (pour le rapport). */
export const CHAMPS_ENVOYES_AU_FOURNISSEUR = Object.freeze([
  "Le prompt système (règles, rôle, date de Tunis, noms des spécialités, lexique) : savoir quoi faire. Il ne contient ni nom, ni e-mail, ni téléphone, ni identifiant de l'utilisateur.",
  "Les messages de la conversation, e-mails et numéros masqués : comprendre la demande. Ils peuvent contenir ce que la personne écrit sur sa santé, ou son nom si elle l'écrit.",
  'La définition des outils autorisés pour le rôle : pouvoir les demander.',
  "Les résultats d'outils réduits par le serveur MCP : répondre. Ils peuvent contenir des noms d'autres personnes (proches, patients d'un planning), des motifs de rendez-vous et des identifiants techniques. Le nom de l'utilisateur y est remplacé par « vous-même ».",
]);
export const INDISPONIBLE = "L'assistant est momentanément indisponible. Réessayez dans un instant.";
const SURCHARGE = "L'assistant reçoit trop de demandes. Réessayez dans une minute.";
// Mots-clés JSON Schema refusés par certains fournisseurs (Gemini surtout : il n'accepte
// aussi que le format « date-time » ou « enum » sur les textes). Le serveur MCP valide
// de toute façon les paramètres. À VÉRIFIER dans la documentation officielle du fournisseur.
const REFUSES = new Set([
  '$schema', 'additionalProperties', 'exclusiveMinimum', 'exclusiveMaximum',
  '$ref', '$defs', 'definitions', 'const', 'patternProperties', 'propertyNames',
]);
export function nettoyerSchema(schema) {
  if (Array.isArray(schema)) return schema.map(nettoyerSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const propre = {};
  for (const [cle, valeur] of Object.entries(schema)) {
    if (REFUSES.has(cle) || (cle === 'format' && valeur !== 'date-time')) continue;
    // Dans « properties », les clés sont des noms de paramètres : on ne les filtre pas.
    propre[cle] = cle === 'properties'
      ? Object.fromEntries(Object.entries(valeur).map(([nom, s]) => [nom, nettoyerSchema(s)]))
      : nettoyerSchema(valeur);
  }
  return propre;
}
export const versOutilLlm = ({ name, description, inputSchema }) => ({
  type: 'function',
  function: { name, description, parameters: nettoyerSchema(inputSchema) },
});
function lireArguments(brut) {
  if (brut && typeof brut === 'object') return brut;
  try {
    const valeur = JSON.parse(brut || '{}');
    return valeur && typeof valeur === 'object' && !Array.isArray(valeur) ? valeur : {};
  } catch {
    return {};
  }
}
// Journal sans clé ni contenu de message : seulement la raison technique.
function echec(raison, status = 502, message = INDISPONIBLE) {
  console.error(`[assistant] fournisseur LLM : ${raison}`);
  return new AppError(status, message);
}
// Mode ASSISTANT_DEBUG=1 : code HTTP et message d'erreur du fournisseur, après masquage.
function journalDebug(config, status, erreur, messages) {
  if (!config.debug) return;
  let detail = String(erreur?.message ?? 'aucun message');
  if (config.apiKey) detail = detail.replaceAll(config.apiKey, '[CLE]');
  // Au cas où le fournisseur recopierait un message de l'utilisateur.
  for (const m of messages) {
    if (m.role === 'user' && m.content) detail = detail.replaceAll(m.content, '[message masqué]');
  }
  console.error(`[assistant][debug] HTTP ${status} : ${redactPii(detail).slice(0, 300)}`);
}
export function createProvider(config = env.llm) {
  return {
    async chat({ messages, tools, signal }) {
      if (!config.baseUrl || !config.model) throw echec('LLM_BASE_URL ou LLM_MODEL manquant dans .env');
      const delai = AbortSignal.timeout(config.timeoutMs);
      let reponse;
      let corps;
      try {
        reponse = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.apiKey && { Authorization: `Bearer ${config.apiKey}` }),
          },
          body: JSON.stringify({ model: config.model, messages, ...(tools?.length && { tools }) }),
          signal: signal ? AbortSignal.any([signal, delai]) : delai,
        });
        corps = await reponse.json().catch(() => null);
      } catch (err) {
        throw echec(`${err.name} ${err.cause?.code ?? ''}`); // ex. ECONNREFUSED, ENOTFOUND
      }
      const erreur = corps?.error ?? corps?.[0]?.error;
      if (!reponse.ok) {
        journalDebug(config, reponse.status, erreur, messages);
        if (reponse.status === 429) throw echec('HTTP 429', 503, SURCHARGE);
        throw echec(`HTTP ${reponse.status} ${erreur?.status ?? erreur?.code ?? erreur?.type ?? ''}`);
      }
      const message = corps?.choices?.[0]?.message;
      if (!message) {
        journalDebug(config, reponse.status, erreur, messages);
        throw echec('réponse illisible');
      }
      return {
        content: typeof message.content === 'string' ? message.content : null,
        toolCalls: (message.tool_calls ?? []).map((t, i) => ({
          id: t.id || `appel_${Date.now()}_${i}`,
          name: t.function?.name ?? '',
          arguments: lireArguments(t.function?.arguments),
          // Gemini : « thought_signature » à renvoyer tel quel, sinon erreur 400.
          ...(t.extra_content && { extra_content: t.extra_content }),
        })),
      };
    },
  };
}
let courant = null;
export const getProvider = () => (courant ??= createProvider());
export const setProvider = (fournisseur) => {
  courant = fournisseur;
};