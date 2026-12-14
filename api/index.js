// Vercel entry point. Every address of the site comes here (see vercel.json) and is answered by
// the same server code that runs on Cloudflare (src/worker.js), with a Turso database behind it.
import server from '../src/worker.js';
import { openDatabase } from '../src/db-libsql.js';

export default {
  async fetch(request) {
    let DB = null;
    try { DB = await openDatabase(process.env); } catch (err) { console.error('Database connection failed:', err && err.message); }
    return server.fetch(request, { ...process.env, DB });
  },
};
