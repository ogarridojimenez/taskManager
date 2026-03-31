import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from 'electron'
import Database from 'better-sqlite3'
import type { MetricSample } from '../../shared/types.js'

export type DatabaseHandle = Database.Database

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATION_PATH = path.join(__dirname, 'migrations', '001_init.sql')

export const openDatabase = (): DatabaseHandle => {
  const dbPath = path.join(app.getPath('userData'), 'metrics.db')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')

  const migration = fs.readFileSync(MIGRATION_PATH, 'utf8')
  db.exec(migration)

  return db
}

export const closeDatabase = (db: DatabaseHandle) => {
  db.close()
}

export const startSession = (db: DatabaseHandle): number => {
  const stmt = db.prepare('INSERT INTO sessions (started_at) VALUES (?)')
  const result = stmt.run(Date.now())
  return Number(result.lastInsertRowid)
}

export const endSession = (db: DatabaseHandle, sessionId: number) => {
  const stmt = db.prepare('UPDATE sessions SET ended_at = ? WHERE id = ?')
  stmt.run(Date.now(), sessionId)
}

export const createWriter = (db: DatabaseHandle, sessionId: number) => {
  const queue: MetricSample[] = []
  const insert = db.prepare(`
    INSERT OR REPLACE INTO metrics_samples (
      ts,
      session_id,
      cpu_total,
      cpu_user,
      cpu_system,
      mem_used,
      mem_total,
      disk_read_bytes,
      disk_write_bytes,
      net_rx_bytes,
      net_tx_bytes
    ) VALUES (
      @ts,
      @sessionId,
      @cpuTotal,
      @cpuUser,
      @cpuSystem,
      @memUsed,
      @memTotal,
      @diskRead,
      @diskWrite,
      @netRx,
      @netTx
    )
  `)

  const insertMany = db.transaction((rows: MetricSample[]) => {
    for (const row of rows) {
      insert.run({
        ts: row.ts,
        sessionId,
        cpuTotal: row.cpu.total,
        cpuUser: row.cpu.user,
        cpuSystem: row.cpu.system,
        memUsed: Math.round(row.mem.used),
        memTotal: Math.round(row.mem.total),
        diskRead: Math.round(row.disk.readBytes),
        diskWrite: Math.round(row.disk.writeBytes),
        netRx: Math.round(row.net.rxBytes),
        netTx: Math.round(row.net.txBytes)
      })
    }
  })

  const flush = () => {
    if (queue.length === 0) return
    const batch = queue.splice(0, queue.length)
    try {
      insertMany(batch)
    } catch (error) {
      console.error('DB batch insert failed', error)
    }
  }

  const interval = setInterval(flush, 1000)

  const enqueueSample = (sample: MetricSample) => {
    queue.push(sample)
  }

  const stop = () => {
    clearInterval(interval)
    flush()
  }

  return { enqueueSample, stop }
}



