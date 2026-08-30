# 05 — Full case study: Project Dashboard tối ưu bằng Inertia.js v3

> Mục tiêu của case study này là cho thấy nhiều primitive v3 **phối hợp trong cùng một page lifecycle**, thay vì demo từng API rời rạc.

![Project dashboard data flow](../diagrams/project-dashboard-flow.svg)

## 1. Yêu cầu business

Trang `/projects/{project}` phải có:

- project header xuất hiện ngay;
- activity feed dài, có search + type filter;
- statistics aggregate tốn query;
- audit preview ở cuối trang;
- bookmark phản hồi tức thời;
- deployment status refresh định kỳ;
- reference data activity types ít thay đổi;
- project kế tiếp mở nhanh nhờ prefetch;
- lỗi statistics không được phá page chính.

## 2. Phân loại dữ liệu trước khi code

| Prop | Cost/freshness | Lifecycle | Giải pháp |
|---|---|---|---|
| `project` | nhỏ, critical | initial | normal lazy closure |
| `activity` | collection dài | initial + incremental | `Inertia::scroll()` |
| `stats` | aggregate đắt | secondary | `defer(..., rescue: true)` |
| `auditPreview` | below fold | on demand | `optional()` + `WhenVisible` |
| `activityTypes` | stable | cross-visit | `once()->until()` |
| `deploymentStatus` | nhỏ, hay đổi | periodic | `usePoll` + `only` + `rest` |
| bookmark | mutation nhỏ | immediate prediction | optimistic update |
| next project | likely navigation | speculative | prefetch + cache tags |

Đây là bước quan trọng nhất. Nếu bỏ qua bước phân loại, rất dễ “defer mọi thứ” hoặc “cache mọi thứ”.

## 3. Request waterfall kỳ vọng

```text
T0 user opens /projects/42
│
├─ Request A — initial Inertia visit
│   ├─ project              evaluate
│   ├─ activity page #1     evaluate
│   ├─ deploymentStatus     evaluate
│   ├─ activityTypes        evaluate once (nếu cache client chưa có)
│   ├─ stats                DO NOT evaluate now
│   └─ auditPreview         DO NOT evaluate now
│
├─ browser renders usable page
│
├─ Request B — deferred stats
│   └─ stats aggregate
│
├─ user scrolls near audit
│   └─ Request C — only auditPreview
│
├─ poll tick
│   └─ Request D — only deploymentStatus
│
└─ user approaches next page
    └─ Request E — prefetch /projects/43
```

Một page có nhiều request **không đồng nghĩa chậm hơn**. Critical response nhỏ và sớm hơn mới là mục tiêu.

## 4. Cấu trúc example

```text
example/
├── app/
│   ├── Http/Controllers/ProjectController.php
│   ├── Http/Resources/ProjectDashboardResource.php
│   └── Queries/ProjectDashboardQuery.php
├── resources/js/Pages/Projects/
│   ├── Show.tsx
│   ├── types.ts
│   └── components/
│       ├── AuditPreview.tsx
│       ├── Skeletons.tsx
│       └── StatsPanel.tsx
├── routes/web.php
└── tests/Feature/ProjectDashboardTest.php
```

Các file có link trực tiếp từ [README](../README.md).

## 5. Query boundary: đừng để controller chứa query graph

Xem [ProjectDashboardQuery.php](../example/app/Queries/ProjectDashboardQuery.php).

```php
public function activity(Request $request, Project $project): CursorPaginator
{
    return Activity::query()
        ->select(['id', 'project_id', 'type_id', 'message', 'created_at'])
        ->where('project_id', $project->getKey())
        ->when(
            $request->string('search')->isNotEmpty(),
            fn ($query) => $query->where(
                'message',
                'like',
                '%'.$request->string('search').'%',
            ),
        )
        ->when(
            $request->filled('type'),
            fn ($query) => $query->where('type_id', $request->integer('type')),
        )
        ->latest('id')
        ->cursorPaginate(30)
        ->withQueryString();
}
```

### Vì sao cursor pagination?

Activity feed thường có insert mới. Offset pagination có thể drift khi record mới được thêm giữa hai lần user load page. Cursor pagination phù hợp hơn nếu ordering có tính ổn định và use case không cần nhảy arbitrary page number.

## 6. Controller: mỗi prop có lifecycle rõ ràng

