import { ArrowLeft, Banknote, Hourglass, Languages, MapPin, ShieldCheck } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '../api/index.js';
import { useAuth } from '../auth/AuthContext.jsx';
import SlotPicker from '../components/SlotPicker.jsx';
import { useToast } from '../components/Toast.jsx';
import { Avatar, Chargement, Erreur, Modale } from '../components/ui.jsx';
import { useDonnees } from '../hooks/useDonnees.js';
import { LANGUES, nomDe } from '../utils/constantes.js';
import { ajouterJours, dateLongue, heure, isoJour } from '../utils/dates.js';

export default function FicheMedecin() {
  const { id } = useParams();
  const { utilisateur } = useAuth();
  const naviguer = useNavigate();
  const lieu = useLocation();
  const notifier = useToast();
  const [creneau, setCreneau] = useState(null);
  const [attente, setAttente] = useState(false);
  const [version, setVersion] = useState(0);
  const { donnees: medecin, erreur } = useDonnees(() => api.medecin(id), [id]);

  const fermer = useCallback(() => {
    setCreneau(null);
    setAttente(false);
  }, []);

  function exigerPatient(action) {
    if (!utilisateur) return naviguer('/connexion', { state: { retour: lieu.pathname } });
    if (utilisateur.role !== 'PATIENT') return notifier('La réservation en ligne est réservée aux patients.', 'erreur');
    return action();
  }

  if (erreur) return <Erreur erreur={erreur} />;
  if (!medecin) return <Chargement />;

  return (
    <div>
      <Link to="/medecins" className="btn btn-ghost mb-4 -ml-3"><ArrowLeft className="size-4" /> Retour aux résultats</Link>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="card h-fit overflow-hidden">
          <div className="h-24 bg-linear-to-br from-brand-600 to-brand-900" />
          <div className="-mt-10 px-6 pb-6">
            <div className="w-fit rounded-[28px] ring-4 ring-white"><Avatar nom={medecin.nom} taille="xl" /></div>
            <h1 className="mt-4 text-xl font-extrabold">{medecin.nom}</h1>
            <p className="font-semibold text-brand-600">{nomDe(medecin.specialite)}</p>
            {medecin.conventionne && <span className="badge mt-3 bg-emerald-50 text-emerald-700"><ShieldCheck className="size-3" /> Conventionné CNAM</span>}
            <dl className="mt-5 space-y-4 text-sm">
              <div className="flex gap-3">
                <MapPin className="size-5 shrink-0 text-slate-400" />
                <div><dt className="font-bold">{medecin.cabinet?.nom}</dt><dd className="text-slate-500">{medecin.cabinet?.adresse}, {medecin.cabinet?.ville}</dd></div>
              </div>
              <div className="flex gap-3">
                <Banknote className="size-5 shrink-0 text-slate-400" />
                <div><dt className="font-bold">Consultation</dt><dd className="text-slate-500">{medecin.tarif} DT</dd></div>
              </div>
              <div className="flex gap-3">
                <Languages className="size-5 shrink-0 text-slate-400" />
                <div><dt className="font-bold">Langues</dt><dd className="text-slate-500">{(medecin.langues ?? []).map((l) => LANGUES[l] ?? l).join(', ')}</dd></div>
              </div>
            </dl>
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <SlotPicker medecinId={id} version={version} onChoisir={(c) => exigerPatient(() => setCreneau(c))} />
          <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600"><Hourglass className="size-5" /></span>
            <p className="flex-1 text-sm text-slate-600">Aucun créneau ne vous convient ? Inscrivez-vous : vous serez prévenu si une place se libère.</p>
            <button className="btn btn-secondary" onClick={() => exigerPatient(() => setAttente(true))}>Liste d’attente</button>
          </div>
        </div>
      </div>

      {creneau && (
        <Reservation
          medecin={medecin}
          creneau={creneau}
          onFermer={fermer}
          onReserve={() => {
            fermer();
            setVersion((v) => v + 1);
            notifier('Rendez-vous réservé !');
            naviguer('/patient/rendez-vous');
          }}
          onPris={() => setVersion((v) => v + 1)}
        />
      )}
      {attente && <Attente medecin={medecin} onFermer={fermer} />}
    </div>
  );
}

function ChoixPatient({ valeur, onChange }) {
  const { donnees: proches = [] } = useDonnees(() => api.proches().catch(() => []));
  return (
    <div>
      <label className="label" htmlFor="patient">Pour qui ?</label>
      <select id="patient" className="input" value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">Moi-même</option>
        {proches.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
      </select>
    </div>
  );
}

function Reservation({ medecin, creneau, onFermer, onReserve, onPris }) {
  const [patient, setPatient] = useState('');
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function reserver(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      await api.reserver({ medecin: medecin.id, debut: creneau, ...(patient && { patient }), ...(motif && { motif }) });
      onReserve();
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
      if (err.status === 409) onPris();
    }
  }

  return (
    <Modale titre="Confirmer le rendez-vous" onFermer={onFermer}>
      <form onSubmit={reserver} className="space-y-4">
        <div className="flex items-center gap-4 rounded-2xl bg-brand-50 p-4">
          <Avatar nom={medecin.nom} />
          <div>
            <p className="font-bold">{medecin.nom}</p>
            <p className="text-sm font-semibold text-brand-700 first-letter:uppercase">{dateLongue(creneau)} à {heure(creneau)}</p>
            <p className="text-sm text-slate-500">{medecin.cabinet?.nom}, {medecin.cabinet?.ville} · {medecin.tarif} DT</p>
          </div>
        </div>
        <ChoixPatient valeur={patient} onChange={setPatient} />
        <div>
          <label className="label" htmlFor="motif">Motif (facultatif)</label>
          <textarea id="motif" className="input" rows="3" maxLength="200" placeholder="Ex. : contrôle annuel" value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
        {erreur && <Erreur erreur={erreur} />}
        <button className="btn btn-primary w-full py-3" disabled={envoi}>{envoi ? 'Réservation…' : 'Réserver ce créneau'}</button>
      </form>
    </Modale>
  );
}

function Attente({ medecin, onFermer }) {
  const notifier = useToast();
  const [patient, setPatient] = useState('');
  const [dateDebut, setDateDebut] = useState(isoJour());
  const [dateFin, setDateFin] = useState(ajouterJours(isoJour(), 14));
  const [erreur, setErreur] = useState(null);

  async function envoyer(e) {
    e.preventDefault();
    try {
      await api.rejoindreListeAttente({ medecin: medecin.id, dateDebut, dateFin, ...(patient && { patient }) });
      notifier('Vous êtes sur la liste d’attente.');
      onFermer();
    } catch (err) {
      setErreur(err);
    }
  }

  return (
    <Modale titre={`Liste d’attente — ${medecin.nom}`} onFermer={onFermer}>
      <form onSubmit={envoyer} className="space-y-4">
        <ChoixPatient valeur={patient} onChange={setPatient} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="du">Du</label>
            <input id="du" type="date" required className="input" min={isoJour()} value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="au">Au</label>
            <input id="au" type="date" required className="input" min={dateDebut} value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
          </div>
        </div>
        {erreur && <Erreur erreur={erreur} />}
        <button className="btn btn-primary w-full py-3">M’inscrire</button>
      </form>
    </Modale>
  );
}
