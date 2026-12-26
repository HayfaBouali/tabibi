import { AlertTriangle, Bot, CalendarCheck, Loader2, Phone, RotateCcw, SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, MODE_DEMO } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { dateCourte, dateLongue } from '../utils/dates.js';

const SUGGESTIONS_PATIENT = [
  'nheb rendez-vous 3and tbib snen f Sfax nhar el khamis',
  'Je cherche un cardiologue à Tunis',
  'Quels sont mes rendez-vous ?',
  'Annuler mon prochain rendez-vous',
];
const SUGGESTIONS = ['Cherche un cardiologue à Tunis', 'Un dermatologue à Sousse demain'];
const OUTILS = {
  chercher_medecins: 'Recherche de médecins', creneaux_disponibles: 'Lecture des créneaux',
  mes_rendez_vous: 'Lecture de vos rendez-vous', planning_du_jour: 'Lecture du planning',
  statistiques: 'Calcul des statistiques', prendre_rendez_vous: 'Préparation de la réservation',
  annuler_rendez_vous: 'Préparation de l’annulation',
};
const cle = () => Math.random().toString(36).slice(2);
const secondesJusqua = (date) => (date ? Math.max(0, Math.round((new Date(date) - Date.now()) / 1000)) : null);

export default function Assistant() {
  const { utilisateur } = useAuth();
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState();
  const [texte, setTexte] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [outil, setOutil] = useState(null);
  const fil = useRef(null);
  const suggestions = utilisateur.role === 'PATIENT' ? SUGGESTIONS_PATIENT : SUGGESTIONS;

  useEffect(() => {
    fil.current?.scrollTo({ top: fil.current.scrollHeight, behavior: 'smooth' });
  }, [messages, enCours, outil]);

  async function envoyer(message) {
    const propre = message.trim();
    if (!propre || enCours) return;
    setTexte('');
    setEnCours(true);
    setMessages((m) => [...m, { id: cle(), de: 'moi', texte: propre }]);
    try {
      const r = await api.chat(propre, conversationId, (e) => setOutil(e.etat === 'en_cours' ? e.nom : null));
      setConversationId(r.conversationId);
      setMessages((m) => [...m, { id: cle(), de: 'assistant', texte: r.reply, creneaux: r.creneaux, confirmation: r.confirmation }]);
    } catch (err) {
      if (err.status === 404) setConversationId(undefined); // conversation expirée
      setMessages((m) => [...m, { id: cle(), de: 'erreur', texte: err.message }]);
    } finally {
      setEnCours(false);
      setOutil(null);
    }
  }

  return (
    <div className="card flex h-[calc(100dvh-6.5rem)] flex-col overflow-hidden lg:h-[calc(100dvh-4rem)]">
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-brand-800 text-white"><Bot className="size-5" /></span>
        <div className="flex-1">
          <h1 className="font-extrabold">Assistant Tabibi</h1>
          <p className="text-xs text-slate-500">
            {MODE_DEMO ? 'Mode démo : réponses simulées, sans IA' : 'Français ou tunisien · rien n’est réservé sans votre accord'}
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => { setMessages([]); setConversationId(undefined); }} disabled={enCours || !messages.length}>
          <RotateCcw className="size-4" /> <span className="hidden sm:inline">Nouvelle conversation</span>
        </button>
      </header>

      <div ref={fil} className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4 sm:p-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto max-w-lg py-6 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-brand-50 text-brand-600"><Bot className="size-8" /></span>
            <h2 className="mt-4 text-xl font-extrabold">Aslema ! Comment puis-je vous aider ?</h2>
            <p className="mt-1 text-sm text-slate-500">Écrivez comme vous parlez. Par exemple :</p>
            <div className="mt-5 flex flex-col gap-2">
              {suggestions.map((s) => (
                <button key={s} className="card px-4 py-3 text-left text-sm font-medium transition hover:border-brand-300 hover:bg-brand-50" onClick={() => envoyer(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => <Message key={m.id} message={m} onCreneau={envoyer} inactif={enCours} />)}

        {enCours && (
          <div className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-white px-4 py-3 text-sm text-slate-500 shadow-xs">
            <Loader2 className="size-4 animate-spin text-brand-600" />
            {outil ? `${OUTILS[outil] ?? outil}…` : 'Réflexion…'}
          </div>
        )}
      </div>

      <form className="border-t border-slate-100 bg-white p-3" onSubmit={(e) => { e.preventDefault(); envoyer(texte); }}>
        <div className="flex items-end gap-2">
          <textarea
            className="input max-h-32 resize-none" rows="1" maxLength="1000" placeholder="Votre message…" aria-label="Votre message"
            value={texte} onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                envoyer(texte);
              }
            }}
          />
          <button className="btn btn-primary size-11 shrink-0 p-0" disabled={enCours || !texte.trim()} aria-label="Envoyer"><SendHorizontal className="size-5" /></button>
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">L’assistant ne donne pas d’avis médical. Urgence : 190.</p>
      </form>
    </div>
  );
}

