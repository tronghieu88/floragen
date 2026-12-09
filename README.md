# Floragen 🌱

**Floragen** là một thư viện **Simulation Engine** viết bằng **Pure TypeScript** (không có bất kỳ runtime dependency nào), dùng để mô phỏng **Khu vườn Kỹ thuật số (Digital Terrarium)**.

Ý tưởng cốt lõi của Floragen là **biến chính chiếc máy tính và thói quen sử dụng hàng ngày của bạn** (CPU, RAM, dung lượng ổ đĩa trống, độ sáng màn hình, nhịp gõ phím, giờ làm việc/nghỉ ngơi...) thành môi trường sống tự nhiên cho các loài thực vật kỹ thuật số.

---

## 1. Triết lý thiết kế

- **Headless & Platform-Agnostic:** Chỉ xử lý logic sinh học và toán học. Không phụ thuộc DOM (`window`, `document`), Node `fs`, React, Three.js hay Electron/Tauri — chạy được ở mọi nơi (Web, Desktop, Server, CLI).
- **Pure & Deterministic (Tái hiện 100%):** `stepSimulation()`, `simulateOffline()`, và `applyCareAction()` đều là **pure functions**. Engine không bao giờ tự gọi `Math.random()` hay `Date.now()`; mọi yếu tố ngẫu nhiên đi qua `SeededRng` (Mulberry32 + Box-Muller) với `rngState` lưu trực tiếp trong `PlantState`.
- **Tách lớp dữ liệu rõ ràng:**
  ```text
  RawSystemMetrics (CPU, RAM, Disk, Brightness...)
        │  mapSystemMetricsToEnvironment()
        ▼
  EnvironmentSnapshot (light, temp, activity, audio, nutrients, isRestingCycle)
        │  stepSimulation(plant, species, env, dtMinutes)
        ▼
  { state: PlantState, events: SimulationEvent[] }
        │
        ▼
  UI / Renderer (React, SVG, Canvas, Three.js, Electron, Tauri...)
  ```

---

## 2. Cơ chế sinh học & Thuật toán cốt lõi

Toàn bộ các ngưỡng và hệ số cân bằng được gom tập trung tại [src/core/constants.ts](src/core/constants.ts).

| Nhóm | Thuật toán / Cơ chế | Vai trò trong mô phỏng |
|---|---|---|
| **Môi trường** | **Ornstein-Uhlenbeck (OU)** | Tạo dao động vi khí hậu tự nhiên cho nhiệt độ và ánh sáng quanh giá trị đo được. |
| **Môi trường** | **EMA Smoothing** | Làm mượt các gai nhiễu ngắn hạn (tránh CPU tăng vọt vài giây làm cây sốc nhiệt giả). |
| **Môi trường** | **Gaussian + Liebig's Law** | Chấm điểm độ phù hợp từng yếu tố; nếu `light`, `temp` hoặc `nutrients` rơi dưới ngưỡng (`0.65`), yếu tố tệ nhất sẽ kìm hãm toàn bộ cây. |
| **Vòng đời** | **FSM + GDD + Logistic Growth** | `seed` → `sprout` (đủ `%` và tích ôn **GDD**) → `growing` → `flowering` (`70%`) → `mature` (`85%`). Tốc độ lớn theo đường cong chữ S + đường cong lũy thừa `suitability^1.5`. |
| **Sức khỏe** | **Hysteresis + Turgor** | `healthy` (`>=75`), `normal` (`>=50`), `stressed` (`25–49`, lớn chậm 30%), `wilting` (vào `<25`, chỉ thoát khi `>=40`, ngừng lớn), `dead` (`0`). `turgor` (`0–100`) phản ánh độ cứng/rũ của thân lá cho UI. |
| **Năng lượng** | **Source-Sink Allocation** | Tách nguồn năng lượng (`energySource`), chi phí duy trì (`maintenanceSink`), và chi phí hành động (`grow`/`reproduce`). Năng lượng đóng vai trò **vùng đệm** trước khi trừ vào `health`. |
| **Hành vi** | **Rule-based Agency** | Cây tự chọn hành vi theo thứ tự ưu tiên: `survival` > `rest` > `conserve` > `reproduce` > `grow`. |
| **Tiến hóa** | **Memory & Phenotypic Plasticity** | Cây tích lũy ký ức stress (`heatStressHours`, `thrivingStreakHours`...) và tự dịch chuyển dần `adaptedTempOffset`, `adaptedLightOffset` (`±15`) theo môi trường máy. |
| **Di truyền** | **Gaussian Mutation + Trade-offs** | Khi sinh hạt (`seed_produced` hoặc `emergency_seed_produced`), hạt con (`offspringSpecies`) đột biến đa tính trạng (nhiệt độ, ánh sáng, sức chịu đựng, tốc độ lớn, hình thái `PlantMorphology`) kèm đánh đổi sinh học (`tolerance` tăng → lớn chậm hơn). |
| **Hình thái** | **Morphology ↔ Physiology** | Tán rộng (`branchingFactor`) bắt sáng tốt hơn nhưng tốn thêm chi phí duy trì; thân dày (`stemThickness`) chống chịu stress tốt hơn. |

