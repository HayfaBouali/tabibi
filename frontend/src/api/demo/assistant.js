// Assistant SIMULÉ du mode démo : quelques règles, pas d'IA. Le vrai assistant est dans ton backend.
import { ajouterJours, dateLongue, heure, isoJour, jourSemaine, midi } from '../../utils/dates.js';
import { VILLES } from '../../utils/constantes.js';

const simplifier = (t) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const URGENCE =
  /(mal|douleur).{0,20}(poitrine|thorax)|respire pas|mal a respirer|etouffe|inconscient|saigne beaucoup|suicid|sadri.{0,10}(youja3|yoja3)/;
const SPECIALITES = [
  ['Dentaire', /\b(dent|dentiste|dentaire|dents|snen)\b/],
  ['Cardiologie', /cardio|\b(coeur|9alb|qalb)\b/],
  ['Dermatologie', /dermato|\b(peau|jelda)\b/],
  ['Pédiatrie', /pediatr|\b(enfant|bebe|sghar)\b/],
  ['Ophtalmologie', /ophtalmo|\b(yeux|vue|3inin)\b/],
  ['Gynécologie', /gyneco|\bnsa\b/],
  ['Pneumologie', /pneumo|\b(poumons?|sder)\b/],
  ['Médecine générale', /generaliste|medecine generale/],
];
const NOMS_JOURS = [
  /\b(dimanche|a7ad)\b/, /\b(lundi|ithnin|ethnin)\b/, /\b(mardi|ethletha|thletha)\b/, /\b(mercredi|arb3a)\b/,
  /\b(jeudi|khamis)\b/, /\b(vendredi|jem3a|jom3a)\b/, /\b(samedi|sebt|essebt)\b/,
];

function jourCite(texte) {
  const aujourdhui = isoJour();
  if (/apres[- ]?demain|ba3d ghodwa/.test(texte)) return ajouterJours(aujourdhui, 2);
  if (/\b(demain|ghodwa)\b/.test(texte)) return ajouterJours(aujourdhui, 1);
  if (/aujourd|\blyoum\b/.test(texte)) return aujourdhui;
  const voulu = NOMS_JOURS.findIndex((re) => re.test(texte));
  if (voulu < 0) return null;
  return ajouterJours(aujourdhui, (voulu - jourSemaine(aujourdhui) + 7) % 7 || 7);
}

const conversations = new Map();

