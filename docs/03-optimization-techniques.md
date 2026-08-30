# 03 — Các kỹ thuật tối ưu Inertia.js v3 quan trọng nhất

## 1. Partial reload + lazy evaluation

Khi filter cùng một page component, chỉ reload collection thay đổi:

```tsx
router.reload({
  data: { status, search },
  only: ['projects'],
  preserveState: true,
  preserveErrors: true,
})
```

Server:

```php
return Inertia::render('Projects/Index', [
    'projects' => fn () => $query->paginate(20),
    'filters' => fn () => $request->only('status', 'search'),
    'teams' => Inertia::once(fn () => Team::select('id', 'name')->get()),
]);
```

**Điểm tối ưu thật sự** nằm ở closure phía server. Nếu viết `Project::...->paginate()` trực tiếp, query có thể vẫn chạy dù partial reload không cần prop đó.

## 2. Deferred props

Dùng cho dữ liệu đắt nhưng không quyết định initial layout:

```php
'stats' => Inertia::defer(
    fn () => $analytics->forProject($project),
    rescue: true,
),
```

React:

```tsx
<Deferred
  data="stats"
  fallback={<StatsSkeleton />}
  rescue={({ reloading }) => (
    <RetryCard
      disabled={reloading}
      onRetry={() => router.reload({ only: ['stats'] })}
    />
  )}
>
  {({ reloading }) => <StatsPanel dimmed={reloading} />}
</Deferred>
```

### Group deferred props có chủ đích

Các prop cùng group được fetch cùng một request; group khác có thể chạy song song. Group theo backend dependency và cost, không group tùy tiện.

```php
'permissions' => Inertia::defer(fn () => $acl->permissions()),
'charts' => Inertia::defer(fn () => $analytics->charts(), 'analytics'),
'forecast' => Inertia::defer(fn () => $analytics->forecast(), 'analytics'),
```

## 3. Once props

Phù hợp cho reference data, feature configuration hoặc shared data ít đổi:

```php
'projectTypes' => Inertia::once(
    fn () => ProjectType::query()->orderBy('name')->get(['id', 'name'])
)->until(now()->addHours(6)),
```

Có thể chain:

```php
'permissions' => Inertia::defer(fn () => $acl->permissions())->once(),
```

Đây là pattern rất mạnh: **không chặn first paint + không tải lại ở các visit sau**.

## 4. Prefetch và stale-while-revalidate

React:

```tsx
<Link
  href={`/projects/${project.id}`}
  prefetch="hover"
  cacheFor={['30s', '2m']}
  cacheTags={['projects', `project:${project.id}`]}
>
  {project.name}
</Link>
```

Tuple `cacheFor` cho phép một khoảng fresh và một khoảng stale. Khi cache stale nhưng còn usable, user nhận dữ liệu cũ ngay trong khi Inertia refresh nền.

Khi mutation làm cache không còn đúng:

```tsx
router.flushByCacheTags([`project:${project.id}`, 'projects'])
```

### Không prefetch mọi link

Prefetch tốn bandwidth, DB và có thể làm nóng cache sai chỗ. Ưu tiên:

- hover cho danh sách desktop;
- click/mousedown cho link có xác suất thấp hơn;
- mount chỉ khi gần như chắc chắn bước tiếp theo.

## 5. `WhenVisible`

Server:

```php
'auditPreview' => Inertia::optional(
    fn () => $audit->latestFor($project, limit: 20)
),
```

Client:

```tsx
<WhenVisible
  data="auditPreview"
  buffer={400}
  fallback={() => <AuditSkeleton />}
>
  <AuditPreview />
</WhenVisible>
```

`buffer` bắt đầu fetch trước khi phần tử đi vào viewport, giúp giấu network latency.

## 6. Infinite scroll + merge props

Đừng gửi 500/1000 rows ở initial response. Paginate và để Inertia merge page kế tiếp.

```php
'activity' => Inertia::merge(
    fn () => Activity::query()->latest()->paginate(30)
)->append('data', matchOn: 'id'),
```

Hoặc dùng contract dành cho `InfiniteScroll` theo docs v3. React component quản lý trigger/URL synchronization thay vì tự viết IntersectionObserver + merge state.

