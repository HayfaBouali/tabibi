import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { connectDB } from '../config/db.js';
import * as models from '../models/index.js';

const {
  User, Specialite, Cabinet, Doctor, Patient,
  Schedule, Absence, Appointment, ConsultationNote, Waitlist,
} = models;

const PASSWORD = 'Password123!';
const DAY = 24 * 60 * 60 * 1000;
const TUNIS_OFFSET_MIN = 60; // la Tunisie est en UTC+1 toute l'année

// ---------- Outils ----------
const oid = () => new mongoose.Types.ObjectId();

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026); // graine fixe : données reproductibles
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const fmt = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
// dayMs = minuit UTC du jour local ; renvoie la date UTC correspondant à l'heure de Tunis
const toUtc = (dayMs, hhmm) => new Date(dayMs + (toMin(hhmm) - TUNIS_OFFSET_MIN) * 60000);

const phone = () => `+216${pick([2, 5, 9])}${String(Math.floor(rand() * 1e7)).padStart(7, '0')}`;
const randomDate = (y1, y2) =>
  new Date(Date.UTC(y1 + Math.floor(rand() * (y2 - y1 + 1)), Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)));

// ---------- Données de référence ----------
const SPECIALITES = [
  { nom: 'Médecine générale', description: 'Premier médecin à consulter pour un problème de santé courant : fièvre, fatigue, certificat, suivi.' },
  { nom: 'Dentiste', description: 'Soigne les dents et les gencives : douleur dentaire, carie, détartrage, prothèse.' },
  { nom: 'Pédiatrie', description: "Médecin des enfants et des adolescents : suivi, vaccins, maladies de l'enfance." },
  { nom: 'Cardiologie', description: "Médecin du cœur et de la circulation : tension, palpitations, essoufflement à l'effort." },
  { nom: 'Dermatologie', description: 'Médecin de la peau, des cheveux et des ongles : acné, eczéma, grains de beauté.' },
  { nom: 'Gynécologie', description: 'Médecin de la santé des femmes : suivi gynécologique, grossesse, contraception.' },
];

const CABINETS = [
  { nom: 'Cabinet du Lac', adresse: 'Les Berges du Lac 1', ville: 'Tunis', coords: [10.2354, 36.8329] },
  { nom: 'Cabinet El Menzah', adresse: 'Avenue Hédi Nouira, El Menzah', ville: 'Tunis', coords: [10.1659, 36.8421] },
  { nom: 'Cabinet Sfax Centre', adresse: 'Rue Habib Thameur', ville: 'Sfax', coords: [10.7600, 34.7406] },
  { nom: 'Cabinet Route de Tunis', adresse: 'Route de Tunis km 2', ville: 'Sfax', coords: [10.7421, 34.7623] },
  { nom: 'Cabinet Sousse Corniche', adresse: 'Boulevard de la Corniche', ville: 'Sousse', coords: [10.6412, 35.8256] },
  { nom: 'Cabinet Gabès Centre', adresse: 'Avenue Habib Bourguiba', ville: 'Gabès', coords: [10.0982, 33.8815] },
  { nom: 'Cabinet Gabès Médina', adresse: 'Rue de la Médina', ville: 'Gabès', coords: [10.1045, 33.8872] },
  { nom: 'Cabinet Nabeul Centre', adresse: 'Avenue Habib Thameur', ville: 'Nabeul', coords: [10.7357, 36.4513] },
];

