import { createContext, useContext, useEffect, useState } from 'react';
import { api, session } from '../api/index.js';

const Contexte = createContext(null);
export const useAuth = () => useContext(Contexte);

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(() => session.lire()?.utilisateur ?? null);

  useEffect(() => {
    const expiree = () => setUtilisateur(null);
    window.addEventListener('tabibi:session-expiree', expiree);
    return () => window.removeEventListener('tabibi:session-expiree', expiree);
  }, []);

  async function ouvrir(promesse) {
    const u = await promesse;
    setUtilisateur(u);
    return u;
  }

  const valeur = {
    utilisateur,
    connexion: (email, motDePasse) => ouvrir(api.connexion(email, motDePasse)),
    inscription: (donnees) => ouvrir(api.inscription(donnees)),
    async deconnexion() {
      await api.deconnexion();
      setUtilisateur(null);
    },
  };
  return <Contexte value={valeur}>{children}</Contexte>;
}
