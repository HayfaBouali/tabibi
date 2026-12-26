import { Search } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Avatar, Chargement, EnTete, Erreur } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { ROLES } from '../../utils/constantes.js';

export default function Utilisateurs() {
  const { utilisateur } = useAuth();
  const notifier = useToast();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const { donnees, erreur, recharger } = useDonnees(() => api.utilisateurs({ role, q }), [role, q]);

  async function basculer(u) {
    try {
      await api.activerUtilisateur(u.id, !u.actif);
      notifier(u.actif ? `Compte de ${u.nom} suspendu.` : `Compte de ${u.nom} réactivé.`);
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  return (
    <>
      <EnTete titre="Utilisateurs" sousTitre="Suspendre un compte coupe aussi son accès à l’assistant.">
        <div className="relative">
          <Search className="absolute top-3 left-3 size-4 text-slate-400" />
          <input aria-label="Rechercher" className="input w-56 pl-9" placeholder="Nom ou email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select aria-label="Rôle" className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Tous les rôles</option>
          {Object.entries(ROLES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </EnTete>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-slate-100 text-left text-xs text-slate-500 uppercase">
              <tr><th className="p-4">Utilisateur</th><th className="p-4">Rôle</th><th className="p-4">Compte</th><th className="p-4" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donnees.map((u) => (
                <tr key={u.id}>
                  <td className="p-4">
                    <span className="flex items-center gap-3">
                      <Avatar nom={u.nom} taille="sm" />
                      <span><span className="block font-bold">{u.nom}</span><span className="block text-slate-500">{u.email}</span></span>
                    </span>
                  </td>
                  <td className="p-4"><span className="badge bg-slate-100 text-slate-700">{ROLES[u.role] ?? u.role}</span></td>
                  <td className="p-4">
                    <span className={`badge ${u.actif ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{u.actif ? 'Actif' : 'Suspendu'}</span>
                  </td>
                  <td className="p-4 text-right">
                    {u.id !== utilisateur.id && (
                      <button className={`btn btn-sm ${u.actif ? 'btn-danger' : 'btn-secondary'}`} onClick={() => basculer(u)}>
                        {u.actif ? 'Suspendre' : 'Réactiver'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {donnees.length === 0 && <p className="p-6 text-center text-slate-400">Aucun résultat.</p>}
        </div>
      )}
    </>
  );
}
