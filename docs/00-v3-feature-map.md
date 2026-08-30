# 00 — Bản đồ Inertia.js v3

Bộ docs nguồn được chia thành sáu nhóm lớn. Với mục tiêu tối ưu Laravel + React, không phải phần nào cũng có trọng số ngang nhau.

| Nhóm | Nội dung chính | Liên quan performance |
|---|---|---|
| Getting Started | giới thiệu, upgrade, demo | giúp khóa mental model/version |
| Installation | server/client adapter setup | ảnh hưởng app defaults, resolver, progress |
| Core Concepts | how it works, protocol | **rất cao** — hiểu page object/request semantics |
| The Basics | pages, responses, links, visits, forms, HTTP, instant, optimistic | **rất cao** |
| Data Props | partial, deferred, once, prefetch, merge, visible, infinite, polling | **trọng tâm cao nhất** |
| Advanced | code splitting, SSR, events, versioning, testing, errors | **cao trong production** |
| Security | authn/authz/CSRF/history encryption | correctness/security, không được hy sinh vì performance |

## Feature map theo lifecycle

```mermaid
flowchart LR
    A[Initial request] --> B[HTML + page object]
    B --> C[React boot / hydration]
    C --> D[Inertia visits]
    D --> E[Partial reload]
    D --> F[Prefetch cache]
    D --> G[Instant visit]
    B --> H[Deferred props]
    C --> I[WhenVisible]
    C --> J[InfiniteScroll]
    C --> K[Polling]
    D --> L[Optimistic mutation]
    D --> M[Remember/history]
```

## Các nhóm API cần nhớ khi tối ưu

### Prop evaluation

`fn () => ...`, `Inertia::optional()`, `Inertia::always()`, `Inertia::defer()`, `Inertia::once()`.

### Prop lifecycle / merging

`Inertia::merge()`, `Inertia::deepMerge()`, `Inertia::scroll()`, `reset`, `matchOn`.

### Visit/network strategy

`only`, `except`, `router.reload()`, prefetch, `cacheFor`, `cacheTags`, `flushByCacheTags`, instant visits.

### Perceived performance

`Deferred`, `WhenVisible`, `InfiniteScroll`, optimistic update, skeleton/rescue UI.

### Background freshness

`usePoll()` với `overlap | cancel | rest`, stale-while-revalidate của prefetch cache.

### Runtime / deployment

code splitting, SSR, asset versioning, error handling, events và testing.

## Nguyên tắc ưu tiên

Nếu phải tối ưu một project hiện hữu theo từng vòng, ưu tiên theo thứ tự:

1. query/index/N+1/serialization;
2. prop evaluation (`closure`, `only`, `optional`);
3. critical-path (`defer`, below-fold loading);
4. repeated work (`once`, prefetch/cache tags);
5. long collections (`scroll`/merge);
6. perceived latency (optimistic/instant);
7. JS runtime (code splitting/SSR tùy nhu cầu);
8. observability + regression tests.
