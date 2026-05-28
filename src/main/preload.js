'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('krdsAPI', {
  openFile:       ()      => ipcRenderer.invoke('dialog:openFile'),
  openFolder:     ()      => ipcRenderer.invoke('dialog:openFolder'),
  saveFolder:     ()      => ipcRenderer.invoke('dialog:saveFolder'),
  readFileByPath: (p)     => ipcRenderer.invoke('file:readByPath', p),
  convertFile:    (d)     => ipcRenderer.invoke('file:convert', d),
  saveFile:       (d)     => ipcRenderer.invoke('file:save', d),
  validateFile:   (html)  => ipcRenderer.invoke('file:validate', html),
  // ★ v1.3.0 신규: 접근성 리포트
  a11yReport:     (d)     => ipcRenderer.invoke('file:a11yReport', d),
  showInFolder:   (p)     => ipcRenderer.invoke('shell:showItem', p),
  getAppVersion:  ()      => ipcRenderer.invoke('app:version'),
  onBatchProgress:(cb)    => ipcRenderer.on('batch:progress', (_, d) => cb(d)),
});
