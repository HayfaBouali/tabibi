// Actions d'écriture en deux temps : préparées par l'IA, exécutées seulement par l'humain.
import { PendingAction, Patient } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { TIMEZONE, tunisToUtc } from '../utils/timezone.js';
import * as appointmentService from './appointment.service.js';
import * as availabilityService from './availability.service.js';
import * as doctorService from './doctor.service.js';
import * as planningService from './planning.service.js';

const DUREE_MS = 10 * 60 * 1000;
const court = (t) => String(t ?? '').slice(0, 200);
const quand = (instant) =>
  new Date(instant).toLocaleString('fr-FR', { timeZone: TIMEZONE, dateStyle: 'full', timeStyle: 'short' });

// Vérifie (via les services) médecin, créneau et bénéficiaire avant de demander confirmation.
async function preparerReservation(user, { medecinId, date, heure, patientId, motif }) {
  if (user.role === 'SECRETAIRE' && !patientId) {
    throw new AppError(400, 'patientId est obligatoire pour une secrétaire.');
  }
  const medecin = await doctorService.getById(medecinId);
  const debut = new Date(tunisToUtc(date, heure));
  const { slots } = await availabilityService.getAvailableSlots(medecinId, { from: date, to: date });
  if (!slots.some((s) => new Date(s.debut).getTime() === debut.getTime())) {
    throw new AppError(409, "Ce créneau n'est pas disponible : consultez creneaux_disponibles.");
  }

  let pour = 'vous-même';
  if (patientId) {
    const filtre = { _id: patientId };
    // Un patient ne peut viser que lui-même ou un proche (book() le revérifie à la confirmation).
    // À VÉRIFIER : je suppose que Patient.user et Patient.titulaire référencent un User.
    if (user.role === 'PATIENT') filtre.$or = [{ user: user.id }, { titulaire: user.id }];
    const patient = await Patient.findOne(filtre).select('nom').lean();
    if (!patient) throw new AppError(404, 'Patient introuvable.');
    pour = court(patient.nom);
  }

  return {
    parametres: {
      medecin: medecinId,
      debut: debut.toISOString(),
      ...(patientId && { patient: patientId }),
      ...(motif && { motif }),
    },
    resume:
      `Réserver le ${quand(debut)} avec ${court(medecin.nom)}` +
      ` (${court(medecin.specialite?.nom ?? medecin.specialite)}), pour ${pour}.` +
      (motif ? ` Motif : ${court(motif)}` : ''),
  };
}

async function preparerAnnulation(user, { rendezVousId, medecinId, jour }) {
  let rdv;
  let nomMedecin;
  if (user.role === 'PATIENT') {
    const liste = await appointmentService.listMine(user, 'a_venir');
    rdv = liste.find((r) => String(r.id) === rendezVousId);
    nomMedecin = rdv?.medecin?.nom;
  } else {
    if (!medecinId || !jour) {
      throw new AppError(400, 'Pour une secrétaire, précisez medecinId et jour (voir planning_du_jour).');
    }
    // dayPlanning refuse un médecin hors de son cabinet.
    const planning = await planningService.dayPlanning(user, { medecin: medecinId, jour });
    rdv = planning.rendezVous.find((r) => String(r.id) === rendezVousId);
    if (rdv) nomMedecin = (await doctorService.getById(medecinId)).nom;
  }
  if (!rdv) throw new AppError(404, 'Rendez-vous introuvable parmi ceux que vous pouvez annuler.');

  return {
    parametres: { rendezVousId },
    resume:
      `Annuler le rendez-vous du ${quand(rdv.debut)} avec ${court(nomMedecin)},` +
      ` pour ${court(rdv.patient?.nom ?? rdv.patient)}.`,
  };
}

const PREPARATIONS = {
  prendre_rendez_vous: preparerReservation,
  annuler_rendez_vous: preparerAnnulation,
};

export async function createPending(user, outil, args) {
  if (!['PATIENT', 'SECRETAIRE'].includes(user.role)) {
    throw new AppError(403, 'Action réservée aux patients et aux secrétaires.');
  }
  const { parametres, resume } = await PREPARATIONS[outil](user, args);
  const action = await PendingAction.create({
    utilisateur: user.id,
    outil,
    parametres,
    resume,
    expireLe: new Date(Date.now() + DUREE_MS),
  });
  return { statut: 'CONFIRMATION_REQUISE', actionId: action.id, resume };
}

// Transition atomique depuis EN_ATTENTE : un seul appel concurrent peut réussir.
async function reclamer(user, actionId, statut) {
  if (!/^[a-f0-9]{24}$/i.test(actionId)) throw new AppError(404, 'Action introuvable.');
  const proprietaire = { _id: actionId, utilisateur: user.id };

  const action = await PendingAction.findOneAndUpdate(
    { ...proprietaire, statut: 'EN_ATTENTE', expireLe: { $gt: new Date() } },
    { $set: { statut, traiteeLe: new Date() } },
    { returnDocument: 'after' },
  );
  if (action) return action;

  const existante = await PendingAction.findOne(proprietaire).lean();
  // Même réponse si l'action n'existe pas ou appartient à quelqu'un d'autre.
  if (!existante) throw new AppError(404, 'Action introuvable.');
  if (existante.statut === 'EN_ATTENTE' || existante.statut === 'EXPIREE') {
    await PendingAction.updateOne({ ...proprietaire, statut: 'EN_ATTENTE' }, { $set: { statut: 'EXPIREE' } });
    throw new AppError(410, 'Cette demande a expiré : recommencez.');
  }
  throw new AppError(409, 'Cette demande a déjà été traitée.');
}

/** user = utilisateur authentifié par la route HTTP (jamais fourni par le modèle). */
export async function confirmPending(user, actionId) {
  const action = await reclamer(user, actionId, 'CONFIRMEE');
  const p = action.parametres;
  try {
    const resultat =
      action.outil === 'prendre_rendez_vous'
        ? await appointmentService.book(user, { ...p, debut: new Date(p.debut) })
        : await appointmentService.cancel(user, p.rendezVousId);
    return { actionId: action.id, statut: action.statut, resume: action.resume, resultat };
  } catch (err) {
    // Échec (créneau pris entre-temps, règle des 12 h...) : l'action est close, non rejouable.
    await PendingAction.updateOne(
      { _id: action._id },
      { $set: { statut: 'ANNULEE', erreur: court(err.message) } },
    );
    throw err;
  }
}

export async function rejectPending(user, actionId) {
  const action = await reclamer(user, actionId, 'ANNULEE');
  return { actionId: action.id, statut: action.statut };
}