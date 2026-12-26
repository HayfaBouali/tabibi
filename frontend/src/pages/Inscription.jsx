import { Stethoscope, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import { Erreur } from '../components/ui.jsx';
import { useDonnees } from '../hooks/useDonnees.js';
import { accueilDe, VILLES } from '../utils/constantes.js';
import { isoJour } from '../utils/dates.js';
import { CadreAuth } from '../components/CadreAuth.jsx';

const PATIENT = ['nom', 'email', 'telephone', 'motDePasse', 'dateNaissance'];
const MEDECIN = ['nom', 'email', 'telephone', 'motDePasse', 'specialite', 'numeroOrdre', 'ville', 'adresse', 'tarif'];

export default function Inscription() {
  const { inscription } = useAuth();
  const naviguer = useNavigate();
  const [role, setRole] = useState('PATIENT');
  const [form, setForm] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const { donnees: specialites = [] } = useDonnees(() => api.specialites().catch(() => []));

  const champ = (nom, libelle, props = {}) => (
    <div className={props.large ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={nom}>{libelle}</label>
      <input id={nom} required className="input" value={form[nom] ?? ''} onChange={(e) => setForm({ ...form, [nom]: e.target.value })} {...props} large={undefined} />
    </div>
  );
  const liste = (nom, libelle, options) => (
    <div>
      <label className="label" htmlFor={nom}>{libelle}</label>
      <select id={nom} required className="input" value={form[nom] ?? ''} onChange={(e) => setForm({ ...form, [nom]: e.target.value })}>
        <option value="" disabled>Choisir…</option>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    const champs = role === 'PATIENT' ? PATIENT : MEDECIN;
    try {
      const u = await inscription({ ...Object.fromEntries(champs.map((c) => [c, form[c]])), role });
      naviguer(accueilDe(u.role), { replace: true });
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
    }
  }

  return (
    <CadreAuth>
      <Link to="/" aria-label="Accueil"><Logo /></Link>
      <h1 className="mt-8 text-3xl font-extrabold">Créer un compte</h1>

      <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Type de compte">
        {[['PATIENT', 'Je suis patient', User], ['MEDECIN', 'Je suis médecin', Stethoscope]].map(([valeur, texte, Icone]) => (
          <button key={valeur} type="button" role="radio" aria-checked={role === valeur} onClick={() => setRole(valeur)}
            className={`flex items-center justify-center gap-2 rounded-2xl border-2 p-3 text-sm font-bold transition ${role === valeur ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
            <Icone className="size-5" /> {texte}
          </button>
        ))}
      </div>

      <form onSubmit={envoyer} className="mt-6 grid gap-4 sm:grid-cols-2">
        {champ('nom', 'Nom et prénom', { autoComplete: 'name', large: true })}
        {champ('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {champ('telephone', 'Téléphone', { type: 'tel', inputMode: 'numeric', pattern: '[2-9][0-9]{7}', title: '8 chiffres', placeholder: '20123456' })}
        {champ('motDePasse', 'Mot de passe (8 caractères min.)', { type: 'password', minLength: 8, autoComplete: 'new-password', large: true })}
        {role === 'PATIENT' ? (
          champ('dateNaissance', 'Date de naissance', { type: 'date', max: isoJour(), large: true })
        ) : (
          <>
            {liste('specialite', 'Spécialité', specialites.map((s) => [s.id, s.nom]))}
            {champ('numeroOrdre', 'N° d’inscription à l’Ordre')}
            {liste('ville', 'Ville du cabinet', VILLES.map((v) => [v, v]))}
            {champ('tarif', 'Tarif (DT)', { type: 'number', min: 1 })}
            {champ('adresse', 'Adresse du cabinet', { large: true })}
            <p className="text-xs text-slate-500 sm:col-span-2">Votre profil sera visible après validation par un administrateur.</p>
          </>
        )}
        {erreur && <div className="sm:col-span-2"><Erreur erreur={erreur} /></div>}
        <button className="btn btn-primary py-3 sm:col-span-2" disabled={envoi}>{envoi ? 'Création…' : 'Créer mon compte'}</button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Déjà inscrit ? <Link to="/connexion" className="font-bold text-brand-600 hover:underline">Connectez-vous</Link>
      </p>
    </CadreAuth>
  );
}
