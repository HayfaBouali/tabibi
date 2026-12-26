// Enveloppe commune des outils (identité, rôle, format des réponses) et journalisation.
import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import * as toolLogService from '../services/toolLog.service.js';
import { AppError } from '../utils/AppError.js';
import { resolveContext } from './context.js';

// Liste blanche : tout autre paramètre (motif = donnée de santé, champ inconnu...) est masqué.
const JOURNALISABLES = new Set([
  'specialite', 'ville', 'langue', 'conventionne', 'tarifMax', 'page', 'limit', 'periode',
  'medecinId', 'patientId', 'rendezVousId', 'from', 'to', 'jour', 'date', 'heure',
]);
// Dernier filet : ces champs ne sortent jamais, même si un service les renvoyait.
const INTERDITS = new Set([
  'telephone', 'email', 'motDePasse', 'dateNaissance', 'numeroOrdre',
  'contenu', 'notes', 'absences', 'historique',
]);
const appelsTraites = new WeakSet();

export const versJson = (donnees) =>
  JSON.stringify(donnees, (cle, valeur) => (INTERDITS.has(cle) ? undefined : valeur));

const echec = (message) => ({ isError: true, content: [{ type: 'text', text: message }] });

const masquer = (texte) =>
  String(texte ?? '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/(?<![\w-])(\+216[ .]?)?\d{2}[ .]?\d{3}[ .]?\d{3}(?![\w-])/g, '[téléphone]')
    .slice(0, 200);

function nettoyerParametres(parametres) {
  return Object.fromEntries(
    Object.entries(parametres ?? {}).slice(0, 20).map(([cle, valeur]) => {
      const nom = cle.replace(/[$.]/g, '_').slice(0, 40);
      const simple = ['string', 'number', 'boolean'].includes(typeof valeur);
      if (!JOURNALISABLES.has(cle) || !simple) return [nom, '[masqué]'];
      return [nom, typeof valeur === 'string' ? valeur.slice(0, 80) : valeur];
    }),
  );
}

/** handler(args, user) doit renvoyer { donnees, resume }. */
export function withLogging({ outil, roles, ctx }, handler) {
  return async (args, extra) => {
    appelsTraites.add(extra);
    const debut = Date.now();
    let user = ctx;
    const journal = (resultat, resume, erreur) =>
      toolLogService.enregistrer({
        utilisateur: user.id, role: user.role, outil, resultat, resume, erreur,
        parametres: nettoyerParametres(args), dureeMs: Date.now() - debut,
      });

    try {
      // En stdio, le token est revérifié à chaque appel (expiration, suspension).
      if (ctx.token) user = await resolveContext(ctx.token);
      if (!roles.includes(user.role)) {
        throw new AppError(403, "Accès refusé : cet outil n'est pas autorisé pour votre rôle.");
      }
      const { donnees, resume } = await handler(args, user);
      await journal('OK', resume);
      return { content: [{ type: 'text', text: versJson(donnees) }] };
    } catch (err) {
      if (err instanceof AppError) {
        const refus = err.status === 401 || err.status === 403;
        await journal(refus ? 'REFUSE' : 'ERREUR', refus ? 'Accès refusé' : 'Erreur métier', masquer(err.message));
        return echec(err.message);
      }
      console.error(`[mcp] ${outil} :`, err);
      await journal('ERREUR', 'Erreur interne', masquer(err?.message));
      return echec('Erreur interne');
    }
  };
}

/**
 * Le SDK rejette lui-même les paramètres invalides et les outils inconnus, SANS appeler
 * l'outil. On enveloppe son gestionnaire tools/call pour journaliser aussi ces appels.
 * À appeler AVANT le premier registerTool.
 * À VÉRIFIER dans la documentation officielle (et à chaque montée de version) : dépend d'un
 * détail interne du SDK 1.x (McpServer installe son gestionnaire via server.setRequestHandler).
 * Le test (6) le couvre.
 */
export function journaliserRejetsSdk(mcpServer, ctx) {
  const bas = mcpServer.server;
  const installer = bas.setRequestHandler.bind(bas);

  bas.setRequestHandler = (schema, handler) => {
    if (schema !== CallToolRequestSchema) return installer(schema, handler);
    return installer(schema, async (request, extra) => {
      const debut = Date.now();
      const reponse = await handler(request, extra);
      if (!appelsTraites.has(extra)) {
        await toolLogService.enregistrer({
          utilisateur: ctx.id, role: ctx.role, outil: request.params.name.slice(0, 60),
          resultat: 'ERREUR', resume: 'Appel rejeté par le SDK',
          erreur: masquer(reponse.content?.[0]?.text),
          parametres: nettoyerParametres(request.params.arguments), dureeMs: Date.now() - debut,
        });
      }
      return reponse;
    });
  };
}