// spec : index dans SPECIALITES ; cab : index dans CABINETS
const DOCTORS = [
  { nom: 'Sami Ben Salah', slug: 'ben.salah', spec: 0, cab: 3, tarif: 35, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Leila Trabelsi', slug: 'trabelsi', spec: 1, cab: 2, tarif: 50, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Karim Gharbi', slug: 'gharbi', spec: 1, cab: 3, tarif: 60, langues: ['arabe', 'français', 'anglais'], conv: false, valide: true },
  { nom: 'Nadia Mansouri', slug: 'mansouri', spec: 2, cab: 0, tarif: 45, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Hichem Jlassi', slug: 'jlassi', spec: 3, cab: 1, tarif: 80, langues: ['arabe', 'français', 'anglais'], conv: false, valide: true },
  { nom: 'Amel Khelifi', slug: 'khelifi', spec: 4, cab: 0, tarif: 70, langues: ['français', 'anglais'], conv: false, valide: true },
  { nom: 'Rim Bouzid', slug: 'bouzid', spec: 5, cab: 1, tarif: 65, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Walid Chaabane', slug: 'chaabane', spec: 0, cab: 4, tarif: 35, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Sana Dridi', slug: 'dridi', spec: 2, cab: 4, tarif: 45, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Anis Hammami', slug: 'hammami', spec: 1, cab: 4, tarif: 55, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Fatma Zouari', slug: 'zouari', spec: 0, cab: 5, tarif: 30, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Mehdi Ayari', slug: 'ayari', spec: 3, cab: 5, tarif: 75, langues: ['arabe', 'français'], conv: true, valide: true, conge: true },
  { nom: 'Salma Hamdi', slug: 'hamdi', spec: 2, cab: 6, tarif: 40, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Youssef Ouertani', slug: 'ouertani', spec: 5, cab: 6, tarif: 60, langues: ['arabe', 'français'], conv: false, valide: true },
  { nom: 'Inès Bejaoui', slug: 'bejaoui', spec: 4, cab: 7, tarif: 65, langues: ['arabe', 'français', 'anglais'], conv: false, valide: true },
  { nom: 'Tarek Rezgui', slug: 'rezgui', spec: 0, cab: 7, tarif: 35, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Marwa Sassi', slug: 'sassi', spec: 3, cab: 2, tarif: 80, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Bilel Karray', slug: 'karray', spec: 4, cab: 3, tarif: 60, langues: ['arabe', 'français'], conv: true, valide: true },
  { nom: 'Ahmed Msakni', slug: 'msakni', spec: 0, cab: 0, tarif: 35, langues: ['arabe', 'français'], conv: true, valide: false },
];

const FIRST = ['Mohamed', 'Ahmed', 'Youssef', 'Ali', 'Omar', 'Karim', 'Walid', 'Hatem', 'Nizar', 'Slim',
  'Fatma', 'Amina', 'Sarra', 'Ines', 'Yasmine', 'Rania', 'Mariem', 'Nour', 'Salma', 'Hela',
  'Khaled', 'Sofiene', 'Anis', 'Mehdi', 'Rim', 'Olfa', 'Dorra', 'Imen', 'Wafa', 'Chiraz'];
const LAST = ['Gharbi', 'Mejri', 'Ferchichi', 'Belhadj', 'Cherif', 'Dhaouadi', 'Nasri', 'Haddad', 'Mrad', 'Soltani'];
const PROCHES = ['Adam', 'Lina', 'Yassine', 'Mariam', 'Eya', 'Ayoub', 'Jawher', 'Sirine', 'Hamza', 'Nada'];
const MOTIFS = ['Première consultation', 'Consultation de suivi', 'Contrôle', "Renouvellement d'ordonnance", 'Certificat médical', 'Douleur'];
const NOTES = ['Note de test : suivi à revoir dans 3 mois.', 'Note de test : examen clinique normal.', 'Note de test : analyses demandées.'];

// ---------- Programme principal ----------
await connectDB();

if (mongoose.connection.name !== 'tabibi') {
  console.error(`Abandon : la base connectée est "${mongoose.connection.name}", pas "tabibi".`);
  process.exit(1);
}

console.log('Nettoyage des collections...');
await Promise.all(Object.values(models).map((M) => M.deleteMany({})));

const hash = await bcrypt.hash(PASSWORD, 10);
const now = new Date();
const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

// Utilisateurs et référentiels
const admin = { _id: oid(), nom: 'Administrateur Tabibi', email: 'admin@tabibi.tn', telephone: phone(), motDePasse: hash, role: 'ADMIN' };

const specialiteDocs = SPECIALITES.map((s) => ({ _id: oid(), ...s }));

const secretaryUsers = CABINETS.map((c, i) => ({
  _id: oid(), nom: `Secrétaire ${c.ville} ${i + 1}`, email: `secretaire${i + 1}@tabibi.tn`,
  telephone: phone(), motDePasse: hash, role: 'SECRETAIRE',
}));

const cabinetDocs = CABINETS.map((c, i) => ({
  _id: oid(), nom: c.nom, adresse: c.adresse, ville: c.ville,
  location: { type: 'Point', coordinates: c.coords },
  secretaires: [secretaryUsers[i]._id],
}));

const doctorUsers = DOCTORS.map((d) => ({
  _id: oid(), nom: d.nom, email: `dr.${d.slug}@tabibi.tn`,
  telephone: phone(), motDePasse: hash, role: 'MEDECIN',
}));

const doctorDocs = DOCTORS.map((d, i) => ({
  _id: oid(), user: doctorUsers[i]._id, specialite: specialiteDocs[d.spec]._id,
  numeroOrdre: `TN-${10000 + i * 7}`, cabinet: cabinetDocs[d.cab]._id,
  tarif: d.tarif, langues: d.langues, conventionne: d.conv, valide: d.valide,
}));

// Patients : 30 comptes + 10 proches
const patientUsers = Array.from({ length: 30 }, (_, i) => ({
  _id: oid(), nom: `${FIRST[i]} ${LAST[i % 10]}`, email: `patient${i + 1}@tabibi.tn`,
  telephone: phone(), motDePasse: hash, role: 'PATIENT',
}));

const patientDocs = patientUsers.map((u) => ({
  _id: oid(), user: u._id, titulaire: u._id, nom: u.nom,
  dateNaissance: randomDate(1960, 2002), absences: [],
}));
PROCHES.forEach((prenom, i) => {
  patientDocs.push({
    _id: oid(), titulaire: patientUsers[i]._id, nom: `${prenom} ${LAST[i % 10]}`,
    dateNaissance: randomDate(2008, 2022), absences: [],
  });
});

// Agendas types : lundi-vendredi (9h-12h et 14h-17h), + samedi matin pour 1 médecin sur 3
const scheduleDocs = [];
doctorDocs.forEach((d, i) => {
  const duree = DOCTORS[i].spec === 0 ? 20 : 30;
  for (let dow = 1; dow <= 5; dow++) {
    scheduleDocs.push({ medecin: d._id, jourSemaine: dow, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: duree });
    scheduleDocs.push({ medecin: d._id, jourSemaine: dow, heureDebut: '14:00', heureFin: '17:00', dureeConsultation: duree });
  }
  if (i % 3 === 0) {
    scheduleDocs.push({ medecin: d._id, jourSemaine: 6, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: duree });
  }
});

// Absences : le cardiologue de Gabès est en congé pendant 11 jours
const absenceDocs = [];
doctorDocs.forEach((d, i) => {
  if (DOCTORS[i].conge) {
    absenceDocs.push({
      medecin: d._id, debut: toUtc(todayMs, '00:00'), fin: toUtc(todayMs + 11 * DAY, '23:59'), motif: 'Congés annuels',
    });
  }
});

// Rendez-vous : 2 semaines passées + 2 semaines à venir
const pastStatut = () => {
  const r = rand();
  if (r < 0.70) return 'HONORE';
  if (r < 0.82) return 'ABSENT';
  if (r < 0.92) return 'ANNULE_PATIENT';
  return 'ANNULE_CABINET';
};
const futureStatut = () => {
  const r = rand();
  if (r < 0.50) return 'RESERVE';
  if (r < 0.90) return 'CONFIRME';
  if (r < 0.96) return 'ANNULE_PATIENT';
  return 'ANNULE_CABINET';
};
const maxAbsences = (p) => {
  if (p === patientDocs[0] || p === patientDocs[30]) return 0; // patient1 et Adam
  if (p === patientDocs[1]) return Infinity; // patient2 : pour montrer le blocage
  return 2;
};

const appointmentDocs = [];
const noteDocs = [];
const upcoming = new Map(); // "patient-medecin" -> nb de rendez-vous à venir actifs

doctorDocs.forEach((d, i) => {
  const blocks = scheduleDocs.filter((s) => s.medecin.equals(d._id));
  const doctorAbsences = absenceDocs.filter((a) => a.medecin.equals(d._id));
  const secretary = secretaryUsers[DOCTORS[i].cab];

  for (let off = -14; off <= 14; off++) {
    const dayMs = todayMs + off * DAY;
    const dow = new Date(dayMs).getUTCDay();

    for (const b of blocks.filter((x) => x.jourSemaine === dow)) {
      for (let m = toMin(b.heureDebut); m + b.dureeConsultation <= toMin(b.heureFin); m += b.dureeConsultation) {
        const debut = toUtc(dayMs, fmt(m));
        const fin = new Date(debut.getTime() + b.dureeConsultation * 60000);
        const isPast = fin < now;

        if (doctorAbsences.some((a) => debut >= a.debut && debut <= a.fin)) continue;
        if (rand() > (isPast ? 0.5 : 0.35)) continue;

        // Choix du patient (max 2 rendez-vous à venir par patient chez le même médecin)
        let patient = null;
        for (let t = 0; t < 15; t++) {
          const candidate = pick(patientDocs);
          const key = `${candidate._id}-${d._id}`;
          if (isPast || (upcoming.get(key) || 0) < 2) { patient = candidate; break; }
        }
        if (!patient) continue;

                let statut = isPast ? pastStatut() : futureStatut();
        if (statut === 'ABSENT' && patient.absences.length >= maxAbsences(patient)) statut = 'HONORE';
        const actif = !statut.startsWith('ANNULE');
        if (!isPast && actif) {
          const key = `${patient._id}-${d._id}`;
          upcoming.set(key, (upcoming.get(key) || 0) + 1);
        }

        const creePar = rand() < 0.3 ? secretary._id : patient.titulaire;
        const historique = [{ statut: 'RESERVE', date: new Date(debut.getTime() - 3 * DAY), par: creePar }];
        if (statut !== 'RESERVE') {
          historique.push({
            statut,
            date: isPast ? fin : now,
            par: statut === 'HONORE' || statut === 'ABSENT' ? d.user : creePar,
          });
        }

        const apt = { _id: oid(), medecin: d._id, patient: patient._id, debut, fin, motif: pick(MOTIFS), statut, actif, creePar, historique };
        appointmentDocs.push(apt);

        if (statut === 'ABSENT') patient.absences.push(debut);
        if (statut === 'HONORE' && rand() < 0.4) {
          noteDocs.push({ appointment: apt._id, medecin: d._id, contenu: pick(NOTES) });
        }
      }
    }
  }
});

// Liste d'attente : 3 patients pour le premier jour travaillé à venir du Dr Ben Salah
const waitlistDocs = [];
const wlDoctor = doctorDocs[0];
for (let off = 1; off <= 14; off++) {
  const dayMs = todayMs + off * DAY;
  const dow = new Date(dayMs).getUTCDay();
  if (scheduleDocs.some((s) => s.medecin.equals(wlDoctor._id) && s.jourSemaine === dow)) {
    patientDocs.slice(0, 3).forEach((p, idx) => {
      waitlistDocs.push({ medecin: wlDoctor._id, patient: p._id, jour: toUtc(dayMs, '00:00'), rang: idx + 1 });
    });
    break;
  }
}

// Insertion
console.log('Insertion des données...');
await User.insertMany([admin, ...secretaryUsers, ...doctorUsers, ...patientUsers]);
await Specialite.insertMany(specialiteDocs);
await Cabinet.insertMany(cabinetDocs);
await Doctor.insertMany(doctorDocs);
await Patient.insertMany(patientDocs);
await Schedule.insertMany(scheduleDocs);
await Absence.insertMany(absenceDocs);
await Appointment.insertMany(appointmentDocs);
await ConsultationNote.insertMany(noteDocs);
await Waitlist.insertMany(waitlistDocs);

// Résumé
for (const [name, M] of Object.entries(models)) {
  console.log(`  ${name.padEnd(17)} ${await M.countDocuments()}`);
}
console.log(`Patients avec 3 absences ou plus : ${patientDocs.filter((p) => p.absences.length >= 3).length}`);
console.log(`\nMot de passe de tous les comptes : ${PASSWORD}`);
console.log('Comptes de test :');
console.log('  admin@tabibi.tn           (administrateur)');
console.log('  dr.ben.salah@tabibi.tn    (médecin, Sfax)');
console.log('  secretaire4@tabibi.tn     (secrétaire du cabinet de Dr Ben Salah)');
console.log('  patient1@tabibi.tn        (patient, avec son fils Adam)');

await mongoose.disconnect();