// Client MCP d'une requête : HTTP si MCP_URL est définie, sinon connexion en mémoire.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { env } from '../config/env.js';
import { createMcpServer } from '../mcp/server.js';
import { AppError } from '../utils/AppError.js';
import { signMcpToken } from '../utils/tokens.js';
import { INDISPONIBLE } from './provider.js';

const DELAI_OUTIL_MS = 15_000;

/** user = { id, role } déjà vérifié par `authenticate`. Toujours appeler fermer(). */
export async function ouvrirConnexionMcp(user) {
  const client = new Client({ name: 'tabibi-assistant', version: '1.0.0' });
  let serveur = null;
  try {
    if (env.mcpUrl) {
      await client.connect(new StreamableHTTPClientTransport(new URL(env.mcpUrl), {
        requestInit: { headers: { Authorization: `Bearer ${signMcpToken(user)}` } },
      }));
    } else {
      serveur = createMcpServer({ id: user.id, role: user.role });
      const [coteClient, coteServeur] = InMemoryTransport.createLinkedPair();
      await serveur.connect(coteServeur);
      await client.connect(coteClient);
    }
  } catch (err) {
    const indice = env.mcpUrl ? ' (MCP_URL : le serveur « npm run mcp:http » est-il lancé ?)' : '';
    console.error(`[assistant] connexion MCP impossible : ${err.name}${indice}`);
    throw new AppError(502, INDISPONIBLE);
  }

  return {
    listerOutils: async () => (await client.listTools()).tools,
    async lireSpecialites() {
      try {
        const { contents } = await client.readResource({ uri: 'tabibi://specialites' });
        return JSON.parse(contents[0].text).map((s) => s.nom).filter(Boolean);
      } catch {
        return [];
      }
    },
    async appeler(nom, args) {
      try {
        const r = await client.callTool({ name: nom, arguments: args }, undefined, { timeout: DELAI_OUTIL_MS });
        return { ok: r.isError !== true, texte: r.content?.[0]?.text ?? '' };
      } catch {
        return { ok: false, texte: "L'outil n'a pas répondu." };
      }
    },
    async fermer() {
      await client.close().catch(() => {});
      await serveur?.close().catch(() => {});
    },
  };
}