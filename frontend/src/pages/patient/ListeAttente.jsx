import { Hourglass, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../../api/index.js';
import { useToast } from '../../components/Toast.jsx';
import { Avatar, Chargement, EnTete, Erreur, Statut, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { nomDe } from '../../utils/constantes.js';
import { dateCourte } from '../../utils/dates.js';

export default function ListeAttente() {
  const notifier = useToast();
  const { donnees, erreur, recharger } = useDonnees(() => api.listeAttente());

  async function quitter(id) {
    try {
      await api.quitterListeAttente(id);
      notifier('Inscription retirée.');
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  return (
    <>
      <EnTete titre="Liste d’attente" sousTitre="Vous serez prévenu si un créneau se libère." />
      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : donnees.length === 0 ? (
        <Vide icone={Hourglass} titre="Vous n’attendez aucun créneau">
          Depuis la fiche d’un médecin, choisissez « Liste d’attente ».
          <Link to="/medecins" className="btn btn-primary mt-4">Trouver un médecin</Link>
        </Vide>
      ) : (
        <div className="space-y-3">
          {donnees.map((a) => (
            <article key={a.id} className="card flex flex-wrap items-center gap-4 p-4">
              <Avatar nom={a.medecin?.nom} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{a.medecin?.nom}</p>
                <p className="text-sm text-slate-500">
                  {nomDe(a.medecin?.specialite)}
                  {a.dateDebut && ` · du ${dateCourte(a.dateDebut)} au ${dateCourte(a.dateFin)}`}
                  {a.patient?.nom && ` · ${a.patient.nom}`}
                </p>
              </div>
              <Statut valeur={a.statut ?? 'EN_ATTENTE'} />
              <Link to={`/medecins/${a.medecin?.id}`} className="btn btn-secondary btn-sm">Voir les créneaux</Link>
              <button className="btn btn-ghost p-2" onClick={() => quitter(a.id)} aria-label="Retirer"><Trash2 className="size-4" /></button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
