import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useToast } from '../../components/Toast.jsx';
import { Chargement, EnTete, Erreur } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { JOURS } from '../../utils/constantes.js';

export default function Horaires() {
  const notifier = useToast();
  const { donnees, erreur, recharger } = useDonnees(() => api.horaires());
  const [form, setForm] = useState({ jourSemaine: 1, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: 30 });
  const changer = (cle) => (e) => setForm({ ...form, [cle]: e.target.type === 'time' ? e.target.value : Number(e.target.value) });

  async function executer(action, message) {
    try {
      await action();
      notifier(message);
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  function ajouter(e) {
    e.preventDefault();
    if (form.heureFin <= form.heureDebut) return notifier('L’heure de fin doit être après le début.', 'erreur');
    executer(() => api.ajouterHoraire(form), 'Plage ajoutée.');
  }

  return (
    <>
      <EnTete titre="Mes horaires" sousTitre="Les patients ne peuvent réserver que dans ces plages." />
      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <ul className="card divide-y divide-slate-100">
            {[1, 2, 3, 4, 5, 6, 0].map((jour) => {
              const plages = donnees.filter((h) => h.jourSemaine === jour).sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));
              return (
                <li key={jour} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                  <span className="w-28 font-bold">{JOURS[jour]}</span>
                  <div className="flex flex-wrap gap-2">
                    {plages.length === 0 && <span className="text-sm text-slate-400">Repos</span>}
                    {plages.map((h) => (
                      <span key={h.id} className="flex items-center gap-2 rounded-xl bg-brand-50 py-1.5 pr-1.5 pl-3 text-sm font-semibold text-brand-800">
                        {h.heureDebut} – {h.heureFin} <span className="text-brand-500">({h.dureeConsultation} min)</span>
                        <button className="rounded-lg p-1 hover:bg-white" aria-label={`Supprimer ${JOURS[jour]} ${h.heureDebut}`} onClick={() => executer(() => api.supprimerHoraire(h.id), 'Plage supprimée.')}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>

          <form onSubmit={ajouter} className="card h-fit space-y-4 p-5">
            <h2 className="font-extrabold">Ajouter une plage</h2>
            <div>
              <label className="label" htmlFor="jour">Jour</label>
              <select id="jour" className="input" value={form.jourSemaine} onChange={changer('jourSemaine')}>
                {[1, 2, 3, 4, 5, 6, 0].map((j) => <option key={j} value={j}>{JOURS[j]}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="debut">De</label>
                <input id="debut" type="time" required className="input px-2" value={form.heureDebut} onChange={changer('heureDebut')} />
              </div>
              <div>
                <label className="label" htmlFor="fin">À</label>
                <input id="fin" type="time" required className="input px-2" value={form.heureFin} onChange={changer('heureFin')} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="duree">Durée d’une consultation</label>
              <select id="duree" className="input" value={form.dureeConsultation} onChange={changer('dureeConsultation')}>
                {[15, 20, 30, 45, 60].map((d) => <option key={d} value={d}>{d} minutes</option>)}
              </select>
            </div>
            <button className="btn btn-primary w-full"><Plus className="size-4" /> Ajouter</button>
          </form>
        </div>
      )}
    </>
  );
}
