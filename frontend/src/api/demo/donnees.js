// Données FICTIVES du mode démo, calées sur la date du jour.
import { ajouterJours, instant, isoJour, jourSemaine } from '../../utils/dates.js';

const SPECIALITES = [
  ['s-gen', 'Médecine générale', 'Le premier recours pour toute la famille.'],
  ['s-car', 'Cardiologie', 'Le cœur et les vaisseaux.'],
  ['s-den', 'Dentaire', 'Les dents et les gencives.'],
  ['s-der', 'Dermatologie', 'La peau, les cheveux et les ongles.'],
  ['s-ped', 'Pédiatrie', "La santé de l'enfant."],
  ['s-oph', 'Ophtalmologie', 'Les yeux et la vue.'],
  ['s-gyn', 'Gynécologie', 'La santé de la femme.'],
  ['s-pne', 'Pneumologie', 'Les poumons et la respiration.'],
];

// [id, nom, spécialité, cabinet, adresse, ville, tarif, langues, conventionné, validé]
const MEDECINS = [
  ['d1', 'Dr Ahmed Ben Salah', 's-car', 'Cabinet du Lac', 'Les Berges du Lac', 'Tunis', 70, ['ar', 'fr'], true, true],
  ['d2', 'Dr Leïla Trabelsi', 's-den', 'Clinique El Yasmine', 'Route de Gremda', 'Sfax', 50, ['ar', 'fr'], true, true],
  ['d3', 'Dr Youssef Gharbi', 's-den', 'Cabinet Sourire', 'Avenue Majida Boulila', 'Sfax', 45, ['ar', 'fr'], false, true],
  ['d4', 'Dr Sana Mejri', 's-der', 'Centre Dermato Sousse', 'Boulevard du 14 Janvier', 'Sousse', 65, ['ar', 'fr', 'en'], true, true],
  ['d5', 'Dr Karim Jaziri', 's-gen', 'Cabinet Ennasr', 'Avenue Hédi Nouira', 'Ariana', 40, ['ar', 'fr'], true, true],
  ['d6', 'Dr Ines Chaabane', 's-ped', 'Cabinet du Lac', 'Les Berges du Lac', 'Tunis', 55, ['ar', 'fr'], true, true],
  ['d7', 'Dr Mehdi Ayari', 's-oph', 'Vision Monastir', "Avenue de l'Environnement", 'Monastir', 60, ['ar', 'fr', 'en'], false, true],
  ['d8', 'Dr Rim Khelifi', 's-gyn', 'Cabinet Les Orangers', 'Avenue Habib Thameur', 'Nabeul', 70, ['ar', 'fr'], true, true],
  ['d9', 'Dr Walid Hamdi', 's-pne', 'Centre Médical Menzah', 'El Menzah 6', 'Tunis', 65, ['ar', 'fr', 'it'], false, true],
  ['d10', 'Dr Nour Belhaj', 's-car', 'Cœur du Sahel', 'Sahloul 4', 'Sousse', 75, ['ar', 'fr', 'en'], true, true],
  ['d11', 'Dr Sami Louati', 's-gen', 'Cabinet Sakiet', 'Route de Tunis', 'Sfax', 35, ['ar'], true, true],
  ['d12', 'Dr Amira Zouari', 's-der', 'Cabinet Ezzahra', 'Avenue de la Liberté', 'Ben Arous', 60, ['ar', 'fr'], true, true],
  ['d13', 'Dr Hatem Rekik', 's-oph', 'Cabinet du Port', 'Vieux Port', 'Bizerte', 55, ['ar', 'fr'], true, false],
];

