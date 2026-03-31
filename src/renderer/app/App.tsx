import { useEffect, useState, useCallback } from 'react'
import type { MetricSample } from '../../shared/types'
import { useMetrics } from '../hooks/useMetrics'
import '../styles/app.css'

/* ── Helpers ─────────────────────────────────────────────────── */

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes.toFixed(0)}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}K`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}M`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)}G`
}

const getCpuColor = (val: number): string => {
  if (val < 50) return 'var(--cpu-safe)'
  if (val < 80) return 'var(--cpu-warn)'
  return 'var(--cpu-danger)'
}

const getRamColor = (val: number): string => {
  if (val < 60) return 'var(--ram-safe)'
  if (val < 85) return 'var(--ram-warn)'
  return 'var(--ram-danger)'
}

/* ── Sparkline SVG ───────────────────────────────────────────── */

const Sparkline = ({
  data,
  color,
  height = 40,
  fill = false
}: {
  data: number[]
  color: string
  height?: number
  fill?: boolean
}) => {
  if (data.length < 2) return null

  const width = 200
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1

  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width
    const y = height - ((v - min) / range) * (height - 2) - 1
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  const linePath = `M${points.join(' L')}`
  const fillPath = `${linePath} L${width},${height} L0,${height} Z`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`sg-${color.replace(/[^a-zA-Z0-9]/g, '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={fillPath} fill={`url(#sg-${color.replace(/[^a-zA-Z0-9]/g, '')})`} />}
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ── Mini Sparkline (for widget) ─────────────────────────────── */

const MiniSparkline = ({ data, color }: { data: number[]; color: string }) => {
  if (data.length < 2) return null

  const width = 200
  const height = 14
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1

  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width
    const y = height - ((v - min) / range) * (height - 1)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="mini-sparkline">
      <path d={`M${points.join(' L')}`} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ── Instrument (for expanded grid) ──────────────────────────── */

const Instrument = ({
  label,
  value,
  unit,
  percent,
  color,
  history,
  details
}: {
  label: string
  value: string
  unit?: string
  percent: number
  color: string
  history: number[]
  details?: Array<{ label: string; value: string }>
}) => {
  const clampedPercent = Math.min(Math.max(percent, 0), 100)

  return (
    <div className="instrument">
      <div className="instrument-header">
        <span className="instrument-label">{label}</span>
        <span className="instrument-badge">{unit}</span>
      </div>

      <div className="instrument-value" style={{ color }}>
        {value}
      </div>

      <div className="instrument-bar">
        <div
          className="instrument-bar-fill"
          style={{ width: `${clampedPercent}%`, background: color }}
        />
      </div>

      <div className="instrument-chart">
        <Sparkline data={history} color={color} height={60} fill />
      </div>

      {details && (
        <div className="instrument-details">
          {details.map((d) => (
            <div className="instrument-detail" key={d.label}>
              <span className="instrument-detail-label">{d.label}</span>
              <span>{d.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Main App ────────────────────────────────────────────────── */

export const App = () => {
  const { samples } = useMetrics()
  const [isMini, setIsMini] = useState(true)
  const latest = samples[samples.length - 1]

  const handleToggle = useCallback(() => {
    console.log('[RENDERER] handleToggle called')
    console.log('[RENDERER] metricsApi exists:', !!window.metricsApi)
    console.log('[RENDERER] toggleWidget exists:', !!window.metricsApi?.toggleWidget)
    if (window.metricsApi?.toggleWidget) {
      console.log('[RENDERER] Calling toggleWidget...')
      window.metricsApi.toggleWidget()
    } else {
      console.error('[RENDERER] metricsApi.toggleWidget not available!')
    }
    setIsMini((prev) => !prev)
  }, [])

  useEffect(() => {
    const unsub = window.metricsApi?.onWidgetModeChange?.((mode: boolean) => {
      setIsMini(mode)
    })
    return () => unsub?.()
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isMini) {
        handleToggle()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMini, handleToggle])

  /* Computed values */
  const cpuPercent = latest?.cpu.total ?? 0
  const ramPercent = latest ? (latest.mem.used / latest.mem.total) * 100 : 0
  const ramUsedGB = latest ? (latest.mem.used / (1024 * 1024 * 1024)).toFixed(1) : '0.0'
  const ramTotalGB = latest ? (latest.mem.total / (1024 * 1024 * 1024)).toFixed(0) : '0'

  const cpuHistory = samples.slice(-40).map((s) => s.cpu.total)
  const ramHistory = samples.slice(-40).map((s) => (s.mem.used / s.mem.total) * 100)
  const diskHistory = samples.slice(-40).map((s) => (s.disk.readBytes + s.disk.writeBytes) / (1024 * 1024))
  const netDownHistory = samples.slice(-40).map((s) => s.net.rxBytes / (1024 * 1024))
  const netUpHistory = samples.slice(-40).map((s) => s.net.txBytes / (1024 * 1024))

  const diskTotalMB = latest ? (latest.disk.readBytes + latest.disk.writeBytes) / (1024 * 1024) : 0
  const netDownMB = latest ? latest.net.rxBytes / (1024 * 1024) : 0
  const netUpMB = latest ? latest.net.txBytes / (1024 * 1024) : 0

  const sessionMinutes = samples.length > 0 ? Math.floor(samples.length * 0.1 / 60) : 0

  /* ── MINI mode ─────────────────────────────────────────────── */

  if (isMini) {
    return (
      <div className="mini" onDoubleClick={handleToggle} title="Doble-click para expandir">
        <div className="mini-header">
          <span className="mini-label">SYS</span>
          <div className="mini-live">
            <div className="mini-live-dot" />
            LIVE
          </div>
        </div>

        <div className="mini-readings">
          <div className="mini-reading">
            <div className="mini-value" style={{ color: getCpuColor(cpuPercent) }}>
              {cpuPercent.toFixed(0)}
              <span className="mini-unit">%</span>
            </div>
            <span className="mini-label-reading">CPU</span>
          </div>
          <div className="mini-reading">
            <div className="mini-value" style={{ color: getRamColor(ramPercent) }}>
              {ramPercent.toFixed(0)}
              <span className="mini-unit">%</span>
            </div>
            <span className="mini-label-reading">RAM</span>
          </div>
        </div>

        <div className="mini-sparklines">
          <MiniSparkline data={cpuHistory} color={getCpuColor(cpuPercent)} />
          <MiniSparkline data={ramHistory} color={getRamColor(ramPercent)} />
        </div>

        <div className="mini-footer">
          <span className="mini-footer-text">
            NET {formatBytes(latest?.net.rxBytes ?? 0)}↓ {formatBytes(latest?.net.txBytes ?? 0)}↑
          </span>
          <span className="mini-footer-text">
            D {diskTotalMB.toFixed(1)}M
          </span>
        </div>
      </div>
    )
  }

  /* ── EXPANDED mode ─────────────────────────────────────────── */

  return (
    <div className="expanded" onDoubleClick={handleToggle}>
      <header className="expanded-header">
        <span className="expanded-title">Resource Monitor</span>
        <div className="expanded-status">
          <span className="expanded-status-live">
            <div className="mini-live-dot" />
            100ms
          </span>
          <span>{samples.length.toLocaleString()} samples</span>
        </div>
        <div className="expanded-controls">
          <button className="expanded-ctrl-btn" onClick={handleToggle} title="Minimizar">
            ─
          </button>
        </div>
      </header>

      <div className="expanded-grid">
        {/* CPU */}
        <Instrument
          label="CPU"
          value={`${cpuPercent.toFixed(1)}%`}
          unit="total"
          percent={cpuPercent}
          color={getCpuColor(cpuPercent)}
          history={cpuHistory}
          details={latest ? [
            { label: 'user', value: `${latest.cpu.user.toFixed(1)}%` },
            { label: 'sys', value: `${latest.cpu.system.toFixed(1)}%` }
          ] : undefined}
        />

        {/* RAM */}
        <Instrument
          label="Memory"
          value={`${ramUsedGB} / ${ramTotalGB}`}
          unit="GB"
          percent={ramPercent}
          color={getRamColor(ramPercent)}
          history={ramHistory}
          details={latest ? [
            { label: 'used', value: `${ramUsedGB}G` },
            { label: 'total', value: `${ramTotalGB}G` }
          ] : undefined}
        />

        {/* Disk I/O */}
        <Instrument
          label="Disk I/O"
          value={diskTotalMB > 1024 ? `${(diskTotalMB / 1024).toFixed(2)}G` : `${diskTotalMB.toFixed(1)}M`}
          unit="/tick"
          percent={Math.min(diskTotalMB / 100 * 100, 100)}
          color="var(--disk)"
          history={diskHistory}
          details={latest ? [
            { label: 'read', value: formatBytes(latest.disk.readBytes) },
            { label: 'write', value: formatBytes(latest.disk.writeBytes) }
          ] : undefined}
        />

        {/* Network */}
        <Instrument
          label="Network"
          value={`↓${netDownMB.toFixed(1)}M ↑${netUpMB.toFixed(1)}M`}
          unit="/tick"
          percent={Math.min((netDownMB + netUpMB) / 10, 100)}
          color="var(--net-down)"
          history={netDownHistory}
          details={latest ? [
            { label: 'rx', value: formatBytes(latest.net.rxBytes) },
            { label: 'tx', value: formatBytes(latest.net.txBytes) }
          ] : undefined}
        />
      </div>

      <footer className="expanded-footer">
        <span>
          Session: {sessionMinutes}m · {samples.length.toLocaleString()} samples
        </span>
        <span className="expanded-footer-hint" onClick={handleToggle}>
          double-click → mini
        </span>
      </footer>
    </div>
  )
}
