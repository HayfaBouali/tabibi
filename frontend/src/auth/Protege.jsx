import { Navigate, Outlet, useLocation } from 'react-router';
import { accueilDe } from '../utils/constantes.js';
import { useAuth } from './AuthContext.jsx';

// Confort d'affichage seulement : la vraie protection est faite par le backend.
export default function Protege({ roles }) {
  const { utilisateur } = useAuth();
  const lieu = useLocation();
  if (!utilisateur) return <Navigate to="/connexion" replace state={{ retour: lieu.pathname + lieu.search }} />;
  if (roles && !roles.includes(utilisateur.role)) return <Navigate to={accueilDe(utilisateur.role)} replace />;
  return <Outlet />;
}
