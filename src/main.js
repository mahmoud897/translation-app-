// Check if running in Electron main process
const electronModule = require('electron');
let app, BrowserWindow, ipcMain, Tray, Menu, globalShortcut, clipboard, nativeImage;

// Handle both Electron main process context and Node context
if (typeof electronModule === 'string') {
    // This shouldn't happen when running properly under Electron
    console.error('Error: Not running in Electron main process context');
    console.error('Please run with: npx electron .');
    process.exit(1);
} else {
    ({ app, BrowserWindow, ipcMain, Tray, Menu, globalShortcut, clipboard, nativeImage } = electronModule);
}

const path = require('path');

// Import services
const DatabaseService = require('./services/database');
const TranslationService = require('./services/translation');
const HistoryService = require('./services/history');

let mainWindow = null;
let floatingWindow = null;
let tray = null;
let db = null;
let translationService = null;
let historyService = null;

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 800,
        height: 600,
        minWidth: 600,
        minHeight: 400,
        frame: false,
        transparent: false,
        backgroundColor: '#1a1a2e',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, '../assets/icon.ico'),
        show: false
    });

    mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('close', (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function createFloatingWindow() {
    if (floatingWindow) {
        floatingWindow.show();
        floatingWindow.focus();
        return;
    }

    floatingWindow = new BrowserWindow({
        width: 400,
        height: 180,
        minWidth: 300,
        minHeight: 150,
        frame: false,
        alwaysOnTop: true,
        minimizable: false, // Prevent minimizing
        transparent: false,
        backgroundColor: '#1a1a2e',
        resizable: true,
        skipTaskbar: true,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // Enforce Always on Top with higher priority
    floatingWindow.setAlwaysOnTop(true, 'screen-saver');



    floatingWindow.loadFile(path.join(__dirname, 'renderer/floating.html'));

    floatingWindow.on('closed', () => {
        floatingWindow = null;
    });
}

function createTray() {
    const iconPath = path.join(__dirname, '../assets/tray-icon.png');
    try {
        tray = new Tray(nativeImage.createFromPath(iconPath));
    } catch {
        // Create a simple icon if file doesn't exist
        tray = new Tray(nativeImage.createEmpty());
    }

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Open Translator',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                } else {
                    createMainWindow();
                }
            }
        },
        {
            label: 'Floating Window',
            click: () => createFloatingWindow()
        },
        { type: 'separator' },
        {
            label: 'Translate Clipboard',
            click: async () => {
                const text = clipboard.readText();
                if (text && translationService) {
                    const result = await translationService.translate(text);
                    clipboard.writeText(result.translatedText);
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Exit',
            click: () => {
                app.isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setToolTip('Translator - EN ↔ AR');
    tray.setContextMenu(contextMenu);

    tray.on('double-click', () => {
        if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
        } else {
            createMainWindow();
        }
    });
}

function registerGlobalShortcuts() {
    // Ctrl+Alt+T - Open/focus main window
    globalShortcut.register('CommandOrControl+Alt+T', () => {
        if (mainWindow) {
            if (mainWindow.isVisible()) {
                mainWindow.focus();
            } else {
                mainWindow.show();
            }
        } else {
            createMainWindow();
        }
    });

    // Ctrl+Alt+F - Open floating window
    globalShortcut.register('CommandOrControl+Alt+F', () => {
        createFloatingWindow();
    });

    // Ctrl+Alt+H - Toggle history in main window
    globalShortcut.register('CommandOrControl+Alt+H', () => {
        if (mainWindow) {
            mainWindow.show();
            mainWindow.webContents.send('toggle-history');
        }
    });
}

function setupIPC() {
    // Translation
    ipcMain.handle('translate', async (event, text, direction) => {
        try {
            const result = await translationService.translate(text, direction);
            // Save to history
            await historyService.addEntry(text, result.translatedText, direction);
            return result;
        } catch (error) {
            console.error('Translation error:', error);
            return { translatedText: text, error: error.message };
        }
    });

    // Detect language
    ipcMain.handle('detect-language', (event, text) => {
        return translationService.detectLanguage(text);
    });

    // History operations
    ipcMain.handle('get-history', async (event, limit, offset, search) => {
        return await historyService.getHistory(limit, offset, search);
    });

    ipcMain.handle('delete-history-item', async (event, id) => {
        return await historyService.deleteEntry(id);
    });

    ipcMain.handle('clear-history', async () => {
        return await historyService.clearAll();
    });

    // Window controls
    ipcMain.on('window-minimize', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) win.minimize();
    });

    ipcMain.on('window-maximize', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) {
            if (win.isMaximized()) {
                win.unmaximize();
            } else {
                win.maximize();
            }
        }
    });

    ipcMain.on('window-close', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) win.close();
    });

    ipcMain.on('window-hide', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) win.hide();
    });

    // Clipboard operations
    ipcMain.handle('copy-to-clipboard', (event, text) => {
        clipboard.writeText(text);
        return true;
    });

    ipcMain.handle('read-clipboard', () => {
        return clipboard.readText();
    });
}

async function initializeApp() {
    try {
        // Initialize database
        db = new DatabaseService();
        await db.initialize();

        // Initialize services
        translationService = new TranslationService(db);
        historyService = new HistoryService(db);

        console.log('Database and services initialized successfully');
    } catch (error) {
        console.error('Failed to initialize app:', error);
    }
}

app.whenReady().then(async () => {
    await initializeApp();
    createMainWindow();
    createTray();
    registerGlobalShortcuts();
    setupIPC();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createMainWindow();
        }
    });
});

app.on('window-all-closed', () => {
    // Don't quit on Windows when all windows are closed (stay in tray)
    if (process.platform !== 'darwin') {
        // App stays in tray
    }
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (db) {
        db.close();
    }
});

app.on('before-quit', () => {
    app.isQuitting = true;
});
