'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {spawn} = require('node:child_process');
const PROJECT = "obue-spectrum-lab";
const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const ROOT = path.join(__dirname, 'dist');
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.m4a':'audio/mp4','.png':'image/png','.jpg':'image/jpeg','.txt':'text/plain; charset=utf-8'};

function openBrowser() {
  console.log(`Open: ${URL}`);
  if (process.argv.includes('--no-browser')) return;
  const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', URL], {stdio:'ignore', windowsHide:true});
  browser.on('error', error => console.error(`Browser could not open: ${error.message}. Open ${URL} manually.`));
  browser.unref();
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new global.URL(req.url, URL).pathname);
    if (pathname === '/__local_project') {
      res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
      res.end(JSON.stringify({project:PROJECT}));
      return;
    }
    const file = path.resolve(ROOT, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    const data = await fs.readFile(file);
    res.writeHead(200, {'Content-Type':TYPES[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});
    res.end(data);
  } catch { res.writeHead(404).end('Not found'); }
});

server.on('error', async error => {
  if (error.code === 'EADDRINUSE') {
    try {
      const response = await fetch(URL + '__local_project', {signal:AbortSignal.timeout(2000)});
      if (response.ok && (await response.json()).project === PROJECT) {
        console.log('Already running. Reusing the existing server.');
        openBrowser();
        return;
      }
    } catch {}
    console.error(`Port ${PORT} is occupied by another application. Close that application and try again.`);
  } else console.error(error.message);
  process.exitCode = 1;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`${PROJECT}: local server ready. Keep this window open; close it or press Ctrl+C to stop.`);
  openBrowser();
});
