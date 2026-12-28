const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mlByUtsav', {
  platform: process.platform,
  arch: process.arch,
  isDesktopApp: true,
  sherpa: {
    getStatus: () => ipcRenderer.invoke('sherpa:getStatus'),
    warmUpModel: (modelId) => ipcRenderer.invoke('sherpa:warmUpModel', modelId),
    downloadModel: (params) => ipcRenderer.invoke('sherpa:downloadModel', params),
    importLocalModel: (params) => ipcRenderer.invoke('sherpa:importLocalModel', params),
    setActiveModel: (modelId) => ipcRenderer.invoke('sherpa:setActiveModel', modelId),
    deleteModel: (modelId) => ipcRenderer.invoke('sherpa:deleteModel', modelId),
    clearAudioCache: () => ipcRenderer.invoke('sherpa:clearAudioCache'),
    synthesizeSegment: (params) => ipcRenderer.invoke('sherpa:synthesizeSegment', params),
    precacheSentences: (params) => ipcRenderer.invoke('sherpa:precacheSentences', params),
    onDownloadProgress: (cb) => {
      const listener = (_evt, payload) => cb(payload);
      ipcRenderer.on('sherpa:downloadProgress', listener);
      return () => ipcRenderer.removeListener('sherpa:downloadProgress', listener);
    },
    onPrecacheProgress: (cb) => {
      const listener = (_evt, payload) => cb(payload);
      ipcRenderer.on('sherpa:precacheProgress', listener);
      return () => ipcRenderer.removeListener('sherpa:precacheProgress', listener);
    },
  },
});
