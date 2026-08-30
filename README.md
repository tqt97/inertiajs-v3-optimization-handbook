# ⚡ Inertia.js v3 Optimization Handbook — Laravel + React

> 📚 Một handbook thực chiến về **performance, data lifecycle, perceived performance và correctness** khi xây Laravel + Inertia.js v3 + React.

![Inertia v3 optimization flow](diagrams/optimization-waterfall.svg)

## 🎯 Mục tiêu

Bộ tài liệu không chỉ liệt kê API. Mỗi kỹ thuật đều cố gắng trả lời 6 câu hỏi: **nó giải quyết bottleneck nào, runtime flow ra sao, syntax v3 là gì, khi nào nên dùng, failure mode nào cần biết, và đo hiệu quả bằng gì**.

Sau khi đọc xong, bạn nên có thể phân loại mỗi prop thành một trong các nhóm: critical, lazy, deferred, optional, once/cached, merged/scroll, polling hay optimistic.

## 🧭 Bắt đầu từ đâu?

| Nội dung | Tài liệu |
| --- | --- |
| 🗺️ Bản đồ API v3 | [00 — V3 Feature Map](docs/00-v3-feature-map.md) |
| 🔄 Inertia request/response flow | [01 — Overview & Flow](docs/01-overview-and-flow.md) |
| 📐 Mô hình chi phí | [02 — Performance Model](docs/02-performance-model.md) |
| ⚙️ Các kỹ thuật tối ưu cốt lõi | [03 — Optimization Techniques](docs/03-optimization-techniques.md) |
| 🧠 Feature ít người khai thác | [04 — Less-obvious V3 Features](docs/04-less-obvious-v3-features.md) |
| 🧪 Case study đầy đủ Laravel + React | [05 — Full Project Dashboard](docs/05-full-example-project-dashboard.md) |
| ✅ Audit production | [06 — Production Checklist](docs/06-production-checklist.md) |
| 🚫 Anti-pattern + decision table | [07 — Anti-patterns & Decisions](docs/07-anti-patterns-and-decisions.md) |
| 📊 Đo lường trước/sau tối ưu | [08 — Measurement & Profiling](docs/08-measurement-and-profiling.md) |
| 🧩 Recipe theo tình huống | [09 — Production Recipes](docs/09-production-recipes.md) |

## 🧪 Code example có thể đọc theo từng lớp

| Thành phần | Link |
| --- | --- |
| 🛣️ Routes | [example/routes/web.php](example/routes/web.php) |
| 🎮 Controller | [ProjectController.php](example/app/Http/Controllers/ProjectController.php) |
| 🧮 Query service | [ProjectDashboardQuery.php](example/app/Queries/ProjectDashboardQuery.php) |
| 📦 Resource | [ProjectDashboardResource.php](example/app/Http/Resources/ProjectDashboardResource.php) |
| ⚛️ React page | [Show.tsx](example/resources/js/Pages/Projects/Show.tsx) |
| 🧱 UI components | [components/](example/resources/js/Pages/Projects/components/) |
| 🧾 TypeScript types | [types.ts](example/resources/js/Pages/Projects/types.ts) |
| 🧪 Feature test | [ProjectDashboardTest.php](example/tests/Feature/ProjectDashboardTest.php) |

## 🖼️ Sơ đồ

- 🔄 [Request lifecycle](diagrams/request-lifecycle.svg)
- 🚀 [Optimization waterfall](diagrams/optimization-waterfall.svg)
- 🧩 [Project Dashboard flow](diagrams/project-dashboard-flow.svg)

## 🧠 Mental model quan trọng nhất

```text
critical data                  -> trả ngay
expensive + visible early      -> defer
below-the-fold                 -> optional + WhenVisible
stable/reference data          -> once
large growing collection       -> Inertia::scroll + InfiniteScroll
same component + small change  -> partial reload + lazy closure
likely next navigation         -> prefetch + SWR cache
small reversible mutation      -> optimistic update
live-ish narrow state          -> polling + only[] + concurrency mode
non-navigation JSON interaction -> useHttp
```

### Một trang nhanh không nhất thiết có ít request nhất

Mục tiêu là giảm **critical-path work**. Tách một query analytics 800 ms khỏi initial response thành deferred request thường tạo UX tốt hơn việc ép tất cả vào một request duy nhất 1.2 giây.

## 🔥 Những API v3 đáng chú ý nhất

`Inertia::defer(..., rescue: true)`, `defer()->once()`, `Inertia::once()->until()`, `Inertia::scroll()`, `InfiniteScroll`, `WhenVisible`, prefetch `cacheFor` dạng stale-while-revalidate, `cacheTags`, `flushByCacheTags()`, optimistic update + rollback, instant visits, `useHttp`, polling `mode: 'rest' | 'cancel' | 'overlap'`, và `preserveErrors`.

## 📌 Nguyên tắc xuyên suốt

> Tối ưu Inertia không phải “cache mọi thứ” hay “defer mọi thứ”. Hãy tối ưu **critical path, query evaluation, payload size, navigation latency, concurrency và độ mới dữ liệu theo nhu cầu thật**.

## 📚 Nguồn

Bộ handbook được xây dựng dựa trên bộ tài liệu Inertia.js v3 trong `getting-started`. Ghi chú đối chiếu nằm tại [SOURCE-NOTES.md](SOURCE-NOTES.md).
