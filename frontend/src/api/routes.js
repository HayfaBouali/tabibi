// TOUTES les routes de ton backend sont ici (préfixe /api). Corrige ce fichier si un chemin diffère.
// ✅ = route de l'assistant MCP, dont le code est connu.
// ❓ = À VÉRIFIER : chemin supposé, à comparer avec src/routes de ton backend.
export const ROUTES = {
  connexion: '/auth/login', //                    ❓ POST { email, motDePasse }
  inscription: '/auth/register', //               ❓ POST
  rafraichir: '/auth/refresh', //                 ❓ POST { refreshToken }
  deconnexion: '/auth/logout', //                 ❓ POST
  specialites: '/specialites', //                 ❓ GET
  medecins: '/doctors', //                        ❓ GET ?specialite&ville&langue&conventionne&tarifMax&page&limit
  medecin: (id) => `/doctors/${id}`, //           ❓ GET
  creneaux: (id) => `/doctors/${id}/slots`, //    ❓ GET ?from&to
  rendezVous: '/appointments', //                 ❓ POST { medecin, debut, patient?, motif? }
  mesRendezVous: '/appointments/mine', //         ❓ GET ?periode=a_venir|passes|tous
  annuler: (id) => `/appointments/${id}/cancel`, // ❓ PATCH
  statut: (id) => `/appointments/${id}/status`, //  ❓ PATCH { statut }
  notes: (id) => `/appointments/${id}/notes`, //    ❓ GET, POST { contenu }
  proches: '/patients/relatives', //              ❓ GET, POST { nom, dateNaissance }
  patients: '/patients', //                       ❓ GET ?q
  attente: '/waitlist', //                        ❓ GET, POST ; DELETE /:id
  planning: '/planning', //                       ❓ GET ?jour&medecin
  medecinsCabinet: '/planning/doctors', //        ❓ GET
  horaires: '/schedules', //                      ❓ GET, POST ; DELETE /:id
  statistiques: '/dashboard', //                  ❓ GET ?from&to
  adminMedecins: '/admin/doctors', //             ❓ GET ; PATCH /:id { valide }
  adminUtilisateurs: '/admin/users', //           ❓ GET ?role&q ; PATCH /:id { actif }
  journal: '/admin/tool-logs', //                 ✅ GET ?outil&resultat&page&limit
  chat: '/assistant/chat', //                     ✅ POST { message, conversationId? } (JSON ou SSE)
  confirmer: (id) => `/pending-actions/${id}/confirm`, // ✅ POST
  refuser: (id) => `/pending-actions/${id}/reject`, //    ✅ POST
};