---

## 3. Public API

Tất cả được export từ `src/index.ts`:

| Hàm / Hằng số | Mô tả |
|---|---|
| `createPlant(species, options)` | Khởi tạo một `PlantState` mới từ `SeedSpecies` và `{ id, seed, plantedAt, initialEnv? }`. |
| `stepSimulation(plant, species, env, dtMinutes)` | Chạy 1 bước mô phỏng (khuyến nghị `5–10` phút), trả về `{ state, events }`. |
| `simulateOffline(plant, species, fromTs, toTs, envEstimator, stepMinutes = 10)` | Mô phỏng bù khi app đóng bằng các bước 10 phút (`source: 'estimated'`, tốc độ suy yếu nhẹ hơn `0.6x`). Tự dừng ngay nếu cây chết. |
| `applyCareAction(plant, careType, timestamp)` | Chăm sóc tùy chọn từ người dùng: `'water'`, `'fertilize'`, hoặc `'super_fertilize'`. |
| `mapSystemMetricsToEnvironment(raw, timestamp)` | Chuyển đổi `RawSystemMetrics` (CPU, RAM, ổ đĩa, độ sáng...) sang `EnvironmentSnapshot` chuẩn hóa `0–100`. |
| `SUN_MOSS`, `NIGHT_FERN`, `BUILTIN_SPECIES` | Hai loài cây mẫu tích hợp sẵn (ưa sáng ban ngày và ưa tối ban đêm). |

---

## 4. Hướng dẫn sử dụng thực tế

### 4.1. Gieo hạt và chạy mô phỏng theo bước
```typescript
import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  applyCareAction,
  mapSystemMetricsToEnvironment,
} from 'floragen';

const now = Date.now();
let plant = createPlant(SUN_MOSS, {
  id: 'my-moss-01',
  seed: 42,
  plantedAt: now,
});

// Chuyển đổi thông số máy thật sang môi trường sinh học
const env = mapSystemMetricsToEnvironment(
  {
    cpuUsage: 45,
    memoryUsage: 50,
    freeDiskPercent: 60,
    screenBrightness: 75,
    inputActivityRate: 65,
    audioOutputLevel: 25,
    isIdle: false,
  },
  now + 10 * 60 * 1000,
);

// Tiến hành mô phỏng 10 phút
const { state, events } = stepSimulation(plant, SUN_MOSS, env, 10);
plant = state;

// Xử lý sự kiện (nảy mầm, ra hoa, sinh hạt, stress, héo, chết...)
for (const ev of events) {
  console.log(ev.type, ev.details);
}

// (Tùy chọn) Người dùng tưới nước hoặc bón phân
const cared = applyCareAction(plant, 'water', now + 10 * 60 * 1000);
plant = cared.state;
```

### 4.2. Xử lý Offline khi mở lại ứng dụng
Lưu `plant` (`PlantState`) và `species` (`SeedSpecies`) dưới dạng JSON. Khi người dùng mở lại app sau nhiều giờ/ngày:

