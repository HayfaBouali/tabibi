import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_waitlist';

const { default: app } = await import('../../src/app.js');
const { User, Specialite, Cabinet, Doctor, Patient, Schedule, Appointment, Waitlist } =
  await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');
const { tunisDateString } = await import('../../src/utils/timezone.js');

const HOUR = 3600 * 1000;
const who = {};
let doctor, day, freeDay, slot0, slot1, apptA, apptB;
const entry = {};

const auth = (t) => ({ Authorization: `Bearer ${t}` });

const makePatient = async (key) => {
  const u = await User.create({ nom: `Patient ${key}`, email: `${key.toLowerCase()}@test.tn`, motDePasse: 'x', role: 'PATIENT' });
  const p = await Patient.create({ user: u._id, titulaire: u._id, nom: u.nom });
  who[key] = { patient: p, token: signAccessToken(u) };
};

const slotsOf = async (d) =>
  (await request(app).get(`/api/doctors/${doctor._id}/slots?from=${d}&to=${d}`)).body.slots;
const book = (key, debut) =>
  request(app).post('/api/appointments').set(auth(who[key].token)).send({ medecin: String(doctor._id), debut });
const cancel = (key, id) =>
  request(app).patch(`/api/appointments/${id}/cancel`).set(auth(who[key].token));
const join = (key, jour) =>
  request(app).post('/api/waitlist').set(auth(who[key].token)).send({ medecin: String(doctor._id), jour });
const myList = async (key) =>
  (await request(app).get('/api/waitlist/mine').set(auth(who[key].token))).body;
const accept = (key, id) =>
  request(app).post(`/api/waitlist/${id}/accept`).set(auth(who[key].token));

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_waitlist') throw new Error('Mauvaise base : abandon');
  await Promise.all([Appointment.init(), Waitlist.init()]);
  await mongoose.connection.dropDatabase();
  for (const M of [Appointment, Waitlist]) {
    await M.createCollection();
    await M.syncIndexes();
  }

  const specialite = await Specialite.create({ nom: 'Test' });
  const cabinet = await Cabinet.create({
    nom: 'Cabinet test', adresse: 'Rue 1', ville: 'Gabès',
    location: { type: 'Point', coordinates: [10.1, 33.88] },
  });
  const docUser = await User.create({ nom: 'Dr Attente', email: 'd@test.tn', motDePasse: 'x', role: 'MEDECIN' });
  doctor = await Doctor.create({
    user: docUser._id, specialite: specialite._id, numeroOrdre: 'T-3', cabinet: cabinet._id, tarif: 30, valide: true,
  });
  // 2 créneaux par jour seulement : un jour est vite complet
  await Schedule.insertMany(
    [0, 1, 2, 3, 4, 5, 6].map((j) => ({
      medecin: doctor._id, jourSemaine: j, heureDebut: '09:00', heureFin: '10:00', dureeConsultation: 30,
    }))
  );

  for (const key of ['A', 'B', 'C', 'E', 'G', 'F']) await makePatient(key);

  day = tunisDateString(new Date(Date.now() + 3 * 24 * HOUR));
  freeDay = tunisDateString(new Date(Date.now() + 4 * 24 * HOUR));

  [slot0, slot1] = await slotsOf(day);
  const a = await book('A', slot0.debut);
  const b = await book('B', slot1.debut);
  expect([a.status, b.status]).toEqual([201, 201]); // le jour est maintenant complet
  apptA = a.body.id;
  apptB = b.body.id;
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_waitlist') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe("Liste d'attente", () => {
  test("pas d'inscription sur un jour qui a encore des créneaux libres", async () => {
    const res = await join('C', freeDay);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/créneaux/);
  });

  test("jour complet : inscription par ordre d'arrivée, sans doublon", async () => {
    for (const [i, key] of ['C', 'E', 'G'].entries()) {
      const res = await join(key, day);
      expect(res.status).toBe(201);
      expect(res.body.rang).toBe(i + 1);
      entry[key] = res.body.id;
    }
    expect((await join('C', day)).status).toBe(409);
  });

  test("une annulation notifie le premier de la liste et lui réserve le créneau", async () => {
    expect((await cancel('A', apptA)).status).toBe(200);

    const offer = (await myList('C')).find((e) => e.id === entry.C);
    expect(offer.statut).toBe('NOTIFIE');
    expect(new Date(offer.offre.debut).getTime()).toBe(new Date(slot0.debut).getTime());
    expect((await myList('E')).find((e) => e.id === entry.E).statut).toBe('EN_ATTENTE');

    // pendant l'offre, le créneau est invisible et impossible à réserver
    expect((await slotsOf(day)).map((s) => s.debut)).not.toContain(slot0.debut);
    expect((await book('F', slot0.debut)).status).toBe(409);
  });

  test('le patient notifié accepte : le rendez-vous est créé', async () => {
    const res = await accept('C', entry.C);
    expect(res.status).toBe(201);
    expect(new Date(res.body.debut).getTime()).toBe(new Date(slot0.debut).getTime());
    expect((await Waitlist.findById(entry.C)).statut).toBe('ACCEPTE');
    expect(
      await Appointment.countDocuments({ medecin: doctor._id, debut: new Date(slot0.debut), actif: true })
    ).toBe(1);
  });

  test("un autre patient ne peut pas accepter l'offre d'un tiers (404)", async () => {
    expect((await accept('G', entry.E)).status).toBe(404);
  });

  test("offre expirée : elle passe au patient suivant", async () => {
    expect((await cancel('B', apptB)).status).toBe(200); // le créneau est offert à E (rang 2)
    expect((await myList('E')).find((e) => e.id === entry.E).statut).toBe('NOTIFIE');

    // on simule les 30 minutes écoulées
    await Waitlist.updateOne({ _id: entry.E }, { $set: { expireLe: new Date(Date.now() - 1000) } });

    const list = await myList('G'); // la lecture déclenche l'expiration
    expect(list.find((e) => e.id === entry.G).statut).toBe('NOTIFIE');
    expect((await Waitlist.findById(entry.E)).statut).toBe('EXPIRE');

    expect((await accept('E', entry.E)).status).toBe(409);
    expect((await accept('G', entry.G)).status).toBe(201);
  });
});