import { Phone, Search } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router';
import { MODE_DEMO } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import GardeFou from '../components/GardeFou.jsx';
import Logo from '../components/Logo.jsx';
import { accueilDe } from '../utils/constantes.js';

export default function PublicLayout({ encadre = false }) {
  const { utilisateur } = useAuth();
  const { pathname } = useLocation();
  const page = <GardeFou key={pathname}><Outlet /></GardeFou>;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
          <Link to="/" aria-label="Accueil Tabibi"><Logo /></Link>
          {MODE_DEMO && <span className="badge hidden bg-amber-50 text-amber-700 md:inline-flex">Mode démo · données fictives</span>}
          <nav className="flex items-center gap-1 sm:gap-2">
            <Link to="/medecins" className="btn btn-ghost" aria-label="Trouver un médecin">
              <Search className="size-4" /> <span className="hidden sm:inline">Trouver un médecin</span>
            </Link>
            {utilisateur ? (
              <Link to={accueilDe(utilisateur.role)} className="btn btn-primary">Mon espace</Link>
            ) : (
              <>
                <Link to="/connexion" className="btn btn-ghost">Connexion</Link>
                <Link to="/inscription" className="btn btn-primary hidden sm:inline-flex">S’inscrire</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {encadre ? <div className="mx-auto max-w-6xl px-4 py-8">{page}</div> : page}
      </main>

      <footer className="bg-ink text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
          <div>
            <Logo clair />
            <p className="mt-3 text-sm text-slate-400">La prise de rendez-vous médicaux en Tunisie, simple et rapide.</p>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-bold text-white">Navigation</p>
            <ul className="space-y-2">
              <li><Link className="hover:text-white" to="/medecins">Trouver un médecin</Link></li>
              <li><Link className="hover:text-white" to="/assistant">Assistant</Link></li>
              <li><Link className="hover:text-white" to="/inscription">Créer un compte</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-bold text-white">En cas d’urgence</p>
            <a href="tel:190" className="btn btn-accent"><Phone className="size-4" /> Appeler le 190 (SAMU)</a>
            <p className="mt-3 text-slate-400">Tabibi ne remplace pas un avis médical.</p>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} Tabibi — Projet de fin d’études</p>
      </footer>
    </div>
  );
}
