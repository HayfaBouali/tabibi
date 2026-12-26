import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api/index.js';
import { useDonnees } from '../hooks/useDonnees.js';
import { ajouterJours, heure, isoJour, jourAbrege, midi, moisAbrege, numeroJour } from '../utils/dates.js';
import { Chargement, Erreur } from './ui.jsx';

/** Semaine de créneaux libres. `version` force le rechargement après une réservation. */
export default function SlotPicker({ medecinId, version = 0, onChoisir }) {
  const [semaine, setSemaine] = useState(0);
  const [toutVoir, setToutVoir] = useState(false);
  const debut = ajouterJours(isoJour(), semaine * 7);
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i));
  const { donnees, chargement, erreur, recharger } = useDonnees(
    () => api.creneaux(medecinId, debut, jours[6]),
    [medecinId, debut, version],
  );

  const parJour = Object.fromEntries(jours.map((j) => [j, []]));
  for (const creneau of donnees ?? []) parJour[isoJour(creneau)]?.push(creneau);
  const total = donnees?.length ?? 0;

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold">Créneaux disponibles</h2>
          <p className="text-sm text-slate-500">
            Du {numeroJour(midi(jours[0]))} {moisAbrege(midi(jours[0]))} au {numeroJour(midi(jours[6]))} {moisAbrege(midi(jours[6]))}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary p-2" disabled={semaine === 0} onClick={() => setSemaine(semaine - 1)} aria-label="Semaine précédente"><ChevronLeft className="size-4" /></button>
          <button className="btn btn-secondary p-2" disabled={semaine >= 7} onClick={() => setSemaine(semaine + 1)} aria-label="Semaine suivante"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : chargement && !donnees ? (
        <Chargement />
      ) : (
        <>
          <div className={`-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 ${chargement ? 'opacity-50' : ''}`}>
            {jours.map((jour) => (
              <div key={jour} className="min-w-[76px] flex-1 text-center">
                <p className="text-xs font-bold text-slate-500 uppercase">{jourAbrege(midi(jour))}</p>
                <p className="mb-2 text-lg font-extrabold">{numeroJour(midi(jour))}</p>
                <div className="space-y-2">
                  {parJour[jour].slice(0, toutVoir ? 99 : 5).map((c) => (
                    <button key={c} onClick={() => onChoisir(c)} className="w-full rounded-lg bg-brand-50 py-2 text-sm font-bold text-brand-700 transition hover:bg-brand-600 hover:text-white">
                      {heure(c)}
                    </button>
                  ))}
                  {parJour[jour].length === 0 && <p className="py-2 text-slate-300">—</p>}
                </div>
              </div>
            ))}
          </div>
          {total === 0 && <p className="mt-2 text-center text-sm text-slate-500">Aucun créneau libre cette semaine.</p>}
          {Object.values(parJour).some((c) => c.length > 5) && (
            <button className="btn btn-ghost mt-2 w-full" onClick={() => setToutVoir(!toutVoir)}>
              {toutVoir ? 'Voir moins' : 'Voir tous les horaires'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
