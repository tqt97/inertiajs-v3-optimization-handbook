import { usePage } from '@inertiajs/react'
import type { ProjectPageProps } from '../types'

export function StatsPanel({ reloading = false }: { reloading?: boolean }) {
  const { stats } = usePage<ProjectPageProps>().props

  if (!stats) return null

  return (
    <dl aria-busy={reloading}>
      <div><dt>Activities</dt><dd>{stats.activityCount}</dd></div>
      <div><dt>Members</dt><dd>{stats.memberCount}</dd></div>
      <div><dt>Events / 24h</dt><dd>{stats.eventsLast24Hours}</dd></div>
    </dl>
  )
}
