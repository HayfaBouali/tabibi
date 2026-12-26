import { BadgeCheck, ShieldAlert, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useToast } from '../../components/Toast.jsx';
import { Avatar, Chargement, EnTete, Erreur, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { nomDe } from '../../utils/constantes.js';

export default function MedecinsAdmin() {
  const notifier = useToast();
  const [enAttente, setEnAttente] = useState(false);
  const { donnees, erreur, recharger } = useDonnees(() => api.medecinsAdmin());
  const visibles = (donnees ?? []).filter((m) => !enAttente || !m.valide);

  async function valider(m, valide) {
    try {
      await api.validerMedecin(m.id, valide);
      notifier(valide ? `${m.nom} est validé.` : `${m.nom} n’est plus visible.`);
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  return (
    <>
      <EnTete titre="Médecins" sousTitre="Seuls les médecins validés sont visibles par les patients.">
        <label className="card flex items-center gap-2 px-3 py-2 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-brand-600" checked={enAttente} onChange={(e) => setEnAttente(e.target.checked)} />
          En attente ({(donnees ?? []).filter((m) => !m.valide).length})
        </label>
      </EnTete>
      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : visibles.length === 0 ? (
        <Vide icone={Stethoscope} titre="Aucun médecin à afficher" />
      ) : (
        <ul className="card divide-y divide-slate-100">
          {visibles.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
              <Avatar nom={m.nom} taille="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{m.nom}</p>
                <p className="text-sm text-slate-500">{nomDe(m.specialite)} · {m.cabinet?.ville}</p>
              </div>
              {m.valide ? (
                <span className="badge bg-emerald-50 text-emerald-700"><BadgeCheck className="size-3" /> Validé</span>
              ) : (
                <span className="badge bg-amber-50 text-amber-700"><ShieldAlert className="size-3" /> En attente</span>
              )}
              <button className={`btn btn-sm ${m.valide ? 'btn-ghost' : 'btn-primary'}`} onClick={() => valider(m, !m.valide)}>
                {m.valide ? 'Retirer' : 'Valider'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
