const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('teste', {
  comecar: () => ipcRenderer.send('comecar'),
  copiar: (t) => ipcRenderer.send('copiar', t),
  on: (canal, cb) => { if (['estado', 'fim', 'fase', 'cor'].includes(canal)) ipcRenderer.on(canal, (_e, v) => cb(v)) }
})
