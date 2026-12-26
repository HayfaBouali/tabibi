# Tabibi — frontend

React 19 · Vite 8 · Tailwind CSS 4 · React Router 7

Ce dossier se place **à côté** de ton backend :

```
tabibi\
├─ backend\     (ton projet actuel, inchangé)
└─ frontend\    (ce dossier)
```

## Démarrer en mode démo (sans backend)

Il faut Node.js 20.19 ou plus (`node -v` pour vérifier). Dans PowerShell :

```powershell
cd "$HOME\OneDrive\Desktop\tabibi\frontend"
npm install
npm run dev
```

Ouvre ensuite http://localhost:5173.

La page **Connexion** a quatre boutons : Patient, Médecin, Secrétaire, Admin.
Les données sont **fictives** et gardées dans le navigateur ; l'assistant est **simulé** (quelques règles, pas d'IA).
Pour repartir de zéro : page **Mon profil** → « Réinitialiser la démo ».

## Brancher sur ton backend

1. Dans `.env` : `VITE_MODE_DEMO=false`.
   Si ton backend n'écoute pas sur le port 5000, change aussi `VITE_BACKEND_URL`.
2. Terminal 1 : `npm run dev` dans `backend`.
3. Terminal 2 : arrête puis relance `npm run dev` dans `frontend`.

Aucun réglage CORS : Vite transmet `/api` au backend.
L'assistant a besoin des variables `LLM_*` dans le `.env` du backend (puis redémarrer l'API).

### ⚠️ À VÉRIFIER : les routes

Toutes les adresses sont dans **`src/api/routes.js`** :

- ✅ connues : assistant, confirmer / refuser, journal MCP ;
- ❓ **supposées** : connexion, inscription, médecins, créneaux, rendez-vous, liste d'attente, proches, planning, notes, horaires, tableau de bord, administration.

Compare les lignes ❓ avec le dossier `src/routes` de ton backend.
Si une route répond mais que l'écran reste vide ou faux, c'est le format de la réponse : adapte **`src/api/reel.js`**.

| Message affiché | Cause probable |
|---|---|
| Erreur 404 ou « route introuvable » | chemin différent : `routes.js` |
| « Le serveur ne répond pas » | backend non démarré ou mauvais port |
| Erreur 400 (données refusées) | noms de champs différents : `reel.js` et les commentaires de `routes.js` |

## Les écrans

| Qui | Écrans |
|---|---|
| Visiteur | accueil, recherche avec filtres, fiche médecin et créneaux, connexion, inscription patient ou médecin |
| Patient | tableau de bord, rendez-vous (annulation jusqu'à 12 h avant), liste d'attente, proches, assistant |
| Médecin | planning du jour (vu / absent, notes de consultation), horaires, assistant |
| Secrétaire | planning du cabinet, réservation et annulation pour un patient, assistant |
| Admin | statistiques, validation des médecins, utilisateurs, journal MCP, assistant |

## Organisation du code

```
src\
├─ api\          routes, appels réels (reel.js), faux backend de la démo (demo\)
├─ auth\         session et protection des pages par rôle
├─ components\   éléments réutilisables (cartes, créneaux, fenêtres, messages)
├─ layouts\      en-tête public et menu latéral
├─ pages\        un fichier par écran
└─ utils\        dates à l'heure de Tunis, constantes
```

## Si `npm install` échoue avec `EPERM`

Le dossier est dans OneDrive : mets la synchronisation en pause, puis relance `npm install`.