// Appels HTTP : token, renouvellement automatique, erreurs lisibles.
import { ROUTES } from './routes.js';

const BASE = import.meta.env.VITE_API_URL || '/api';
const CLE = import.meta.env.VITE_MODE_DEMO === 'false' ? 'tabibi.session' : 'tabibi.session.demo';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// À améliorer plus tard : un cookie httpOnly est plus sûr que localStorage.
export const session = {
  lire() {
    try {
      return JSON.parse(localStorage.getItem(CLE));
    } catch {
      return null;
    }
  },
  ecrire: (valeur) => localStorage.setItem(CLE, JSON.stringify(valeur)),
  effacer: () => localStorage.removeItem(CLE),
};

function adresse(chemin, params) {
  const utiles = Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false);
  const q = new URLSearchParams(utiles).toString();
  return `${BASE}${chemin}${q ? `?${q}` : ''}`;
}

let renouvellement = null; // un seul renouvellement à la fois
function renouveler() {
  renouvellement ??= (async () => {
    const s = session.lire();
    if (!s?.refreshToken) return false;
    const res = await fetch(adresse(ROUTES.rafraichir), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    });
    if (!res.ok) return false;
    const d = await res.json();
    if (!d.accessToken) return false;
    session.ecrire({ ...s, accessToken: d.accessToken, refreshToken: d.refreshToken ?? s.refreshToken });
    return true;
  })()
    .catch(() => false)
    .finally(() => {
      renouvellement = null;
    });
  return renouvellement;
}

export async function requete(chemin, { method = 'GET', params, body, accept, rejeu = false } = {}) {
  const s = session.lire();
  let res;
  try {
    res = await fetch(adresse(chemin, params), {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(s?.accessToken && { Authorization: `Bearer ${s.accessToken}` }),
        ...(accept && { Accept: accept }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Impossible de joindre le serveur.');
  }
  if (res.status === 401 && s?.accessToken && chemin !== ROUTES.connexion) {
    if (!rejeu && (await renouveler())) return requete(chemin, { method, params, body, accept, rejeu: true });
    session.effacer();
    window.dispatchEvent(new Event('tabibi:session-expiree'));
  }
  return res;
}

export function erreurDe(res, data) {
  const repli =
    res.status >= 500 ? 'Le serveur ne répond pas. Le backend est-il démarré ?' : `Erreur ${res.status} sur ${new URL(res.url).pathname}`;
  return new ApiError(res.status, data?.message ?? repli, data?.details);
}

/** Recopie « _id » (MongoDB) vers « id », à tous les niveaux. */
export function normaliser(v) {
  if (Array.isArray(v)) return v.map(normaliser);
  if (!v || typeof v !== 'object') return v;
  const objet = Object.fromEntries(Object.entries(v).map(([cle, val]) => [cle, normaliser(val)]));
  if (objet._id && !objet.id) objet.id = objet._id;
  return objet;
}

export async function json(chemin, options) {
  const res = await requete(chemin, options);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw erreurDe(res, data);
  return normaliser(data);
}

/** Lit un flux Server-Sent Events. */
export async function lireEvenements(res, onEvenement) {
  const lecteur = res.body.getReader();
  const decodeur = new TextDecoder();
  let tampon = '';
  for (;;) {
    const { value, done } = await lecteur.read();
    if (done) return;
    tampon += decodeur.decode(value, { stream: true });
    let fin;
    while ((fin = tampon.indexOf('\n\n')) >= 0) {
      const bloc = tampon.slice(0, fin);
      tampon = tampon.slice(fin + 2);
      const nom = bloc.match(/^event: (.*)$/m)?.[1];
      const donnees = bloc.match(/^data: (.*)$/m)?.[1];
      if (nom && donnees) onEvenement(nom, JSON.parse(donnees));
    }
  }
}
