// Minimal stub of the AREA server for the spike: GET /ping only (OAuth goes to GitHub).
// Run: node stub/server.js   (PORT env var, default 8080). Emulator reaches it at http://10.0.2.2:8080.
const http = require('node:http');

const port = Number(process.env.PORT) || 8080;

http
  .createServer((req, res) => {
    console.log(req.method, req.url);
    if (req.method === 'GET' && req.url === '/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'ok' }));
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  })
  .listen(port, () => console.log(`stub listening on ${port}`));
