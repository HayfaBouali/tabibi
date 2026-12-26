import {
  Bot, CalendarDays, Clock, Hourglass, LayoutDashboard, LogOut, Menu, ScrollText, Search, Stethoscope, Users, X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { MODE_DEMO } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import GardeFou from '../components/GardeFou.jsx';
import Logo from '../components/Logo.jsx';
import { Avatar } from '../components/ui.jsx';
import { ROLES } from '../utils/constantes.js';

const MENUS = {
  PATIENT: [
    ['/patient', 'Accueil', LayoutDashboard],
    ['/medecins', 'Trouver un médecin', Search],
    ['/patient/rendez-vous', 'Mes rendez-vous', CalendarDays],
    ['/patient/liste-attente', 'Liste d’attente', Hourglass],
    ['/patient/proches', 'Mes proches', Users],
    ['/assistant', 'Assistant', Bot],
  ],
  MEDECIN: [
    ['/medecin', 'Mon planning', CalendarDays],
    ['/medecin/horaires', 'Mes horaires', Clock],
    ['/medecins', 'Annuaire', Search],
    ['/assistant', 'Assistant', Bot],
  ],
  SECRETAIRE: [
    ['/secretariat', 'Planning', CalendarDays],
    ['/medecins', 'Annuaire', Search],
    ['/assistant', 'Assistant', Bot],
  ],
  ADMIN: [
    ['/admin', 'Tableau de bord', LayoutDashboard],
    ['/admin/medecins', 'Médecins', Stethoscope],
    ['/admin/utilisateurs', 'Utilisateurs', Users],
    ['/admin/journal', 'Journal MCP', ScrollText],
    ['/assistant', 'Assistant', Bot],
  ],
};

export default function AppLayout() {
  const { utilisateur, deconnexion } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const naviguer = useNavigate();
  const { pathname } = useLocation();
  const menu = MENUS[utilisateur.role] ?? [];

  async function quitter() {
    await deconnexion();
    naviguer('/', { replace: true });
  }

  const barre = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center justify-between px-2 pt-1">
        <Link to="/" aria-label="Accueil Tabibi"><Logo /></Link>
        <button className="btn btn-ghost p-2 lg:hidden" onClick={() => setOuvert(false)} aria-label="Fermer le menu"><X className="size-5" /></button>
      </div>
      <nav className="flex-1 space-y-1">
        {menu.map(([chemin, libelle, Icone]) => (
          <NavLink
            key={chemin}
            to={chemin}
            end={['/patient', '/medecin', '/admin', '/secretariat'].includes(chemin)}
            onClick={() => setOuvert(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-brand-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
              }`
            }
          >
            <Icone className="size-[18px]" /> {libelle}
          </NavLink>
        ))}
      </nav>
      {MODE_DEMO && <p className="rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-800">Mode démo : toutes les données sont fictives.</p>}
      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        <Link to="/profil" onClick={() => setOuvert(false)} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar nom={utilisateur.nom} taille="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{utilisateur.nom}</span>
            <span className="block text-xs text-slate-500">{ROLES[utilisateur.role]}</span>
          </span>
        </Link>
        <button className="btn btn-ghost p-2" onClick={quitter} aria-label="Se déconnecter" title="Se déconnecter"><LogOut className="size-4" /></button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200/70 bg-white lg:block">{barre}</aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/70 bg-white/90 px-4 backdrop-blur-sm lg:hidden">
        <button className="btn btn-ghost -ml-2 p-2" onClick={() => setOuvert(true)} aria-label="Ouvrir le menu"><Menu className="size-5" /></button>
        <Logo />
        <Link to="/profil" aria-label="Mon profil"><Avatar nom={utilisateur.nom} taille="sm" /></Link>
      </header>
      {ouvert && (
        <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={(e) => e.target === e.currentTarget && setOuvert(false)}>
          <aside className="h-full w-72 bg-white shadow-2xl">{barre}</aside>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
        <GardeFou key={pathname}><Outlet /></GardeFou>
      </main>
    </div>
  );
}
