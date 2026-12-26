import { Doctor, User, Schedule, Absence, Appointment, Waitlist } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { computeSlots } from './slotCalculator.js';
import { TIMEZONE, tunisToUtc, tunisDateString, addDays, daysBetween } from '../utils/timezone.js';

const MAX_DAYS = 31;

export async function getAvailableSlots(doctorId, query, { ignoreOffers = false } = {}) {
  const from = query.from ?? tunisDateString(new Date());
  const to = query.to ?? addDays(from, 6);

  if (to < from) throw new AppError(400, 'La date de fin doit être après la date de début');
  if (daysBetween(from, to) > MAX_DAYS) {
    throw new AppError(400, `La période ne peut pas dépasser ${MAX_DAYS} jours`);
  }

  const doctor = await Doctor.findOne({ _id: doctorId, valide: true }).select('user').lean();
  if (!doctor || !(await User.exists({ _id: doctor.user, actif: true }))) {
    throw new AppError(404, 'Médecin introuvable');
  }

  const rangeStart = tunisToUtc(from);
  const rangeEnd = tunisToUtc(addDays(to, 1));

  const [schedules, absences, appointments, offers] = await Promise.all([
    Schedule.find({ medecin: doctorId }).lean(),
    Absence.find({ medecin: doctorId, debut: { $lt: rangeEnd }, fin: { $gt: rangeStart } }).lean(),
    // uniquement les heures : aucune donnée patient n'est chargée
    Appointment.find({ medecin: doctorId, actif: true, debut: { $lt: rangeEnd }, fin: { $gt: rangeStart } })
      .select('debut fin')
      .lean(),
    // créneaux réservés par une offre de la liste d'attente (30 minutes)
    ignoreOffers
      ? []
      : Waitlist.find({
          medecin: doctorId, statut: 'NOTIFIE', expireLe: { $gt: new Date() },
          creneauPropose: { $gte: rangeStart, $lt: rangeEnd },
        }).select('creneauPropose').lean(),
  ]);

  const reserved = new Set(offers.map((o) => o.creneauPropose.getTime()));
  const slots = computeSlots({ schedules, absences, appointments, from, to })
    .filter((s) => !reserved.has(s.debut.getTime()));

  return { medecin: doctorId, from, to, timezone: TIMEZONE, total: slots.length, slots };
}