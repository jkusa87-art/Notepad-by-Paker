const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('paker', {
  open: (o) => ipcRenderer.invoke('open', o),
  saveAs: (name, data) => ipcRenderer.invoke('saveAs', name, data),
  write: (token, data) => ipcRenderer.invoke('write', token, data),
  voice: {
    engine: parseInt(process.versions.electron, 10) > 22, // wydanie dla starszych Windows ma dyktafon, ale nie ma silnika mowy
    state: () => ipcRenderer.invoke('voice:state'), download: () => ipcRenderer.invoke('voice:download'), cancel: () => ipcRenderer.invoke('voice:cancel'), drop: () => ipcRenderer.invoke('voice:drop'),
    begin: (id) => ipcRenderer.invoke('voice:begin', id), append: (id, buf) => ipcRenderer.invoke('voice:append', id, new Uint8Array(buf)), end: (id) => ipcRenderer.invoke('voice:end', id),
    length: (id) => ipcRenderer.invoke('voice:length', id), url: (id) => ipcRenderer.invoke('voice:url', id), remove: (id) => ipcRenderer.invoke('voice:remove', id), sweep: (ids) => ipcRenderer.invoke('voice:sweep', ids), save: (id, name) => ipcRenderer.invoke('voice:save', id, name),
    run: (id, people) => ipcRenderer.invoke('voice:run', id, people), onEvent: (fn) => { ipcRenderer.on('voice:event', (e, x) => fn(x)); },
  },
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
contextBridge.exposeInMainWorld('pakerFolder', (a) => ipcRenderer.invoke('paker-folder', a));
