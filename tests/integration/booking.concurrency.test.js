import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

// Base de test séparée : la base "tabibi" n'est jamais touchée.
// L'import dynamique garantit que cette variable est lue avant le chargement de l'application.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test';

const { default: app } = await import('../../src/app.js');
const { User, Specialite, Cabinet, Doctor, Patient, Schedule, Appointment } =
  await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');

const CONCURRENT = 10;
let doctor;
let patients = [];
let slots = [];

const loadSlots = async () => {
  const res = await request(app).get(`/api/doctors/${doctor._id}/slots`); // 7 prochains jours
  return res.body.slots;
};

const book = (token, debut) =>
  request(app)
    .post('/api/appointments')
    .set('Authorization', `Bearer ${token}`)
    .send({ medecin: String(doctor._id), debut });

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test') throw new Error('Mauvaise base : abandon');

  await Appointment.init();                  // attend la fin de la création automatique des index
  await mongoose.connection.dropDatabase();
  await Appointment.createCollection();
  await Appointment.syncIndexes();           // l'index unique partiel doit exister

  const specialite = await Specialite.create({ nom: 'Test' });
  const cabinet = await Cabinet.create({
    nom: 'Cabinet test', adresse: 'Rue 1', ville: 'Gabès',
    location: { type: 'Point', coordinates: [10.1, 33.88] },
  });
  const docUser = await User.create({ nom: 'Dr Concurrence', email: 'dr@test.tn', motDePasse: 'x', role: 'MEDECIN' });
  doctor = await Doctor.create({
    user: docUser._id, specialite: specialite._id, numeroOrdre: 'T-1',
    cabinet: cabinet._id, tarif: 30, valide: true,
  });
  await Schedule.insertMany(
    [0, 1, 2, 3, 4, 5, 6].map((j) => ({
      medecin: doctor._id, jourSemaine: j, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: 30,
    }))
  );

  // 10 patients pour la course + 1 patient réservé au test de la limite
  for (let i = 0; i <= CONCURRENT; i++) {
    const u = await User.create({ nom: `Patient ${i}`, email: `p${i}@test.tn`, motDePasse: 'x', role: 'PATIENT' });
    const p = await Patient.create({ user: u._id, titulaire: u._id, nom: u.nom });
    patients.push({ patient: p, token: signAccessToken(u) });
  }
  slots = await loadSlots();
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Réservation', () => {
  test('10 réservations simultanées sur le même créneau : une seule réussit', async () => {
    const target = slots[0].debut;
    const results = await Promise.all(
      patients.slice(0, CONCURRENT).map(({ token }) => book(token, target))
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(CONCURRENT - 1);
    expect(
      await Appointment.countDocuments({ medecin: doctor._id, debut: new Date(target), actif: true })
    ).toBe(1);
  });

  test('le créneau réservé disparaît des créneaux libres', async () => {
    const after = await loadSlots();
    expect(after.map((s) => s.debut)).not.toContain(slots[0].debut);
    expect(after).toHaveLength(slots.length - 1);
  });

  test('maximum 2 rendez-vous à venir chez le même médecin', async () => {
    const { token } = patients[CONCURRENT];
    expect((await book(token, slots[1].debut)).status).toBe(201);
    expect((await book(token, slots[2].debut)).status).toBe(201);

    const third = await book(token, slots[3].debut);
    expect(third.status).toBe(409);
    expect(third.body.message).toMatch(/Limite/);
  });
});