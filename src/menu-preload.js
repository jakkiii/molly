// Bridge for Molly's menu panel (renderer/menu.html). It can read the current settings,
// change them, and ask for a few actions; main.js checks every value it receives.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('menu', {
  getState: () => ipcRenderer.invoke('menu:get-state'),
  onState: (fn) => ipcRenderer.on('menu:state', (_e, state) => fn(state)),
  onOpened: (fn) => ipcRenderer.on('menu:opened', (_e, info) => fn(info)),
  update: (patch) => ipcRenderer.send('menu:update', patch),
  action: (name, arg) => ipcRenderer.send('menu:action', name, arg),
  setHeight: (h) => ipcRenderer.send('menu:height', h),
});
