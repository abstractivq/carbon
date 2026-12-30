const { app, BrowserWindow, dialog, session } = require('electron');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const { market } = require('../server/market');

app.setName('carbon');
app.setPath('userData', join(app.getPath('appData'), 'carbon'));
if (process.platform === 'linux') app.setDesktopName('carbon.desktop');
const port = 47831;
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const token = randomUUID();
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm',
  woff2: 'font/woff2', woff: 'font/woff', svg: 'image/svg+xml', png: 'image/png' };

async function start() {
  const boards = market(true), plugins = market();
  const server = createServer(async (req, res) => {
    if (req.headers.host !== host || req.headers['x-carbon-session'] !== token) {
      res.writeHead(403).end();
      return;
    }
    const path = req.url.split('?')[0];
    const api = path.match(/^\/api\/(boards|plugins)(\/.*)$/);
    if (api) {
      req.url = api[2];
      return (api[1] === 'boards' ? boards : plugins)(req, res);
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    const type = types[file.split('.').pop()];
    if (type && (file === 'index.html' || /^assets\/[\w.-]+$/.test(file))) {
      try {
        const data = await readFile(join(__dirname, file));
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(data);
        return;
      } catch {}
    }
    res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  app.on('will-quit', () => server.close());
  session.defaultSession.webRequest.onBeforeSendHeaders({urls: [origin + '/*']}, (details, done) => {
    if (new URL(details.url).origin === origin) details.requestHeaders['X-Carbon-Session'] = token;
    done({ requestHeaders: details.requestHeaders });
  });
  const win = new BrowserWindow({ width: 1280, height: 840, backgroundColor: '#101010',
    show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  win.removeMenu();
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({url}) => ({ action: url === 'about:blank' ? 'allow' : 'deny' }));
  win.on('closed', () => app.quit());
  app.on('second-instance', () => { win.restore(); win.focus(); });
  await win.loadURL(origin);
  win.show();
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start).catch(error => {
  dialog.showErrorBox('carbon', 'Не удалось запустить приложение. ' + error.message);
  app.quit();
});
