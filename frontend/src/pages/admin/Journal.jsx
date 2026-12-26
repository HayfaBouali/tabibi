// Journal des outils MCP : GET /api/admin/tool-logs.
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/index.js';
import { Chargement, EnTete, Erreur, Statut } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { dateCourte, heure } from '../../utils/dates.js';

const OUTILS = [
  'chercher_medecins', 'creneaux_disponibles', 'mes_rendez_vous', 'planning_du_jour',
  'statistiques', 'prendre_rendez_vous', 'annuler_rendez_vous',
];

export default function Journal() {
  const [filtres, setFiltres] = useState({ outil: '', resultat: '', page: 1 });
  const { donnees, erreur, recharger } = useDonnees(() => api.journal({ ...filtres, limit: 10 }), [JSON.stringify(filtres)]);
  const filtrer = (cle) => (e) => setFiltres({ ...filtres, [cle]: e.target.value, page: 1 });

  return (
    <>
      <EnTete titre="Journal MCP" sousTitre="Chaque appel d’outil par l’assistant est enregistré.">
        <select aria-label="Outil" className="input w-auto" value={filtres.outil} onChange={filtrer('outil')}>
          <option value="">Tous les outils</option>
          {OUTILS.map((o) => <option key={o}>{o}</option>)}
        </select>
        <select aria-label="Résultat" className="input w-auto" value={filtres.resultat} onChange={filtrer('resultat')}>
          <option value="">Tous les résultats</option>
          <option value="OK">OK</option>
          <option value="REFUSE">Refusé</option>
          <option value="ERREUR">Erreur</option>
        </select>
        <button className="btn btn-secondary" onClick={recharger}><RefreshCw className="size-4" /> Actualiser</button>
      </EnTete>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-slate-100 text-left text-xs text-slate-500 uppercase">
                <tr><th className="p-4">Date</th><th className="p-4">Outil</th><th className="p-4">Rôle</th><th className="p-4">Résultat</th><th className="p-4">Détail</th><th className="p-4 text-right">Durée</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donnees.data.map((l) => (
                  <tr key={l.id}>
                    <td className="p-4 whitespace-nowrap text-slate-500">{dateCourte(l.createdAt)}, {heure(l.createdAt)}</td>
                    <td className="p-4 font-mono text-xs font-semibold">{l.outil}</td>
                    <td className="p-4">{l.role}</td>
                    <td className="p-4"><Statut valeur={l.resultat} /></td>
                    <td className="max-w-xs truncate p-4 text-slate-500" title={JSON.stringify(l.parametres)}>{l.resume ?? l.erreur}</td>
                    <td className="p-4 text-right text-slate-500 tabular-nums">{l.dureeMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {donnees.data.length === 0 && <p className="p-6 text-center text-slate-400">Aucun appel enregistré.</p>}
          </div>
          {donnees.pages > 1 && (
            <nav aria-label="Pagination" className="mt-4 flex items-center justify-center gap-3 text-sm font-semibold">
              <button className="btn btn-secondary btn-sm" disabled={filtres.page <= 1} onClick={() => setFiltres({ ...filtres, page: filtres.page - 1 })}><ChevronLeft className="size-4" /> Précédent</button>
              Page {donnees.page} / {donnees.pages}
              <button className="btn btn-secondary btn-sm" disabled={filtres.page >= donnees.pages} onClick={() => setFiltres({ ...filtres, page: filtres.page + 1 })}>Suivant <ChevronRight className="size-4" /></button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
