const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to renderer
contextBridge.exposeInMainWorld('api', {
    // Translation
    translate: (text, direction) => ipcRenderer.invoke('translate', text, direction),
    detectLanguage: (text) => ipcRenderer.invoke('detect-language', text),

    // History
    getHistory: (limit, offset, search) => ipcRenderer.invoke('get-history', limit, offset, search),
    deleteHistoryItem: (id) => ipcRenderer.invoke('delete-history-item', id),
    clearHistory: () => ipcRenderer.invoke('clear-history'),

    // Clipboard
    copyToClipboard: (text) => ipcRenderer.invoke('copy-to-clipboard', text),
    readClipboard: () => ipcRenderer.invoke('read-clipboard'),

    // Window controls
    minimizeWindow: () => ipcRenderer.send('window-minimize'),
    maximizeWindow: () => ipcRenderer.send('window-maximize'),
    closeWindow: () => ipcRenderer.send('window-close'),
    hideWindow: () => ipcRenderer.send('window-hide'),

    // Event listeners
    onToggleHistory: (callback) => ipcRenderer.on('toggle-history', callback)
});
