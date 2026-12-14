// Runs the game on this computer for testing, the same way Vercel runs it.   npm run local
// Uses a database file (local.db) unless TURSO_DATABASE_URL is set. Open http://localhost:8787
import http from 'node:http';
if (process.env.FINPLAY_NO_DATABASE !== '1') process.env.TURSO_DATABASE_URL ||= 'file:local.db';   // FINPLAY_NO_DATABASE=1 tries the play-only mode
process.env.ADMIN_PASSWORD ||= 'local-admin';
process.env.SECRET ||= 'local-secret';
const { default: app } = await import('../api/index.js');
const port = Number(process.env.PORT || 8787);
http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request('http://localhost:' + port + req.url, {
    method: req.method, headers: req.headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
  });
  const out = await app.fetch(request);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
}).listen(port, () => console.log('FinPlay is running at http://localhost:' + port + '  (admin password: ' + process.env.ADMIN_PASSWORD + ')'));
