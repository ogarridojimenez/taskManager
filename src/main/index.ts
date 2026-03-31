import { app, BrowserWindow, ipcMain } from 'electron'
import { createMainWindow } from './windows/mainWindow.js'
import { initIpc } from './ipc/handlers.js'
import { initTray } from './tray/tray.js'
import { createSampler } from './sampling/sampler.js'
import { openDatabase, closeDatabase, startSession, endSession } from './storage/db.js'

let isQuitting = false
let mainWindow: BrowserWindow | null = null
let sampler: ReturnType<typeof createSampler> | null = null
let db: ReturnType<typeof openDatabase> | null = null
let sessionId: number | null = null

// Función de cleanup ordenado
async function cleanup() {
  if (isQuitting) return
  isQuitting = true

  // 1. Detener sampler
  if (sampler) {
    sampler.stop()
    sampler.removeAllListeners()
    sampler = null
  }

  // 2. Cerrar sesión de base de datos
  if (sessionId && db) {
    endSession(db, sessionId)
    sessionId = null
  }

  // 3. Cerrar base de datos
  if (db) {
    closeDatabase(db)
    db = null
  }

  // 4. Destruir todas las ventanas
  BrowserWindow.getAllWindows().forEach(win => {
    win.destroy()
  })

  // 5. Forzar quit de la aplicación
  app.quit()
}

app.whenReady().then(() => {
  console.log('🚀 App ready - initializing...')
  
  try {
    db = openDatabase()
    console.log('✅ Database opened')
    
    sessionId = startSession(db)
    console.log('✅ Session started:', sessionId)

    mainWindow = createMainWindow()
    console.log('✅ MainWindow created')
    
    sampler = createSampler({ db, sessionId })
    console.log('✅ Sampler created')

    initIpc({ sampler, mainWindow })
    console.log('✅ IPC initialized')
    
    initTray({ mainWindow, sampler })
    console.log('✅ Tray initialized')

    sampler.start()
    console.log('✅ Sampler started')

    // Handler para quit desde renderer
    ipcMain.once('app:quit', () => cleanup())
  } catch (error) {
    console.error('❌ Initialization error:', error)
  }

  app.on('activate', () => {
    if (mainWindow?.isDestroyed()) {
      mainWindow = createMainWindow()
    }
  })
})

app.on('before-quit', async (event) => {
  if (!isQuitting) {
    event.preventDefault()
    await cleanup()
  }
})

app.on('window-all-closed', () => {
  if (!isQuitting) {
    app.quit()
  }
})