## 7. Optimistic updates

Phù hợp cho thao tác nhỏ, reversible, xác suất thành công cao:

```tsx
router
  .optimistic((props) => ({
    project: {
      ...props.project,
      bookmarked: !props.project.bookmarked,
    },
  }))
  .post(`/projects/${project.id}/bookmark`)
```

Inertia tự rollback nếu validation/server error hoặc visit bị gián đoạn.

Không dùng optimistic update cho mutation có business outcome khó đoán như checkout, inventory allocation, permission escalation hoặc payment.

## 8. Instant visits

Instant visit render target component trước khi server trả lời:

```tsx
<Link
  href={`/projects/${project.id}`}
  component="Projects/Show"
  pageProps={{ project: { id: project.id, name: project.name } }}
>
  Open
</Link>
```

Target component phải chịu được props chưa đầy đủ. Đây là kỹ thuật perceived-performance, không phải giảm server work.

## 9. Polling có concurrency mode

```tsx
usePoll(
  5000,
  () => ({ only: ['deploymentStatus'] }),
  { mode: 'rest' },
)
```

`rest` ngăn overlap request khi backend chậm. `cancel` phù hợp khi chỉ response mới nhất có ý nghĩa. `overlap` là mặc định nhưng phải dùng có chủ đích.

## 10. `useHttp` cho request không phải navigation

Không ép mọi interaction thành Inertia visit. Search autocomplete, endpoint JSON nhỏ hoặc API ngoài có thể dùng `useHttp` để có state/error/progress tương tự `useForm` mà không chạm page lifecycle.

## 11. Code splitting

Page-level code splitting làm initial JS nhẹ hơn, đặc biệt khi app có admin/editor/chart libraries lớn. Đừng import mọi page qua eager glob nếu mục tiêu là split chunk theo route.

## 12. SSR

SSR có thể cải thiện first render/SEO, nhưng thêm runtime process, deploy complexity và hydration cost. SSR không thay thế việc giảm payload/query. Bật vì có mục tiêu rõ: SEO, social crawlers, first content paint; không bật chỉ vì “production nên có”.

---

# 13. Thiết kế theo data lifecycle thay vì theo component tree

Một lỗi phổ biến là backend trả props theo cấu trúc UI: header, sidebar, table, footer. Với Inertia v3, cách hiệu quả hơn là phân loại theo **lifecycle**.

| Lifecycle | Ví dụ | Primitive phù hợp |
|---|---|---|
| cần trước first meaningful paint | project header | normal prop |
| query nặng nhưng user sẽ sớm thấy | statistics | `defer()` |
| có thể user không scroll tới | audit preview | `optional()` + `WhenVisible` |
| ít thay đổi giữa navigation | countries/roles | `once()` |
| collection tăng dần | activity | `scroll()` |
| chỉ một subset đổi | filtered rows | partial reload |
| có thể dự đoán navigation | detail link | prefetch |
| mutation nhỏ, rollback được | bookmark | optimistic |

Điểm này quan trọng vì một component có thể chứa **nhiều lifecycle khác nhau**. Đừng defer cả component chỉ vì trong đó có một query nặng.

# 14. Partial reload: hiểu đúng lazy evaluation

Giả sử page có 4 props:

```php
return Inertia::render('Projects/Show', [
    'project' => fn () => $project->only('id', 'name'),
    'activity' => fn () => $this->activity($project),
    'stats' => fn () => $this->stats($project),
    'types' => Inertia::once(fn () => ActivityType::all()),
]);
```

Client:

```tsx
router.reload({ only: ['activity'] })
```

Runtime mong muốn:

```text
request arrives
  -> Inertia reads partial-data header
  -> determines only=activity
  -> evaluates activity closure
  -> skips project closure
  -> skips stats closure
  -> reuses once prop if available
  -> returns compact page payload
```

### Sai: closure giả

```php
$stats = $analytics->build();

return Inertia::render('Dashboard', [
    'stats' => fn () => $stats,
]);
```

Query/computation đã chạy trước khi Inertia có cơ hội skip.

### Tốt hơn

