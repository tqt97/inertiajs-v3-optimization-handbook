# 04 — Các tính năng v3 ít được khai thác nhưng rất đáng giá

## 1. `defer(..., rescue: true)` + rescue UI

Đây là pattern reliability + performance rất tốt cho widget không critical. Nếu analytics lỗi, page chính vẫn dùng được.

```php
'forecast' => Inertia::defer(
    fn () => $service->forecast(),
    rescue: true,
),
```

Hãy dùng cho dữ liệu phụ trợ; không dùng để “nuốt” lỗi của prop critical.

## 2. `once()->until(...)`

`once()` không nhất thiết sống vô hạn. Có thể coi đây là cache lifecycle phía Inertia client:

```php
'exchangeRates' => Inertia::once(fn () => $rates->all())
    ->until(now()->addHour()),
```

Điều này đặc biệt hữu ích với dropdown/reference data mà Redis cache server vẫn chưa giải quyết được payload/query lặp qua các navigation của cùng client.

## 3. Once prop có alias `as(...)`

Hai page có key prop khác nhau nhưng cùng semantic data có thể chia sẻ once cache bằng custom key:

```php
'memberRoles' => Inertia::once(fn () => Role::all())->as('roles');
```

## 4. Prefetch cache tags

Cache invalidation theo domain thay vì `flushAll()`:

```tsx
router.flushByCacheTags(['projects', `project:${id}`])
```

Đây là cách tránh tình trạng mutation xong nhưng user điều hướng vào cached page cũ.

## 5. Stale-while-revalidate

```tsx
<Link href="/dashboard" prefetch cacheFor={['20s', '2m']}>
  Dashboard
</Link>
```

Trong stale window, trải nghiệm navigation gần như instant nhưng dữ liệu vẫn được refresh nền.

## 6. `preserveErrors` khi partial reload

Một reload không liên quan validation có thể khiến error bag rỗng từ server ghi đè lỗi hiện có. Với filter/polling side-request trên page có form, cân nhắc:

```tsx
router.reload({ only: ['activity'], preserveErrors: true })
```

## 7. Polling `mode: 'rest'`

Nếu endpoint đôi lúc mất hơn interval, mode mặc định có thể tạo request overlap. `rest` biến interval thành khoảng nghỉ sau khi request trước hoàn tất — dễ bảo vệ DB hơn.

## 8. Instant visit + shared prop metadata

Instant visits có thể mang shared props sang intermediate page. Nhưng nếu bạn tự truyền object `pageProps`, bạn đang chủ động kiểm soát intermediate props; target component phải render an toàn khi prop server-specific chưa về.

## 9. Optimistic concurrency behavior

V3 theo dõi những prop mà optimistic request chạm vào để tránh response sớm của request khác ghi đè state của optimistic request cuối cùng. Dù vậy, backend vẫn phải là source of truth và mutation nên idempotent/transaction-safe nếu business cần.

## 10. `useRemember` không phải global state manager

`useRemember` giải quyết history navigation UX: form/filter state không mất khi back/forward. Nó không nên thay Zustand/Redux/context cho domain state lâu sống.

## 11. Client-side cache và server cache giải quyết hai vấn đề khác nhau

- Redis/server cache: giảm CPU/DB khi server resolve data.
- `once`/prefetch cache: giảm request hoặc repeated prop delivery/evaluation trên hành trình của một client.

Một app tốt có thể dùng cả hai.

---

# 12. `optional()->once()` — below-the-fold nhưng chỉ trả một lần

Một pattern rất hữu ích cho taxonomy/reference section user có thể mở:

```php
'categories' => Inertia::optional(
    fn () => Category::query()->orderBy('name')->get(['id', 'name'])
)->once(),
```

Lần đầu chưa cần: không resolve. Khi client yêu cầu: resolve. Các visit sau: có thể reuse once state. Đây là tổ hợp lifecycle mạnh hơn việc chỉ dùng `optional()`.

# 13. `merge()->once()` — bootstrap một collection client-stable

V3 cho phép modifier `once()` trên merge prop. Pattern này hữu ích khi bootstrap activity/reference set có merge semantics nhưng không cần resolve lại ở các navigation tiếp theo.

```php
'activity' => Inertia::merge(
    fn () => $user->recentActivity()
)->once(),
```

Cần thận trọng với dữ liệu thay đổi thường xuyên: once semantics có thể làm freshness không đúng kỳ vọng.

# 14. Multiple infinite scroll containers và page names

Khi một page có nhiều paginator, `Inertia::scroll()` có thể làm việc với page name riêng. Đây là điểm nhỏ nhưng cực kỳ quan trọng với dashboard hai feed.

```php
'users' => Inertia::scroll(
    fn () => User::paginate(20, pageName: 'users')
),
'orders' => Inertia::scroll(
    fn () => Order::paginate(20, pageName: 'orders')
),
```

Thay vì hai widget tranh cùng `?page=2`, URL có thể giữ state độc lập.

# 15. Instant visits là speculative rendering, không phải client-only routing

Instant visit vẫn gửi full server request. Khác biệt là Inertia render target component sớm từ metadata/props có sẵn, rồi reconcile khi server response về.

```text
click
 -> render target shell immediately
 -> request server in parallel
 -> receive authoritative props
 -> reconcile target page
```

Do đó target page phải chịu được **intermediate incomplete props**. Đây là vấn đề correctness chứ không chỉ UI skeleton.

# 16. Shared prop metadata ảnh hưởng instant visit

Instant visit có thể mang shared props sang intermediate page vì client biết key nào là shared. Nếu project thay đổi cấu hình metadata shared props, cần test lại instant navigation, đặc biệt auth/user/theme/layout data.

# 17. Optimistic updates có concurrency semantics

Nếu user click nhiều mutation nhanh, v3 theo dõi prop bị optimistic request chạm tới để tránh server response cũ ghi đè state của optimistic request mới hơn.

Dù vậy, backend vẫn cần concurrency rule đúng. Ví dụ toggle endpoint có thể khó idempotent hơn endpoint `PUT bookmarked=true`; nếu business cần deterministic retry, explicit desired state thường dễ reason hơn toggle.

# 18. `useHttp` giúp tránh abuse Inertia visits

Không phải request nào cũng là navigation/page-state mutation. Autocomplete, preview, small JSON lookup hoặc external endpoint có thể phù hợp hơn với `useHttp`.

Điều này giảm việc ép mọi network interaction vào page lifecycle và giúp code thể hiện intent rõ hơn.
