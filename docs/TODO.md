# Floragen — Future Roadmap & TODO

Các tính năng mở rộng dự kiến cho các phiên bản tiếp theo (`0.3.0+`):

## 1. Lão hóa tự nhiên (Senescence)
- **Hiện tại:** Khi `ageHours >= species.maxLifespanHours`, cây chuyển thẳng sang `'dead'`.
- **Cải tiến:** Khi `ageHours >= 0.9 * maxLifespanHours` (10% cuối vòng đời), giảm dần trần `maxHealth` từ `100` về `0` theo tuổi (kể cả khi user dùng `applyCareAction`) để cây luôn yếu dần tự nhiên (`healthy` → `stressed` → `wilting` → `dead`), không bị chết đột ngột và kịp kích hoạt `emergency_seed_produced` nếu chưa sinh hạt.

## 2. Cơ chế mở rộng tùy chọn
- **Circadian Rhythm Oscillator:** Đồng hồ sinh học nội tại (~24h) tự đồng bộ theo thói quen bật/tắt máy.
- **Dormancy / Hibernation:** Ngủ đông khi môi trường quá lạnh/tối kéo dài thay vì chết ngay.

## 3. Hệ thống Ra hoa & Tạo hạt động (Dynamic Flowering & Seed Yield)
- **Điều kiện ra hoa (`flowering`):** Ngoài `growthProgress >= 70%`, cần xét thêm điều kiện kích hoạt (đủ `internalEnergy`, không bị `wilting`, phù hợp chu kỳ sáng/tối `isNocturnal`).
- **Số lượng hoa (`flowerCount`):** Tính động dựa trên `health`, `internalEnergy`, `nutrients` và `branchingFactor` (cây khỏe, tán rộng → nhiều hoa hơn).
- **Dữ liệu đồng bộ cho UI/Renderer:** Xuất thêm các chỉ số đếm trực tiếp trong `PlantState` (`flowerCount`, `seedPodCount`, `leafCount`) để lớp vẽ (SVG / Canvas / Three.js) hiển thị đúng số lượng hoa, lá, quả tương ứng.
- **Khi nào tạo hạt & Số lượng hạt:**
  - Không cố định `seedYield = 2`; số hạt thực tế phụ thuộc số hoa đậu được và điều kiện môi trường lúc trưởng thành.
  - Cho phép `seedYield` đột biến qua các thế hệ (kèm trade-off: sinh nhiều hạt hơn → tốn nhiều `internalEnergy` và `nutrientDemand` hơn).
