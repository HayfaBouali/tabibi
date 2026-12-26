// Tests d'intégration du serveur MCP, sur une base dédiée.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/tabibi_test_mcp';

const { default: mongoose } = await import('mongoose');
const { default: express } = await import('express');
const { default: request } = await import('supertest');
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
// À VÉRIFIER dans la documentation officielle : InMemoryTransport.createLinkedPair().
const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
const models = await import('../../src/models/index.js');
const { signAccessToken } = await import('../../src/utils/tokens.js');
const { addDays, tunisDateString, tunisToUtc } = await import('../../src/utils/timezone.js');
const { createMcpServer } = await import('../../src/mcp/server.js');
const { resolveContext } = await import('../../src/mcp/context.js');
const { confirmPending, rejectPending } = await import('../../src/services/pendingAction.service.js');
const { default: toolLogsRoutes } = await import('../../src/routes/toolLogs.routes.js');

const {
  Specialite, Cabinet, User, Doctor, Patient, Schedule, Appointment, ConsultationNote,
  PendingAction, ToolLog,
} = models;

const SECRET = 'MOTCLE_SECRET_NOTE_9431';
const aujourdhui = tunisDateString(new Date());
const u = {};
const p = {};
const rdv = {};
let medecin;

// Jeu de données calé sur les schémas du projet (titulaire obligatoire, horaires dans Schedule).
async function creerJeuDeDonnees() {
  const specialite = await Specialite.create({ nom: 'Cardiologie', description: 'Le cœur et les vaisseaux.' });

  const comptes = [
    ['medecin', 'MEDECIN', '20111222'], ['patient', 'PATIENT', '20333444'],
    ['autre', 'PATIENT', '20555666'], ['secretaire', 'SECRETAIRE', '20777888'],
    ['admin', 'ADMIN', '20999000'],
  ];
  for (const [cle, role, telephone] of comptes) {
    u[cle] = await User.create({
      nom: `Test ${cle}`, email: `${cle}@test.tn`, telephone, role,
      motDePasse: 'MotDePasse#123', actif: true,
    });
  }

  const cabinet = await Cabinet.create({
    nom: 'Cabinet du Lac', adresse: '1 rue du Lac', ville: 'Tunis',
    location: { type: 'Point', coordinates: [10.24, 36.83] },
    secretaires: [u.secretaire._id],
  });
  medecin = await Doctor.create({
    user: u.medecin._id, specialite: specialite._id, numeroOrdre: 'ORDRE-77123',
    cabinet: cabinet._id, tarif: 60, langues: ['fr', 'ar'], conventionne: true, valide: true,
  });
  await Schedule.insertMany(
    [0, 1, 2, 3, 4, 5, 6].map((jourSemaine) => ({
      medecin: medecin._id, jourSemaine, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: 30,
    })),
  );

  // Le titulaire est obligatoire : soi-même, ou le compte qui gère le proche.
  p.moi = await Patient.create({
    user: u.patient._id, titulaire: u.patient._id, nom: 'Amel Test', dateNaissance: new Date('1990-05-14'),
  });
  p.proche = await Patient.create({
    titulaire: u.patient._id, nom: 'Youssef Test', dateNaissance: new Date('2016-03-02'),
  });
  p.autre = await Patient.create({
    user: u.autre._id, titulaire: u.autre._id, nom: 'Karim Test', dateNaissance: new Date('1985-11-30'),
  });

  const creerRdv = (patient, jour, heure, creePar) => {
    const debut = new Date(tunisToUtc(jour, heure));
    return Appointment.create({
      medecin: medecin._id, patient: patient._id, debut, fin: new Date(debut.getTime() + 30 * 60000),
      motif: 'Contrôle', statut: 'CONFIRME', actif: true, creePar,
    });
  };
  // Rendez-vous passé : le patient reste sous la limite de 2 rendez-vous à venir par médecin.
  rdv.moi = await creerRdv(p.moi, addDays(aujourdhui, -1), '09:00', u.patient._id);
  rdv.proche = await creerRdv(p.proche, addDays(aujourdhui, 5), '10:00', u.patient._id);
  rdv.autre = await creerRdv(p.autre, aujourdhui, '09:30', u.autre._id);

  await ConsultationNote.create({ appointment: rdv.moi._id, medecin: medecin._id, contenu: `Note ${SECRET}` });
}

