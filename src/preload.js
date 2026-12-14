const { contextBridge, ipcRenderer } = require('electron');

const channels = new Set(['key', 'mouse', 'cursor', 'settings', 'custom-sound', 'preview']);

contextBridge.exposeInMainWorld('pet', {
  on(channel, fn) {
    if (channels.has(channel)) ipcRenderer.on(channel, (_e, data) => fn(data));
  },
  setIgnore: (ignore) => ipcRenderer.send('set-ignore', ignore),
  dragStart: () => ipcRenderer.send('drag-start'),
  dragEnd: () => ipcRenderer.send('drag-end'),
  showMenu: () => ipcRenderer.send('show-menu'),
  resizeStep: (dir) => ipcRenderer.send('resize-step', dir),
});
