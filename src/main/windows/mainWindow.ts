import { BrowserWindow, screen, ipcMain } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const SIZES = {
  mini:     { width: 220, height: 160 },
  expanded: { width: 720, height: 480 }
}

export const createMainWindow = () => {
  const preloadPath = path.join(__dirname, '..', 'preload', 'index.cjs')

  const primaryDisplay = screen.getPrimaryDisplay()
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

  const miniSize = SIZES.mini
  const win = new BrowserWindow({
    width: miniSize.width,
    height: miniSize.height,
    x: screenWidth - miniSize.width - 10,
    y: 10,
    show: false,
    alwaysOnTop: true,
    frame: false,
    transparent: false,
    backgroundColor: '#0A0A0F',
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  let isExpanded = false

  const log = (msg: string) => {
    console.log(`[WINDOW] ${msg}`)
  }

  const toggleWindowSize = () => {
    isExpanded = !isExpanded
    log(`Toggle called, now ${isExpanded ? 'expanded' : 'mini'}`)
    log(`Current bounds: ${JSON.stringify(win.getBounds())}`)

    if (isExpanded) {
      const w = SIZES.expanded.width
      const h = SIZES.expanded.height
      const x = Math.floor((screenWidth - w) / 2)
      const y = Math.floor((screenHeight - h) / 2)

      log(`Expanding to ${w}x${h} at ${x},${y}`)

      win.setResizable(true)
      win.setSkipTaskbar(false)
      win.setHasShadow(true)
      win.setBounds({ x, y, width: w, height: h })
    } else {
      const w = SIZES.mini.width
      const h = SIZES.mini.height
      const x = screenWidth - w - 10
      const y = 10

      log(`Minimizing to ${w}x${h} at ${x},${y}`)

      win.setBounds({ x, y, width: w, height: h })
      win.setResizable(false)
      win.setSkipTaskbar(true)
      win.setHasShadow(false)
    }

    log(`New bounds: ${JSON.stringify(win.getBounds())}`)
  }

  ipcMain.handle('toggle-window-size', () => {
    log('IPC handler invoked')
    toggleWindowSize()
    return true
  })

  win.on('resize', () => {
    log(`resize event: ${JSON.stringify(win.getSize())}`)
  })

  win.on('moved', () => {
    log(`moved event: ${JSON.stringify(win.getPosition())}`)
  })

  win.on('resized', () => {
    log(`resized event: ${JSON.stringify(win.getSize())}`)
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL

  if (devUrl) {
    win.loadURL(devUrl)
  } else {
    const indexPath = path.join(__dirname, '..', 'renderer', 'index.html')
    win.loadFile(indexPath)
  }

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    console.error('WebContents failed to load:', errorCode, errorDescription)
  })

  win.once('ready-to-show', () => {
    win.show()
    log(`Window shown, initial bounds: ${JSON.stringify(win.getBounds())}`)
  })

  return win
}
