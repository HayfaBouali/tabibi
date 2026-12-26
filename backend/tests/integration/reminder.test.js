process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_rappels';

const { default: mongoose } = await import('mongoose');
const { Specialite, Cabinet, User, Doctor, Patient, Appointment } = await import('../../src/models/index.js');
const { envoyerRappels } = await import('../../src/services/reminder.service.js');
const { tunisToUtc } = await import('../../src/utils/timezone.js');

const a = (heure, jour = '2030-01-10') => tunisToUtc(jour, heure);
let mails = [];
const envoyer = async (mail) => { mails.push(mail); };
let monRdv;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_rappels') throw new Error('Base inattendue : abandon.');
  await mongoose.connection.dropDatabase();

  const creerUser = (nom, email, role) => User.create({ nom, email, role, motDePasse: 'x' });
  const compte = await creerUser('Amel', 'amel@test.tn', 'PATIENT');
  const compteMedecin = await creerUser('Leila', 'leila@test.tn', 'MEDECIN');
  const specialite = await Specialite.create({ nom: 'Dentiste' });
  const cabinet = await Cabinet.create({
    nom: 'Cabinet', adresse: '1 rue A', ville: 'Sfax', location: { coordinates: [10.7, 34.7] },
  });
  const medecin = await Doctor.create({
    user: compteMedecin._id, specialite: specialite._id, cabinet: cabinet._id, numeroOrdre: 'T1', tarif: 50,
  });
  const moi = await Patient.create({ user: compte._id, titulaire: compte._id, nom: 'Amel' });
  const proche = await Patient.create({ titulaire: compte._id, nom: 'Youssef' });
  const creerRdv = (patient, debut, autres = {}) => Appointment.create({
    medecin: medecin._id, patient: patient._id, debut, fin: new Date(debut.getTime() + 30 * 60000),
    motif: 'Motif privé', statut: 'CONFIRME', creePar: compte._id, ...autres,
  });
  monRdv = await creerRdv(moi, a('09:30'));
  await creerRdv(proche, a('10:00'));
  await creerRdv(moi, a('10:30'), { actif: false, statut: 'ANNULE_PATIENT' });
  await creerRdv(moi, a('09:30', '2030-01-11'));
}, 30000);

beforeEach(() => { mails = []; });

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_rappels') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('rien avant 07:00', async () => {
  expect(await envoyerRappels({ maintenant: a('06:59'), envoyer })).toBe(0);
});

test("un échec d'envoi permet de réessayer", async () => {
  const panne = async () => { throw new Error('panne'); };
  expect(await envoyerRappels({ maintenant: a('08:00'), envoyer: panne })).toBe(0);
  expect((await Appointment.findById(monRdv._id)).rappelPour).toBeUndefined();
});

test("seulement les rendez-vous actifs du jour, sans le motif", async () => {
  expect(await envoyerRappels({ maintenant: a('08:00'), envoyer })).toBe(2);
  expect(mails.map((m) => m.to)).toEqual(['amel@test.tn', 'amel@test.tn']);
  expect(JSON.stringify(mails)).not.toContain('Motif privé');
});

test('pas de doublon, mais nouveau rappel si le rendez-vous est déplacé', async () => {
  expect(await envoyerRappels({ maintenant: a('08:01'), envoyer })).toBe(0);
  await Appointment.updateOne({ _id: monRdv._id }, { debut: a('11:00'), fin: a('11:30') });
  expect(await envoyerRappels({ maintenant: a('08:02'), envoyer })).toBe(1);
});