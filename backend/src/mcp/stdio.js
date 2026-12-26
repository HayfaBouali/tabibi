// Point d'entrée stdio. stdout est réservé au protocole MCP : console.* part sur stderr.
// La redirection doit précéder les imports (dotenv peut écrire sur stdout), d'où les import().
console.log = console.info = console.debug = console.error;

await import('../config/env.js');
const { default: mongoose } = await import('mongoose');
const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
const { resolveContext } = await import('./context.js');
const { createMcpServer } = await import('./server.js');

const token = process.env.TABIBI_ACCESS_TOKEN; // lu au démarrage

try {
  await mongoose.connect(process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/tabibi');
  const user = await resolveContext(token);
  const server = createMcpServer({ ...user, token });
  await server.connect(new StdioServerTransport());
  console.error(`[mcp] serveur stdio prêt (rôle ${user.role})`);
} catch (err) {
  console.error(`[mcp] démarrage impossible : ${err.message}`);
  process.exit(1);
}

// Le client a fermé le canal : on libère MongoDB pour que le processus s'arrête.
process.stdin.on('end', async () => {
  await mongoose.disconnect();
  process.exit(0);
});