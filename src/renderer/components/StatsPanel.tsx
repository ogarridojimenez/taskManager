import type { MetricSample } from '../../shared/types'

const formatBytes = (value: number) => {
  if (value < 1024) return `${value.toFixed(0)} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export const StatsPanel = ({ latest }: { latest: MetricSample | null }) => {
  return (
    <section className="panel info">
      <h2>Session Info</h2>
      {latest ? (
        <ul className="stats">
          <li>
            <span>Timestamp</span>
            <strong>{new Date(latest.ts).toLocaleTimeString()}</strong>
          </li>
          <li>
            <span>Source</span>
            <strong>{latest.source}</strong>
          </li>
          <li>
            <span>CPU User</span>
            <strong>{latest.cpu.user.toFixed(1)}%</strong>
          </li>
          <li>
            <span>CPU System</span>
            <strong>{latest.cpu.system.toFixed(1)}%</strong>
          </li>
          <li>
            <span>Memory Used</span>
            <strong>{formatBytes(latest.mem.used)}</strong>
          </li>
          <li>
            <span>Memory Total</span>
            <strong>{formatBytes(latest.mem.total)}</strong>
          </li>
          <li>
            <span>Disk Read</span>
            <strong>{formatBytes(latest.disk.readBytes)}</strong>
          </li>
          <li>
            <span>Disk Write</span>
            <strong>{formatBytes(latest.disk.writeBytes)}</strong>
          </li>
          <li>
            <span>Net RX</span>
            <strong>{formatBytes(latest.net.rxBytes)}</strong>
          </li>
          <li>
            <span>Net TX</span>
            <strong>{formatBytes(latest.net.txBytes)}</strong>
          </li>
        </ul>
      ) : (
        <p>No samples yet.</p>
      )}
    </section>
  )
}
