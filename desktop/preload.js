const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('paker', {
  open: (o) => ipcRenderer.invoke('open', o),
  saveAs: (name, data) => ipcRenderer.invoke('saveAs', name, data),
  write: (token, data) => ipcRenderer.invoke('write', token, data),
  notes: {
    all: () => ipcRenderer.invoke('notes:all', document.documentElement.lang),
    put: (list) => ipcRenderer.invoke('notes:put', list),
    pin: (id, on) => ipcRenderer.invoke('notes:pin', id, on),
    onTop: (id, on) => ipcRenderer.invoke('notes:top', id, on),
    show: (id) => ipcRenderer.invoke('notes:show', id),
    snooze: (id, at) => ipcRenderer.invoke('notes:snooze', id, at),
    background: () => ipcRenderer.invoke('notes:background'),
    options: (o) => ipcRenderer.invoke('notes:options', o),
    sync: (what) => ipcRenderer.invoke('notes:sync', what),
    onChange: (fn) => { ipcRenderer.on('notes:changed', (e, s) => fn(s)); },
    onOpen: (fn) => { ipcRenderer.on('notes:open', (e, id) => fn(id)); },
  },
});
