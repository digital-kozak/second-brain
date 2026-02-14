'use client'

import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { getConflictCount } from '@/lib/notion/conflicts'

interface ConflictBadgeProps {
  className?: string
}

export function ConflictBadge({ className }: ConflictBadgeProps) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    // Initial load
    loadCount()

    // Poll for changes every 30 seconds
    const interval = setInterval(loadCount, 30000)

    return () => clearInterval(interval)
  }, [])

  const loadCount = async () => {
    try {
      const newCount = await getConflictCount()
      setCount(newCount)
    } catch (error) {
      console.error('Failed to load conflict count:', error)
    }
  }

  if (count === 0) return null

  return (
    <Badge
      variant="destructive"
      className={`absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] flex items-center justify-center ${className}`}
    >
      {count > 99 ? '99+' : count}
    </Badge>
  )
}

// Hook version for manual refresh
export function useConflictCount() {
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const refresh = async () => {
    setLoading(true)
    try {
      const newCount = await getConflictCount()
      setCount(newCount)
    } catch (error) {
      console.error('Failed to load conflict count:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  return { count, loading, refresh }
}