export async function repondre({ message, conversationId, onOutil, user, services }) {
  const texte = simplifier(message);
  const id = conversationId ?? `c-${Date.now()}`;
  const etat = conversations.get(id) ?? {};
  conversations.set(id, etat);
  const outils = [];
  const fin = (reply, extra) => ({ conversationId: id, reply, outils, creneaux: [], confirmation: null, ...extra });

  async function appeler(nom, fonction) {
    onOutil?.({ nom, etat: 'en_cours' });
    await attendre(600);
    const resultat = fonction();
    outils.push({ nom, ok: true });
    services.journaliser(user, nom, 'OK', 'Démo');
    onOutil?.({ nom, etat: 'termine', ok: true });
    return resultat;
  }

  await attendre(350);
  if (URGENCE.test(texte)) {
    return fin('Cela peut être une urgence. Appelez tout de suite le 190 (SAMU) ou allez aux urgences les plus proches.');
  }
  const patient = user.role === 'PATIENT';

  if (/annul|nbatel|nfasakh/.test(texte)) {
    if (!patient) return fin("En démo, seul un patient peut annuler avec l'assistant.");
    const [r] = await appeler('mes_rendez_vous', () => services.aVenir(user));
    if (!r) return fin("Vous n'avez aucun rendez-vous à venir.");
    const resume = `Annuler le rendez-vous du ${dateLongue(r.debut)} à ${heure(r.debut)} avec ${r.medecin.nom}, pour ${r.patient.nom === user.nom ? 'vous-même' : r.patient.nom}.`;
    const confirmation = await appeler('annuler_rendez_vous', () =>
      services.creerAction(user, 'annuler_rendez_vous', { rendezVousId: r.id }, resume),
    );
    return fin('Voici votre prochain rendez-vous. Voulez-vous vraiment l’annuler ?', { confirmation });
  }

  const choix = texte.match(/\b(\d{1,2})\s?[h:]\s?(\d{2})?/);
  if (etat.creneaux?.length && (choix || /premier|je prends|je choisis/.test(texte))) {
    let creneau = etat.creneaux[0];
    if (choix) {
      const voulue = `${choix[1].padStart(2, '0')}:${choix[2] ?? '00'}`;
      const memes = etat.creneaux.filter((c) => c.heure === voulue);
      creneau = memes.find((c) => texte.includes(simplifier(dateLongue(c.debut)))) ?? memes[0];
    }
    if (!creneau) return fin("Cette heure n'est pas dans la liste proposée.", { creneaux: etat.creneaux });
    if (!patient) return fin('En démo, seul un patient peut réserver avec l’assistant.');
    const resume = `Réserver le ${dateLongue(creneau.debut)} à ${creneau.heure} avec ${etat.medecin.nom} (${etat.specialite}), pour vous-même.`;
    const confirmation = await appeler('prendre_rendez_vous', () =>
      services.creerAction(user, 'prendre_rendez_vous', { medecin: etat.medecin.id, debut: creneau.debut }, resume),
    );
    return fin('J’ai préparé la réservation. Rien n’est fait tant que vous n’avez pas confirmé.', { confirmation });
  }

  if (/mes (rdv|rendez)|mes maw3/.test(texte)) {
    if (!patient) return fin('En démo, cette question est réservée aux patients.');
    const liste = await appeler('mes_rendez_vous', () => services.aVenir(user));
    if (!liste.length) return fin("Vous n'avez aucun rendez-vous à venir.");
    const lignes = liste.map((r) => `• ${dateLongue(r.debut)} à ${heure(r.debut)} : ${r.medecin.nom} (${r.patient.nom})`);
    return fin(`Vos prochains rendez-vous :\n${lignes.join('\n')}`);
  }

  const specialite = SPECIALITES.find(([, re]) => re.test(texte))?.[0];
  const ville = VILLES.find((v) => texte.includes(simplifier(v)));
  const jour = jourCite(texte);
  if (!specialite && !ville && !jour) {
    return fin('Je peux chercher un médecin, proposer des créneaux, montrer ou annuler vos rendez-vous. Quelle spécialité cherchez-vous ?');
  }
  Object.assign(etat, specialite && { specialite, jour: null }, ville && { ville }, jour && { jour });
  if (!etat.specialite) return fin('Quelle spécialité cherchez-vous ? (dentiste, cardiologue, dermatologue…)');

  const medecins = await appeler('chercher_medecins', () => services.chercher(etat.specialite, etat.ville));
  if (!medecins.length) return fin(`Aucun médecin trouvé en ${etat.specialite}${etat.ville ? ` à ${etat.ville}` : ''}.`);

  const from = etat.jour ?? isoJour();
  const to = etat.jour ?? ajouterJours(from, 6);
  const dispo = await appeler('creneaux_disponibles', () => {
    for (const m of medecins) {
      const libres = services.creneauxLibres(m.id, from, to);
      if (libres.length) return { m, libres };
    }
    return null;
  });
  const quand = etat.jour ? `le ${dateLongue(midi(etat.jour))}` : 'cette semaine';
  if (!dispo) return fin(`Aucun créneau libre ${quand}. Essayez un autre jour.`);

  etat.medecin = dispo.m;
  etat.creneaux = dispo.libres
    .slice(0, 6)
    .map((debut) => ({ medecinId: dispo.m.id, debut, jour: isoJour(debut), heure: heure(debut) }));
  return fin(
    `Voici des créneaux libres ${quand} avec ${dispo.m.nom} (${etat.specialite}, ${dispo.m.cabinet.ville}, ${dispo.m.tarif} DT). Touchez celui qui vous convient.`,
    { creneaux: etat.creneaux },
  );
}
