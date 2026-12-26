import { MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { LANGUES, nomDe } from '../utils/constantes.js';
import { Avatar } from './ui.jsx';

export default function DoctorCard({ medecin: m }) {
  return (
    <article className="card flex animate-apparaitre flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex gap-4">
        <Avatar nom={m.nom} taille="lg" />
        <div className="min-w-0">
          <h3 className="font-bold">{m.nom}</h3>
          <p className="text-sm font-semibold text-brand-600">{nomDe(m.specialite)}</p>
          <p className="mt-1 flex items-start gap-1 text-sm text-slate-500">
            <MapPin className="mt-0.5 size-3.5 shrink-0" /> <span>{m.cabinet?.ville} · {m.cabinet?.nom}</span>
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {m.conventionne && <span className="badge bg-emerald-50 text-emerald-700"><ShieldCheck className="size-3" /> Conventionné CNAM</span>}
        {(m.langues ?? []).map((l) => <span key={l} className="badge bg-slate-100 text-slate-600">{LANGUES[l] ?? l}</span>)}
      </div>
      <div className="mt-auto flex items-center justify-between pt-5">
        <p className="text-sm text-slate-500">
          <span className="text-xl font-extrabold text-ink">{m.tarif}</span> DT
        </p>
        <Link to={`/medecins/${m.id}`} className="btn btn-primary btn-sm">Voir les créneaux</Link>
      </div>
    </article>
  );
}
