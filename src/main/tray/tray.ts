import { Tray, Menu, nativeImage, BrowserWindow, app } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Sampler } from '../sampling/sampler.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
let tray: Tray | null = null

export const initTray = (params: { mainWindow: BrowserWindow; sampler: Sampler }) => {
  const { mainWindow, sampler } = params
  if (!tray) {
    const iconPath = path.join(__dirname, 'tray.png')
    const icon = nativeImage.createFromPath(iconPath)
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon)
    tray.setToolTip('Resource Monitor')
  }

  let paused = false

  const toggleWindow = () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide()
    } else {
      mainWindow.show()
      mainWindow.focus()
    }
  }

  const updateMenu = () => {
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Mostrar / Ocultar', click: toggleWindow },
      {
        label: paused ? 'Reanudar muestreo' : 'Pausar muestreo',
        click: () => {
          paused = !paused
          if (paused) sampler.pause()
          else sampler.resume()
          updateMenu()
        }
      },
      { type: 'separator' },
      { label: 'Salir', click: () => app.quit() }
    ])
    tray?.setContextMenu(contextMenu)
  }

  updateMenu()
  tray.on('double-click', toggleWindow)
}
