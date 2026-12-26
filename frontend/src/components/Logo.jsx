/** Fleur de jasmin : le symbole de Tabibi. */
export default function Logo({ clair = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-9" />
      <span className={`text-xl font-extrabold tracking-tight ${clair ? 'text-white' : 'text-ink'}`}>Tabibi</span>
    </span>
  );
}
