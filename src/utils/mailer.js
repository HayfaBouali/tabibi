// Version simulée : affiche l'e-mail au lieu de l'envoyer.
export async function envoyerEmail({ to, subject, text }) {
  console.log(`[email simulé] à ${to}\n${subject}\n${text}`);
}