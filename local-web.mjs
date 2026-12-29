import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// Use the installed backend and its .env without serving private files to the browser.
const root = fileURLToPath(new URL('.', import.meta.url));
const origin = 'http://127.0.0.1:3001';
process.chdir(resolve(root, 'backend'));
process.env.FRONTEND_URL = origin;
process.env.AUTH_SECRET = randomBytes(32).toString('hex');
const require = createRequire(new URL('./backend/package.json', import.meta.url));
const express = require('express');
const { connectMongo } = await import('./backend/src/database/mongodb.js');
const { app: api } = await import('./backend/src/app.js');

const web = express();
web.disable('x-powered-by');
web.use((req, res, next) => {
  if (req.headers.host !== '127.0.0.1:3001' || (req.headers.origin && req.headers.origin !== origin)) {
    return res.sendStatus(403);
  }
  next();
});
web.get(['/', '/index.html'], (_req, res) => res.sendFile(resolve(root, 'index.html')));
web.get('/hoa-long.html', (_req, res) => res.sendFile(resolve(root, 'hoa-long.html')));
for (const folder of ['assets', 'css', 'js']) {
  web.use('/' + folder, express.static(resolve(root, folder)));
}
web.use(api);

try {
  await connectMongo();
} catch (error) {
  console.error('Không kết nối được MongoDB. Kiểm tra backend/.env và kết nối mạng.', error.name);
  process.exit(1);
}
web.listen(3001, '127.0.0.1', () => {
  console.log('Guild Manager:', origin);
  if (process.argv.includes('--open')) execFile('explorer.exe', [origin], { windowsHide: true });
})
  .on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Cổng đã được sử dụng. Kiểm tra ' + origin : error.code);
    process.exit(1);
  });