Xem [ProjectController.php](../example/app/Http/Controllers/ProjectController.php).

```php
return Inertia::render('Projects/Show', [
    'project' => fn () => ProjectDashboardResource::make($project),

    'activity' => Inertia::scroll(
        fn () => $this->dashboard->activity($request, $project),
    ),

    'stats' => Inertia::defer(
        fn () => $this->dashboard->stats($project),
        rescue: true,
    ),

    'auditPreview' => Inertia::optional(
        fn () => $project->auditLogs()
            ->latest('id')
            ->limit(20)
            ->get(['id', 'event', 'created_at']),
    ),

    'activityTypes' => Inertia::once(
        fn () => ActivityType::query()
            ->orderBy('name')
            ->get(['id', 'name']),
    )->until(now()->addHours(6)),

    'deploymentStatus' => fn () => [
        'state' => $project->deployment_state,
        'updatedAt' => $project->updated_at?->toIso8601String(),
    ],
]);
```

### Vì sao `project` vẫn để closure dù critical?

Critical không có nghĩa là phải evaluate trước `render()`. Closure vẫn giữ khả năng lazy evaluation ở những partial request không cần `project`.

## 7. Resource boundary: kiểm soát payload

Xem [ProjectDashboardResource.php](../example/app/Http/Resources/ProjectDashboardResource.php).

Không nên gửi `$project` nguyên model nếu relation graph có thể thay đổi theo eager-loading ở nơi khác. Resource tạo contract rõ:

```php
return [
    'id' => $this->resource->getKey(),
    'name' => $this->resource->name,
    'bookmarked' => ...,
];
```

Đây là optimization về **payload predictability** và correctness.

## 8. Typed React page

Xem [types.ts](../example/resources/js/Pages/Projects/types.ts) và [Show.tsx](../example/resources/js/Pages/Projects/Show.tsx).

Không dùng `any` cho optimistic callback vì prop shape là một phần contract giữa Laravel và React.

## 9. Filter: chỉ reload collection thay đổi

```tsx
router.reload({
  data: { search, type },
  only: ['activity'],
  reset: ['activity'],
  preserveState: true,
  preserveScroll: true,
  preserveErrors: true,
})
```

### Ý nghĩa từng option

- `only`: server chỉ cần evaluate prop cần thiết;
- `reset`: feed mới không merge vào feed của filter trước;
- `preserveState`: input/filter local state không mất;
- `preserveScroll`: page không nhảy khó chịu;
- `preserveErrors`: side reload không vô tình làm mất validation errors đang có.

## 10. Infinite scroll: merge là server contract, rendering là client concern

Server:

```php
'activity' => Inertia::scroll(
    fn () => $this->dashboard->activity($request, $project),
),
```

Client:

```tsx
<InfiniteScroll data="activity" buffer={500}>
  {activity.data.map((item) => (
    <article key={item.id}>{item.message}</article>
  ))}
</InfiniteScroll>
```

`buffer={500}` cho phép fetch trước khi user chạm đáy. Nếu network chậm, buffer có thể tăng; nếu user hiếm khi scroll sâu, buffer quá lớn gây request sớm không cần thiết.

## 11. Deferred statistics với reliability contract

```tsx
<Deferred
  data="stats"
  fallback={<StatsSkeleton />}
  rescue={({ reloading }) => (
    <div role="alert">
      <p>Statistics could not be loaded.</p>
      <button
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
```

### Failure flow

```text
stats query throws
 -> Laravel exception handler still receives/report exception
 -> deferred response omits rescued prop
 -> main page remains alive
 -> Deferred rescue UI renders
 -> user retries only stats
 -> existing page state remains intact
```

`rescue: true` không phải cách che lỗi. Nó là **failure isolation** cho non-critical data.

## 12. Below-the-fold audit với `WhenVisible`

Server không resolve audit ở initial request:

```php
'auditPreview' => Inertia::optional(fn () => ...),
```

Client:

```tsx
<WhenVisible
  data="auditPreview"
  buffer={500}
  fallback={() => <AuditSkeleton />}
>
  <AuditPreview />
</WhenVisible>
```

Nếu user không scroll xuống, query audit không cần chạy.

## 13. Polling: narrow payload và tránh overlap storm

```tsx
usePoll(
  5000,
  () => ({
    only: ['deploymentStatus'],
    preserveErrors: true,
  }),
  { mode: 'rest' },
)
```

