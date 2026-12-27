const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('mlByUtsav', {
  platform: process.platform,
  arch: process.arch,
  isDesktopApp: true,
});
