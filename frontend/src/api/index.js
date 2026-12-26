import { apiDemo } from './demo/index.js';
import { apiReelle } from './reel.js';

export const MODE_DEMO = import.meta.env.VITE_MODE_DEMO !== 'false';
export const api = MODE_DEMO ? apiDemo : apiReelle;
export { reinitialiserDemo } from './demo/index.js';
export { ApiError, session } from './client.js';
