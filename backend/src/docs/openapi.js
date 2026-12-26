import { z } from 'zod';
import { adminDoctorsQuery, validationSchema, suspensionSchema } from '../validators/admin.validators.js';
import { scheduleSchema, absenceSchema } from '../validators/agenda.validators.js';
import {
  bookAppointmentSchema, mineQuery, attendanceSchema, rescheduleSchema,
} from '../validators/appointment.validators.js';
import { chatSchema } from '../validators/assistant.validators.js';
import { registerSchema, loginSchema, refreshSchema } from '../validators/auth.validators.js';
import { dashboardQuery } from '../validators/dashboard.validators.js';
import {
  searchDoctorsQuery, registerDoctorSchema, updateDoctorSchema, slotsQuery,
} from '../validators/doctor.validators.js';
import { saveNoteSchema } from '../validators/note.validators.js';
import { relativeSchema } from '../validators/patient.validators.js';
import { planningQuery } from '../validators/planning.validators.js';
import { createSpecialiteSchema, updateSpecialiteSchema } from '../validators/specialite.validators.js';
import { joinWaitlistSchema } from '../validators/waitlist.validators.js';

// Convertit un schéma Zod en schéma OpenAPI
const toSchema = (schema) =>
  z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'input',
    unrepresentable: 'any',
    override: (ctx) => {
      if (ctx.zodSchema._zod.def.type === 'date') {
        ctx.jsonSchema.type = 'string';
        ctx.jsonSchema.format = 'date-time';
      }
    },
  });

const paths = {};

// roles : absent = route publique ; [] = tout utilisateur connecté
function route(method, path, tag, summary, { roles, body, query } = {}) {
  const parameters = [];
  if (path.includes('{id}')) {
    parameters.push({ name: 'id', in: 'path', required: true, schema: { type: 'string' } });
  }
  if (query) {
    const { properties, required = [] } = toSchema(query);
    for (const [name, schema] of Object.entries(properties)) {
      parameters.push({ name, in: 'query', required: required.includes(name), schema });
    }
  }

  const operation = {
    tags: [tag],
    summary,
    parameters,
    responses: {
      '2XX': { description: 'Succès' },
      '4XX': { description: 'Requête refusée (données invalides, accès interdit, introuvable...)' },
    },
  };
  if (roles) {
    operation.security = [{ bearerAuth: [] }];
    operation.description = roles.length ? `Rôles : ${roles.join(', ')}` : 'Utilisateur connecté';
  }
  if (body) {
    operation.requestBody = {
      required: true,
      content: { 'application/json': { schema: toSchema(body) } },
    };
  }

  paths[`/api${path}`] = { ...paths[`/api${path}`], [method]: operation };
}

const P = 'PATIENT';
const M = 'MEDECIN';
const S = 'SECRETAIRE';
const A = 'ADMIN';

route('get', '/health', 'Santé', "État de l'API");

route('post', '/auth/register', 'Authentification', 'Créer un compte patient', { body: registerSchema });
route('post', '/auth/login', 'Authentification', 'Se connecter', { body: loginSchema });
route('post', '/auth/refresh', 'Authentification', 'Renouveler les tokens', { body: refreshSchema });
route('post', '/auth/logout', 'Authentification', 'Se déconnecter', { roles: [] });
route('get', '/auth/me', 'Authentification', 'Mon compte', { roles: [] });

route('get', '/specialites', 'Spécialités', 'Liste des spécialités');
route('post', '/specialites', 'Spécialités', 'Ajouter une spécialité', { roles: [A], body: createSpecialiteSchema });
route('put', '/specialites/{id}', 'Spécialités', 'Modifier une spécialité', { roles: [A], body: updateSpecialiteSchema });
route('delete', '/specialites/{id}', 'Spécialités', 'Supprimer une spécialité', { roles: [A] });

