export type Project = {
  id: number
  name: string
  bookmarked: boolean
}

export type Activity = {
  id: number
  message: string
  created_at: string
}

export type ActivityPage = {
  data: Activity[]
  next_page_url?: string | null
  prev_page_url?: string | null
}

export type Stats = {
  activityCount: number
  memberCount: number
  eventsLast24Hours: number
}

export type AuditItem = {
  id: number
  event: string
  created_at: string
}

export type ProjectPageProps = {
  project: Project
  activity: ActivityPage
  stats?: Stats
  auditPreview?: AuditItem[]
  activityTypes: Array<{ id: number; name: string }>
  deploymentStatus: {
    state: string
    updatedAt: string | null
  }
}
