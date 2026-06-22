const { app, BrowserWindow, ipcMain, Menu } = require('electron')
const path = require('path')
const fs = require('fs')

app.commandLine.appendSwitch('force-color-profile', 'srgb')

const dataPath = path.join(app.getPath('userData'), 'calendar-data.json')

function migrateData() {
  if (fs.existsSync(dataPath)) {
    const size = fs.statSync(dataPath).size
    if (size > 50) return // already has real data
  }
  const candidates = [
    path.join(app.getPath('appData'), 'My Calendar', 'calendar-data.json'),
    path.join(app.getPath('appData'), 'my-calendar-app', 'calendar-data.json'),
    path.join(app.getPath('appData'), 'pip', 'calendar-data.json'),
    path.join(app.getPath('appData'), 'Electron', 'calendar-data.json'),
  ]
  for (const old of candidates) {
    if (fs.existsSync(old) && fs.statSync(old).size > 50) {
      try {
        const dir = path.dirname(dataPath)
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
        fs.copyFileSync(old, dataPath)
        return
      } catch(e) {}
    }
  }
}

function readData() {
  try {
    if (fs.existsSync(dataPath)) return JSON.parse(fs.readFileSync(dataPath, 'utf8'))
  } catch {}
  return {}
}

function writeData(data) {
  try { fs.writeFileSync(dataPath, JSON.stringify(data), 'utf8') } catch {}
}

ipcMain.handle('load-data', () => readData())
ipcMain.handle('save-data', (_, data) => { writeData(data); return true })
ipcMain.handle('get-login-item', () => app.getLoginItemSettings().openAtLogin)
ipcMain.handle('set-login-item', (_, enabled) => {
  app.setLoginItemSettings({ openAtLogin: enabled })
  return true
})
ipcMain.handle('quit-app', () => { app.quit() })
ipcMain.handle('win-minimize', () => { BrowserWindow.getFocusedWindow()?.minimize() })
ipcMain.handle('win-maximize', () => {
  const w = BrowserWindow.getFocusedWindow()
  if (w?.isMaximized()) w.restore(); else w?.maximize()
})
ipcMain.handle('win-close', () => { BrowserWindow.getFocusedWindow()?.close() })

function createWindow() {
  Menu.setApplicationMenu(null)
  migrateData()

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    frame: false,
    backgroundColor: '#C8C4BB',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  })

  win.once('ready-to-show', () => {
    win.maximize()
    win.show()
  })

  const isDev = !app.isPackaged
  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
