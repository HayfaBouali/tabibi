import { ToolLog } from '../models/index.js';

/** Ne lève jamais : un journal en échec ne doit pas faire échouer l'outil. */
export async function enregistrer(entree) {
  try {
    await ToolLog.create(entree);
  } catch (err) {
    console.error('[mcp] écriture du journal impossible :', err.message);
  }
}

export async function lister({ outil, resultat, page, limit }) {
  const filtre = {};
  if (outil) filtre.outil = outil;
  if (resultat) filtre.resultat = resultat;

  const [lignes, total] = await Promise.all([
    ToolLog.find(filtre).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ToolLog.countDocuments(filtre),
  ]);
  const data = lignes.map(({ _id, ...reste }) => ({ id: String(_id), ...reste }));
  return { data, page, limit, total, pages: Math.ceil(total / limit) };
}