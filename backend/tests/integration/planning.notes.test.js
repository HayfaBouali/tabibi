import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_planning';

const { default: app } = await import('../../src/app.js');
const { User, Specialite, Cabinet, Doctor, Patient, Schedule, Appointment, ConsultationNote } =
  await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');
const { tunisToUtc, tunisDateString } = await import('../../src/utils/timezone.js');

const SECRET = 'SECRET-NOTE-CONFIDENTIELLE';
const HOUR = 3600 * 1000;
let day, d1, apptDone, apptCancelled;
const t = {};

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const get = (token, url) => request(app).get(url).set(auth(token));
const put = (token, id, contenu) =>
  request(app).put(`/api/appointments/${id}/note`).set(auth(token)).send({ contenu });

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_planning') throw new Error('Mauvaise base : abandon');
  await Promise.all([Appointment.init(), ConsultationNote.init()]);
  await mongoose.connection.dropDatabase();
  for (const M of [Appointment, ConsultationNote]) {
    await M.createCollection();
    await M.syncIndexes();
  }

  const mkUser = (nom, email, role) => User.create({ nom, email, motDePasse: 'x', role });
  const [docU1, docU2, sec1, sec2, pat] = await Promise.all([
    mkUser('Dr Un', 'd1@test.tn', 'MEDECIN'),
    mkUser('Dr Deux', 'd2@test.tn', 'MEDECIN'),
    mkUser('Secrétaire 1', 's1@test.tn', 'SECRETAIRE'),
    mkUser('Secrétaire 2', 's2@test.tn', 'SECRETAIRE'),
    mkUser('Patient P1', 'p1@test.tn', 'PATIENT'),
  ]);

  const specialite = await Specialite.create({ nom: 'Test' });
  const location = { type: 'Point', coordinates: [10.1, 33.88] };
  const cab1 = await Cabinet.create({ nom: 'Cabinet 1', adresse: 'Rue 1', ville: 'Gabès', location, secretaires: [sec1._id] });
  const cab2 = await Cabinet.create({ nom: 'Cabinet 2', adresse: 'Rue 2', ville: 'Sfax', location, secretaires: [sec2._id] });

  d1 = await Doctor.create({ user: docU1._id, specialite: specialite._id, numeroOrdre: 'T-4', cabinet: cab1._id, tarif: 30, valide: true });
  await Doctor.create({ user: docU2._id, specialite: specialite._id, numeroOrdre: 'T-5', cabinet: cab2._id, tarif: 30, valide: true });
  await Schedule.insertMany(
    [0, 1, 2, 3, 4, 5, 6].map((j) => ({
      medecin: d1._id, jourSemaine: j, heureDebut: '09:00', heureFin: '10:00', dureeConsultation: 30,
    }))
  );

  const patient = await Patient.create({ user: pat._id, titulaire: pat._id, nom: 'Patient P1' });

  day = tunisDateString(new Date(Date.now() + 2 * 24 * HOUR));
  const mkAppt = (debut, fin, statut, actif) =>
    Appointment.create({ medecin: d1._id, patient: patient._id, debut, fin, statut, actif, creePar: pat._id });
  apptDone = await mkAppt(tunisToUtc(day, '09:00'), tunisToUtc(day, '09:30'), 'HONORE', true);
  apptCancelled = await mkAppt(tunisToUtc(day, '09:30'), tunisToUtc(day, '10:00'), 'ANNULE_PATIENT', false);

  Object.assign(t, {
    doc1: signAccessToken(docU1), doc2: signAccessToken(docU2),
    sec1: signAccessToken(sec1), sec2: signAccessToken(sec2), pat: signAccessToken(pat),
  });
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_planning') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Planning du jour', () => {
  test('le médecin voit son planning : rendez-vous actifs et créneaux libres', async () => {
    const res = await get(t.doc1, `/api/planning?jour=${day}`);
    expect(res.status).toBe(200);
    expect(res.body.rendezVous).toHaveLength(1); // le rendez-vous annulé n'apparaît pas
    expect(res.body.rendezVous[0]).toMatchObject({ heure: '09:00', patient: 'Patient P1', statut: 'HONORE' });
    expect(res.body.creneauxLibres.map((s) => s.heure)).toEqual(['09:30']);
  });

  test('la secrétaire voit uniquement les médecins de son cabinet', async () => {
    const ok = await get(t.sec1, `/api/planning?jour=${day}&medecin=${d1._id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.rendezVous).toHaveLength(1);

    expect((await get(t.sec2, `/api/planning?jour=${day}&medecin=${d1._id}`)).status).toBe(403);
    expect((await get(t.sec1, `/api/planning?jour=${day}`)).status).toBe(400); // medecin manquant
    expect((await get(t.pat, `/api/planning?jour=${day}`)).status).toBe(403);
  });
});

describe('Notes de consultation', () => {
  test('le médecin écrit puis modifie sa note : une seule note par rendez-vous', async () => {
    expect((await put(t.doc1, apptDone._id, SECRET)).status).toBe(200);
    expect((await put(t.doc1, apptDone._id, `${SECRET} (corrigée)`)).status).toBe(200);
    expect(await ConsultationNote.countDocuments({ appointment: apptDone._id })).toBe(1);

    const res = await get(t.doc1, `/api/appointments/${apptDone._id}/note`);
    expect(res.status).toBe(200);
    expect(res.body.contenu).toBe(`${SECRET} (corrigée)`);
  });

  test('pas de note pour un patient qui n\'est pas venu', async () => {
    const res = await put(t.doc1, apptCancelled._id, 'test');
    expect(res.status).toBe(409);
  });

  test("un autre médecin ne peut ni lire ni écrire la note (404)", async () => {
    expect((await get(t.doc2, `/api/appointments/${apptDone._id}/note`)).status).toBe(404);
    expect((await put(t.doc2, apptDone._id, 'intrusion')).status).toBe(404);
  });

  test('le patient et la secrétaire n\'accèdent jamais aux notes', async () => {
    for (const token of [t.pat, t.sec1]) {
      expect((await get(token, `/api/appointments/${apptDone._id}/note`)).status).toBe(403);
      expect((await put(token, apptDone._id, 'x')).status).toBe(403);
    }

    // le texte de la note n'apparaît dans aucune autre réponse de l'API
    const responses = [
      await get(t.pat, '/api/appointments/mine?periode=tous'),
      await get(t.sec1, `/api/planning?jour=${day}&medecin=${d1._id}`),
      await get(t.doc1, `/api/planning?jour=${day}`),
    ];
    for (const r of responses) {
      expect(r.status).toBe(200);
      expect(JSON.stringify(r.body)).not.toContain('SECRET-NOTE');
    }
  });
});