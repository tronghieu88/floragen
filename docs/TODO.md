# Floragen — Future Roadmap & TODO

Các tính năng mở rộng dự kiến cho các phiên bản tiếp theo (`0.3.0+`):

## 1. Lão hóa tự nhiên (Senescence)
- **Hiện tại:** Khi `ageHours >= species.maxLifespanHours`, cây chuyển thẳng sang `'dead'`.
- **Cải tiến:** Khi `ageHours >= 0.9 * maxLifespanHours` (10% cuối vòng đời), giảm dần trần `maxHealth` từ `100` về `0` theo tuổi (kể cả khi user dùng `applyCareAction`) để cây luôn yếu dần tự nhiên (`healthy` → `stressed` → `wilting` → `dead`), không bị chết đột ngột và kịp kích hoạt `emergency_seed_produced` nếu chưa sinh hạt.

## 2. Cơ chế mở rộng tùy chọn
- **Circadian Rhythm Oscillator:** Đồng hồ sinh học nội tại (~24h) tự đồng bộ theo thói quen bật/tắt máy.
- **Dormancy / Hibernation:** Ngủ đông khi môi trường quá lạnh/tối kéo dài thay vì chết ngay.
