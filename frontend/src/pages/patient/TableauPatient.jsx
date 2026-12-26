import { Bot, CalendarDays, CalendarPlus, Clock, Hourglass, MapPin, Search, Users } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../../api/index.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import AppointmentCard from '../../components/AppointmentCard.jsx';
import { Chargement, EnTete, Erreur, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { nomDe, pluriel } from '../../utils/constantes.js';
import { dateLongue, delaiAvant, heure } from '../../utils/dates.js';

const RACCOURCIS = [
  ['/medecins', Search, 'Trouver un médecin', 'Par spécialité et ville', 'bg-brand-50 text-brand-600'],
  ['/assistant', Bot, 'Demander à l’assistant', 'En français ou en tunisien', 'bg-coral-50 text-coral-600'],
  ['/patient/proches', Users, 'Mes proches', 'Réserver pour un enfant, un parent', 'bg-teal-50 text-teal-600'],
];

export default function TableauPatient() {
  const { utilisateur } = useAuth();
  const { donnees: rdv, erreur, recharger } = useDonnees(() => api.mesRendezVous('a_venir'));
  const { donnees: attente = [] } = useDonnees(() => api.listeAttente().catch(() => []));
  const [prochain, ...suivants] = rdv ?? [];

  return (
    <>
      <EnTete titre={`Bonjour ${utilisateur.nom.split(' ')[0]} 👋`} sousTitre="Vos rendez-vous en un coup d’œil.">
        <Link to="/medecins" className="btn btn-primary"><CalendarPlus className="size-4" /> Prendre rendez-vous</Link>
      </EnTete>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !rdv ? (
        <Chargement />
      ) : prochain ? (
        <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-600 to-brand-900 p-6 text-white shadow-soft sm:p-8">
          <CalendarDays className="absolute -right-6 -bottom-6 size-40 text-white/10" />
          <span className="badge bg-white/15">Prochain rendez-vous · {delaiAvant(prochain.debut)}</span>
          <h2 className="mt-4 text-2xl font-extrabold first-letter:uppercase">{dateLongue(prochain.debut)} à {heure(prochain.debut)}</h2>
          <p className="mt-2 text-lg font-semibold">{prochain.medecin?.nom} · {nomDe(prochain.medecin?.specialite)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-100">
            <span className="flex items-center gap-1"><MapPin className="size-4" /> {prochain.medecin?.cabinet?.nom}, {prochain.medecin?.cabinet?.ville}</span>
            {prochain.patient?.nom && <span className="flex items-center gap-1"><Users className="size-4" /> {prochain.patient.nom}</span>}
          </p>
          <Link to="/patient/rendez-vous" className="btn relative mt-5 bg-white text-brand-700 hover:bg-brand-50">Gérer mes rendez-vous</Link>
        </section>
      ) : (
        <Vide icone={CalendarDays} titre="Aucun rendez-vous à venir">
          <Link to="/medecins" className="btn btn-primary mt-3">Trouver un médecin</Link>
        </Vide>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {RACCOURCIS.map(([chemin, Icone, titre, texte, couleur]) => (
          <Link key={chemin} to={chemin} className="card p-5 transition hover:-translate-y-0.5 hover:shadow-soft">
            <span className={`grid size-11 place-items-center rounded-xl ${couleur}`}><Icone className="size-5" /></span>
            <p className="mt-3 font-bold">{titre}</p>
            <p className="text-sm text-slate-500">{texte}</p>
          </Link>
        ))}
      </div>

      {attente.length > 0 && (
        <Link to="/patient/liste-attente" className="card mt-4 flex items-center gap-3 p-4 text-sm font-medium hover:border-brand-200">
          <Hourglass className="size-5 text-amber-500" /> Vous êtes inscrit sur {pluriel(attente.length, 'liste d’attente', 'listes d’attente')}.
        </Link>
      )}

      {suivants.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Clock className="size-5 text-slate-400" /> Ensuite</h2>
          <div className="space-y-3">{suivants.slice(0, 3).map((r) => <AppointmentCard key={r.id} rdv={r} />)}</div>
        </section>
      )}
    </>
  );
}
