# 08 — Measurement & Profiling: tối ưu phải đo được

## 1. Đừng bắt đầu bằng API, bắt đầu bằng waterfall

Một trang Inertia chậm có thể chậm ở 5 lớp khác nhau:

1. browser chờ navigation/request;
2. Laravel bootstrap + middleware;
3. controller resolve props;
4. database / Redis / external API;
5. JSON serialization + React render/hydration.

Nếu không biết lớp nào đắt, thêm `defer()` chỉ có thể **che latency**, không xóa latency.

## 2. Baseline nên ghi lại

Với mỗi màn hình quan trọng, đo ít nhất:

| Metric | Ý nghĩa |
| --- | --- |
| TTFB initial visit | server critical path |
| Inertia response size | payload/network/JSON cost |
| SQL query count | nguy cơ N+1 / duplicated work |
| DB total duration | bottleneck database |
| deferred completion | thời gian widget secondary trở nên usable |
| partial reload size | hiệu quả của `only` |
| number of requests per interaction | request amplification |
| React commit duration | client rendering cost |

## 3. So sánh full reload và partial reload

Ví dụ filter activity.

**Không tối ưu**:

```text
GET /projects/42?search=deploy
  project            resolve
  activity           resolve
  stats              resolve
  activityTypes      resolve
  deploymentStatus   resolve
  auditPreview       resolve
```

**Partial reload**:

```text
GET /projects/42?search=deploy
X-Inertia-Partial-Data: activity

  project            skipped
  activity           resolve
  stats              skipped
  activityTypes      skipped
  deploymentStatus   skipped
  auditPreview       skipped
```

Điểm cần kiểm tra: những prop muốn skip **phải lazy-evaluable**. Nếu query đã chạy trước khi truyền vào `Inertia::render()`, `only` không cứu được DB work.

## 4. Instrument prop cost

Trong production nên dùng APM/OpenTelemetry/Telescope phù hợp môi trường. Khi debug local có thể tạm đo service boundary:

```php
$startedAt = hrtime(true);

$result = $analytics->forProject($project);

logger()->debug('project.stats.resolved', [
    'project_id' => $project->getKey(),
    'duration_ms' => (hrtime(true) - $startedAt) / 1_000_000,
]);
```

Không nên rải timer vào controller lâu dài; instrument query/service layer hoặc tracing span sẽ sạch hơn.

## 5. Payload budget

Một số dấu hiệu cần audit:

- prop chứa model graph lớn;
- gửi HTML/markdown đã render và raw source cùng lúc;
- dropdown reference data lặp trên mọi visit;
- pagination page size quá lớn;
- shared props chứa collection nặng;
- resource vô tình serialize relation đã eager-loaded ở nơi khác.

Hãy coi response Inertia như một API payload: inspect Network tab, không chỉ nhìn UI nhanh/chậm.

## 6. Deferred không có nghĩa là miễn phí

Nếu initial response 120 ms nhưng sau đó browser bắn 5 deferred groups, mỗi group tạo query aggregate nặng, database vẫn chịu tải.

Tối ưu tốt cần cân bằng:

```text
user latency ↓
request fan-out không tăng vô hạn
DB concurrency không bị burst
secondary widget vẫn có error/retry semantics
```

Group deferred props nếu chúng dùng chung expensive prerequisite hoặc cùng latency class. Tách group khi muốn parallelism và backend chịu được concurrency.

## 7. Prefetch hit-rate

Prefetch chỉ đáng giá nếu xác suất user đi tới target đủ cao.

Theo dõi tư duy:

```text
prefetch requests = 1000
actual visits using prefetched response = 180
hit rate = 18%
```

Nếu target response nặng và hit rate thấp, hover prefetch có thể đang đổi latency của 18% user bằng bandwidth/DB work của 100% user.

## 8. Polling amplification

100 browser × poll 5 giây = khoảng 20 request/giây ngay cả khi không có thay đổi.

Dùng:

- `only` để trả đúng prop;
- interval phù hợp business freshness;
- `mode: 'rest'` nếu endpoint có thể chạy lâu hơn interval;
- websocket/SSE nếu state thay đổi nhiều và fan-out polling trở thành bottleneck.

## 9. Definition of Done cho optimization

Một thay đổi performance chỉ nên coi là hoàn tất khi:

- baseline trước/sau có số liệu;
- payload/query count không regress;
- loading/error/empty state vẫn đúng;
- back/forward history không hỏng;
- validation errors không bị side-request xóa;
- cache invalidation đã được test;
- mutation optimistic rollback đúng khi 422/403/500;
- slow-network behavior đã được thử.
