// Streamable HTTP sans état : POST /mcp, un serveur + un transport neufs par requête.
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import '../config/env.js';
import { extraireBearer, resolveContext } from './context.js';
import { createMcpServer } from './server.js';

const PORT = Number(process.env.MCP_PORT) || 5001;
const HOST = process.env.MCP_HOST || '127.0.0.1'; // mettre 0.0.0.0 dans Docker
const ORIGINES = (process.env.MCP_ALLOWED_ORIGINS ?? '').split(',').filter(Boolean);

const erreurRpc = (res, status, code, message) =>
  res.status(status).json({ jsonrpc: '2.0', error: { code, message }, id: null });

// Anti DNS rebinding (exigé par la spécification) : un navigateur envoie toujours Origin.
function verifierOrigine(req, res, next) {
  const { origin } = req.headers;
  if (origin && !ORIGINES.includes(origin)) return erreurRpc(res, 403, -32000, 'Origine non autorisée.');
  next();
}

async function authentifier(req, res, next) {
  try {
    req.mcpUser = await resolveContext(extraireBearer(req.headers.authorization));
  } catch (err) {
    if (err.status !== 401) throw err;
    res.set('WWW-Authenticate', 'Bearer');
    return erreurRpc(res, 401, -32001, err.message);
  }
  next();
}

const app = express();
app.use(helmet());

// L'authentification passe AVANT la lecture du corps.
app.post('/mcp', verifierOrigine, authentifier, express.json({ limit: '100kb' }), async (req, res) => {
  const server = createMcpServer(req.mcpUser);
  // À VÉRIFIER dans la documentation officielle : options de StreamableHTTPServerTransport
  // et signature de handleRequest(req, res, body).
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // mode sans état
    enableJsonResponse: true,
  });
  res.on('close', () => {
    transport.close();
    server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.all('/mcp', (req, res) => {
  res.set('Allow', 'POST');
  erreurRpc(res, 405, -32000, 'Méthode non autorisée.');
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status ?? 500;
  if (status >= 500) console.error('[mcp]', err);
  erreurRpc(res, status, status === 400 ? -32700 : -32603, status >= 500 ? 'Erreur interne' : 'Requête invalide.');
});

await mongoose.connect(process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/tabibi');
app.listen(PORT, HOST, (erreur) => {
  if (erreur) throw erreur;
  console.log(`[mcp] Streamable HTTP sur http://${HOST}:${PORT}/mcp`);
});