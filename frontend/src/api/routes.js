// Routes du backend (préfixe /api).
export const ROUTES = {
  connexion: '/auth/login',
  inscription: '/auth/register',
  rafraichir: '/auth/refresh',
  deconnexion: '/auth/logout',
  specialites: '/specialites',
  medecins: '/doctors',
  medecin: (id) => `/doctors/${id}`,
  creneaux: (id) => `/doctors/${id}/slots`,
  rendezVous: '/appointments',
  mesRendezVous: '/appointments/mine',
  annuler: (id) => `/appointments/${id}/cancel`,
  statut: (id) => `/appointments/${id}/attendance`,
  notes: (id) => `/appointments/${id}/note`,
  proches: '/patients/relatives',
  patients: '/patients', // À CORRIGER : route absente du backend
  attente: '/waitlist',
  attenteListe: '/waitlist/mine',
  planning: '/planning',
  medecinsCabinet: '/planning/doctors', // À CORRIGER : route absente du backend
  horaires: '/schedules', // À CORRIGER
  statistiques: '/dashboard', // À CORRIGER
  adminMedecins: '/admin/doctors',
  adminUtilisateurs: '/admin/users',
  journal: '/admin/tool-logs',
  chat: '/assistant/chat',
  confirmer: (id) => `/pending-actions/${id}/confirm`,
  refuser: (id) => `/pending-actions/${id}/reject`,
};