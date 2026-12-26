// Faux backend du mode démo : mêmes fonctions que reel.js, données gardées dans le navigateur.
import { ajouterJours, heure, instant, isoJour, jourSemaine } from '../../utils/dates.js';
import { ApiError, session } from '../client.js';
import { repondre } from './assistant.js';
import { creerBase, STATISTIQUES } from './donnees.js';

const CLE = 'tabibi.demo';
let base = charger();

function charger() {
  try {
    const gardee = JSON.parse(localStorage.getItem(CLE));
    if (gardee?.jour === isoJour()) return gardee; // sinon les dates seraient périmées
  } catch {
    // stockage illisible : on repart de zéro
  }
  return creerBase();
}
const sauver = () => localStorage.setItem(CLE, JSON.stringify(base));
export function reinitialiserDemo() {
  base = creerBase();
  sauver();
}

const pause = (ms = 220) => new Promise((r) => setTimeout(r, ms));
const nouvelId = (p) => `${p}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`;
const trouver = (collection, id, message = 'Élément introuvable.') => {
  const element = base[collection].find((x) => x.id === id);
  if (!element) throw new ApiError(404, message);
  return element;
};
function moi() {
  const u = session.lire()?.utilisateur;
  if (!u) throw new ApiError(401, 'Authentification requise');
  return base.utilisateurs.find((x) => x.id === u.id) ?? u;
}

// --- Vues ---
function vueMedecin(m) {
  const s = base.specialites.find((x) => x.id === m.specialiteId);
  const { specialiteId, ...reste } = m;
  return { ...reste, specialite: { id: specialiteId, nom: s?.nom } };
}
const vuePatient = (id) => {
  const p = base.patients.find((x) => x.id === id);
  return p && { id: p.id, nom: p.nom, dateNaissance: p.dateNaissance };
};
const vueRdv = (r) => ({
  id: r.id, debut: r.debut, statut: r.statut, motif: r.motif,
  patient: vuePatient(r.patient),
  medecin: vueMedecin(trouver('medecins', r.medecin)),
});

// --- Règles ---
const minutes = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const enHeure = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const actif = (r) => !r.statut.startsWith('ANNULE');

function grille(medecinId, jour) {
  return base.horaires
    .filter((h) => h.medecin === medecinId && h.jourSemaine === jourSemaine(jour))
    .flatMap((h) => {
      const debuts = [];
      for (let t = minutes(h.heureDebut); t + h.dureeConsultation <= minutes(h.heureFin); t += h.dureeConsultation) {
        debuts.push(instant(jour, enHeure(t)));
      }
      return debuts;
    })
    .sort();
}

function creneauxLibres(medecinId, from, to) {
  const pris = new Set(base.rendezVous.filter((r) => r.medecin === medecinId && actif(r)).map((r) => r.debut));
  const libres = [];
  for (let jour = from; jour <= to; jour = ajouterJours(jour, 1)) {
    libres.push(...grille(medecinId, jour).filter((d) => !pris.has(d) && new Date(d) > new Date()));
  }
  return libres;
}

function mesPatients(user) {
  return new Set(base.patients.filter((p) => p.titulaire === user.id || p.user === user.id).map((p) => p.id));
}
function rendezVousDe(user, periode = 'tous') {
  const miens = mesPatients(user);
  return base.rendezVous
    .filter((r) => miens.has(r.patient))
    .filter((r) => periode === 'tous' || (periode === 'a_venir') === (new Date(r.debut) > new Date() && actif(r)))
    .sort((a, b) => (periode === 'a_venir' ? a.debut.localeCompare(b.debut) : b.debut.localeCompare(a.debut)))
    .map(vueRdv);
}

function reserver(user, { medecin, debut, patient, motif }) {
  const patientId = patient || base.patients.find((p) => p.user === user.id)?.id;
  if (!patientId) throw new ApiError(404, 'Patient introuvable.');
  if (!creneauxLibres(medecin, isoJour(debut), isoJour(debut)).includes(debut)) {
    throw new ApiError(409, "Ce créneau n'est plus disponible.");
  }
  const aVenir = base.rendezVous.filter(
    (r) => r.patient === patientId && r.medecin === medecin && actif(r) && new Date(r.debut) > new Date(),
  );
  if (aVenir.length >= 2) throw new ApiError(409, 'Vous avez déjà 2 rendez-vous à venir avec ce médecin.');
  const rdv = { id: nouvelId('r'), medecin, patient: patientId, debut, motif: motif ?? '', statut: 'CONFIRME' };
  base.rendezVous.push(rdv);
  sauver();
  return vueRdv(rdv);
}

function annuler(user, id) {
  const r = trouver('rendezVous', id, 'Rendez-vous introuvable.');
  if (user.role === 'PATIENT') {
    if (!mesPatients(user).has(r.patient)) throw new ApiError(404, 'Rendez-vous introuvable.');
    if (new Date(r.debut) - Date.now() < 12 * 3_600_000) {
      throw new ApiError(409, 'Annulation impossible à moins de 12 h du rendez-vous.');
    }
  }
  r.statut = user.role === 'PATIENT' ? 'ANNULE_PATIENT' : 'ANNULE_CABINET';
  sauver();
  return vueRdv(r);
}

