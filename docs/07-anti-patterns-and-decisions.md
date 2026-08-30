# 07 — Anti-patterns, trade-off và decision table

## Anti-pattern 1: mọi prop đều query trực tiếp

```php
return Inertia::render('Dashboard', [
    'users' => User::all(),
    'teams' => Team::all(),
    'stats' => $analytics->stats(),
]);
```

Partial reload phía client không mang nhiều giá trị nếu server đã evaluate trước khi Inertia biết prop nào cần trả.

## Anti-pattern 2: biến deferred thành nơi giấu query chậm

Deferred cải thiện critical path, nhưng query 3 giây vẫn là query 3 giây. Sửa DB trước.

## Anti-pattern 3: `once()` cho dữ liệu authorization nhạy cảm mà không nghĩ tới invalidation

Permission/entitlement có thể thay đổi trong session. Nếu cache quá lâu, UI có thể stale. Backend authorization vẫn bắt buộc. Nếu dùng once, cần freshness boundary rõ.

## Anti-pattern 4: prefetch toàn sidebar

20 link `prefetch="mount"` có thể tạo 20 request ngay khi layout mount. “Nhanh khi click” đổi thành “nặng ngay từ đầu”.

## Anti-pattern 5: optimistic update cho operation không deterministic

Nếu server có thể đổi giá, reject inventory, chạy approval workflow hoặc tạo side effect phức tạp, optimistic UI dễ nói dối người dùng.

## Anti-pattern 6: polling interval nhỏ hơn latency

Nếu endpoint 3–5 giây nhưng poll mỗi 2 giây với overlap, load có thể phình theo số tab. Dùng `rest`, `cancel`, interval lớn hơn hoặc chuyển realtime transport khi business cần.

## Decision table

| Tình huống | Ưu tiên |
|---|---|
| Filter bảng cùng page | `router.reload({ only })` + closure |
| Widget analytics nặng | `defer()` |
| Widget phụ có thể fail | `defer(..., rescue: true)` |
| Dropdown quốc gia/role ít đổi | `once()` + expiry/freshness |
| Nội dung cuối page | `optional()` + `WhenVisible` |
| Feed dài | pagination + merge/`InfiniteScroll` |
| Link khả năng click cao | prefetch hover/click |
| Navigation phải “cảm giác tức thì” | prefetch hoặc instant visit |
| Like/bookmark/toggle | optimistic update |
| Trạng thái build/deploy | `usePoll` + `only` + `mode: rest` |
| Autocomplete JSON | `useHttp` |
| Back/forward giữ form/filter | `useRemember` / keyed `useForm` |
| SEO/first HTML quan trọng | cân nhắc SSR |

## Quy tắc chọn giữa prefetch và instant visit

**Prefetch** phù hợp khi bạn có tín hiệu intent trước click và chấp nhận request nền. Khi cache hit, target page có data thật gần như ngay.

**Instant visit** phù hợp khi muốn render target shell ngay cả khi chưa prefetch; component phải thiết kế cho incomplete props.

Có thể dùng cả hai, nhưng phải đo network behavior để tránh complexity không cần thiết.
