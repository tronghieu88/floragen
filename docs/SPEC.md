# Digital Terrarium Simulation Engine — Technical Specification (v2)

> **Mục đích tài liệu:** Đặc tả kỹ thuật chi tiết cho thư viện lõi `digital-terrarium-engine` (Pure TypeScript, Headless). Bản v2 đã tích hợp đầy đủ các chỉnh sửa logic về FSM, Physiology, Agency, Offline Timestep và Public API.

---

## 1. Triết lý & Phạm vi (Core Philosophy)

1. **Headless & Platform-Agnostic:** Pure TypeScript, không phụ thuộc DOM, Browser APIs, React, Three.js, Electron hay Node `fs`.
2. **Simulation-First, AI-Assisted (Optional):** Toàn bộ logic sống/chết, sinh trưởng, thích nghi do Engine tính toán bằng quy luật toán học và rule-based.
3. **Kiểm soát phạm vi (Scope Control):** Ưu tiên ổn định vòng đời cơ bản (**Growth + Physiology + Behavior + Offline**) trước khi mở rộng sang **Memory/Adaptation** và **Reproduction**.
4. **Tính tái hiện (Deterministic):** Mọi yếu tố ngẫu nhiên phải dùng **Seeded RNG** (không dùng `Math.random()` trực tiếp) để tái hiện chính xác kết quả khi debug và test.

---

## 2. Ba quyết định thiết kế cốt lõi (Locked Design Decisions)

1. **Health vs. Energy:** Môi trường bất lợi làm **tiêu hao `Energy` và tăng `Fatigue` trước**. Chỉ khi `Energy` cạn kiệt hoặc môi trường cực đoan kéo dài mới trừ trực tiếp vào `Health`.
2. **Growth khi Stress:** Khi ở trạng thái `stressed`, cây **vẫn lớn chậm** (hiệu suất ~30%). Khi rơi vào `wilting` (`health < 25`), cây **ngừng lớn hoàn toàn** để dồn sức sinh tồn/hồi phục.
3. **Offline Simulation:** Cây **vẫn có thể suy yếu và chết** khi offline nếu bị bỏ mặc quá lâu hoặc môi trường giả định không phù hợp, nhưng với tốc độ nhẹ nhàng hơn lúc online.

---

## 3. Cấu trúc dữ liệu (Data Models)

Tách biệt hoàn toàn **đặc tính loài (`SeedSpecies`)** và **trạng thái cá thể (`PlantState`)**.

```typescript
export type GrowthStage = 'seed' | 'sprout' | 'growing' | 'mature';

export type HealthStatus = 'healthy' | 'normal' | 'stressed' | 'wilting' | 'dead';

export type PlantAction = 'survival' | 'rest' | 'conserve' | 'grow' | 'reproduce';

export type EnvironmentSource = 'observed' | 'estimated' | 'default';

export interface SeedSpecies {
  id: string;
  name: string;
  description: string;

  // Nhu cầu môi trường lý tưởng (0 - 100)
  idealLight: number;
  idealTemp: number;
  idealActivity: number;
  idealAudio: number;
  nutrientDemand: number;

  // Sức chống chịu & Nhịp sinh học
  tolerance: number;        // Độ rộng vùng an toàn (VD: 15 - 45)
  recoveryRate: number;     // Tốc độ hồi phục health mỗi giờ
  restNeed: number;         // 0 - 100
  isNocturnal: boolean;

  // Vòng đời & Sinh sản
  baseGrowthRate: number;   // % growthProgress cơ bản mỗi giờ ở điều kiện lý tưởng
  maxLifespanHours: number; // Tuổi thọ tối đa (giờ)
  seedYield: number;        // Số hạt tối đa mỗi lần sinh sản
  adaptationRate: number;   // 0 - 0.1
  supportsEmergencySeed: boolean;
}

export interface EnvironmentSnapshot {
  timestamp: number;        // Unix ms
  source: EnvironmentSource;
  lightLevel: number;       // 0 - 100
  tempLevel: number;        // 0 - 100
  activityLevel: number;    // 0 - 100
  audioLevel: number;       // 0 - 100
  nutrients: number;        // 0 - 100
  isRestingCycle: boolean;
}

export interface PlantPersonality {
  seed: number;
  stubbornness: number;     // 0 - 1: giảm tác động của stress ngắn hạn
  sensitivity: number;      // 0 - 1: độ nhạy EMA với biến động môi trường
  laziness: number;         // 0 - 1: xu hướng ưu tiên nghỉ ngơi
}

export interface PlantMemory {
  heatStressHours: number;
  coldStressHours: number;
  darkStressHours: number;
  thrivingStreakHours: number;
}

export interface PlantAdaptation {
  adaptedTempOffset: number;
  adaptedLightOffset: number;
}

export interface SurvivalState {
  emergencyReproductionTriggered: boolean;
  emergencySeedProduced: boolean;
}

export interface PlantState {
  id: string;
  speciesId: string;        // Tham chiếu tới SeedSpecies
  personality: PlantPersonality;
  memory: PlantMemory;
  adaptation: PlantAdaptation;
  survival: SurvivalState;

  plantedAt: number;
  lastUpdatedAt: number;
  ageHours: number;

  growthStage: GrowthStage;
  healthStatus: HealthStatus;
  growthProgress: number;   // 0 - 100
  health: number;           // 0 - 100
  internalEnergy: number;   // 0 - 100
  fatigue: number;          // 0 - 100

  seedsProduced: number;
  lastAction: PlantAction;
  smoothedEnv: EnvironmentSnapshot;
}

export interface SimulationEvent {
  type:
    | 'germinated'
    | 'growth_stage_changed'
    | 'health_changed'
    | 'wilting_started'
    | 'recovered'
    | 'seed_produced'
    | 'emergency_seed_produced'
    | 'died';
  timestamp: number;
  details?: Record<string, unknown>;
}
```

