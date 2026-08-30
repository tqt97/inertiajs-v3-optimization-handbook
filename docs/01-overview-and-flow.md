# 01 — Inertia.js v3: tổng quan và request flow

## 1. Mental model đúng

Inertia không biến Laravel thành REST API và cũng không đưa business routing sang React. Laravel vẫn chịu trách nhiệm cho route, middleware, authentication, authorization, validation và data access. React là view layer. Inertia là protocol + client runtime nối hai phía lại với nhau.

Ở lần truy cập đầu, browser nhận HTML shell và page object ban đầu. Từ những lần click Inertia tiếp theo, client chặn navigation, gửi request Inertia và nhận page object thay vì rebuild toàn bộ HTML document. Client sau đó đổi page component, merge/replace props theo protocol và cập nhật browser history.

![Inertia request lifecycle](../diagrams/request-lifecycle.svg)

## 2. Flow cơ bản

```mermaid
sequenceDiagram
    participant U as User
    participant R as React/Inertia
    participant L as Laravel
    participant DB as Database

    U->>R: Click <Link>
    R->>L: Inertia request
    L->>DB: Evaluate props thật sự cần
    DB-->>L: Data
    L-->>R: Page object JSON
    R->>R: Resolve target component
    R->>R: Merge/replace props
    R->>R: Update history + render
```

Điểm cần tối ưu không chỉ là SQL. Một navigation có thể chậm vì:

- server evaluate quá nhiều prop dù client không cần;
- payload JSON lớn;
- React tải chunk/component quá lớn;
- user phải chờ dữ liệu không quan trọng trước khi thấy layout;
- dữ liệu ít thay đổi vẫn bị query lại trên mọi visit;
- filter reload cả page data thay vì chỉ reload collection;
- polling request overlap;
- list dài bị replace toàn bộ thay vì merge/infinite scroll.

## 3. Page object là hợp đồng performance

Hãy xem mỗi prop như một đơn vị có 4 thuộc tính:

| Prop | Critical? | Chi phí server | Độ biến động | Chiến lược |
|---|---:|---:|---:|---|
| `project` | Có | thấp | vừa | gửi ngay |
| `members` | Có | vừa | vừa | closure + partial reload |
| `stats` | Không | cao | cao | deferred |
| `countries` | Không | vừa | rất thấp | once |
| `activity` | Có phần đầu | cao | cao | pagination + merge/infinite |
| `auditPreview` | dưới fold | cao | vừa | optional + WhenVisible |

Đây là cách suy nghĩ quan trọng nhất: **không phải mọi prop đều nên được đối xử như nhau**.

## 4. Các lớp tối ưu

### Server computation

Dùng closure, `optional()`, `defer()`, `once()` để tránh evaluate dữ liệu không cần thiết.

### Network payload

Dùng `only`, `except`, partial reload, pagination, merging props, prefetch cache.

### Perceived latency

Dùng deferred UI, instant visits, prefetch, optimistic updates, skeleton/fallback.

### Browser/runtime

Dùng code splitting, SSR khi phù hợp, remember state, tránh React subtree quá lớn.

## 5. First visit khác subsequent visit

Tối ưu phải đo hai đường đi riêng:

- **Cold first load:** HTML, JS bundle, hydration, critical DB query, SSR nếu bật.
- **Warm navigation:** Inertia request, page JSON, prefetch cache, partial reload, deferred follow-up requests.

Một project có first load tốt chưa chắc navigation tốt và ngược lại.
