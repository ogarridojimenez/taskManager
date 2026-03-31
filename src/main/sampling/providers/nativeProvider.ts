import si from 'systeminformation'
import type { MetricSample } from '../../../shared/types.js'

export class NativeProvider {
  async read(): Promise<MetricSample> {
    const ts = Date.now()

    const [cpuLoad, mem, disk, netStats] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.disksIO(),
      si.networkStats()
    ])

    if (!cpuLoad || !mem || !disk || !netStats) {
      throw new Error('sensor data unavailable')
    }

    const net = Array.isArray(netStats) ? netStats : [netStats]
    const rxBytes = net.reduce((sum, item) => sum + (item.rx_bytes ?? 0), 0)
    const txBytes = net.reduce((sum, item) => sum + (item.tx_bytes ?? 0), 0)

    return {
      ts,
      source: 'native',
      cpu: {
        total: cpuLoad.currentLoad ?? 0,
        user: cpuLoad.currentLoadUser ?? 0,
        system: cpuLoad.currentLoadSystem ?? 0
      },
      mem: {
        used: mem.active ?? mem.used ?? 0,
        total: mem.total ?? 0
      },
      disk: {
        readBytes: disk.rIO ?? 0,
        writeBytes: disk.wIO ?? 0
      },
      net: {
        rxBytes,
        txBytes
      }
    }
  }
}



