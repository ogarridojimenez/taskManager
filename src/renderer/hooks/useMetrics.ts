import { useEffect, useState } from 'react'
import type { MetricSample, MetricsError } from '../../shared/types.js'
import { UI_MAX_POINTS } from '../../shared/constants.js'

export const useMetrics = () => {
  const [samples, setSamples] = useState<MetricSample[]>([])
  const [lastError, setLastError] = useState<MetricsError | null>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const unsubscribe = window.metricsApi.subscribe((sample) => {
      setSamples((prev) => {
        const next = [...prev, sample]
        if (next.length > UI_MAX_POINTS) next.shift()
        return next
      })
    })

    const unsubscribeErrors = window.metricsApi.onError((error) => {
      setLastError(error)
    })

    return () => {
      unsubscribe()
      unsubscribeErrors()
    }
  }, [])

  return { samples, lastError, paused, setPaused }
}



