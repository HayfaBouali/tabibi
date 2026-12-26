import hero from '../assets/hero.webp';

/** Formulaire à gauche, illustration à droite. */
export function CadreAuth({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex items-center justify-center bg-white px-4 py-10">
        <div className="w-full max-w-md animate-apparaitre">{children}</div>
      </div>
      <div className="sticky top-0 hidden h-screen flex-col items-center justify-center bg-cream p-10 lg:flex">
        <img src={hero} alt="" className="w-full max-w-xl" />
        <p className="mt-4 max-w-md text-center text-xl font-extrabold">Moins d’attente, plus de temps pour votre santé.</p>
        <p className="mt-2 max-w-md text-center text-sm text-slate-500">Réservez chez un médecin près de chez vous, à toute heure.</p>
      </div>
    </div>
  );
}
