import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_dashboard';

const { default: app } = await import('../../src/app.js');
const { User, Specialite, Cabinet, Doctor, Patient, Schedule, Absence, Appointment } =
  await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');
const { tunisToUtc, tunisDateString, addDays, weekdayOf } = await import('../../src/utils/timezone.js');

const HOUR = 3600 * 1000;
const GABES = 'Gab\u00e8s'; // ecrit avec une sequence d'echappement pour rester en ASCII
const t = {};
let week; // lundi de la semaine derniere

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const get = (token, url) => request(app).get(url).set(auth(token));

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_dashboard') throw new Error('Mauvaise base : abandon');
  await Appointment.init();
  await mongoose.connection.dropDatabase();
  await Appointment.createCollection();
  await Appointment.syncIndexes();

  const mkUser = (nom, email, role) => User.create({ nom, email, motDePasse: 'x', role });
  const [admin, docU1, docU2, pat] = await Promise.all([
    mkUser('Admin', 'a@test.tn', 'ADMIN'),
    mkUser('Dr Cardio', 'c@test.tn', 'MEDECIN'),
    mkUser('Dr Dermato', 'd@test.tn', 'MEDECIN'),
    mkUser('Patient D', 'p@test.tn', 'PATIENT'),
  ]);

  const cardio = await Specialite.create({ nom: 'Cardiologie' });
  const dermato = await Specialite.create({ nom: 'Dermatologie' });
  const location = { type: 'Point', coordinates: [10.1, 33.88] };
  const cabGabes = await Cabinet.create({ nom: 'Cabinet Gabes', adresse: 'Rue 1', ville: GABES, location });
  const cabSfax = await Cabinet.create({ nom: 'Cabinet Sfax', adresse: 'Rue 2', ville: 'Sfax', location });

  const doc1 = await Doctor.create({
    user: docU1._id, specialite: cardio._id, numeroOrdre: 'T-6', cabinet: cabGabes._id, tarif: 50, valide: true,
  });
  const doc2 = await Doctor.create({
    user: docU2._id, specialite: dermato._id, numeroOrdre: 'T-7', cabinet: cabSfax._id, tarif: 40, valide: true,
  });

  // 2 creneaux par jour, 7 jours sur 7 : capacite de 14 creneaux par semaine
  for (const d of [doc1, doc2]) {
    await Schedule.insertMany(
      [0, 1, 2, 3, 4, 5, 6].map((j) => ({
        medecin: d._id, jourSemaine: j, heureDebut: '09:00', heureFin: '10:00', dureeConsultation: 30,
      }))
    );
  }

  const today = tunisDateString(new Date());
  week = addDays(today, -((weekdayOf(today) + 6) % 7) - 7);

  // Le cardiologue est absent pendant 12 jours : son premier creneau libre est lointain
  await Absence.create({
    medecin: doc1._id, debut: new Date(Date.now() - HOUR), fin: tunisToUtc(addDays(today, 12)), motif: 'Conges',
  });

  const patient = await Patient.create({ user: pat._id, titulaire: pat._id, nom: 'Patient D' });
  const mk = (doc, offset, heure, statut, actif = true) => {
    const day = addDays(week, offset);
    return Appointment.create({
      medecin: doc._id, patient: patient._id,
      debut: tunisToUtc(day, heure),
      fin: tunisToUtc(day, heure === '09:00' ? '09:30' : '10:00'),
      statut, actif, creePar: pat._id,
    });
  };
  // cardiologue, semaine derniere : 2 venus, 1 absent, 1 annule
  await mk(doc1, 0, '09:00', 'HONORE');
  await mk(doc1, 0, '09:30', 'HONORE');
  await mk(doc1, 1, '09:00', 'ABSENT');
  await mk(doc1, 1, '09:30', 'ANNULE_PATIENT', false);
  // dermatologue, semaine derniere : 2 venus
  await mk(doc2, 2, '09:00', 'HONORE');
  await mk(doc2, 2, '09:30', 'HONORE');

  Object.assign(t, {
    admin: signAccessToken(admin), doc1: signAccessToken(docU1), pat: signAccessToken(pat),
  });
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_dashboard') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Tableau de bord administrateur', () => {
  test('rendez-vous par specialite et par ville (les annules sont exclus)', async () => {
    const res = await get(t.admin, `/api/dashboard/admin?from=${week}&to=${addDays(week, 6)}`);
    expect(res.status).toBe(200);
    expect(res.body.rendezVousParSpecialiteEtVille).toEqual([
      { specialite: 'Cardiologie', ville: GABES, total: 3 },
      { specialite: 'Dermatologie', ville: 'Sfax', total: 2 },
    ]);
  });

  test("delai moyen d'attente avant le premier creneau libre, par specialite", async () => {
    const res = await get(t.admin, '/api/dashboard/admin');
    expect(res.status).toBe(200);
    const delais = Object.fromEntries(res.body.delaiAttenteParSpecialite.map((r) => [r.specialite, r]));
    expect(delais.Cardiologie.delaiMoyenJours).toBeGreaterThan(10);
    expect(delais.Cardiologie.delaiMoyenJours).toBeLessThan(14);
    expect(delais.Dermatologie.delaiMoyenJours).toBeLessThan(2);
  });

  test('filtre par ville, insensible aux accents', async () => {
    const res = await get(t.admin, '/api/dashboard/admin?ville=gabes');
    expect(res.status).toBe(200);
    expect(res.body.delaiAttenteParSpecialite.map((r) => r.specialite)).toEqual(['Cardiologie']);
    expect(res.body.rendezVousParSpecialiteEtVille.every((r) => r.ville === GABES)).toBe(true);
  });
});

describe('Tableau de bord du medecin', () => {
  test('taux de remplissage par semaine', async () => {
    const res = await get(t.doc1, `/api/dashboard/me?from=${week}&to=${addDays(week, 6)}`);
    expect(res.status).toBe(200);
    expect(res.body.semaines).toHaveLength(1);
    expect(res.body.semaines[0]).toMatchObject({
      semaine: week, reserves: 3, capacite: 14, tauxRemplissage: 21.4,
    });
  });

  test("taux d'absenteisme des patients", async () => {
    const res = await get(t.doc1, `/api/dashboard/me?from=${week}&to=${addDays(week, 6)}`);
    expect(res.body.global).toMatchObject({ honores: 2, absents: 1, tauxAbsenteisme: 33.3 });
    expect(res.body.semaines[0].tauxAbsenteisme).toBe(33.3);
  });
});

describe('Acces au tableau de bord', () => {
  test('chaque tableau de bord est reserve a son role', async () => {
    expect((await get(t.pat, '/api/dashboard/admin')).status).toBe(403);
    expect((await get(t.doc1, '/api/dashboard/admin')).status).toBe(403);
    expect((await get(t.admin, '/api/dashboard/me')).status).toBe(403);
    expect((await get(t.pat, '/api/dashboard/me')).status).toBe(403);
    expect((await get(t.admin, '/api/dashboard/admin?from=2026-01-01&to=2027-12-31')).status).toBe(400);
  });
});
