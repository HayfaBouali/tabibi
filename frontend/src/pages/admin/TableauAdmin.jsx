import { CalendarCheck, Clock, MapPin, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { api, MODE_DEMO } from '../../api/index.js';
import { Chargement, EnTete, Erreur, Indicateur } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { nomDe } from '../../utils/constantes.js';

function regrouper(lignes, cle) {
  const totaux = {};
  for (const l of lignes) totaux[nomDe(l[cle])] = (totaux[nomDe(l[cle])] ?? 0) + (l.total ?? l.count ?? 0);
  return Object.entries(totaux).sort((a, b) => b[1] - a[1]);
}

function Barres({ titre, donnees, unite = '', couleur = 'bg-brand-500' }) {
  const max = Math.max(1, ...donnees.map(([, v]) => v));
  return (
    <section className="card p-5">
      <h2 className="mb-4 font-extrabold">{titre}</h2>
      {donnees.length === 0 && <p className="text-sm text-slate-400">Pas de données.</p>}
      <ul className="space-y-3">
        {donnees.map(([nom, valeur]) => (
          <li key={nom} className="grid grid-cols-[130px_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate font-medium text-slate-600">{nom}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span className={`block h-full rounded-full ${couleur}`} style={{ width: `${(valeur / max) * 100}%` }} />
            </span>
            <span className="w-14 text-right font-bold tabular-nums">{valeur}{unite}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TableauAdmin() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { donnees, erreur, recharger } = useDonnees(() => api.statistiques({ from, to }), [from, to]);
  const rdv = donnees?.rendezVousParSpecialiteEtVille ?? [];
  const delais = (donnees?.delaiAttenteParSpecialite ?? []).map((d) => [nomDe(d.specialite), Math.round(d.delaiMoyenJours ?? d.delai ?? 0)]);
  const parSpecialite = regrouper(rdv, 'specialite');
  const parVille = regrouper(rdv, 'ville');
  const total = parSpecialite.reduce((s, [, v]) => s + v, 0);
  const delaiMoyen = delais.length ? Math.round(delais.reduce((s, [, v]) => s + v, 0) / delais.length) : 0;

  return (
    <>
      <EnTete titre="Tableau de bord" sousTitre={MODE_DEMO ? 'Chiffres de démonstration (fixes).' : 'Activité de la plateforme.'}>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">Du <input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">au <input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </EnTete>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !donnees ? (
        <Chargement />
      ) : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicateur icone={CalendarCheck} valeur={total} libelle="Rendez-vous" />
            <Indicateur icone={Stethoscope} valeur={parSpecialite.length} libelle="Spécialités actives" couleur="bg-teal-50 text-teal-600" />
            <Indicateur icone={MapPin} valeur={parVille.length} libelle="Villes" couleur="bg-coral-50 text-coral-600" />
            <Indicateur icone={Clock} valeur={`${delaiMoyen} j`} libelle="Attente moyenne" couleur="bg-amber-50 text-amber-600" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Barres titre="Rendez-vous par spécialité" donnees={parSpecialite} />
            <Barres titre="Rendez-vous par ville" donnees={parVille} couleur="bg-teal-500" />
            <Barres titre="Délai d’attente par spécialité" donnees={[...delais].sort((a, b) => b[1] - a[1])} unite=" j" couleur="bg-coral-500" />
          </div>
        </>
      )}
    </>
  );
}