route('get', '/doctors', 'Médecins', 'Rechercher des médecins', { query: searchDoctorsQuery });
route('post', '/doctors/register', 'Médecins', 'Inscription d’un médecin', { body: registerDoctorSchema });
route('get', '/doctors/me', 'Médecins', 'Mon profil', { roles: [M] });
route('put', '/doctors/me', 'Médecins', 'Modifier mon profil', { roles: [M], body: updateDoctorSchema });
route('get', '/doctors/{id}', 'Médecins', 'Fiche d’un médecin');
route('get', '/doctors/{id}/slots', 'Médecins', 'Créneaux libres', { query: slotsQuery });

route('get', '/doctors/me/schedule', 'Agenda', 'Mes horaires', { roles: [M] });
route('put', '/doctors/me/schedule', 'Agenda', 'Remplacer mes horaires', { roles: [M], body: scheduleSchema });
route('get', '/doctors/me/absences', 'Agenda', 'Mes absences', { roles: [M] });
route('post', '/doctors/me/absences', 'Agenda', 'Ajouter une absence', { roles: [M], body: absenceSchema });
route('delete', '/doctors/me/absences/{id}', 'Agenda', 'Supprimer une absence', { roles: [M] });

route('post', '/appointments', 'Rendez-vous', 'Réserver', { roles: [P, S], body: bookAppointmentSchema });
route('get', '/appointments/mine', 'Rendez-vous', 'Mes rendez-vous', { roles: [P], query: mineQuery });
route('patch', '/appointments/{id}/cancel', 'Rendez-vous', 'Annuler', { roles: [P, S, M] });
route('patch', '/appointments/{id}/confirm', 'Rendez-vous', 'Confirmer sa présence', { roles: [P] });
route('patch', '/appointments/{id}/attendance', 'Rendez-vous', 'Marquer venu ou absent', { roles: [M], body: attendanceSchema });
route('post', '/appointments/{id}/reschedule', 'Rendez-vous', 'Déplacer', { roles: [P, S], body: rescheduleSchema });

route('put', '/appointments/{id}/note', 'Notes', 'Enregistrer la note privée', { roles: [M], body: saveNoteSchema });
route('get', '/appointments/{id}/note', 'Notes', 'Lire la note privée', { roles: [M] });

route('get', '/planning', 'Planning', 'Planning d’une journée', { roles: [M, S], query: planningQuery });

route('get', '/dashboard/admin', 'Tableaux de bord', 'Statistiques globales', { roles: [A], query: dashboardQuery });
route('get', '/dashboard/me', 'Tableaux de bord', 'Mes statistiques', { roles: [M], query: dashboardQuery });

route('post', '/waitlist', "Liste d'attente", "S'inscrire", { roles: [P, S], body: joinWaitlistSchema });
route('get', '/waitlist/mine', "Liste d'attente", 'Mes inscriptions', { roles: [P] });
route('post', '/waitlist/{id}/accept', "Liste d'attente", 'Accepter la place proposée', { roles: [P] });
route('delete', '/waitlist/{id}', "Liste d'attente", 'Quitter la liste', { roles: [P] });

route('get', '/patients/relatives', 'Proches', 'Mes proches', { roles: [P] });
route('post', '/patients/relatives', 'Proches', 'Ajouter un proche', { roles: [P], body: relativeSchema });

route('get', '/admin/doctors', 'Administration', 'Liste des médecins', { roles: [A], query: adminDoctorsQuery });
route('patch', '/admin/doctors/{id}/validation', 'Administration', 'Valider un médecin', { roles: [A], body: validationSchema });
route('patch', '/admin/users/{id}/suspension', 'Administration', 'Suspendre un compte', { roles: [A], body: suspensionSchema });
route('get', '/admin/tool-logs', 'Administration', "Journal des outils de l'assistant", { roles: [A] });

route('post', '/assistant/chat', 'Assistant', "Envoyer un message à l'assistant", { roles: [], body: chatSchema });
route('post', '/pending-actions/{id}/confirm', 'Assistant', "Confirmer l'action proposée", { roles: [] });
route('post', '/pending-actions/{id}/reject', 'Assistant', "Refuser l'action proposée", { roles: [] });

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'API Tabibi',
    version: '1.0.0',
    description: 'Prise de rendez-vous médicaux en Tunisie. Connectez-vous avec /api/auth/login, puis collez le token dans « Authorize ».',
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
  paths,
};