const clients = [];

async function connecter(user) {
  const token = await signAccessToken(user);
  const server = createMcpServer({ ...(await resolveContext(token)), token });
  const [coteClient, coteServeur] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'jest', version: '1.0.0' });
  await server.connect(coteServeur);
  await client.connect(coteClient);
  clients.push(client);
  return client;
}

async function appeler(client, name, args = {}) {
  const reponse = await client.callTool({ name, arguments: args });
  const texte = reponse.content[0].text;
  const erreur = reponse.isError === true;
  return { erreur, texte, donnees: erreur ? null : JSON.parse(texte) };
}

const contexte = async (user) => resolveContext(await signAccessToken(user));

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (mongoose.connection.name !== 'tabibi_test_mcp') {
    throw new Error(`Base inattendue (${mongoose.connection.name}) : abandon.`);
  }
  const modeles = Object.values(mongoose.models);
  await Promise.all(modeles.map((modele) => modele.init())); // fin des index automatiques
  await mongoose.connection.dropDatabase();
  await Promise.all(modeles.map((modele) => modele.createIndexes()));
  await creerJeuDeDonnees();
}, 30000);

afterAll(async () => {
  await Promise.all(clients.map((c) => c.close()));
  if (mongoose.connection.name === 'tabibi_test_mcp') await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('(1) un patient ne peut appeler ni planning_du_jour ni statistiques', async () => {
  const patient = await connecter(u.patient);
  for (const [nom, args] of [['planning_du_jour', { medecinId: medecin.id }], ['statistiques', {}]]) {
    const r = await appeler(patient, nom, args);
    expect(r.erreur).toBe(true);
    expect(r.texte).toContain('Accès refusé');
  }
});

test('(2) un patient ne voit que ses rendez-vous et ceux de ses proches', async () => {
  const patient = await connecter(u.patient);
  const r = await appeler(patient, 'mes_rendez_vous');
  expect(r.donnees.rendezVous.map((x) => x.id).sort()).toEqual([rdv.moi.id, rdv.proche.id].sort());
  expect(r.texte).not.toContain('Karim');
});

test('(3) les 7 outils sont listés', async () => {
  const { tools } = await (await connecter(u.patient)).listTools();
  expect(tools.map((t) => t.name).sort()).toEqual([
    'annuler_rendez_vous', 'chercher_medecins', 'creneaux_disponibles', 'mes_rendez_vous',
    'planning_du_jour', 'prendre_rendez_vous', 'statistiques',
  ]);
});

test('(4) réservation : rien sans confirmation, puis une seule exécution', async () => {
  const patient = await connecter(u.patient);
  const from = addDays(aujourdhui, 2);
  const libres = await appeler(patient, 'creneaux_disponibles', {
    medecinId: medecin.id, from, to: addDays(from, 14),
  });
  expect(libres.donnees.creneaux.length).toBeGreaterThan(0);

  const avant = await Appointment.countDocuments();
  const r = await appeler(patient, 'prendre_rendez_vous', {
    medecinId: medecin.id, ...libres.donnees.creneaux[0], motif: 'Contrôle', confirme: true,
  });
  expect(r.donnees.statut).toBe('CONFIRMATION_REQUISE');
  expect(await Appointment.countDocuments()).toBe(avant);
  const { actionId } = r.donnees;
  expect(await PendingAction.countDocuments({ _id: actionId, statut: 'EN_ATTENTE' })).toBe(1);

  await expect(confirmPending(await contexte(u.autre), actionId)).rejects.toMatchObject({ status: 404 });

  const moi = await contexte(u.patient);
  const essais = await Promise.allSettled([confirmPending(moi, actionId), confirmPending(moi, actionId)]);
  expect(essais.map((e) => e.status).sort()).toEqual(['fulfilled', 'rejected']);
  // Le message prouve que c'est le verrou de l'action qui refuse, pas le conflit de créneau.
  expect(essais.find((e) => e.status === 'rejected').reason.message).toContain('déjà été traitée');
  await expect(confirmPending(moi, actionId)).rejects.toThrow('déjà été traitée');
  expect(await Appointment.countDocuments()).toBe(avant + 1);
});

test('(4 bis) annulation : refus, expiration puis confirmation', async () => {
  const patient = await connecter(u.patient);
  const moi = await contexte(u.patient);
  const demander = async () => {
    const r = await appeler(patient, 'annuler_rendez_vous', { rendezVousId: rdv.proche.id });
    expect(r.erreur).toBe(false);
    return r.donnees.actionId;
  };

  const refusee = await demander();
  await rejectPending(moi, refusee);
  await expect(confirmPending(moi, refusee)).rejects.toMatchObject({ status: 409 });

  const perimee = await demander();
  await PendingAction.updateOne({ _id: perimee }, { expireLe: new Date(Date.now() - 1000) });
  await expect(confirmPending(moi, perimee)).rejects.toMatchObject({ status: 410 });
  expect((await Appointment.findById(rdv.proche._id)).statut).toBe('CONFIRME');

  await confirmPending(moi, await demander());
  expect((await Appointment.findById(rdv.proche._id)).statut).toBe('ANNULE_PATIENT');

  // Le rendez-vous d'un autre patient reste hors de portée.
  const autre = await appeler(patient, 'annuler_rendez_vous', { rendezVousId: rdv.autre.id });
  expect(autre.erreur).toBe(true);
});

test('(5) aucune sortie ne contient de donnée sensible ni de note de consultation', async () => {
  const patient = await connecter(u.patient);
  const docteur = await connecter(u.medecin);
  const secretaire = await connecter(u.secretaire);
  const admin = await connecter(u.admin);

  const reponses = [
    await appeler(patient, 'chercher_medecins', { ville: 'Tunis' }),
    await appeler(patient, 'creneaux_disponibles', { medecinId: medecin.id }),
    await appeler(patient, 'mes_rendez_vous'),
    await appeler(docteur, 'planning_du_jour'),
    await appeler(secretaire, 'planning_du_jour', { medecinId: medecin.id }),
    await appeler(admin, 'statistiques'),
    await appeler(secretaire, 'annuler_rendez_vous', {
      rendezVousId: rdv.autre.id, medecinId: medecin.id, jour: aujourdhui,
    }),
  ];
  expect(reponses.filter((r) => r.erreur).map((r) => r.texte)).toEqual([]);
  expect(reponses[3].texte).toContain('Karim Test'); // le planning contient bien des données

  const autres = [
    await patient.readResource({ uri: `tabibi://medecins/${medecin.id}` }),
    await patient.readResource({ uri: 'tabibi://specialites' }),
    await patient.getPrompt({ name: 'orienter_specialite', arguments: { gene: 'Palpitations' } }),
    await patient.getPrompt({ name: 'preparer_consultation', arguments: {} }),
  ];
  await expect(docteur.getPrompt({ name: 'preparer_consultation', arguments: {} })).rejects.toThrow('Accès refusé');

  const tout = JSON.stringify([reponses, autres]);
  const interdits = [
    SECRET, 'telephone', 'email', 'dateNaissance', 'numeroOrdre', 'motDePasse',
    'ORDRE-77123', '1990-05-14', '@test.tn', '20333444',
  ];
  for (const interdit of interdits) expect(tout).not.toContain(interdit);
});

test('(6) chaque appel est journalisé : succès, refus, erreurs, rejets du SDK', async () => {
  const patient = await connecter(u.patient);
  await ToolLog.deleteMany({});

  await appeler(patient, 'chercher_medecins');
  await appeler(patient, 'statistiques');
  await appeler(patient, 'creneaux_disponibles', { medecinId: 'pas-un-id' }); // rejet Zod
  await appeler(patient, 'outil_inexistant');
  await appeler(patient, 'annuler_rendez_vous', { rendezVousId: '0'.repeat(24) });
  await appeler(patient, 'prendre_rendez_vous', {
    medecinId: medecin.id, date: aujourdhui, heure: '03:00', motif: 'Douleur confidentielle',
  });

  const lignes = await ToolLog.find().sort({ _id: 1 }).lean();
  expect(lignes.map((l) => l.resultat)).toEqual(['OK', 'REFUSE', 'ERREUR', 'ERREUR', 'ERREUR', 'ERREUR']);
  expect(lignes.every((l) => String(l.utilisateur) === u.patient.id && l.role === 'PATIENT')).toBe(true);
  expect(JSON.stringify(lignes)).not.toContain('confidentielle');
});

test('(7) token invalide ou compte suspendu : rejeté', async () => {
  const token = await signAccessToken(u.autre);
  const [entete, charge, signature] = token.split('.');
  const falsifie = `${entete}.${charge}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;
  for (const mauvais of [undefined, 'nimporte.quoi', falsifie]) {
    await expect(resolveContext(mauvais)).rejects.toMatchObject({ status: 401 });
  }

  const client = await connecter(u.autre); // session ouverte AVANT la suspension
  await User.updateOne({ _id: u.autre._id }, { actif: false });
  await expect(resolveContext(token)).rejects.toMatchObject({ status: 401 });
  const r = await appeler(client, 'mes_rendez_vous');
  expect(r.erreur).toBe(true);
  expect(r.texte).toContain('suspendu');
});

test('GET /api/admin/tool-logs : ADMIN uniquement, filtres et pagination', async () => {
  const app = express();
  app.use('/api/admin/tool-logs', toolLogsRoutes);
  app.use((err, req, res, next) => res.status(err.status ?? 500).json({ message: err.message }));
  const bearer = async (user) => `Bearer ${await signAccessToken(user)}`;

  await request(app).get('/api/admin/tool-logs').expect(401);
  await request(app).get('/api/admin/tool-logs').set('Authorization', await bearer(u.patient)).expect(403);
  const res = await request(app)
    .get('/api/admin/tool-logs?resultat=REFUSE&limit=2')
    .set('Authorization', await bearer(u.admin))
    .expect(200);
  expect(res.body.total).toBeGreaterThan(0);
  expect(res.body.data.length).toBeLessThanOrEqual(2);
  expect(res.body.data.every((l) => l.resultat === 'REFUSE')).toBe(true);

});
test('routes de confirmation : seul l’auteur confirme ou refuse, une seule fois', async () => {
  const { default: pendingActionsRoutes } = await import('../../src/routes/pendingActions.routes.js');
  const app = express();
  app.use('/api/pending-actions', pendingActionsRoutes);
  app.use((err, req, res, next) => res.status(err.status ?? 500).json({ message: err.message }));
  const envoyer = async (user, id, decision) =>
    request(app)
      .post(`/api/pending-actions/${id}/${decision}`)
      .set('Authorization', `Bearer ${await signAccessToken(user)}`);

  // Agenda futur vide : la limite de rendez-vous à venir ne gêne pas ce test.
  await Appointment.deleteMany({ debut: { $gt: new Date() } });

  const patient = await connecter(u.patient);
  const from = addDays(aujourdhui, 2);
  const libres = await appeler(patient, 'creneaux_disponibles', {
    medecinId: medecin.id, from, to: addDays(from, 14),
  });
  const creneau = libres.donnees.creneaux[0];
  const demande = await appeler(patient, 'prendre_rendez_vous', {
    medecinId: medecin.id, ...creneau, motif: 'Contrôle',
  });
  const { actionId } = demande.donnees;
  const filtre = { medecin: medecin._id, debut: new Date(tunisToUtc(creneau.date, creneau.heure)) };

  // Sans token : 401. Autre compte ou identifiant inventé : 404. Rien n'est créé.
  await request(app).post(`/api/pending-actions/${actionId}/confirm`).expect(401);
  expect((await envoyer(u.medecin, actionId, 'confirm')).status).toBe(404);
  expect((await envoyer(u.patient, 'abc', 'confirm')).status).toBe(404);
  expect(await Appointment.countDocuments(filtre)).toBe(0);

  // L'auteur confirme : le rendez-vous est créé, une seule fois.
  const confirmation = await envoyer(u.patient, actionId, 'confirm');
  expect(confirmation.status).toBe(200);
  expect(confirmation.body.statut).toBe('CONFIRMEE');
  expect((await envoyer(u.patient, actionId, 'confirm')).status).toBe(409);
  expect(await Appointment.countDocuments(filtre)).toBe(1);

  // L'auteur refuse une annulation : le rendez-vous reste tel quel.
  const cree = await Appointment.findOne(filtre);
  const annulation = await appeler(patient, 'annuler_rendez_vous', { rendezVousId: cree.id });
  const refus = await envoyer(u.patient, annulation.donnees.actionId, 'reject');
  expect(refus.status).toBe(200);
  expect(refus.body.statut).toBe('ANNULEE');
  expect((await envoyer(u.patient, annulation.donnees.actionId, 'confirm')).status).toBe(409);
  expect((await Appointment.findById(cree.id)).statut).toBe(cree.statut);
});