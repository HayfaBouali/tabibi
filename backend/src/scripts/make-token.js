// Développement uniquement.
//   node src/scripts/make-token.js <email>             jeton MCP (1 h) : ne peut rien confirmer
//   node src/scripts/make-token.js <email> --session   token d'accès normal : pour confirmer à la main
// Un assistant, même avec un terminal, ne peut pas confirmer lui-même avec le jeton MCP.
console.log = console.info = console.debug = console.error; // stdout = le token, rien d'autre

await import('../config/env.js');
const { default: mongoose } = await import('mongoose');
const { User } = await import('../models/index.js');
const { signAccessToken, signMcpToken } = await import('../utils/tokens.js');

const args = process.argv.slice(2);
const session = args.includes('--session');
const email = args.find((a) => !a.startsWith('--'))?.trim().toLowerCase();
if (!email || process.env.NODE_ENV === 'production') {
  console.error('Usage (hors production) : node src/scripts/make-token.js <email> [--session]');
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/tabibi');
const user = await User.findOne({ email });
if (user?.actif) {
   process.stdout.write(`${session ? await signAccessToken(user) : signMcpToken(user, '1h')}\n`);
} else {
  console.error(user ? 'Compte suspendu.' : `Aucun utilisateur avec l'email ${email}.`);
  process.exitCode = 1;
}
await mongoose.disconnect();