import { LogOut, Mail, RotateCcw, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router';
import { MODE_DEMO, reinitialiserDemo } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { Avatar, EnTete } from '../components/ui.jsx';
import { ROLES } from '../utils/constantes.js';

export default function Profil() {
  const { utilisateur, deconnexion } = useAuth();
  const naviguer = useNavigate();
  const notifier = useToast();

  async function quitter() {
    await deconnexion();
    naviguer('/', { replace: true });
  }

  return (
    <div className="max-w-xl">
      <EnTete titre="Mon profil" />
      <div className="card p-6">
        <div className="flex items-center gap-4">
          <Avatar nom={utilisateur.nom} taille="xl" />
          <div>
            <p className="text-xl font-extrabold">{utilisateur.nom}</p>
            <p className="flex items-center gap-1.5 text-sm text-slate-500"><Mail className="size-4" /> {utilisateur.email}</p>
            <p className="flex items-center gap-1.5 text-sm text-slate-500"><ShieldCheck className="size-4" /> {ROLES[utilisateur.role]}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <button className="btn btn-danger" onClick={quitter}><LogOut className="size-4" /> Se déconnecter</button>
          {MODE_DEMO && (
            <button className="btn btn-secondary" onClick={() => { reinitialiserDemo(); notifier('Données de démonstration réinitialisées.'); }}>
              <RotateCcw className="size-4" /> Réinitialiser la démo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