---

## 4. FSM & Quy tắc trạng thái

### 4.1. `GrowthStage` (Không bị lùi khi cây bệnh)
- `seed` $\rightarrow$ `sprout` khi `growthProgress >= 5`
- `sprout` $\rightarrow$ `growing` khi `growthProgress >= 25`
- `growing` $\rightarrow$ `mature` khi `growthProgress >= 85`

### 4.2. `HealthStatus` (Có Hysteresis chống dao động)
- `75 - 100`: `healthy`
- `50 - 74`: `normal`
- `25 - 49`: `stressed`
- `1 - 24`: `wilting` (chuyển vào khi `health < 25`; chỉ thoát ra `stressed`/`normal` khi `health >= 40`)
- `0` (hoặc `ageHours >= maxLifespanHours`): `dead`

---

## 5. Physiology & Rule-Based Action Selection

Mỗi timestep, hệ thống chọn **1 hành vi ưu tiên** theo thứ tự:
1. **`survival`**: Nếu `health < 20` và `supportsEmergencySeed` và đủ năng lượng tối thiểu $\rightarrow$ thử tạo 1 hạt khẩn cấp (chỉ 1 lần, có thể thất bại nếu quá yếu).
2. **`rest`**: Nếu `fatigue > 75` (hoặc `laziness` cao) $\rightarrow$ nghỉ ngơi để hồi `fatigue` và `internalEnergy`.
3. **`conserve`**: Nếu `internalEnergy < 20` hoặc `nutrients < 20` $\rightarrow$ giảm tiêu hao, tạm dừng lớn.
4. **`grow`**: Nếu đủ điều kiện (`healthStatus !== 'wilting'`) $\rightarrow$ tiêu hao `internalEnergy` để tăng `growthProgress` (hệ số 30% nếu `stressed`).
5. **`reproduce`**: Nếu `growthStage === 'mature'`, `health >= 70`, `internalEnergy >= 50` và `seedsProduced < seedYield` $\rightarrow$ tiêu hao năng lượng để tạo hạt.

> **Quy tắc quan trọng:** `internalEnergy` chỉ tiêu hao theo hành vi/quá trình sinh học, **không** tự tụt chỉ vì thời gian trôi qua.

---

## 6. Thuật toán & Offline Timestep

1. **EMA Smoothing:** Làm mượt `EnvironmentSnapshot` để tránh sốc nhiệt/âm thanh tức thời.
2. **Gaussian Suitability:** Tính điểm phù hợp (0–1) cho từng yếu tố môi trường quanh giá trị lý tưởng (đã cộng `adaptation`).
3. **Sigmoid Growth:** Tốc độ lớn chậm ở đầu/cuối, nhanh ở giai đoạn giữa.
4. **Offline Timestep (5–10 phút):**
   - `simulateOffline(state, species, now)` chia khoảng thời gian offline thành các bước **5–10 phút** (0.083 – 0.167 giờ) để bắt chính xác thời điểm cây chết hoặc chuyển trạng thái.
   - Sử dụng `EnvironmentSnapshot` với `source: 'estimated'` và `isRestingCycle: true`.

---

## 7. Kiến trúc Module & Public API

Tổ chức Engine thành các module tách biệt:
- `environment/` (EMA, chuẩn hóa `EnvironmentSnapshot`)
- `physiology/` (tính `Health`, `Energy`, `Fatigue`)
- `behavior/` (Rule-based Action Selection)
- `growth/` (FSM `GrowthStage`, Sigmoid)
- `memory/` (tích lũy stress, `PlantAdaptation`)
- `reproduction/` (tạo hạt, di truyền có chọn lọc khi cây mẹ khỏe)
- `time/` (timestep nội bộ, `simulateOffline`, Seeded RNG)

```typescript
export function plantSeed(
  species: SeedSpecies,
  initialEnv: EnvironmentSnapshot,
  randomSeed?: number
): PlantState;

export function stepSimulation(
  state: PlantState,
  species: SeedSpecies,
  currentEnv: EnvironmentSnapshot,
  deltaHours: number
): { nextState: PlantState; events: SimulationEvent[] };

export function simulateOffline(
  state: PlantState,
  species: SeedSpecies,
  nowTimestamp: number
): { nextState: PlantState; events: SimulationEvent[] };

export function produceChildSeed(
  parentState: PlantState,
  parentSpecies: SeedSpecies,
  rngSeed: number
): SeedSpecies | null;
```
