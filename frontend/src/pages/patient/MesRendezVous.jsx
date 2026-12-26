import { CalendarX, Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/index.js';
import AppointmentCard from '../../components/AppointmentCard.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Chargement, Confirmation, EnTete, Erreur, estAnnule, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { dateLongue, heure } from '../../utils/dates.js';

const ONGLETS = [
  ['venir', 'À venir', (r) => !estAnnule(r.statut) && new Date(r.debut) > new Date()],
  ['passes', 'Passés', (r) => !estAnnule(r.statut) && new Date(r.debut) <= new Date()],
  ['annules', 'Annulés', (r) => estAnnule(r.statut)],
];

export default function MesRendezVous() {
  const notifier = useToast();
  const [onglet, setOnglet] = useState('venir');
  const [aAnnuler, setAAnnuler] = useState(null);
  const { donnees, erreur, recharger } = useDonnees(() => api.mesRendezVous('tous'));
  const fermer = useCallback(() => setAAnnuler(null), []);

  const filtre = ONGLETS.find(([id]) => id === onglet)[2];
  const visibles = (donnees ?? [])
    .filter(filtre)
    .sort((a, b) => (onglet === 'venir' ? 1 : -1) * (new Date(a.debut) - new Date(b.debut)));

  async function annuler() {
    try {
      await api.annulerRendezVous(aAnnuler.id);
      notifier('Rendez-vous annulé.');
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
    fermer();
  }

  return (
    <>
      <EnTete titre="Mes rendez-vous" sousTitre="Les vôtres et ceux de vos proches.">
        <Link to="/medecins" className="btn btn-primary"><Plus className="size-4" /> Nouveau</Link>
      </EnTete>

      <div role="tablist" className="mb-5 flex w-fit gap-1 rounded-2xl bg-slate-200/60 p-1">
        {ONGLETS.map(([id, texte, f]) => (
          <button key={id} role="tab" aria-selected={onglet === id} onClick={() => setOnglet(id)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${onglet === id ? 'bg-white shadow-xs' : 'text-slate-500'}`}>
            {texte} <span className="text-slate-400">{(donnees ?? []).filter(f).length}</span>
          </button>
        ))}
      </div>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : visibles.length === 0 ? (
        <Vide icone={CalendarX} titre="Rien à afficher ici" />
      ) : (
        <div className="space-y-3">
          {visibles.map((r) => <AppointmentCard key={r.id} rdv={r} onAnnuler={setAAnnuler} />)}
        </div>
      )}

      {aAnnuler && (
        <Confirmation
          titre="Annuler ce rendez-vous ?"
          message={`${aAnnuler.medecin?.nom}, ${dateLongue(aAnnuler.debut)} à ${heure(aAnnuler.debut)}. Le créneau sera proposé à d’autres patients.`}
          libelle="Oui, annuler"
          danger
          onConfirmer={annuler}
          onFermer={fermer}
        />
      )}
    </>
  );
}
