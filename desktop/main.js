const { app, BrowserWindow, shell, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const LIVE_APP_URL = 'https://kord-chat.vercel.app'

function getLocalFallbackPath() {
  const packaged = path.join(__dirname, 'client-dist', 'index.html')
  if (fs.existsSync(packaged)) return packaged
  return path.join(__dirname, '..', 'client', 'dist', 'index.html')
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: 'Kord',
    backgroundColor: '#1E1F22',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Grant camera/mic permissions for WebRTC calls & huddles
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'mediaKeySystem', 'notifications', 'fullscreen']
    callback(allowed.includes(permission))
  })

  // Open external links (such as GitHub releases or bookmarks) in the system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  let loadedFallback = false
  win.webContents.on('did-fail-load', (_event, _errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || loadedFallback) return
    if (validatedURL && validatedURL.startsWith('http')) {
      const fallback = getLocalFallbackPath()
      if (fs.existsSync(fallback)) {
        loadedFallback = true
        win.loadFile(fallback)
      }
    }
  })

  win.loadURL(LIVE_APP_URL)
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
