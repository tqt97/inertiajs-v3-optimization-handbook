# 06 — Production optimization checklist

## Server / Laravel

- [ ] Mỗi prop đã được phân loại critical / deferred / optional / once chưa?
- [ ] Prop có thể bỏ qua trong partial reload đã bọc closure chưa?
- [ ] Query có `select()` đủ dùng thay vì serialize toàn model không?
- [ ] Đã kiểm tra N+1 và query plan/index chưa?
- [ ] Collection lớn đã paginate chưa?
- [ ] Shared props có đang nhồi data lớn vào mọi page không?
- [ ] Dữ liệu ít đổi có phù hợp `once()` / server cache không?
- [ ] Deferred prop phụ trợ có cần `rescue: true` không?

## Inertia request strategy

- [ ] Filter cùng page dùng `only`/`except` thay vì reload mọi prop?
- [ ] Partial reload cần `preserveErrors` không?
- [ ] Dữ liệu dưới fold có thể chuyển sang `WhenVisible`?
- [ ] Feed/list dài có dùng merge/infinite scroll đúng semantics?
- [ ] Polling đã chọn `overlap`, `cancel` hay `rest` có chủ đích?
- [ ] Prefetch chỉ đặt trên navigation có xác suất cao?
- [ ] Prefetch cache có tag để invalidation chính xác?
- [ ] Mutation có flush tag liên quan?

## React / UX

- [ ] Deferred component có skeleton/fallback?
- [ ] Rescue UI có retry rõ ràng?
- [ ] Instant target page chịu được prop chưa có?
- [ ] Optimistic update chỉ dùng cho mutation reversible?
- [ ] Form/filter state cần back/forward đã dùng `useRemember` hoặc form key?
- [ ] Page-level code splitting hoạt động thật trong production build?

## Observability

- [ ] Log server timing theo route và request type?
- [ ] Theo dõi query count + query duration?
- [ ] Theo dõi response bytes?
- [ ] Phân biệt initial, partial, deferred, polling request trong APM?
- [ ] Có browser performance trace cho flow chính?
- [ ] Có regression test cho deferred failure / optimistic rollback / partial reload?

## Release gate gợi ý

Không merge “performance optimization” nếu chỉ cảm thấy nhanh hơn. Ít nhất phải có trước/sau cho một trong các số liệu: server duration, query count/time, payload bytes, page JS chunk, interaction latency hoặc request waterfall.
