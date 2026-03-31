import os from 'node:os'
import type { MetricSample } from '../../../shared/types.js'

type CpuSnapshot = {
  idle: number
  total: number
  user: number
  system: number
}

const snapshotCpu = (): CpuSnapshot => {
  const cpus = os.cpus()
  let idle = 0
  let total = 0
  let user = 0
  let system = 0

  for (const cpu of cpus) {
    const times = cpu.times
    idle += times.idle
    user += times.user
    system += times.sys
    total += times.user + times.nice + times.sys + times.idle + times.irq
  }

  return { idle, total, user, system }
}

export class FallbackProvider {
  private prev = snapshotCpu()

  async read(): Promise<MetricSample> {
    const ts = Date.now()
    const current = snapshotCpu()

    const totalDelta = current.total - this.prev.total
    const idleDelta = current.idle - this.prev.idle
    const userDelta = current.user - this.prev.user
    const systemDelta = current.system - this.prev.system

    const total = totalDelta > 0 ? (1 - idleDelta / totalDelta) * 100 : 0
    const user = totalDelta > 0 ? (userDelta / totalDelta) * 100 : 0
    const system = totalDelta > 0 ? (systemDelta / totalDelta) * 100 : 0

    this.prev = current

    const memTotal = os.totalmem()
    const memFree = os.freemem()

    return {
      ts,
      source: 'fallback',
      cpu: {
        total,
        user,
        system
      },
      mem: {
        used: memTotal - memFree,
        total: memTotal
      },
      disk: {
        readBytes: 0,
        writeBytes: 0
      },
      net: {
        rxBytes: 0,
        txBytes: 0
      }
    }
  }
}



