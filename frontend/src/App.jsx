import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { useAuth } from './auth/AuthContext.jsx';
import Protege from './auth/Protege.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import Accueil from './pages/Accueil.jsx';
import Journal from './pages/admin/Journal.jsx';
import MedecinsAdmin from './pages/admin/Medecins.jsx';
import TableauAdmin from './pages/admin/TableauAdmin.jsx';
import Utilisateurs from './pages/admin/Utilisateurs.jsx';
import Assistant from './pages/Assistant.jsx';
import Connexion from './pages/Connexion.jsx';
import FicheMedecin from './pages/FicheMedecin.jsx';
import Inscription from './pages/Inscription.jsx';
import Introuvable from './pages/Introuvable.jsx';
import Horaires from './pages/medecin/Horaires.jsx';
import Planning from './pages/medecin/Planning.jsx';
import ListeAttente from './pages/patient/ListeAttente.jsx';
import MesRendezVous from './pages/patient/MesRendezVous.jsx';
import Proches from './pages/patient/Proches.jsx';
import TableauPatient from './pages/patient/TableauPatient.jsx';
import Profil from './pages/Profil.jsx';
import Recherche from './pages/Recherche.jsx';

/** La recherche garde la barre latérale quand on est connecté. */
function CadreAnnuaire() {
  const { utilisateur } = useAuth();
  return utilisateur ? <AppLayout /> : <PublicLayout encadre />;
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // les accolades comptent : scrollTo renvoie une promesse dans les Chrome récents
  }, [pathname]);

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Accueil />} />
      </Route>
      <Route element={<CadreAnnuaire />}>
        <Route path="medecins" element={<Recherche />} />
        <Route path="medecins/:id" element={<FicheMedecin />} />
      </Route>
      <Route path="connexion" element={<Connexion />} />
      <Route path="inscription" element={<Inscription />} />

      <Route element={<Protege />}>
        <Route element={<AppLayout />}>
          <Route path="assistant" element={<Assistant />} />
          <Route path="profil" element={<Profil />} />
          <Route element={<Protege roles={['PATIENT']} />}>
            <Route path="patient" element={<TableauPatient />} />
            <Route path="patient/rendez-vous" element={<MesRendezVous />} />
            <Route path="patient/liste-attente" element={<ListeAttente />} />
            <Route path="patient/proches" element={<Proches />} />
          </Route>
          <Route element={<Protege roles={['MEDECIN']} />}>
            <Route path="medecin" element={<Planning />} />
            <Route path="medecin/horaires" element={<Horaires />} />
          </Route>
          <Route element={<Protege roles={['SECRETAIRE']} />}>
            <Route path="secretariat" element={<Planning />} />
          </Route>
          <Route element={<Protege roles={['ADMIN']} />}>
            <Route path="admin" element={<TableauAdmin />} />
            <Route path="admin/medecins" element={<MedecinsAdmin />} />
            <Route path="admin/utilisateurs" element={<Utilisateurs />} />
            <Route path="admin/journal" element={<Journal />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Introuvable />} />
    </Routes>
  );
}
