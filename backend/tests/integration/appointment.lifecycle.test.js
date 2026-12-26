import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_lifecycle';

const { default: app } = await import('../../src/app.js');
const { User, Specialite, Cabinet, Doctor, Patient, Schedule, Appointment } =
  await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');

const HOUR = 3600 * 1000;
let doctor, patientA, patientB, tokens;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const loadSlots = async () =>
  (await request(app).get(`/api/doctors/${doctor._id}/slots`)).body.slots;
const farSlots = async () =>
  (await loadSlots()).filter((s) => new Date(s.debut).getTime() > Date.now() + 13 * HOUR);

const book = (token, debut) =>
  request(app).post('/api/appointments').set(auth(token)).send({ medecin: String(doctor._id), debut });
const patch = (token, id, action, body) =>
  request(app).patch(`/api/appointments/${id}/${action}`).set(auth(token)).send(body);

// Insère un rendez-vous directement (pour créer des cas passés ou très proches)
const insertAppt = (patient, debut, statut = 'RESERVE') =>
  Appointment.create({
    medecin: doctor._id, patient: patient._id, debut, fin: new Date(debut.getTime() + 20 * 60000),
    statut, actif: true, creePar: patient.titulaire,
  });

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_lifecycle') throw new Error('Mauvaise base : abandon');
  await Appointment.init();
  await mongoose.connection.dropDatabase();
  await Appointment.createCollection();
  await Appointment.syncIndexes();

  const specialite = await Specialite.create({ nom: 'Test' });
  const secUser = await User.create({ nom: 'Secrétaire', email: 's@test.tn', motDePasse: 'x', role: 'SECRETAIRE' });
  const cabinet = await Cabinet.create({
    nom: 'Cabinet test', adresse: 'Rue 1', ville: 'Gabès',
    location: { type: 'Point', coordinates: [10.1, 33.88] }, secretaires: [secUser._id],
  });
  const docUser = await User.create({ nom: 'Dr Cycle', email: 'd@test.tn', motDePasse: 'x', role: 'MEDECIN' });
  doctor = await Doctor.create({
    user: docUser._id, specialite: specialite._id, numeroOrdre: 'T-2', cabinet: cabinet._id, tarif: 30, valide: true,
  });
  await Schedule.insertMany(
    [0, 1, 2, 3, 4, 5, 6].map((j) => ({
      medecin: doctor._id, jourSemaine: j, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: 30,
    }))
  );

  const uA = await User.create({ nom: 'Patient A', email: 'a@test.tn', motDePasse: 'x', role: 'PATIENT' });
  const uB = await User.create({ nom: 'Patient B', email: 'b@test.tn', motDePasse: 'x', role: 'PATIENT' });
  patientA = await Patient.create({ user: uA._id, titulaire: uA._id, nom: uA.nom });
  patientB = await Patient.create({ user: uB._id, titulaire: uB._id, nom: uB.nom });

  tokens = {
    A: signAccessToken(uA), B: signAccessToken(uB),
    secretaire: signAccessToken(secUser), medecin: signAccessToken(docUser),
  };
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_lifecycle') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Cycle de vie', () => {
  test('un patient annule à plus de 12 h : le créneau est libéré', async () => {
    const slot = (await farSlots())[0];
    const created = await book(tokens.A, slot.debut);
    expect(created.status).toBe(201);

    const res = await patch(tokens.A, created.body.id, 'cancel');
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('ANNULE_PATIENT');
    expect((await loadSlots()).map((s) => s.debut)).toContain(slot.debut);
  });

  test('un patient ne peut pas annuler à moins de 12 h', async () => {
    const apt = await insertAppt(patientA, new Date(Date.now() + 2 * HOUR));
    const res = await patch(tokens.A, apt._id, 'cancel');
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/12 h/);
  });

  test('la secrétaire peut annuler à moins de 12 h (ANNULE_CABINET)', async () => {
    const apt = await Appointment.findOne({ patient: patientA._id, actif: true });
    const res = await patch(tokens.secretaire, apt._id, 'cancel');
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('ANNULE_CABINET');
  });

  test('un autre patient ne voit pas le rendez-vous (404)', async () => {
    const apt = await insertAppt(patientA, new Date(Date.now() + 4 * 24 * HOUR));
    const res = await patch(tokens.B, apt._id, 'cancel');
    expect(res.status).toBe(404);
  });

  test("déplacer : le nouveau créneau est réservé, l'ancien est libéré", async () => {
    const [x, y] = await farSlots();
    const first = await book(tokens.A, x.debut);
    expect(first.status).toBe(201);

    const moved = await request(app)
      .post(`/api/appointments/${first.body.id}/reschedule`)
      .set(auth(tokens.A))
      .send({ debut: y.debut });
    expect(moved.status).toBe(200);
    expect(moved.body.statut).toBe('RESERVE');
    expect(new Date(moved.body.debut).toISOString()).toBe(new Date(y.debut).toISOString());

    expect((await Appointment.findById(first.body.id)).statut).toBe('ANNULE_PATIENT');
    const after = (await loadSlots()).map((s) => s.debut);
    expect(after).toContain(x.debut);
    expect(after).not.toContain(y.debut);
  });

  test('le patient confirme son rendez-vous : le créneau reste occupé', async () => {
    const apt = await Appointment.findOne({
      patient: patientA._id, actif: true, statut: 'RESERVE',
      debut: { $gt: new Date(Date.now() + 13 * HOUR) },
    });
    const res = await patch(tokens.A, apt._id, 'confirm');
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('CONFIRME');
    expect((await Appointment.findById(apt._id)).actif).toBe(true);
  });

  test('le médecin marque venu / absent après la consultation', async () => {
    const venu = await insertAppt(patientA, new Date(Date.now() - 5 * HOUR));
    const absent = await insertAppt(patientA, new Date(Date.now() - 3 * HOUR));

    const r1 = await patch(tokens.medecin, venu._id, 'attendance', { statut: 'HONORE' });
    expect(r1.status).toBe(200);
    expect(r1.body.statut).toBe('HONORE');

    const r2 = await patch(tokens.medecin, absent._id, 'attendance', { statut: 'ABSENT' });
    expect(r2.status).toBe(200);
    expect((await Patient.findById(patientA._id)).absences).toHaveLength(1);

    // un statut final ne peut plus changer
    const again = await patch(tokens.medecin, venu._id, 'attendance', { statut: 'ABSENT' });
    expect(again.status).toBe(409);
  });

  test('le médecin ne peut pas marquer un rendez-vous futur', async () => {
    const future = await insertAppt(patientB, new Date(Date.now() + 3 * 24 * HOUR));
    const res = await patch(tokens.medecin, future._id, 'attendance', { statut: 'HONORE' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/pas encore eu lieu/);
  });
});