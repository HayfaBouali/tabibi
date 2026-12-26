import { z } from 'zod';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

const blockSchema = z
  .object({
    jourSemaine: z.number().int().min(0).max(6), // 0 = dimanche
    heureDebut: z.string().regex(HHMM, 'Format HH:mm attendu'),
    heureFin: z.string().regex(HHMM, 'Format HH:mm attendu'),
    dureeConsultation: z.number().int().min(5).max(240).default(30),
  })
  .refine((b) => toMin(b.heureFin) > toMin(b.heureDebut), {
    message: 'heureFin doit être après heureDebut',
    path: ['heureFin'],
  })
  .refine((b) => b.dureeConsultation <= toMin(b.heureFin) - toMin(b.heureDebut), {
    message: 'La durée dépasse la plage horaire',
    path: ['dureeConsultation'],
  });

export const scheduleSchema = z
  .object({ blocks: z.array(blockSchema).max(40) })
  .superRefine((data, ctx) => {
    const byDay = new Map();
    data.blocks.forEach((b, index) => {
      if (!byDay.has(b.jourSemaine)) byDay.set(b.jourSemaine, []);
      byDay.get(b.jourSemaine).push({ ...b, index });
    });
    for (const list of byDay.values()) {
      list.sort((a, b) => toMin(a.heureDebut) - toMin(b.heureDebut));
      for (let i = 1; i < list.length; i++) {
        if (toMin(list[i].heureDebut) < toMin(list[i - 1].heureFin)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Deux plages se chevauchent le même jour',
            path: ['blocks', list[i].index],
          });
        }
      }
    }
  });

export const absenceSchema = z
  .object({
    debut: z.coerce.date(),
    fin: z.coerce.date(),
    motif: z.string().trim().max(200).optional(),
  })
  .refine((a) => a.fin > a.debut, { message: 'La fin doit être après le début', path: ['fin'] })
  .refine((a) => a.fin > new Date(), { message: "L'absence doit se terminer dans le futur", path: ['fin'] });