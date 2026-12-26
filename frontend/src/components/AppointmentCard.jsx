import { Clock, MapPin, User } from 'lucide-react';
import { heure, moisAbrege, numeroJour, jourAbrege } from '../utils/dates.js';
import { nomDe } from '../utils/constantes.js';
import { estAnnule, Statut } from './ui.jsx';

export default function AppointmentCard({ rdv, onAnnuler }) {
  const futur = new Date(rdv.debut) > new Date();
  const annulable = futur && !estAnnule(rdv.statut) && onAnnuler;
  const tropTard = new Date(rdv.debut) - Date.now() < 12 * 3_600_000;

  return (
    <article className={`card flex animate-apparaitre flex-col gap-4 p-4 sm:flex-row sm:items-center ${estAnnule(rdv.statut) ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-4 sm:flex-1">
        <div className="grid w-16 shrink-0 place-items-center rounded-2xl bg-brand-50 py-2 text-brand-700">
          <span className="text-[11px] font-bold uppercase">{jourAbrege(rdv.debut)}</span>
          <span className="text-2xl font-extrabold leading-none">{numeroJour(rdv.debut)}</span>
          <span className="text-[11px] font-semibold">{moisAbrege(rdv.debut)}</span>
        </div>
        <div className="min-w-0">
          <h3 className="font-bold">{rdv.medecin?.nom}</h3>
          <p className="text-sm font-semibold text-brand-600">{nomDe(rdv.medecin?.specialite)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            <span className="flex items-center gap-1"><Clock className="size-3.5" /> {heure(rdv.debut)}</span>
            {rdv.medecin?.cabinet?.ville && <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {rdv.medecin.cabinet.ville}</span>}
            {rdv.patient?.nom && <span className="flex items-center gap-1"><User className="size-3.5" /> {rdv.patient.nom}</span>}
          </p>
          {rdv.motif && <p className="mt-1 text-sm text-slate-500">Motif : {rdv.motif}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
        <Statut valeur={rdv.statut} />
        {annulable && (
          <button
            className="btn btn-secondary btn-sm"
            disabled={tropTard}
            title={tropTard ? 'Impossible à moins de 12 h du rendez-vous' : undefined}
            onClick={() => onAnnuler(rdv)}
          >
            Annuler
          </button>
        )}
      </div>
    </article>
  );
}
