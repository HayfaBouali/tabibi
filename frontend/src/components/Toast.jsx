import { CheckCircle2, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';

const Contexte = createContext(() => {});
export const useToast = () => useContext(Contexte);

export function ToastProvider({ children }) {
  const [messages, setMessages] = useState([]);
  const notifier = useCallback((texte, type = 'succes') => {
    const id = Math.random().toString(36).slice(2);
    setMessages((m) => [...m, { id, texte, type }]);
    setTimeout(() => setMessages((m) => m.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <Contexte value={notifier}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
        {messages.map((m) => (
          <div key={m.id} className="flex max-w-sm animate-apparaitre items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-soft">
            {m.type === 'succes' ? <CheckCircle2 className="size-5 shrink-0 text-emerald-400" /> : <XCircle className="size-5 shrink-0 text-red-400" />}
            {m.texte}
          </div>
        ))}
      </div>
    </Contexte>
  );
}
