# 09 — Production recipes theo tình huống

## Recipe A — Trang index có search/filter

Mục tiêu: đổi filter nhưng không resolve lại sidebar, permissions, reference data.

```php
return Inertia::render('Users/Index', [
    'users' => fn () => User::query()
        ->when($request->filled('search'), fn ($q) => $q->search($request->string('search')))
        ->paginate(25)
        ->withQueryString(),

    'roles' => Inertia::once(fn () => Role::query()->orderBy('name')->get(['id', 'name'])),
    'summary' => Inertia::defer(fn () => $this->summary()),
]);
```

```tsx
router.reload({
  data: { search, role },
  only: ['users'],
  preserveState: true,
  preserveScroll: true,
  preserveErrors: true,
})
```

### Pitfall

```php
$summary = $this->summary(); // đã chạy rồi

return Inertia::render('Users/Index', [
    'summary' => fn () => $summary,
]);
```

Closure ở đây không còn lazy về computation; expensive work đã xảy ra trước đó.

---

## Recipe B — Dashboard có analytics nặng

```php
return Inertia::render('Dashboard', [
    'overview' => $overview,

    'revenue' => Inertia::defer(
        fn () => $analytics->revenue(),
        'analytics',
        rescue: true,
    ),

    'funnel' => Inertia::defer(
        fn () => $analytics->funnel(),
        'analytics',
        rescue: true,
    ),
]);
```

Dùng cùng group khi hai prop có cùng dependency/cost profile và muốn một secondary request. Nếu một widget thường timeout riêng, tách group để failure isolation tốt hơn.

---

## Recipe C — Reference data đắt nhưng ít đổi

```php
'countries' => Inertia::once(
    fn () => Country::query()->orderBy('name')->get(['code', 'name'])
)->until(now()->addDay()),
```

Nếu nhiều page dùng semantic data giống nhau nhưng prop key khác:

```php
'memberRoles' => Inertia::once(fn () => Role::all())->as('roles');
```

```php
'availableRoles' => Inertia::once(fn () => Role::all())->as('roles');
```

---

## Recipe D — Long activity feed

Server:

```php
'activity' => Inertia::scroll(
    fn () => Activity::query()
        ->whereBelongsTo($project)
        ->latest('id')
        ->cursorPaginate(30)
),
```

Client:

```tsx
<InfiniteScroll data="activity" buffer={600}>
  {activity.data.map((item) => (
    <ActivityRow key={item.id} item={item} />
  ))}
</InfiniteScroll>
```

Khi filter thay đổi, reset collection để response mới không merge vào data cũ:

```tsx
router.reload({
  data: filters,
  only: ['activity'],
  reset: ['activity'],
})
```

---

## Recipe E — Below-the-fold widget

```php
'auditPreview' => Inertia::optional(
    fn () => $audit->latestFor($project)
),
```

```tsx
<WhenVisible data="auditPreview" buffer={500} fallback={() => <AuditSkeleton />}>
  <AuditPreview />
</WhenVisible>
```

`buffer` nên phản ánh thời gian fetch + tốc độ scroll dự kiến. Quá nhỏ sẽ thấy skeleton; quá lớn biến lazy load thành gần-eager load.

---

## Recipe F — Optimistic toggle

```tsx
router
  .optimistic((props) => ({
    project: {
      ...props.project,
      bookmarked: !props.project.bookmarked,
    },
  }))
  .post(route('projects.bookmark', project.id), {}, {
    preserveScroll: true,
  })
```

Dùng khi mutation:

- nhỏ;
- reversible;
- xác suất thành công cao;
- UI có thể rollback rõ ràng.

Không dùng cho payment, stock reservation, destructive permission changes hoặc nghiệp vụ cần server quyết định kết quả phức tạp.

---

## Recipe G — Poll một trạng thái nhỏ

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

Nếu mỗi request mất 8 giây, `rest` không tạo chuỗi request chồng lên nhau như interval cố định.

---

## Recipe H — Prefetch + cache invalidation

```tsx
<Link
  href={route('projects.show', project.id)}
  prefetch="hover"
  cacheFor={['30s', '2m']}
  cacheTags={['projects', `project:${project.id}`]}
>
  {project.name}
</Link>
```

Sau mutation làm dữ liệu project thay đổi:

```tsx
router.flushByCacheTags([
  'projects',
  `project:${project.id}`,
])
```

Đây là cache phía navigation client; nó không thay thế Redis/server cache.
