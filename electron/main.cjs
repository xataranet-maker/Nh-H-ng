const { app, BrowserWindow, Menu, Tray, nativeImage, session, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const DIST_DIR = fs.existsSync(path.resolve(__dirname, 'dist'))
  ? path.resolve(__dirname, 'dist')
  : path.resolve(__dirname, '..', 'dist');
const ICON_PATH = fs.existsSync(path.resolve(__dirname, 'icon.png'))
  ? path.resolve(__dirname, 'icon.png')
  : path.resolve(__dirname, '..', 'public', 'pwa-512x512.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

let server = null;
let serverUrl = null;
let mainWindow = null;
let appTray = null;
let isQuitting = false;

function showAndFocusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (serverUrl) createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  mainWindow.focus();
}

function createSystemTray() {
  if (appTray) return;
  try {
    let trayIcon = nativeImage.createFromPath(ICON_PATH);
    if (!trayIcon.isEmpty()) {
      trayIcon = trayIcon.resize({ width: 16, height: 16 });
    }
    appTray = new Tray(trayIcon);
    appTray.setToolTip('QUỲNH TEA · Bistro, Tea & Cafe');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Mở lại màn hình QUỲNH TEA',
        click: () => showAndFocusMainWindow(),
      },
      {
        label: 'Thu gọn xuống khay hệ thống',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.hide();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Thoát hẳn ứng dụng',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);

    appTray.setContextMenu(contextMenu);
    appTray.on('click', () => showAndFocusMainWindow());
    appTray.on('double-click', () => showAndFocusMainWindow());
  } catch {
    // Ignore tray initialization issues on headless or unsupported DEs
  }
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const httpServer = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname);
        if (relPath === '/') relPath = '/index.html';

        const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
        let filePath = path.join(DIST_DIR, safePath);

        if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(DIST_DIR, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
      }
    });

    httpServer.on('error', reject);
    httpServer.listen(0, '127.0.0.1', () => {
      const address = httpServer.address();
      resolve({
        httpServer,
        url: `http://127.0.0.1:${address.port}`,
      });
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'Quynh Tea',
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    icon: ICON_PATH,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (serverUrl && url.startsWith(serverUrl)) {
      return { action: 'allow' };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (serverUrl && url.startsWith(serverUrl)) return;
    if (url.startsWith('mailto:') || url.startsWith('tel:') || url.startsWith('http://') || url.startsWith('https://')) {
      event.preventDefault();
      shell.openExternal(url).catch(() => {});
    }
  });

  if (serverUrl) {
    mainWindow.loadURL(serverUrl);
  }

  // Keep renderer alive in system tray on close instead of terminating session
  mainWindow.on('close', (event) => {
    if (!isQuitting && appTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showAndFocusMainWindow();
  });

  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      const allowed = new Set(['media', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'notifications']);
      callback(allowed.has(permission));
    });

    const started = await startStaticServer();
    server = started.httpServer;
    serverUrl = started.url;
    createSystemTray();
    createWindow();

    app.on('activate', () => {
      showAndFocusMainWindow();
    });
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (!isQuitting && appTray) {
    // Keep app running quietly in the system tray preserving login session
    return;
  }
  if (server) {
    try {
      server.close();
    } catch {
      // ignore
    }
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
