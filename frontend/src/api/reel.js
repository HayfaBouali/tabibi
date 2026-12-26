// Branchement sur ton backend. Les formats de réponse marqués « tolérants » acceptent plusieurs noms.
import { ApiError, erreurDe, json, lireEvenements, requete, session } from './client.js';
import { ROUTES } from './routes.js';
import { heure } from '../utils/dates.js';

const liste = (d) =>
  Array.isArray(d)
    ? d
    : (d?.data ?? d?.medecins ?? d?.rendezVous ?? d?.appointments ?? d?.slots ?? d?.creneaux ?? d?.items ?? []);
const objet = (d) => d?.data ?? d?.medecin ?? d?.doctor ?? d;
// Ton backend peut laisser le nom sur « user » (référence peuplée) : on le remonte.
const avecNom = (x) => (x && typeof x === 'object' && !x.nom && x.user?.nom ? { ...x, nom: x.user.nom } : x);
const avecNoms = (x) => ({ ...avecNom(x), medecin: avecNom(x.medecin), patient: avecNom(x.patient) });
// Un créneau libre peut arriver en date ISO, en « HH:mm » ou en objet.
const creneauLibre = (c) => {
  if (typeof c !== 'string') return { ...c, heure: c.heure ?? heure(c.debut) };
  return /^\d\d:\d\d$/.test(c) ? { heure: c } : { debut: c, heure: heure(c) };
};

function contenuJwt(token) {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(base64));
}

function ouvrirSession(d, email) {
  const accessToken = d?.accessToken ?? d?.token;
  if (!accessToken) throw new ApiError(500, 'Réponse de connexion inattendue : aucun token reçu.');
  const { sub, role } = contenuJwt(accessToken); // ton token contient { sub, role }
  const compte = d.user ?? d.utilisateur ?? {};
  const utilisateur = { id: sub, role, nom: compte.nom ?? email, email: compte.email ?? email };
  session.ecrire({ accessToken, refreshToken: d.refreshToken, utilisateur });
  return utilisateur;
}

export const apiReelle = {
  async connexion(email, motDePasse) {
    return ouvrirSession(await json(ROUTES.connexion, { method: 'POST', body: { email, motDePasse } }), email);
  },
  async inscription(donnees) {
    const d = await json(ROUTES.inscription, { method: 'POST', body: donnees });
    return d?.accessToken ? ouvrirSession(d, donnees.email) : apiReelle.connexion(donnees.email, donnees.motDePasse);
  },
  async deconnexion() {
    const refreshToken = session.lire()?.refreshToken;
    await requete(ROUTES.deconnexion, { method: 'POST', body: { refreshToken } }).catch(() => {});
    session.effacer();
  },

  specialites: async () => liste(await json(ROUTES.specialites)),
  async chercherMedecins(filtres) {
    const d = await json(ROUTES.medecins, { params: filtres });
    const data = liste(d).map(avecNom);
    return { data, total: d.total ?? data.length, page: d.page ?? 1, pages: d.pages ?? 1 };
  },
  medecin: async (id) => avecNom(objet(await json(ROUTES.medecin(id)))),
  creneaux: async (id, from, to) =>
    liste(await json(ROUTES.creneaux(id), { params: { from, to } })).map((c) => c.debut ?? c),

  mesRendezVous: async (periode) => liste(await json(ROUTES.mesRendezVous, { params: { periode } })).map(avecNoms),
  reserver: (corps) => json(ROUTES.rendezVous, { method: 'POST', body: corps }),
  annulerRendezVous: (id) => json(ROUTES.annuler(id), { method: 'PATCH' }),

  async proches() {
    const moi = session.lire()?.utilisateur.id;
    return liste(await json(ROUTES.proches)).filter((p) => (p.user?.id ?? p.user) !== moi).map(avecNom);
  },
  ajouterProche: (corps) => json(ROUTES.proches, { method: 'POST', body: corps }),

  listeAttente: async () => liste(await json(ROUTES.attenteListe)).map(avecNoms),
  rejoindreListeAttente: (corps) => json(ROUTES.attente, { method: 'POST', body: corps }),
  quitterListeAttente: (id) => json(`${ROUTES.attente}/${id}`, { method: 'DELETE' }),

  async planning(jour, medecin) {
    const d = await json(ROUTES.planning, { params: { jour, medecin } });
    return {
      jour: d.jour ?? jour,
      rendezVous: (d.rendezVous ?? []).map((r) => ({ ...r, heure: r.heure ?? heure(r.debut), patient: typeof r.patient === 'string' ? { nom: r.patient } : avecNom(r.patient) })),
      creneauxLibres: (d.creneauxLibres ?? []).map(creneauLibre),
    };
  },
  changerStatut: (id, statut) => json(ROUTES.statut(id), { method: 'PATCH', body: { statut } }),
  notes: async (id) => {
    try {
      return [await json(ROUTES.notes(id))];
    } catch (err) {
      if (err.status === 404) return []; // pas encore de note
      throw err;
    }
  },
  ajouterNote: (id, contenu) => json(ROUTES.notes(id), { method: 'PUT', body: { contenu } }),
  medecinsCabinet: async () => liste(await json(ROUTES.medecinsCabinet)).map(avecNom),
  chercherPatients: async (q) => liste(await json(ROUTES.patients, { params: { q } })).map(avecNom),
  horaires: async () => liste(await json(ROUTES.horaires)),
  ajouterHoraire: (corps) => json(ROUTES.horaires, { method: 'POST', body: corps }),
  supprimerHoraire: (id) => json(`${ROUTES.horaires}/${id}`, { method: 'DELETE' }),

  statistiques: (params) => json(ROUTES.statistiques, { params }),
  medecinsAdmin: async () => liste(await json(ROUTES.adminMedecins)).map(avecNom),
  validerMedecin: (id, valide) => json(`${ROUTES.adminMedecins}/${id}/validation`, { method: 'PATCH', body: { valide } }),
  utilisateurs: async (params) => liste(await json(ROUTES.adminUtilisateurs, { params })),
  activerUtilisateur: (id, actif) => json(`${ROUTES.adminUtilisateurs}/${id}/suspension`, { method: 'PATCH', body: { actif } }),
  journal: (params) => json(ROUTES.journal, { params }),

  async chat(message, conversationId, onOutil) {
    const res = await requete(ROUTES.chat, {
      method: 'POST',
      body: { message, ...(conversationId && { conversationId }) },
      accept: 'text/event-stream',
    });
    // Les refus (400, 401, 429) arrivent en JSON, avant l'ouverture du flux.
    if (!res.headers.get('content-type')?.includes('text/event-stream')) {
      const data = await res.json().catch(() => null);
      if (!res.ok) throw erreurDe(res, data);
      return data;
    }
    let final = null;
    let erreur = null;
    await lireEvenements(res, (nom, donnees) => {
      if (nom === 'outil') onOutil?.(donnees);
      if (nom === 'final') final = donnees;
      if (nom === 'erreur') erreur = donnees.message;
    });
    if (erreur || !final) throw new ApiError(502, erreur ?? "La réponse de l'assistant a été interrompue.");
    return final;
  },
  confirmer: (id) => json(ROUTES.confirmer(id), { method: 'POST' }),
  refuser: (id) => json(ROUTES.refuser(id), { method: 'POST' }),
};