// Planning d'une journée : pour le médecin (le sien) et pour la secrétaire (médecins du cabinet).
import { CalendarCheck, ChevronLeft, ChevronRight, CircleCheck, Coffee, NotebookPen, Plus, UserRoundX, Users, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { api } from '../../api/index.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Avatar, Chargement, Confirmation, EnTete, Erreur, estAnnule, Indicateur, Modale, Statut, Vide } from '../../components/ui.jsx';
import { useDonnees } from '../../hooks/useDonnees.js';
import { ajouterJours, dateLongue, heure, instant, isoJour, midi } from '../../utils/dates.js';

export default function Planning() {
  const { utilisateur } = useAuth();
  const secretaire = utilisateur.role === 'SECRETAIRE';
  const notifier = useToast();
  const [jour, setJour] = useState(isoJour());
  const [medecinId, setMedecinId] = useState('');
  const [notes, setNotes] = useState(null);
  const [aAnnuler, setAAnnuler] = useState(null);
  const [aReserver, setAReserver] = useState(null);
  const { donnees: medecins = [] } = useDonnees(() => (secretaire ? api.medecinsCabinet() : Promise.resolve([])));
  const choisi = secretaire ? medecinId || medecins[0]?.id : undefined;
  const { donnees: planning, chargement, erreur, recharger } = useDonnees(
    () => (secretaire && !choisi ? Promise.resolve(null) : api.planning(jour, choisi)),
    [jour, choisi],
  );
  const fermer = useCallback(() => {
    setNotes(null);
    setAAnnuler(null);
    setAReserver(null);
  }, []);

  const rdvs = planning?.rendezVous ?? [];
  const lignes = [
    ...rdvs.map((r) => ({ heure: r.heure, rdv: r })),
    ...(planning?.creneauxLibres ?? []).map((c) => ({ heure: c.heure, libre: c })),
  ].sort((a, b) => a.heure.localeCompare(b.heure));

  async function executer(action, message) {
    try {
      await action();
      notifier(message);
      recharger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  return (
    <>
      <EnTete titre={secretaire ? 'Planning du cabinet' : 'Mon planning'} sousTitre={<span className="first-letter:uppercase inline-block">{dateLongue(midi(jour))}</span>}>
        {secretaire && (
          <select aria-label="Médecin" className="input w-auto" value={choisi ?? ''} onChange={(e) => setMedecinId(e.target.value)}>
            {medecins.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </select>
        )}
        <div className="flex gap-2">
          <button className="btn btn-secondary p-2.5" onClick={() => setJour(ajouterJours(jour, -1))} aria-label="Jour précédent"><ChevronLeft className="size-4" /></button>
          <input type="date" aria-label="Jour" className="input w-auto" value={jour} onChange={(e) => e.target.value && setJour(e.target.value)} />
          <button className="btn btn-secondary p-2.5" onClick={() => setJour(ajouterJours(jour, 1))} aria-label="Jour suivant"><ChevronRight className="size-4" /></button>
          <button className="btn btn-secondary" onClick={() => setJour(isoJour())}>Aujourd’hui</button>
        </div>
      </EnTete>

      {planning?.enAttenteDeValidation && (
        <p className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm font-medium text-amber-800">
          Votre profil attend la validation d’un administrateur : les patients ne le voient pas encore.
        </p>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Indicateur icone={Users} valeur={rdvs.filter((r) => !estAnnule(r.statut)).length} libelle="Rendez-vous" />
        <Indicateur icone={CircleCheck} valeur={rdvs.filter((r) => r.statut === 'HONORE').length} libelle="Patients vus" couleur="bg-emerald-50 text-emerald-600" />
        <Indicateur icone={Coffee} valeur={planning?.creneauxLibres.length ?? 0} libelle="Créneaux libres" couleur="bg-amber-50 text-amber-600" />
      </div>

      {erreur ? (
        <Erreur erreur={erreur} onReessayer={recharger} />
      ) : !planning ? (
        <Chargement />
      ) : lignes.length === 0 ? (
        <Vide icone={CalendarCheck} titre="Journée libre">Aucun rendez-vous ni créneau ce jour-là.</Vide>
      ) : (
        <ol className={`space-y-2 ${chargement ? 'opacity-50' : ''}`}>
          {lignes.map(({ heure: h, rdv, libre }) => (
            <li key={rdv?.id ?? `libre-${h}`} className="flex gap-3 sm:gap-4">
              <span className="w-12 shrink-0 pt-4 text-right text-sm font-extrabold text-slate-500 tabular-nums">{h}</span>
              {libre ? (
                <div className="flex flex-1 items-center justify-between rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-400">
                  Créneau libre
                  {secretaire && (
                    <button className="btn btn-ghost btn-sm" onClick={() => setAReserver(libre)}><Plus className="size-3.5" /> Réserver</button>
                  )}
                </div>
              ) : (
                <article className={`card flex flex-1 flex-wrap items-center gap-3 p-3 ${estAnnule(rdv.statut) ? 'opacity-60' : ''}`}>
                  <Avatar nom={rdv.patient?.nom} taille="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{rdv.patient?.nom}</p>
                    {rdv.motif && <p className="text-sm text-slate-500">{rdv.motif}</p>}
                  </div>
                  <Statut valeur={rdv.statut} />
                  <div className="flex flex-wrap gap-1">
                    {rdv.statut === 'CONFIRME' && jour <= isoJour() && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => executer(() => api.changerStatut(rdv.id, 'HONORE'), 'Marqué comme vu.')}><CircleCheck className="size-4" /> Vu</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => executer(() => api.changerStatut(rdv.id, 'ABSENT'), 'Marqué absent.')}><UserRoundX className="size-4" /> Absent</button>
                      </>
                    )}
                    {!secretaire && !estAnnule(rdv.statut) && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setNotes(rdv)}><NotebookPen className="size-4" /> Note</button>
                    )}
                    {rdv.statut === 'CONFIRME' && (
                      <button className="btn btn-ghost btn-sm text-red-600" onClick={() => setAAnnuler(rdv)}><X className="size-4" /> Annuler</button>
                    )}
                  </div>
                </article>
              )}
            </li>
          ))}
        </ol>
      )}

      {notes && <Notes rdv={notes} onFermer={fermer} />}
      {aAnnuler && (
        <Confirmation titre="Annuler ce rendez-vous ?" message={`${aAnnuler.patient?.nom} à ${aAnnuler.heure}. Le patient doit être prévenu.`} libelle="Oui, annuler" danger
          onFermer={fermer}
          onConfirmer={() => { executer(() => api.annulerRendezVous(aAnnuler.id), 'Rendez-vous annulé.'); fermer(); }} />
      )}
      {aReserver && (
        <ReserverPourPatient
          creneau={aReserver.debut ?? instant(jour, aReserver.heure)}
          medecinId={choisi}
          onFermer={fermer}
          onReserve={() => { fermer(); notifier('Rendez-vous ajouté.'); recharger(); }}
        />
      )}
    </>
  );
}

function Notes({ rdv, onFermer }) {
  const [contenu, setContenu] = useState('');
  const [erreur, setErreur] = useState(null);
  const { donnees, erreur: erreurLecture, recharger } = useDonnees(() => api.notes(rdv.id), [rdv.id]);

  async function ajouter(e) {
    e.preventDefault();
    try {
      await api.ajouterNote(rdv.id, contenu.trim());
      setContenu('');
      setErreur(null);
      recharger();
    } catch (err) {
      setErreur(err);
    }
  }

  return (
    <Modale titre={`Notes — ${rdv.patient?.nom}`} onFermer={onFermer}>
      <p className="mb-3 text-xs text-slate-500">Visibles uniquement par le médecin.</p>
      {(erreur || erreurLecture) && <div className="mb-3"><Erreur erreur={erreur ?? erreurLecture} /></div>}
      <ul className="mb-4 space-y-2">
        {(donnees ?? []).map((n) => <li key={n.id} className="rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap">{n.contenu}</li>)}
        {donnees?.length === 0 && <li className="text-sm text-slate-400">Aucune note.</li>}
      </ul>
      <form onSubmit={ajouter} className="space-y-3">
        <textarea className="input" rows="3" required maxLength="2000" aria-label="Nouvelle note" placeholder="Nouvelle note de consultation…" value={contenu} onChange={(e) => setContenu(e.target.value)} />
        <button className="btn btn-primary w-full" disabled={!contenu.trim()}>Enregistrer la note</button>
      </form>
    </Modale>
  );
}

function ReserverPourPatient({ creneau, medecinId, onFermer, onReserve }) {
  const [recherche, setRecherche] = useState('');
  const [patient, setPatient] = useState(null);
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState(null);
  const { donnees: resultats = [] } = useDonnees(
    () => (recherche.length < 2 ? Promise.resolve([]) : api.chercherPatients(recherche)),
    [recherche],
  );

  async function reserver(e) {
    e.preventDefault();
    try {
      await api.reserver({ medecin: medecinId, debut: creneau, patient: patient.id, ...(motif && { motif }) });
      onReserve();
    } catch (err) {
      setErreur(err);
    }
  }

  return (
    <Modale titre={`Nouveau rendez-vous à ${heure(creneau)}`} onFermer={onFermer}>
      <form onSubmit={reserver} className="space-y-4">
        <div>
          <label className="label" htmlFor="recherche">Patient</label>
          <input id="recherche" className="input" placeholder="Tapez au moins 2 lettres du nom" value={patient?.nom ?? recherche}
            onChange={(e) => { setPatient(null); setRecherche(e.target.value); }} autoComplete="off" />
          {!patient && resultats.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {resultats.map((p) => (
                <li key={p.id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-brand-50" onClick={() => setPatient(p)}>{p.nom}</button></li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <label className="label" htmlFor="motif">Motif</label>
          <input id="motif" className="input" maxLength="200" value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
        {erreur && <Erreur erreur={erreur} />}
        <button className="btn btn-primary w-full py-3" disabled={!patient}>Ajouter le rendez-vous</button>
      </form>
    </Modale>
  );
}
