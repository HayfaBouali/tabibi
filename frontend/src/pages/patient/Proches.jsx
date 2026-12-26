import { UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useToast } from '../../components/Toast.jsx';
import { Avatar, Chargement, EnTete, Erreur, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { age, isoJour } from '../../utils/dates.js';

export default function Proches() {
  const notifier = useToast();
  const [nom, setNom] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const { donnees, erreur, recharger } = useDonnees(() => api.proches());

  async function ajouter(e) {
    e.preventDefault();
    try {
      await api.ajouterProche({ nom: nom.trim(), dateNaissance });
      notifier('Proche ajouté.');
      setNom('');
      setDateNaissance('');
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  return (
    <>
      <EnTete titre="Mes proches" sousTitre="Prenez rendez-vous pour vos enfants ou vos parents." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section>
          {erreur ? (
            <Erreur erreur={erreur} onReessayer={recharger} />
          ) : !donnees ? (
            <Chargement />
          ) : donnees.length === 0 ? (
            <Vide icone={Users} titre="Aucun proche pour le moment" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {donnees.map((p) => (
                <article key={p.id} className="card flex items-center gap-4 p-4">
                  <Avatar nom={p.nom} />
                  <div>
                    <p className="font-bold">{p.nom}</p>
                    {p.dateNaissance && <p className="text-sm text-slate-500">{age(p.dateNaissance)} ans</p>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <form onSubmit={ajouter} className="card h-fit space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-extrabold"><UserPlus className="size-5 text-brand-600" /> Ajouter un proche</h2>
          <div>
            <label className="label" htmlFor="nom">Nom et prénom</label>
            <input id="nom" required minLength="2" className="input" value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="naissance">Date de naissance</label>
            <input id="naissance" type="date" required max={isoJour()} className="input" value={dateNaissance} onChange={(e) => setDateNaissance(e.target.value)} />
          </div>
          <button className="btn btn-primary w-full">Ajouter</button>
        </form>
      </div>
    </>
  );
}