Giả sử backend đôi khi mất 7 giây:

```text
fixed overlap thinking:
0s request A ---------------- 7s
5s      request B ---------------- 12s
10s          request C ---------------- 17s

rest mode:
0s request A ---------------- 7s
                              wait 5s
12s                            request B -------->
```

Điều này giảm self-inflicted concurrency.

## 14. Optimistic bookmark: perceived latency gần bằng zero

```tsx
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
```

### Runtime flow

```text
click
 -> local page prop flips immediately
 -> React re-renders button
 -> POST sent
 -> success: authoritative server response reconciles
 -> failure: optimistic state rolls back
```

Backend policy vẫn là source of truth. Optimistic UI không thay authorization.

## 15. Prefetch + stale-while-revalidate + invalidation

```tsx
<Link
  href="/projects/2"
  prefetch="hover"
  cacheFor={['30s', '2m']}
  cacheTags={['projects', 'project:2']}
>
  Next project
</Link>
```

Tư duy thời gian:

```text
0s ---------------- 30s ------------------------- 2m
       fresh cache           stale usable cache
                             + background refresh
beyond 2m -> fetch normally
```

Sau mutation làm cache cũ:

```tsx
router.flushByCacheTags(['projects', `project:${project.id}`])
```

Không dùng `flushAll()` nếu chỉ một domain slice invalid.

## 16. Debounce search: đừng gửi request mỗi keystroke

Example hiện dùng nút Apply để giữ code dễ đọc. Nếu muốn live search, debounce ở client và vẫn giữ partial reload:

```tsx
useEffect(() => {
  const timer = window.setTimeout(() => {
    router.reload({
      data: { search, type },
      only: ['activity'],
      reset: ['activity'],
      preserveState: true,
      preserveErrors: true,
    })
  }, 300)

  return () => window.clearTimeout(timer)
}, [search, type])
```

Trong production cần kiểm tra behavior khi request cũ và mới overlap; chọn cancellation/request strategy phù hợp thay vì chỉ thêm debounce.

## 17. Database indexes vẫn quyết định backend cost

Ví dụ activity query có thể cần index theo workload thực tế:

```sql
CREATE INDEX activities_project_id_id_idx
    ON activities (project_id, id);

CREATE INDEX activities_project_id_type_id_id_idx
    ON activities (project_id, type_id, id);
```

`LIKE '%keyword%'` không được B-tree index thông thường cứu hiệu quả; search lớn cần cân nhắc full-text/search engine phù hợp. Inertia không sửa được query plan.

## 18. Test gì?

Xem [ProjectDashboardTest.php](../example/tests/Feature/ProjectDashboardTest.php).

Ngoài contract test, project thật nên có regression tests cho:

- user không có quyền bookmark → 403 và optimistic state rollback;
- stats exception → main page vẫn usable, rescue UI xuất hiện;
- filter reload chỉ trả `activity`;
- changing filter resets merged feed;
- cached prefetched project bị invalidated sau mutation;
- polling không xóa validation errors;
- cursor pagination không duplicate IDs;
- slow response + repeated optimistic clicks cho kết quả cuối đúng.

## 19. Before / after mental benchmark

### Trước tối ưu

```text
initial request:
project 20ms
activity 90ms
stats 650ms
audit 120ms
reference 40ms
-----------------
critical server work ~920ms + framework/network
```

### Sau phân lifecycle

```text
initial critical:
project 20ms
activity 90ms
reference 40ms (first time only)
status tiny
-----------------
~150ms class server work

secondary:
stats 650ms deferred
audit 120ms only if visible
```

Các số trên chỉ minh họa cách reason, không phải benchmark của Inertia. Hãy đo project thật theo [08 — Measurement & Profiling](08-measurement-and-profiling.md).

## 20. Checklist triển khai case này

```text
[ ] props được phân lifecycle trước khi code
[ ] expensive work nằm bên trong closure/defer/optional
[ ] collection dùng select field cần thiết
[ ] query plan/index được kiểm tra
[ ] filter partial reload có reset merge state
[ ] deferred có skeleton + rescue/retry nếu non-critical
[ ] polling chỉ reload narrow prop
[ ] optimistic mutation server-authorized
[ ] prefetch có cache invalidation strategy
[ ] Network tab kiểm tra payload trước/sau
[ ] slow network + 403 + 422 + 500 được test
```