```php
'stats' => fn () => $analytics->build(),
```

# 15. Deferred props: latency hiding và failure isolation

Deferred props giải quyết hai vấn đề riêng:

1. **critical-path latency**: initial response không phải chờ;
2. **failure isolation** với `rescue: true`: widget phụ lỗi không làm hỏng page chính.

Hãy nghĩ theo waterfall:

```text
Without defer
browser ───────────── wait 950 ms ─────────────> render
server  [project][permissions][stats 650ms][audit]

With defer
browser ─ wait 220ms -> render shell
                         └──────── stats request 650ms ───────> hydrate widget
```

Tổng backend work có thể gần tương đương, nhưng user thấy trang sớm hơn.

## Khi group deferred props

```php
'revenue' => Inertia::defer(fn () => $analytics->revenue(), group: 'analytics'),
'funnel' => Inertia::defer(fn () => $analytics->funnel(), group: 'analytics'),
```

Nên group khi:

- chúng cùng xuất hiện một lúc;
- dùng chung expensive dependency;
- muốn tránh nhiều HTTP request nhỏ.

Nên tách khi:

- một widget thường chậm hơn nhiều;
- muốn failure isolation;
- backend có đủ capacity để xử lý song song.

# 16. `once()` không phải Redis cache

`once()` giảm repeated prop resolution/delivery trên navigation của client. Redis giảm backend computation giữa nhiều request/user.

```text
Redis cache
  request A ─┐
  request B ─┼─> server cache -> same computed data
  request C ─┘

once prop
  visit 1 -> server returns prop -> client remembers
  visit 2 -> client reuses prop
  visit 3 -> client reuses prop
```

Do đó có thể dùng cả hai:

```php
'countries' => Inertia::once(
    fn () => Cache::remember('countries:v1', 3600, fn () => Country::all())
)->until(now()->addHour()),
```

# 17. Prefetch: tối ưu xác suất, không tối ưu tuyệt đối

Ba câu hỏi trước khi prefetch:

1. xác suất user click target là bao nhiêu?
2. target response đắt bao nhiêu?
3. data stale tối đa chấp nhận được bao lâu?

Nếu danh sách có 100 links và hover prefetch dễ bị kích hoạt khi rê chuột, backend có thể làm nhiều work vô ích. Prefetch nên đặt tại những transition có **high intent**.

# 18. InfiniteScroll: tránh ba loại bug phổ biến

### Bug 1 — filter mới merge với collection cũ

Luôn cân nhắc:

```tsx
reset: ['activity']
```

### Bug 2 — duplicate item

Nếu dùng merge thủ công, match theo stable identity:

```php
Inertia::merge($data)->append('data', matchOn: 'id')
```

### Bug 3 — offset pagination drift

Feed có insert liên tục có thể làm offset pagination duplicate/miss rows. Khi phù hợp, dùng `cursorPaginate()` với ordering ổn định.

# 19. Optimistic update: correctness contract

Một optimistic mutation an toàn cần ba tầng:

```text
UI prediction
  -> server authorization/validation
     -> transaction/source of truth
        -> Inertia response reconciles UI
```

Frontend không được coi optimistic state là authorization. Button có thể đổi ngay, nhưng backend vẫn phải kiểm tra policy.

# 20. Polling: chọn concurrency mode theo semantics

```text
overlap -> cho phép request kế tiếp chạy khi request cũ chưa xong
cancel  -> response cũ mất ý nghĩa, ưu tiên request mới
rest    -> chờ request cũ xong rồi mới nghỉ interval và chạy tiếp
```

`rest` phù hợp status widget/query đắt. `cancel` phù hợp dữ liệu mà chỉ snapshot mới nhất có giá trị. `overlap` chỉ nên để mặc định khi endpoint nhanh, idempotent và backend chịu được concurrency.

# 21. Tối ưu network nhưng đừng tạo stale-state bug

Nếu page vừa có form validation vừa có polling/filter side-request:

```tsx
router.reload({
  only: ['deploymentStatus'],
  preserveErrors: true,
})
```

Nếu không, response side-request có thể làm UX validation khó hiểu. Performance optimization không được phá correctness state.