```typescript
import { simulateOffline } from 'floragen';

const reopenedAt = Date.now();
const result = simulateOffline(
  savedPlant,
  savedSpecies,
  savedPlant.lastUpdatedAt,
  reopenedAt,
  (ts) => ({
    timestamp: ts,
    source: 'estimated',
    lightLevel: 50,
    tempLevel: 40,
    activityLevel: 10,
    audioLevel: 10,
    nutrients: 70,
    isRestingCycle: true,
  }),
);
```

### 4.3. Nối vòng đời nhiều thế hệ (Di truyền & Đột biến)
```typescript
const seedEvent = events.find(
  (e) => e.type === 'seed_produced' || e.type === 'emergency_seed_produced',
);

if (seedEvent?.details?.offspringSpecies) {
  const nextGenSpecies = seedEvent.details.offspringSpecies;
  const childPlant = createPlant(nextGenSpecies, {
    id: 'my-moss-gen-2',
    seed: 99,
    plantedAt: Date.now(),
  });
}
```

---

## 5. Cấu trúc thư mục

```text
floragen/
├── src/
│   ├── types/index.ts            # Toàn bộ Data Models (SeedSpecies, PlantState, Events...)
│   ├── core/
│   │   ├── constants.ts          # Ngưỡng và hằng số cân bằng tập trung
│   │   ├── rng.ts                # Mulberry32 & Box-Muller PRNG
│   │   └── math.ts               # clamp, EMA, Gaussian, Ornstein-Uhlenbeck
│   ├── simulation/
│   │   ├── environment.ts        # Mapper phần cứng, OU + EMA, Liebig's Law
│   │   ├── fsm.ts                # GrowthStage & HealthStatus (có hysteresis)
│   │   ├── agency.ts             # Chọn hành vi (survival > rest > conserve > reproduce > grow)
│   │   ├── physiology.ts         # Source-Sink Energy, fatigue, health, turgor
│   │   ├── growth.ts             # Logistic Growth, power-curve, GDD
│   │   └── engine.ts             # Public API & mutateSpecies()
│   ├── presets/species.ts        # Loài mẫu: SUN_MOSS, NIGHT_FERN
│   └── index.ts                  # Entry point
├── tests/engine.test.ts          # Bộ Unit Test (Vitest)
├── examples/                     # 7 kịch bản mô phỏng chạy bằng CLI
├── docs/SPEC.md                  # Đặc tả kỹ thuật chi tiết
└── AGENTS.md                     # Hướng dẫn dành riêng cho AI Agent
```

---

## 6. Cài đặt, Kiểm thử & Chạy các kịch bản mẫu

```bash
npm install
npm run typecheck   # Kiểm tra kiểu TypeScript (strict mode)
npm run build       # Biên dịch ra thư mục dist/
npm test            # Chạy toàn bộ unit test (Vitest)
npm run example     # Chạy mô phỏng 24 giờ cơ bản (simulate-day.ts)
```

### Danh sách 7 kịch bản CLI trong `examples/`:
| Lệnh | Mục đích |
|---|---|
| `npm run example` | Mô phỏng 24h chu kỳ ngày/đêm bình thường (`SUN_MOSS`). |
| `npx tsx examples/simulate-heat-stress.ts` | Kiểm tra phản ứng khi chịu nhiệt độ cao kéo dài (`tempLevel = 90`). |
| `npx tsx examples/simulate-recovery.ts` | Ma trận phục hồi sau 6h / 12h / 24h chịu stress nhiệt. |
| `npx tsx examples/simulate-isolation.ts` | Cô lập tác động riêng của `activityLevel` và `isRestingCycle`. |
| `npx tsx examples/simulate-extreme.ts` | Thích nghi + đột biến, và chuỗi bỏ mặc → `wilting` → `emergency_seed_produced` → `died`. |
| `npx tsx examples/simulate-generations.ts` | Mô phỏng tiến hóa & chọn lọc qua 4 thế hệ liên tiếp. |
| `npx tsx examples/simulate-selection.ts` | So sánh áp lực chọn lọc giữa 4 biến thể `idealTemp` (`40, 50, 65, 75`). |

---

## 7. Tài liệu liên quan
- [docs/SPEC.md](docs/SPEC.md) — Đặc tả kỹ thuật chi tiết từng công thức và Data Model.
- [AGENTS.md](AGENTS.md) — Hướng dẫn kiến trúc và tích hợp nhanh dành cho AI Agent.
