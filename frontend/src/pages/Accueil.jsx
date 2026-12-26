import { ArrowRight, Bot, CalendarCheck, CalendarDays, MapPin, Phone, Search, ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/index.js';
import hero from '../assets/hero.webp';
import { useDonnees } from '../hooks/useDonnees.js';
import { iconeSpecialite, VILLES } from '../utils/constantes.js';

const ETAPES = [
  [Search, 'Cherchez', 'Choisissez une spécialité et une ville, filtrez par langue, tarif ou CNAM.'],
  [CalendarDays, 'Choisissez', 'Consultez les créneaux libres en temps réel et prenez celui qui vous arrange.'],
  [CalendarCheck, 'Confirmez', 'Votre rendez-vous est enregistré. Retrouvez-le et annulez-le en un clic.'],
];

export default function Accueil() {
  const naviguer = useNavigate();
  const [specialite, setSpecialite] = useState('');
  const [ville, setVille] = useState('');
  const { donnees: specialites = [] } = useDonnees(() => api.specialites());

  function chercher(e) {
    e.preventDefault();
    const q = new URLSearchParams({ ...(specialite && { specialite }), ...(ville && { ville }) });
    naviguer(`/medecins?${q}`);
  }

  return (
    <>
      <section className="bg-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pt-10 pb-8 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
          <div className="animate-apparaitre">
            <span className="badge bg-white text-brand-700 shadow-xs"><Sparkles className="size-3.5" /> Réservation en ligne, 24 h/24</span>
            <h1 className="mt-5 text-[2rem] leading-[1.15] font-extrabold text-balance sm:text-5xl sm:leading-[1.1]">
              Votre médecin en Tunisie, <span className="text-brand-600">à&nbsp;portée de&nbsp;main</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-600">
              Trouvez un praticien, choisissez un créneau libre et réservez en quelques clics. Ou demandez-le à
              l’assistant, en français ou en tunisien.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-600">
              <li className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-teal-600" /> Médecins validés</li>
              <li className="flex items-center gap-1.5"><CalendarCheck className="size-4 text-teal-600" /> Créneaux en temps réel</li>
              <li className="flex items-center gap-1.5"><MapPin className="size-4 text-teal-600" /> Partout en Tunisie</li>
            </ul>
          </div>
          <img src={hero} width="1200" height="926" alt="Une médecin et un patient devant une porte bleue de Sidi Bou Saïd" className="mx-auto w-full max-w-xl" />
        </div>

        <div className="mx-auto max-w-4xl px-4">
          <form onSubmit={chercher} className="card relative z-10 grid translate-y-8 gap-3 p-3 shadow-soft sm:grid-cols-[1fr_1fr_auto]">
            <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3">
              <Stethoscope className="size-5 shrink-0 text-brand-600" />
              <select aria-label="Spécialité" className="w-full bg-transparent py-3 text-sm font-medium outline-hidden" value={specialite} onChange={(e) => setSpecialite(e.target.value)}>
                <option value="">Toutes les spécialités</option>
                {specialites.map((s) => <option key={s.id ?? s.nom} value={s.nom}>{s.nom}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3">
              <MapPin className="size-5 shrink-0 text-brand-600" />
              <select aria-label="Ville" className="w-full bg-transparent py-3 text-sm font-medium outline-hidden" value={ville} onChange={(e) => setVille(e.target.value)}>
                <option value="">Toute la Tunisie</option>
                {VILLES.map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
            <button className="btn btn-primary px-6 py-3"><Search className="size-4" /> Rechercher</button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-24 pb-4">
        <h2 className="text-2xl font-extrabold sm:text-3xl">Nos spécialités</h2>
        <p className="mt-1 text-slate-500">Choisissez la spécialité dont vous avez besoin.</p>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {specialites.map((s) => {
            const Icone = iconeSpecialite(s.nom);
            return (
              <Link key={s.id ?? s.nom} to={`/medecins?${new URLSearchParams({ specialite: s.nom })}`} className="card group p-5 transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-soft">
                <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                  <Icone className="size-6" />
                </span>
                <h3 className="mt-4 font-bold">{s.nom}</h3>
                <p className="mt-1 hidden text-sm text-slate-500 sm:block">{s.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">Comment ça marche ?</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ETAPES.map(([Icone, titre, texte], i) => (
            <div key={titre} className="card relative p-6">
              <span className="absolute top-4 right-5 text-5xl font-extrabold text-slate-100">{i + 1}</span>
              <span className="grid size-12 place-items-center rounded-2xl bg-coral-50 text-coral-600"><Icone className="size-6" /></span>
              <h3 className="mt-4 text-lg font-bold">{titre}</h3>
              <p className="mt-2 text-sm text-slate-500">{texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid items-center gap-10 overflow-hidden rounded-3xl bg-linear-to-br from-brand-700 to-brand-900 p-8 text-white sm:p-12 lg:grid-cols-2">
          <div>
            <span className="badge bg-white/10 text-brand-100"><Bot className="size-3.5" /> Assistant Tabibi</span>
            <h2 className="mt-4 text-3xl font-extrabold">Demandez votre rendez-vous comme à un ami</h2>
            <p className="mt-3 text-brand-100">
              En français ou en tunisien. L’assistant cherche, propose des créneaux et attend toujours votre
              confirmation avant de réserver.
            </p>
            <Link to="/assistant" className="btn btn-accent mt-6">Essayer l’assistant <ArrowRight className="size-4" /></Link>
          </div>
          <div aria-hidden="true" className="space-y-3 text-sm">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white px-4 py-3 font-medium text-ink">
              nheb rendez-vous 3and tbib snen f Sfax nhar el khamis
            </p>
            <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-white/10 px-4 py-3">
              Voici les créneaux libres de jeudi chez un dentiste à Sfax :
            </p>
            <div className="flex flex-wrap gap-2">
              {['09:00', '10:30', '14:00', '15:30'].map((h) => (
                <span key={h} className="rounded-xl bg-white/15 px-4 py-2 font-bold">{h}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-coral-100 bg-coral-50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-center sm:flex-row sm:text-left">
          <p className="font-semibold text-coral-600">Douleur dans la poitrine, difficulté à respirer, saignement important ? N’attendez pas un rendez-vous.</p>
          <a href="tel:190" className="btn btn-accent"><Phone className="size-4" /> Appelez le 190</a>
        </div>
      </section>
    </>
  );
}
