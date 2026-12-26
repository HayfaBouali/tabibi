import { Compass } from 'lucide-react';
import { Link } from 'react-router';

export default function Introuvable() {
  return (
    <div className="grid min-h-screen place-items-center bg-cream p-6 text-center">
      <div>
        <Compass className="mx-auto size-12 text-brand-600" />
        <h1 className="mt-4 text-3xl font-extrabold">Page introuvable</h1>
        <p className="mt-2 text-slate-500">Cette adresse n’existe pas.</p>
        <Link to="/" className="btn btn-primary mt-6">Retour à l’accueil</Link>
      </div>
    </div>
  );
}
