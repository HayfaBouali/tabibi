import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { MODE_DEMO } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import { Erreur } from '../components/ui.jsx';
import { accueilDe } from '../utils/constantes.js';
import { CadreAuth } from '../components/CadreAuth.jsx';

const COMPTES_DEMO = [
  ['Patient', 'patient@demo.tn'], ['Médecin', 'medecin@demo.tn'],
  ['Secrétaire', 'secretaire@demo.tn'], ['Admin', 'admin@demo.tn'],
];

export default function Connexion() {
  const { connexion } = useAuth();
  const naviguer = useNavigate();
  const retour = useLocation().state?.retour;
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [visible, setVisible] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function entrer(adresse, secret) {
    setEnvoi(true);
    setErreur(null);
    try {
      const u = await connexion(adresse, secret);
      naviguer(retour ?? accueilDe(u.role), { replace: true });
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
    }
  }

  return (
    <CadreAuth>
      <Link to="/" aria-label="Accueil"><Logo /></Link>
      <h1 className="mt-10 text-3xl font-extrabold">Bon retour 👋</h1>
      <p className="mt-1 text-slate-500">Connectez-vous pour gérer vos rendez-vous.</p>

      <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); entrer(email, motDePasse); }}>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input" placeholder="vous@exemple.tn" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="mdp">Mot de passe</label>
          <div className="relative">
            <input id="mdp" type={visible ? 'text' : 'password'} required autoComplete="current-password" className="input pr-11" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
            <button type="button" className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-ink" onClick={() => setVisible(!visible)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        {erreur && <Erreur erreur={erreur} />}
        <button className="btn btn-primary w-full py-3" disabled={envoi}><LogIn className="size-4" /> {envoi ? 'Connexion…' : 'Se connecter'}</button>
      </form>

      {MODE_DEMO && (
        <div className="mt-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-bold text-amber-900">Mode démo — connexion rapide</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {COMPTES_DEMO.map(([role, adresse]) => (
              <button key={role} className="btn btn-secondary btn-sm py-2" disabled={envoi} onClick={() => entrer(adresse, 'demo')}>{role}</button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-slate-500">
        Pas encore de compte ? <Link to="/inscription" className="font-bold text-brand-600 hover:underline">Inscrivez-vous</Link>
      </p>
    </CadreAuth>
  );
}
