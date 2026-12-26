import { AlertCircle, Inbox, Loader2, X } from 'lucide-react';
import { useEffect } from 'react';

const DEGRADES = [
  'from-brand-500 to-brand-700', 'from-teal-500 to-teal-700', 'from-coral-500 to-coral-600',
  'from-indigo-500 to-indigo-700', 'from-amber-500 to-orange-600',
];
const TAILLES = { sm: 'size-9 rounded-xl text-xs', md: 'size-11 text-sm', lg: 'size-14 text-base', xl: 'size-20 rounded-3xl text-2xl' };

export function Avatar({ nom = '?', taille = 'md' }) {
  const mots = nom.replace(/^(dr\.?|docteur)\s+/i, '').split(/\s+/);
  const initiales = mots.slice(0, 2).map((m) => m[0]).join('').toUpperCase();
  const teinte = [...nom].reduce((total, c) => total + c.charCodeAt(0), 0) % DEGRADES.length;
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-2xl bg-linear-to-br font-bold text-white ${TAILLES[taille]} ${DEGRADES[teinte]}`}>
      {initiales}
    </span>
  );
}

const STATUTS = {
  CONFIRME: ['Confirmé', 'bg-emerald-50 text-emerald-700'],
  EN_ATTENTE: ['En attente', 'bg-amber-50 text-amber-700'],
  NOTIFIE: ['Créneau disponible', 'bg-emerald-50 text-emerald-700'],
  HONORE: ['Honoré', 'bg-brand-50 text-brand-700'],
  TERMINE: ['Terminé', 'bg-brand-50 text-brand-700'],
  ABSENT: ['Absent', 'bg-slate-100 text-slate-600'],
  ANNULE_PATIENT: ['Annulé par le patient', 'bg-red-50 text-red-700'],
  ANNULE_CABINET: ['Annulé par le cabinet', 'bg-red-50 text-red-700'],
  OK: ['OK', 'bg-emerald-50 text-emerald-700'],
  REFUSE: ['Refusé', 'bg-amber-50 text-amber-700'],
  ERREUR: ['Erreur', 'bg-red-50 text-red-700'],
};
export const estAnnule = (statut = '') => statut.startsWith('ANNULE');

export function Statut({ valeur }) {
  const [texte, style] = STATUTS[valeur] ?? [valeur, 'bg-slate-100 text-slate-600'];
  return <span className={`badge ${style}`}>{texte}</span>;
}

export const Chargement = ({ texte = 'Chargement…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
    <Loader2 className="size-5 animate-spin text-brand-600" /> {texte}
  </div>
);

export const Squelettes = ({ nombre = 6, hauteur = 'h-48' }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: nombre }, (_, i) => (
      <div key={i} className={`card animate-pulse bg-slate-100 ${hauteur}`} />
    ))}
  </div>
);

export function Vide({ icone: Icone = Inbox, titre, children }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icone className="size-6" />
      </span>
      <h3 className="font-bold">{titre}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Erreur({ erreur, onReessayer }) {
  return (
    <div role="alert" className="card flex flex-col items-start gap-3 border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center">
      <AlertCircle className="size-5 shrink-0" />
      <p className="flex-1">{erreur.message}</p>
      {onReessayer && <button className="btn btn-secondary btn-sm" onClick={onReessayer}>Réessayer</button>}
    </div>
  );
}

export function EnTete({ titre, sousTitre, children }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{titre}</h1>
        {sousTitre && <p className="mt-1 text-slate-500">{sousTitre}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Indicateur({ icone: Icone, valeur, libelle, couleur = 'bg-brand-50 text-brand-600' }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${couleur}`}><Icone className="size-5" /></span>
      <div>
        <p className="text-2xl font-extrabold leading-none">{valeur}</p>
        <p className="mt-1 text-xs font-medium text-slate-500">{libelle}</p>
      </div>
    </div>
  );
}

export function Modale({ titre, onFermer, children }) {
  useEffect(() => {
    const touche = (e) => e.key === 'Escape' && onFermer();
    document.addEventListener('keydown', touche);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', touche);
      document.body.style.overflow = '';
    };
  }, [onFermer]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-xs sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div role="dialog" aria-modal="true" aria-label={titre} className="max-h-[92vh] w-full max-w-lg animate-apparaitre overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-extrabold">{titre}</h2>
          <button className="btn btn-ghost -mt-1 -mr-2 p-2" onClick={onFermer} aria-label="Fermer"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirmation({ titre, message, libelle = 'Confirmer', danger, onConfirmer, onFermer }) {
  return (
    <Modale titre={titre} onFermer={onFermer}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn btn-secondary" onClick={onFermer}>Retour</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirmer}>{libelle}</button>
      </div>
    </Modale>
  );
}
