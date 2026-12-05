// Serves a build with the Content-Security-Policy from deploy/_headers.production, to check the portal runs under it.
//   npm run build:prod -- --output-path=/tmp/ona-csp      (point environment.prod.ts at a local API first, or CSP will block it)
//   node scripts/serve-with-csp.mjs /tmp/ona-csp/browser 4300 http://localhost:3000
// Then open http://localhost:4300 and watch the browser console for "Refused to …" messages. The API origin in the policy is
// replaced with the one you pass; `upgrade-insecure-requests` is dropped because this is plain http.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const [root, port = '4300', api = 'http://localhost:3000'] = process.argv.slice(2);
if (!root) { console.error('Usage: node scripts/serve-with-csp.mjs <build folder> [port] [API origin]'); process.exit(1); }

const headers = readFileSync(new URL('../deploy/_headers.production', import.meta.url), 'utf8');
const csp = headers.split('\n').find((line) => line.trim().startsWith('Content-Security-Policy:')).trim()
  .slice('Content-Security-Policy:'.length).trim()
  .replace('https://api.onarsvp.com', api).replace('; upgrade-insecure-requests', '');

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
createServer((req, res) => {
  let file = join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');   // the single-page app's fallback
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(readFileSync(file));
}).listen(Number(port), () => console.log(`http://localhost:${port}\n${csp}`));