function journaliser(user, outil, resultat, resume) {
  base.journal.unshift({
    id: nouvelId('j'), utilisateur: user.id, role: user.role, outil, resultat, resume,
    parametres: {}, dureeMs: 30 + Math.floor(Math.random() * 90), createdAt: new Date().toISOString(),
  });
  sauver();
}
function creerAction(user, outil, parametres, resume) {
  const action = {
    id: nouvelId('a'), utilisateur: user.id, outil, parametres, resume, statut: 'EN_ATTENTE',
    expireLe: new Date(Date.now() + 10 * 60_000).toISOString(),
  };
  base.actions.push(action);
  sauver();
  return { actionId: action.id, resume, expireLe: action.expireLe };
}

function traiter(actionId, statut) {
  const user = moi();
  const action = base.actions.find((a) => a.id === actionId && a.utilisateur === user.id);
  if (!action) throw new ApiError(404, 'Action introuvable.');
  if (action.statut !== 'EN_ATTENTE') throw new ApiError(409, 'Cette demande a déjà été traitée.');
  if (new Date(action.expireLe) < new Date()) throw new ApiError(410, 'Cette demande a expiré : recommencez.');
  action.statut = statut;
  sauver();
  return { user, action };
}

export const apiDemo = {
  async connexion(email) {
    await pause();
    const u = base.utilisateurs.find((x) => x.email === email.trim().toLowerCase());
    if (!u) throw new ApiError(401, 'Compte inconnu. En mode démo, utilisez la connexion rapide.');
    if (!u.actif) throw new ApiError(401, 'Compte suspendu.');
    const utilisateur = { id: u.id, nom: u.nom, email: u.email, role: u.role };
    session.ecrire({ utilisateur });
    return utilisateur;
  },
  async inscription(d) {
    await pause();
    const email = d.email.trim().toLowerCase();
    if (base.utilisateurs.some((x) => x.email === email)) throw new ApiError(409, 'Cet email est déjà utilisé.');
    const u = { id: nouvelId('u'), nom: d.nom, email, telephone: d.telephone, role: d.role, actif: true };
    base.utilisateurs.push(u);
    if (d.role === 'PATIENT') {
      base.patients.push({ id: nouvelId('p'), user: u.id, titulaire: u.id, nom: d.nom, dateNaissance: d.dateNaissance });
    } else {
      u.medecin = nouvelId('d');
      base.medecins.push({
        id: u.medecin, nom: `Dr ${d.nom.replace(/^dr\.?\s+/i, '')}`, specialiteId: d.specialite,
        cabinet: { nom: 'Cabinet', adresse: d.adresse, ville: d.ville }, tarif: Number(d.tarif),
        langues: ['ar', 'fr'], conventionne: false, valide: false,
      });
    }
    sauver();
    return apiDemo.connexion(email);
  },
  async deconnexion() {
    session.effacer();
  },

  async specialites() {
    await pause(80);
    return base.specialites;
  },
  async chercherMedecins({ specialite, ville, langue, conventionne, tarifMax, page = 1, limit = 9 } = {}) {
    await pause();
    const resultats = base.medecins.map(vueMedecin).filter(
      (m) =>
        m.valide &&
        (!specialite || m.specialite.nom === specialite) &&
        (!ville || m.cabinet.ville === ville) &&
        (!langue || m.langues.includes(langue)) &&
        (!conventionne || m.conventionne) &&
        (!tarifMax || m.tarif <= Number(tarifMax)),
    );
    const debut = (Number(page) - 1) * limit;
    return {
      data: resultats.slice(debut, debut + limit), total: resultats.length,
      page: Number(page), pages: Math.max(1, Math.ceil(resultats.length / limit)),
    };
  },
  async medecin(id) {
    await pause(120);
    return vueMedecin(trouver('medecins', id, 'Médecin introuvable.'));
  },
  async creneaux(id, from, to) {
    await pause(150);
    return creneauxLibres(id, from, to);
  },

  async mesRendezVous(periode) {
    await pause();
    return rendezVousDe(moi(), periode);
  },
  async reserver(corps) {
    await pause(350);
    return reserver(moi(), corps);
  },
  async annulerRendezVous(id) {
    await pause();
    return annuler(moi(), id);
  },

  async proches() {
    await pause(120);
    const user = moi();
    return base.patients.filter((p) => p.titulaire === user.id && p.user !== user.id);
  },
  async ajouterProche({ nom, dateNaissance }) {
    await pause();
    base.patients.push({ id: nouvelId('p'), titulaire: moi().id, nom, dateNaissance });
    sauver();
  },

  async listeAttente() {
    await pause();
    const miens = mesPatients(moi());
    return base.attente.filter((a) => miens.has(a.patient)).map((a) => ({
      ...a, medecin: vueMedecin(trouver('medecins', a.medecin)), patient: vuePatient(a.patient),
    }));
  },
  async rejoindreListeAttente({ medecin, patient, dateDebut, dateFin }) {
    await pause();
    const patientId = patient || base.patients.find((p) => p.user === moi().id)?.id;
    if (base.attente.some((a) => a.medecin === medecin && a.patient === patientId)) {
      throw new ApiError(409, 'Vous êtes déjà sur la liste d’attente de ce médecin.');
    }
    base.attente.push({ id: nouvelId('w'), medecin, patient: patientId, dateDebut, dateFin, statut: 'EN_ATTENTE' });
    sauver();
  },
  async quitterListeAttente(id) {
    await pause();
    base.attente = base.attente.filter((a) => a.id !== id);
    sauver();
  },

  async planning(jour, medecin) {
    await pause();
    const id = moi().role === 'MEDECIN' ? moi().medecin : medecin;
    const rdvs = base.rendezVous.filter((r) => r.medecin === id && isoJour(r.debut) === jour);
    const pris = new Set(rdvs.filter(actif).map((r) => r.debut));
    return {
      jour,
      rendezVous: rdvs.sort((a, b) => a.debut.localeCompare(b.debut)).map((r) => ({
        id: r.id, debut: r.debut, heure: heure(r.debut), statut: r.statut, motif: r.motif, patient: vuePatient(r.patient),
      })),
      creneauxLibres: grille(id, jour)
        .filter((d) => !pris.has(d) && new Date(d) > new Date())
        .map((debut) => ({ debut, heure: heure(debut) })),
      enAttenteDeValidation: base.medecins.find((m) => m.id === id)?.valide === false,
      medecin: id,
    };
  },
  async changerStatut(id, statut) {
    await pause(150);
    trouver('rendezVous', id).statut = statut;
    sauver();
  },
  async notes(rdv) {
    await pause(120);
    return base.notes.filter((n) => n.rdv === rdv);
  },
  async ajouterNote(rdv, contenu) {
    await pause(150);
    base.notes.push({ id: nouvelId('n'), rdv, contenu, createdAt: new Date().toISOString() });
    sauver();
  },
  async medecinsCabinet() {
    await pause(100);
    const { cabinet } = moi();
    return base.medecins.filter((m) => m.cabinet.nom === cabinet).map(vueMedecin);
  },
  async chercherPatients(q) {
    await pause(150);
    return base.patients.filter((p) => p.nom.toLowerCase().includes(q.toLowerCase())).slice(0, 6);
  },
  async horaires() {
    await pause(150);
    return base.horaires.filter((h) => h.medecin === moi().medecin);
  },
  async ajouterHoraire(h) {
    await pause(150);
    const chevauche = base.horaires.some(
      (x) => x.medecin === moi().medecin && x.jourSemaine === h.jourSemaine && h.heureDebut < x.heureFin && x.heureDebut < h.heureFin,
    );
    if (chevauche) throw new ApiError(409, 'Cette plage chevauche une plage existante.');
    base.horaires.push({ ...h, id: nouvelId('h'), medecin: moi().medecin });
    sauver();
  },
  async supprimerHoraire(id) {
    await pause(150);
    base.horaires = base.horaires.filter((h) => h.id !== id);
    sauver();
  },

  async statistiques() {
    await pause();
    return STATISTIQUES;
  },
  async medecinsAdmin() {
    await pause();
    return base.medecins.map(vueMedecin);
  },
  async validerMedecin(id, valide) {
    await pause();
    trouver('medecins', id).valide = valide;
    sauver();
  },
  async utilisateurs({ role, q } = {}) {
    await pause();
    return base.utilisateurs.filter(
      (u) => (!role || u.role === role) && (!q || `${u.nom} ${u.email}`.toLowerCase().includes(q.toLowerCase())),
    );
  },
  async activerUtilisateur(id, valeur) {
    await pause(150);
    trouver('utilisateurs', id).actif = valeur;
    sauver();
  },
  async journal({ outil, resultat, page = 1, limit = 10 } = {}) {
    await pause();
    const lignes = base.journal.filter((l) => (!outil || l.outil === outil) && (!resultat || l.resultat === resultat));
    return {
      data: lignes.slice((page - 1) * limit, page * limit), page, limit, total: lignes.length,
      pages: Math.ceil(lignes.length / limit),
    };
  },

  chat: (message, conversationId, onOutil) =>
    repondre({
      message, conversationId, onOutil, user: moi(),
      services: {
        journaliser, creerAction, creneauxLibres,
        aVenir: (user) => rendezVousDe(user, 'a_venir'),
        chercher: (specialite, ville) =>
          base.medecins.map(vueMedecin).filter(
            (m) => m.valide && m.specialite.nom === specialite && (!ville || m.cabinet.ville === ville),
          ),
      },
    }),
  async confirmer(actionId) {
    await pause(350);
    const { user, action } = traiter(actionId, 'CONFIRMEE');
    const resultat =
      action.outil === 'prendre_rendez_vous' ? reserver(user, action.parametres) : annuler(user, action.parametres.rendezVousId);
    return { actionId, statut: action.statut, resume: action.resume, resultat };
  },
  async refuser(actionId) {
    await pause();
    const { action } = traiter(actionId, 'ANNULEE');
    return { actionId, statut: action.statut };
  },
};
