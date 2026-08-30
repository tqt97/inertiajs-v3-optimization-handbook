import { usePage } from '@inertiajs/react'
import type { ProjectPageProps } from '../types'

export function AuditPreview() {
  const { auditPreview = [] } = usePage<ProjectPageProps>().props

  if (auditPreview.length === 0) {
    return <p>No recent audit events.</p>
  }

  return (
    <ul>
      {auditPreview.map((item) => (
        <li key={item.id}>
          <strong>{item.event}</strong>{' '}
          <time dateTime={item.created_at}>{item.created_at}</time>
        </li>
      ))}
    </ul>
  )
}
