// Database access for hosts other than Cloudflare (for example Vercel).
// The server (worker.js) talks to the database the way Cloudflare D1 works. This file gives a
// Turso / libSQL database the same shape, so the same server code runs on both hosts unchanged.
import { createClient } from '@libsql/client';
import { SCHEMA_SQL } from './generated.js';

const plain = (rs, row) => Object.fromEntries(rs.columns.map((name, i) => [name, row[i]]));
const meta = rs => ({ last_row_id: rs.lastInsertRowid == null ? null : Number(rs.lastInsertRowid), changes: rs.rowsAffected });
const clean = v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

class Statement {
  constructor(client, sql, args = []) { this.client = client; this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.client, this.sql, args.map(clean)); }
  async first() { const rs = await this.client.execute({ sql: this.sql, args: this.args }); return rs.rows.length ? plain(rs, rs.rows[0]) : null; }
  async all() { const rs = await this.client.execute({ sql: this.sql, args: this.args }); return { results: rs.rows.map(r => plain(rs, r)), meta: meta(rs) }; }
  async run() { const rs = await this.client.execute({ sql: this.sql, args: this.args }); return { results: [], meta: meta(rs) }; }
}

class Database {
  constructor(client) { this.client = client; }
  prepare(sql) { return new Statement(this.client, sql); }
  // all statements succeed together or none does
  async batch(statements) {
    const out = await this.client.batch(statements.map(s => ({ sql: s.sql, args: s.args })), 'write');
    return out.map(rs => ({ results: rs.rows.map(r => plain(rs, r)), meta: meta(rs) }));
  }
}

let ready = null;   // one connection per running copy of the server; tables are created on first use

// Returns the database, or null when no database has been connected yet.
export function openDatabase(vars) {
  const url = vars.TURSO_DATABASE_URL || vars.LIBSQL_URL || vars.DATABASE_URL;
  if (!url) return null;
  if (!ready) {
    ready = (async () => {
      const client = createClient({ url, authToken: vars.TURSO_AUTH_TOKEN || vars.LIBSQL_AUTH_TOKEN || vars.DATABASE_AUTH_TOKEN });
      const statements = SCHEMA_SQL.split('\n').filter(line => !line.trim().startsWith('--')).join('\n')
        .split(';').map(s => s.trim()).filter(Boolean);
      await client.batch(statements, 'write');     // "CREATE ... IF NOT EXISTS": safe to run every time
      return new Database(client);
    })().catch(err => { ready = null; throw err; });
  }
  return ready;
}
