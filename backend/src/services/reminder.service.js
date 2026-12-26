// Rappels du jour : un e-mail par rendez-vous, à partir de 07:00 (heure de Tunis).
import { Appointment, Doctor, Patient, User } from '../models/index.js';
import { envoyerEmail } from '../utils/mailer.js';
import { addDays, tunisDateString, tunisTimeString, tunisToUtc } from '../utils/timezone.js';

const HEURE_DEBUT = '07:00';

export async function envoyerRappels({ maintenant = new Date(), envoyer = envoyerEmail } = {}) {
  if (tunisTimeString(maintenant) < HEURE_DEBUT) return 0;

  const demain = addDays(tunisDateString(maintenant), 1);
  const rendezVous = await Appointment.find({
    actif: true,
    statut: { $in: ['RESERVE', 'CONFIRME'] },
    debut: { $gt: maintenant, $lt: tunisToUtc(demain) },
  }).lean();

  let envoyes = 0;
  for (const rdv of rendezVous) {
    try {
      const patient = await Patient.findById(rdv.patient).select('nom user titulaire').lean();
      if (!patient) continue;
      // Un proche sans compte : l'e-mail va au titulaire.
      const compte = await User.findById(patient.user ?? patient.titulaire).select('email actif').lean();
      if (!compte?.actif) continue;
      const medecin = await Doctor.findById(rdv.medecin)
        .populate({ path: 'user', select: 'nom' })
        .populate({ path: 'cabinet', select: 'nom adresse ville' })
        .lean();

      // On réserve l'envoi avant d'envoyer, pour ne jamais envoyer deux fois.
      const { modifiedCount } = await Appointment.updateOne(
        { _id: rdv._id, debut: rdv.debut, actif: true, rappelPour: { $ne: rdv.debut } },
        { $set: { rappelPour: rdv.debut } },
      );
      if (!modifiedCount) continue;

      const { cabinet } = medecin ?? {};
      try {
        await envoyer({
          to: compte.email,
          subject: "Tabibi : rappel de votre rendez-vous d'aujourd'hui",
          text: [
            `Rendez-vous pour ${patient.nom} aujourd'hui à ${tunisTimeString(rdv.debut)}`,
            `avec Dr ${medecin?.user?.nom ?? ''}.`,
            cabinet ? `${cabinet.nom}, ${cabinet.adresse}, ${cabinet.ville}` : '',
            "En cas d'empêchement, contactez le cabinet.",
          ].join('\n'),
        });
        envoyes += 1;
      } catch (err) {
        // Échec : on libère le rappel pour réessayer au prochain passage.
        await Appointment.updateOne({ _id: rdv._id }, { $unset: { rappelPour: 1 } });
        throw err;
      }
    } catch (err) {
      console.error(`[rappel] rendez-vous ${rdv._id} : ${err.name}`);
    }
  }
  return envoyes;
}