export function creerBase() {
  const aujourdhui = isoJour();
  // Jour ouvré le plus proche (pas de dimanche).
  const ouvre = (n) => {
    let jour = ajouterJours(aujourdhui, n);
    while (jourSemaine(jour) === 0) jour = ajouterJours(jour, n < 0 ? -1 : 1);
    return jour;
  };

  const specialites = SPECIALITES.map(([id, nom, description]) => ({ id, nom, description }));
  const medecins = MEDECINS.map(([id, nom, specialiteId, cabinet, adresse, ville, tarif, langues, conventionne, valide]) => ({
    id, nom, specialiteId, cabinet: { nom: cabinet, adresse, ville }, tarif, langues, conventionne, valide,
  }));
  const horaires = medecins.flatMap((m) =>
    [1, 2, 3, 4, 5, 6].flatMap((js) =>
      (js === 6 ? [['09:00', '12:00']] : [['09:00', '12:00'], ['14:00', '17:00']]).map(([heureDebut, heureFin]) => ({
        id: `h-${m.id}-${js}-${heureDebut}`, medecin: m.id, jourSemaine: js, heureDebut, heureFin, dureeConsultation: 30,
      })),
    ),
  );

  const compte = (id, nom, email, role, telephone, extra) => ({ id, nom, email, role, telephone, actif: true, ...extra });
  const utilisateurs = [
    compte('u-patient', 'Amel Ben Youssef', 'patient@demo.tn', 'PATIENT', '20 333 444'),
    compte('u-medecin', 'Dr Ahmed Ben Salah', 'medecin@demo.tn', 'MEDECIN', '20 111 222', { medecin: 'd1' }),
    compte('u-secretaire', 'Salma Ferchichi', 'secretaire@demo.tn', 'SECRETAIRE', '20 777 888', { cabinet: 'Cabinet du Lac' }),
    compte('u-admin', 'Administrateur Tabibi', 'admin@demo.tn', 'ADMIN', '20 999 000'),
  ];
  const autres = [
    ['p3', 'Karim Jlassi', '1985-11-30'], ['p4', 'Mouna Hamrouni', '1979-02-18'], ['p5', 'Ali Bouzid', '1962-07-04'],
    ['p6', 'Hana Kammoun', '2001-09-23'], ['p7', 'Sofien Dridi', '1990-01-12'],
  ];
  const patients = [
    { id: 'p1', user: 'u-patient', titulaire: 'u-patient', nom: 'Amel Ben Youssef', dateNaissance: '1994-05-14' },
    { id: 'p2', titulaire: 'u-patient', nom: 'Youssef Ben Youssef', dateNaissance: '2018-03-02' },
    ...autres.map(([id, nom, dateNaissance]) => ({ id, user: `u-${id}`, titulaire: `u-${id}`, nom, dateNaissance })),
  ];
  for (const [id, nom] of autres) {
    utilisateurs.push(compte(`u-${id}`, nom, `${nom.toLowerCase().replace(' ', '.')}@demo.tn`, 'PATIENT', '2X XXX XXX'));
  }

  const rdv = (id, medecin, patient, jour, hm, motif, statut) => ({
    id, medecin, patient, debut: instant(jour, hm), motif, statut,
  });
  // Seuls les deux premiers passent à « Honoré » : les autres restent à marquer par le médecin.
  const duJour = (id, patient, hm, motif, vu = false) =>
    rdv(id, 'd1', patient, aujourdhui, hm, motif, vu && new Date(instant(aujourdhui, hm)) < new Date() ? 'HONORE' : 'CONFIRME');
  const rendezVous = [
    rdv('r1', 'd2', 'p1', ouvre(3), '10:00', 'Douleur dentaire', 'CONFIRME'),
    rdv('r2', 'd6', 'p2', ouvre(8), '09:30', 'Vaccin', 'CONFIRME'),
    rdv('r3', 'd1', 'p1', ouvre(-12), '11:00', 'Contrôle de la tension', 'HONORE'),
    rdv('r4', 'd4', 'p1', ouvre(-5), '15:00', 'Allergie', 'ANNULE_PATIENT'),
    duJour('r5', 'p3', '09:00', 'Contrôle annuel', true),
    duJour('r6', 'p4', '09:30', 'Palpitations', true),
    duJour('r7', 'p5', '10:30', "Suivi d'hypertension"),
    duJour('r8', 'p6', '14:00', 'Première consultation'),
    duJour('r9', 'p7', '15:30', 'Résultats d’analyses'),
    rdv('r10', 'd1', 'p4', ouvre(1), '09:00', 'Électrocardiogramme', 'CONFIRME'),
    rdv('r11', 'd1', 'p5', ouvre(1), '10:00', 'Suivi', 'CONFIRME'),
  ];

  const trace = (i, outil, resultat, resume, role = 'PATIENT') => ({
    id: `j${i}`, utilisateur: 'u-patient', role, outil, resultat, resume, dureeMs: 20 + i * 13,
    parametres: outil === 'chercher_medecins' ? { ville: 'Sfax' } : {},
    createdAt: new Date(Date.now() - i * 5_400_000).toISOString(),
  });

  return {
    jour: aujourdhui,
    specialites, medecins, horaires, utilisateurs, patients, rendezVous,
    notes: [{ id: 'n1', rdv: 'r3', contenu: 'Tension 12/8. Revoir dans 3 mois.', createdAt: instant(ouvre(-12), '11:25') }],
    attente: [{ id: 'w1', medecin: 'd4', patient: 'p1', dateDebut: aujourdhui, dateFin: ouvre(14), statut: 'EN_ATTENTE' }],
    actions: [],
    journal: [
      trace(1, 'chercher_medecins', 'OK', '2 médecin(s) sur 2'),
      trace(2, 'creneaux_disponibles', 'OK', '24 créneau(x)'),
      trace(3, 'prendre_rendez_vous', 'OK', 'Action en attente'),
      trace(4, 'statistiques', 'REFUSE', 'Accès refusé pour votre rôle.'),
      trace(5, 'mes_rendez_vous', 'OK', '3 rendez-vous'),
      trace(6, 'creneaux_disponibles', 'ERREUR', 'Identifiant invalide'),
    ],
  };
}

export const STATISTIQUES = {
  rendezVousParSpecialiteEtVille: [
    ['Cardiologie', 'Tunis', 42], ['Cardiologie', 'Sousse', 23], ['Dentaire', 'Sfax', 51], ['Dermatologie', 'Sousse', 27],
    ['Dermatologie', 'Ben Arous', 14], ['Médecine générale', 'Ariana', 58], ['Médecine générale', 'Sfax', 33],
    ['Pédiatrie', 'Tunis', 37], ['Ophtalmologie', 'Monastir', 19], ['Gynécologie', 'Nabeul', 25], ['Pneumologie', 'Tunis', 12],
  ].map(([specialite, ville, total]) => ({ specialite, ville, total })),
  delaiAttenteParSpecialite: [
    ['Cardiologie', 9], ['Dentaire', 4], ['Dermatologie', 12], ['Médecine générale', 1], ['Pédiatrie', 3],
    ['Ophtalmologie', 15], ['Gynécologie', 8], ['Pneumologie', 6],
  ].map(([specialite, delaiMoyenJours]) => ({ specialite, delaiMoyenJours })),
};
