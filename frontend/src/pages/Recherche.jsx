import { ChevronLeft, ChevronRight, SearchX, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api/index.js';
import DoctorCard from '../components/DoctorCard.jsx';
import { EnTete, Erreur, Squelettes, Vide } from '../components/ui.jsx';
import { useDonnees } from '../hooks/useDonnees.js';
import { LANGUES, pluriel, VILLES } from '../utils/constantes.js';

export default function Recherche() {
  const [params, setParams] = useSearchParams();
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const filtres = Object.fromEntries(params);
  const { donnees: specialites = [] } = useDonnees(() => api.specialites());
  const { donnees, chargement, erreur, recharger } = useDonnees(() => api.chercherMedecins(filtres), [params.toString()]);

  function filtrer(cle, valeur) {
    const suivant = new URLSearchParams(params);
    if (valeur) suivant.set(cle, valeur);
    else suivant.delete(cle);
    if (cle !== 'page') suivant.delete('page');
    setParams(suivant, { replace: true });
  }

  const choix = (cle, libelle, options, tout) => (
    <div>
      <label className="label" htmlFor={cle}>{libelle}</label>
      <select id={cle} className="input" value={filtres[cle] ?? ''} onChange={(e) => filtrer(cle, e.target.value)}>
        <option value="">{tout}</option>
        {options.map(([valeur, texte]) => <option key={valeur} value={valeur}>{texte}</option>)}
      </select>
    </div>
  );

  return (
    <div>
      <EnTete titre="Trouver un médecin" sousTitre={donnees ? pluriel(donnees.total, 'médecin trouvé', 'médecins trouvés') : 'Recherche en cours…'}>
        <button className="btn btn-secondary lg:hidden" onClick={() => setFiltresOuverts(!filtresOuverts)}>
          <SlidersHorizontal className="size-4" /> Filtres
        </button>
      </EnTete>

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className={`card h-fit space-y-4 p-5 lg:sticky lg:top-20 lg:block ${filtresOuverts ? 'block' : 'hidden'}`}>
          {choix('specialite', 'Spécialité', specialites.map((s) => [s.nom, s.nom]), 'Toutes')}
          {choix('ville', 'Ville', VILLES.map((v) => [v, v]), 'Toutes')}
          {choix('langue', 'Langue parlée', Object.entries(LANGUES), 'Toutes')}
          {choix('tarifMax', 'Tarif maximum', [40, 50, 60, 70, 80].map((t) => [t, `${t} DT`]), 'Sans limite')}
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-brand-600" checked={filtres.conventionne === 'true'} onChange={(e) => filtrer('conventionne', e.target.checked ? 'true' : '')} />
            Conventionné CNAM
          </label>
          <button className="btn btn-ghost w-full" onClick={() => setParams({}, { replace: true })}>Effacer les filtres</button>
        </aside>

        <section aria-live="polite">
          {erreur ? (
            <Erreur erreur={erreur} onReessayer={recharger} />
          ) : chargement && !donnees ? (
            <Squelettes />
          ) : donnees.data.length === 0 ? (
            <Vide icone={SearchX} titre="Aucun médecin ne correspond">Essayez une autre ville ou retirez un filtre.</Vide>
          ) : (
            <>
              <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${chargement ? 'opacity-50' : ''}`}>
                {donnees.data.map((m) => <DoctorCard key={m.id} medecin={m} />)}
              </div>
              {donnees.pages > 1 && (
                <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3 text-sm font-semibold">
                  <button className="btn btn-secondary btn-sm" disabled={donnees.page <= 1} onClick={() => filtrer('page', String(donnees.page - 1))}><ChevronLeft className="size-4" /> Précédent</button>
                  Page {donnees.page} / {donnees.pages}
                  <button className="btn btn-secondary btn-sm" disabled={donnees.page >= donnees.pages} onClick={() => filtrer('page', String(donnees.page + 1))}>Suivant <ChevronRight className="size-4" /></button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
