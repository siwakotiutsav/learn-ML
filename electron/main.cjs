const path = require('node:path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const sherpa = require('./sherpaBridge.cjs');

const APP_TITLE = 'Machine Learning by Utsav';
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

let mainWin = null;

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 620,
    title: APP_TITLE,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build-resources', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWin = win;

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerSherpaIpc() {
  ipcMain.handle('sherpa:getStatus', () => sherpa.getStatus());
  ipcMain.handle('sherpa:warmUpModel', (_evt, modelId) => sherpa.warmUpModel(modelId));
  ipcMain.handle('sherpa:downloadModel', (_evt, params) =>
    sherpa.downloadModel(params, (progress) => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('sherpa:downloadProgress', progress);
      }
    }),
  );
  ipcMain.handle('sherpa:importLocalModel', (_evt, params) => sherpa.importLocalModel(params));
  ipcMain.handle('sherpa:setActiveModel', (_evt, modelId) => sherpa.setActiveModel(modelId));
  ipcMain.handle('sherpa:deleteModel', (_evt, modelId) => sherpa.deleteModel(modelId));
  ipcMain.handle('sherpa:clearAudioCache', () => sherpa.clearAudioCache());
  ipcMain.handle('sherpa:synthesizeSegment', (_evt, params) => sherpa.synthesizeSegment(params));
  ipcMain.handle('sherpa:precacheSentences', (_evt, params) =>
    sherpa.precacheSentences(params, (progress) => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('sherpa:precacheProgress', progress);
      }
    }),
  );
}

app.setName(APP_TITLE);

app.whenReady().then(() => {
  registerSherpaIpc();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