function Message({ message: m, onCreneau, inactif }) {
  if (m.de === 'moi') {
    return <p className="ml-auto w-fit max-w-[85%] animate-apparaitre rounded-2xl rounded-br-md bg-brand-600 px-4 py-3 text-sm whitespace-pre-wrap text-white">{m.texte}</p>;
  }
  if (m.de === 'erreur') {
    return (
      <p role="alert" className="flex w-fit max-w-[85%] items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {m.texte}
      </p>
    );
  }
  const urgence = /urgen/i.test(m.texte) && m.texte.includes('190');
  return (
    <div className="max-w-[92%] animate-apparaitre space-y-3 sm:max-w-[80%]">
      <div className={`w-fit rounded-2xl rounded-bl-md px-4 py-3 text-sm whitespace-pre-wrap shadow-xs ${urgence ? 'border border-red-200 bg-red-50 font-semibold text-red-800' : 'bg-white'}`}>
        {m.texte}
        {urgence && <a href="tel:190" className="btn btn-accent mt-3 flex w-fit"><Phone className="size-4" /> Appeler le 190</a>}
      </div>
      {m.creneaux?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {m.creneaux.map((c) => (
            <button key={`${c.medecinId}-${c.debut}`} disabled={inactif} className="rounded-xl border border-brand-200 bg-white px-3 py-2 text-center text-sm font-bold text-brand-700 transition hover:bg-brand-600 hover:text-white disabled:opacity-50"
              onClick={() => onCreneau(`Je prends le créneau du ${dateLongue(c.debut)} à ${c.heure}.`)}>
              <span className="block text-[11px] font-semibold uppercase opacity-70">{dateCourte(c.debut)}</span>
              {c.heure}
            </button>
          ))}
        </div>
      )}
      {m.confirmation && <CarteConfirmation confirmation={m.confirmation} />}
    </div>
  );
}

function CarteConfirmation({ confirmation }) {
  const notifier = useToast();
  const [etat, setEtat] = useState('attente');
  const [erreur, setErreur] = useState('');
  const [reste, setReste] = useState(() => secondesJusqua(confirmation.expireLe));
  const expiree = etat === 'attente' && reste === 0;

  useEffect(() => {
    if (etat !== 'attente' || !confirmation.expireLe) return;
    const minuteur = setInterval(() => setReste(secondesJusqua(confirmation.expireLe)), 1000);
    return () => clearInterval(minuteur);
  }, [etat, confirmation.expireLe]);

  // Seul ce clic exécute l'action : ni le modèle ni l'assistant ne peuvent confirmer.
  async function decider(oui) {
    setEtat('envoi');
    try {
      await (oui ? api.confirmer(confirmation.actionId) : api.refuser(confirmation.actionId));
      setEtat(oui ? 'confirmee' : 'refusee');
      if (oui) notifier('C’est confirmé !');
    } catch (err) {
      setErreur(err.message);
      setEtat('erreur');
    }
  }

  return (
    <div className="rounded-2xl border-2 border-brand-200 bg-white p-4 shadow-soft">
      <p className="flex items-center gap-2 text-xs font-extrabold text-brand-700 uppercase">
        <CalendarCheck className="size-4" /> Votre confirmation est demandée
      </p>
      <p className="mt-2 text-sm font-medium">{confirmation.resume}</p>
      {etat === 'confirmee' && <p className="mt-3 text-sm font-bold text-emerald-700">✓ Confirmé</p>}
      {etat === 'refusee' && <p className="mt-3 text-sm font-bold text-slate-500">Demande abandonnée</p>}
      {etat === 'erreur' && <p role="alert" className="mt-3 text-sm font-bold text-red-700">{erreur}</p>}
      {expiree && <p className="mt-3 text-sm font-bold text-amber-700">Demande expirée : refaites-la.</p>}
      {(etat === 'attente' || etat === 'envoi') && !expiree && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-primary btn-sm py-2" disabled={etat === 'envoi'} onClick={() => decider(true)}>Confirmer</button>
          <button className="btn btn-secondary btn-sm py-2" disabled={etat === 'envoi'} onClick={() => decider(false)}>Refuser</button>
          {reste !== null && <span className="ml-auto text-xs text-slate-400 tabular-nums">expire dans {Math.floor(reste / 60)}:{String(reste % 60).padStart(2, '0')}</span>}
        </div>
      )}
    </div>
  );
}
