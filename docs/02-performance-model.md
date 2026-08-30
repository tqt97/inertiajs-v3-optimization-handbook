# 02 — Performance model: phân loại dữ liệu trước khi tối ưu

## 1. Ma trận quyết định cho prop

Trước khi viết `Inertia::render()`, phân loại từng prop theo bảng sau:

| Loại dữ liệu | API phù hợp | Vì sao |
|---|---|---|
| Bắt buộc để page render đúng | giá trị thường / closure | có ngay ở initial response |
| Có ở initial visit nhưng partial reload không phải lúc nào cần | closure | chỉ evaluate khi requested |
| Chỉ cần khi client yêu cầu rõ | `Inertia::optional()` | bỏ khỏi standard visit |
| Tốn thời gian nhưng cần sau first paint | `Inertia::defer()` | đưa ra request sau |
| Hiếm thay đổi giữa nhiều visit | `Inertia::once()` | client ghi nhớ |
| List nối thêm / prepend / update item | `Inertia::merge()` | giảm replace payload/state |
| Dữ liệu dưới viewport | `optional()` + `WhenVisible` | không fetch cho đến gần viewport |

## 2. Closure không phải deferred

Hai khái niệm này thường bị nhầm.

```php
'users' => fn () => User::query()->paginate(),
```

Closure chỉ làm **lazy evaluation trong cùng request**. Nếu prop được yêu cầu, query vẫn nằm trên critical path của request đó.

```php
'stats' => Inertia::defer(fn () => $service->stats()),
```

Deferred prop tách việc resolve sang request tiếp theo sau initial render. Nó trực tiếp giảm critical-path server time của page response đầu.

## 3. `optional()` khác closure

```php
'companies' => fn () => Company::all(),
```

Có trong standard visit, nhưng có thể không evaluate ở partial reload nếu client không yêu cầu.

```php
'companies' => Inertia::optional(fn () => Company::all()),
```

Không có trong standard visit. Chỉ xuất hiện khi client request nó qua `only`.

## 4. `once()` giải quyết loại lãng phí khác

Một danh sách roles/countries/config có thể rẻ trong một request nhưng đắt khi lặp hàng trăm navigation. `once()` giảm **repeated work across visits**.

```php
'roles' => Inertia::once(fn () => Role::query()->orderBy('name')->get()),
```

Có thể đặt expiry hoặc buộc fresh khi domain event xảy ra:

```php
'rates' => Inertia::once(fn () => ExchangeRate::all())
    ->until(now()->addDay());
```

## 5. Đừng tối ưu payload trước query plan

Nếu prop `users` mất 800ms do N+1, chuyển nó thành deferred chỉ làm UI xuất hiện sớm hơn nhưng query vẫn tốn 800ms ở request sau. Vì vậy thứ tự ưu tiên hợp lý là:

1. sửa query/index/N+1;
2. chọn đúng columns/resources;
3. pagination;
4. lazy/partial/deferred/once;
5. prefetch và perceived-performance techniques.

## 6. Budget gợi ý để audit

Không phải SLA cứng, nhưng hữu ích để phát hiện regression:

- initial Inertia payload: giữ nhỏ nhất có thể; theo dõi p50/p95 thay vì một con số tuyệt đối;
- số query: theo từng route + partial/deferred request;
- response JSON bytes: đo trước/sau;
- server duration của initial request và deferred request tách riêng;
- JS chunk size theo page;
- số request phát sinh khi hover/prefetch/polling;
- cache hit ratio của prefetch nếu app có instrumentation client.

## 7. Waterfall tốt và xấu

![Optimization waterfall](../diagrams/optimization-waterfall.svg)

**Xấu:** initial response chờ cả project + stats + audit + reference lists + activity 1000 rows.

**Tốt:** initial response chỉ giữ critical data; stats defer; audit load khi visible; reference list once; activity paginate/merge; next page prefetch khi có intent.
