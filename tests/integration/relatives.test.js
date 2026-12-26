process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_proches';

const { default: mongoose } = await import('mongoose');
const { default: request } = await import('supertest');
const { User } = await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');
const { default: app } = await import('../../src/app.js');

const u = {};
const bearer = (user) => `Bearer ${signAccessToken(user)}`;
const lister = (user) => request(app).get('/api/patients/relatives').set('Authorization', bearer(user));
const ajouter = (user, corps) =>
  request(app).post('/api/patients/relatives').set('Authorization', bearer(user)).send(corps);

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_proches') {
    throw new Error(`Base inattendue (${mongoose.connection.name}) : abandon.`);
  }
  await mongoose.connection.dropDatabase();
  for (const [cle, role] of [['patient', 'PATIENT'], ['autre', 'PATIENT'], ['medecin', 'MEDECIN']]) {
    u[cle] = await User.create({
      nom: `Test ${cle}`, email: `${cle}@test.tn`, role, motDePasse: 'MotDePasse#123', actif: true,
    });
  }
}, 30000);

afterAll(async () => {
  if (mongoose.connection.name === 'tabibi_test_proches') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('un patient ajoute un proche et le retrouve', async () => {
  const res = await ajouter(u.patient, { nom: 'Adam Test', dateNaissance: '2016-03-02' });
  expect(res.status).toBe(201);
  expect((await lister(u.patient)).body.map((p) => p.nom)).toEqual(['Adam Test']);
});

test('un autre patient ne voit pas ce proche, même en envoyant « titulaire »', async () => {
  await ajouter(u.autre, { nom: 'Sara Test', dateNaissance: '2018-01-01', titulaire: u.patient.id });
  expect((await lister(u.autre)).body.map((p) => p.nom)).toEqual(['Sara Test']);
  expect((await lister(u.patient)).body.map((p) => p.nom)).toEqual(['Adam Test']);
});

test('date de naissance dans le futur : 400', async () => {
  expect((await ajouter(u.patient, { nom: 'Futur', dateNaissance: '2999-01-01' })).status).toBe(400);
});

test('sans token : 401 ; médecin : 403', async () => {
  expect((await request(app).get('/api/patients/relatives')).status).toBe(401);
  expect((await lister(u.medecin)).status).toBe(403);
});