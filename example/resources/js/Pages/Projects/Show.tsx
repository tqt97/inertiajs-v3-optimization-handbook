import {
  Deferred,
  InfiniteScroll,
  Link,
  WhenVisible,
  router,
  usePoll,
} from '@inertiajs/react'
import { useState } from 'react'
import { AuditPreview } from './components/AuditPreview'
import { AuditSkeleton, StatsSkeleton } from './components/Skeletons'
import { StatsPanel } from './components/StatsPanel'
import type { ProjectPageProps } from './types'

export default function Show({
  project,
  activity,
  activityTypes,
  deploymentStatus,
}: ProjectPageProps) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')

  usePoll(
    5000,
    () => ({
      only: ['deploymentStatus'],
      preserveErrors: true,
    }),
    { mode: 'rest' },
  )

  const reloadActivity = () => {
    router.reload({
      data: { search, type },
      only: ['activity'],
      reset: ['activity'],
      preserveState: true,
      preserveScroll: true,
      preserveErrors: true,
    })
  }

  const toggleBookmark = () => {
    router
      .optimistic((currentProps: ProjectPageProps) => ({
        project: {
          ...currentProps.project,
          bookmarked: !currentProps.project.bookmarked,
        },
      }))
      .post(`/projects/${project.id}/bookmark`, {}, {
        preserveScroll: true,
        onSuccess: () => {
          router.flushByCacheTags([
            'projects',
            `project:${project.id}`,
          ])
        },
      })
  }

  return (
    <main>
      <header>
        <h1>{project.name}</h1>
        <button type="button" onClick={toggleBookmark}>
          {project.bookmarked ? 'Remove bookmark' : 'Bookmark'}
        </button>
        <p aria-live="polite">Deployment: {deploymentStatus.state}</p>
      </header>

      <section aria-label="Activity filters">
        <label>
          Search
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search activity"
          />
        </label>

        <label>
          Type
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">All types</option>
            {activityTypes.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>

        <button type="button" onClick={reloadActivity}>Apply filters</button>
      </section>

      <section>
        <h2>Activity</h2>
        <InfiniteScroll data="activity" buffer={500}>
          {activity.data.map((item) => (
            <article key={item.id}>{item.message}</article>
          ))}
        </InfiniteScroll>
      </section>

      <section>
        <h2>Statistics</h2>
        <Deferred
          data="stats"
          fallback={<StatsSkeleton />}
          rescue={({ reloading }) => (
            <div role="alert">
              <p>Statistics could not be loaded.</p>
              <button
                type="button"
                disabled={reloading}
                onClick={() => router.reload({ only: ['stats'] })}
              >
                {reloading ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          )}
        >
          {({ reloading }) => <StatsPanel reloading={reloading} />}
        </Deferred>
      </section>

      <section>
        <h2>Audit preview</h2>
        <WhenVisible
          data="auditPreview"
          buffer={500}
          fallback={() => <AuditSkeleton />}
        >
          <AuditPreview />
        </WhenVisible>
      </section>

      <nav aria-label="Project navigation">
        <Link
          href="/projects/2"
          prefetch="hover"
          cacheFor={['30s', '2m']}
          cacheTags={['projects', 'project:2']}
        >
          Next project
        </Link>
      </nav>
    </main>
  )
}
