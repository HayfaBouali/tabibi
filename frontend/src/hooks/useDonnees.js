import { useCallback, useEffect, useState } from 'react';

/** Charge des données et les recharge quand `deps` change. */
export function useDonnees(charger, deps = []) {
  const [etat, setEtat] = useState({ chargement: true, donnees: undefined, erreur: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat((e) => ({ ...e, chargement: true, erreur: null }));
    charger().then(
      (donnees) => !annule && setEtat({ chargement: false, donnees, erreur: null }),
      (erreur) => !annule && setEtat({ chargement: false, donnees: undefined, erreur }),
    );
    return () => {
      annule = true;
    };
  }, [...deps, version]); // `charger` est volontairement hors des dépendances

  const recharger = useCallback(() => setVersion((v) => v + 1), []);
  return { ...etat, recharger };
}
