# ODD Calc v2 — 정산서 예측 엔진 설계

## 목표

월 중간에 확인했을 때 월말 정산서 비용을 정확히 예측하고, 데이터가 쌓일수록 예측 정확도가 향상되는 시스템.

## 제품 구조

- 제품1: 5개입 (소 박스)
- 제품2: 30개입 (소 박스)
- 합포: 같은 주문 내 아이템 수량 합산 → 박스 사이즈 결정

### 상품명 매핑

API에서 받은 상품명을 제품 유형으로 분류하는 매핑 함수:

```js
function classifyProduct(productName) {
  if (productName.includes('30개입') || productName.includes('30정'))
    return '30개입'
  return '5개입'  // 기본값
}
```

설정에서 매핑 키워드 수정 가능 (향후 제품 추가 대비).

## 합포 규칙 (박스 사이즈)

| 주문 내 총 수량 | 박스 | 택배비 |
|----------------|------|--------|
| 1개 | 소 | 2,250원 |
| 2개 | 중 | 2,550원 |
| 3~9개 | 대 | 3,000원 |
| 10개+ | 특대 | 4,900원 |

### 합포비 정의

합포 건수 = **주문 내 총 수량이 2개 이상인 주문의 건수**.
합포비 = 합포 건수 × `pricing['합포비_건당']`.

예: 주문 100건 중 20건이 2개 이상 → 합포비 = 20 × 합포비_건당.

## 변경 영역

### 1. API 데이터 확장

**현재**: 월 합계만 반환 (`orderCount`, `revenue`)
**변경**: 일별 집계 포함 (서버에서 그룹핑하여 반환)

```json
{
  "success": true,
  "orderCount": 50,
  "revenue": 1000000,
  "dailySummary": {
    "2026-05-01": {
      "orderCount": 8,
      "revenue": 120000,
      "boxDist": { "소": 5, "중": 2, "대": 1 },
      "productDist": { "5개입": 10, "30개입": 3 },
      "comboCount": 2
    },
    "2026-05-02": { ... }
  }
}
```

클라이언트는 `dailySummary`만 저장 — 주문별 상세는 서버에서만 처리하고 반환하지 않음 (localStorage 용량 절약).

**네이버 API 변경** (`app/api/naver-orders/route.js`):
- 주문 상세 조회에서 `productOrder.orderId`로 상위 주문 그룹핑
  - 만약 `orderId` 필드가 없으면 `productOrder.ordererName` + `productOrder.paymentDate` 조합으로 그룹핑
- `productOrder.productName`으로 상품명, `productOrder.quantity`로 수량, `productOrder.paymentDate`로 일자 추출
- 같은 주문의 아이템 수량 합산 → 박스 사이즈 결정

**쿠팡 API 변경** (`app/api/coupang-orders/route.js`):
- `sheet.orderedAt` → 주문 일자 추출
- `item.vendorItemName` → 상품명 추출 → `classifyProduct()`로 분류
- 같은 `sheet.orderId`의 아이템 합산 → 박스 사이즈 결정
- 일별로 집계하여 `dailySummary` 구성

### 2. 정산서 예측 엔진 (`lib/calculator.js`)

#### 2-1. 월말 투영 (가중평균)

기존 `predictCurrentMonth` 함수를 **교체** (새 함수명: 동일, 내부 로직 변경).

단순 일평균 대신 최근 7일 가중평균 사용:

```
weights = [7, 6, 5, 4, 3, 2, 1]  // 어제(7) ~ 7일전(1)
weightedAvg = sum(dailyOrders[i] * weights[i]) / sum(weights)
projectedRemaining = weightedAvg * remainingDays
projectedTotal = currentOrders + projectedRemaining
```

데이터가 7일 미만이면 있는 만큼만 사용.
주문 0건인 날 = 실제로 0건 (데이터 미수집과 구분: dailySummary에 해당 날짜 키가 없으면 미수집, 키가 있고 count=0이면 실제 0건).

#### 2-2. 비용 항목별 계산

```
택배비 = 주문별 박스사이즈 단가 합산 (실제 수량 분포 기반)
포장작업비 = 총 주문건수 × 건당 단가
합포비 = 합포 건수(totalQty>=2) × 건당 단가
WMS이용비 = 고정 30,000원
보관비 = 과거 정산서 평균 × 보정계수
입고비 = 과거 정산서 평균 × 보정계수
스티커작업비 = 과거 정산서 평균 × 보정계수
```

#### 2-3. 항목별 보정 계수

**적용 대상**: 과거 정산서 평균을 사용하는 항목만 — `보관비`, `입고비`, `스티커작업비`.
택배비/포장작업비/합포비/WMS는 실제 데이터 또는 단가 기반이므로 보정 불필요.

**우선순위**: 해당 월 정산서 실제값 > 보정계수 적용값 > 단가 기본값.
즉, 정산서가 있는 월은 실제값 사용, 없는 월(예측 대상)만 보정계수 적용.

매월 정산서 입력 시 자동 계산:

```
correctionFactor[항목] = 실제값 / 예측값
```

여러 달의 보정 계수를 지수이동평균(EMA)으로 관리:

```
newFactor = alpha * (actual/predicted) + (1-alpha) * prevFactor
alpha = 0.3  // 최근 데이터에 30% 가중
```

초기값(정산서 0개): 보정계수 = 1.0 (보정 없음)
정산서 1개: 해당 월의 오차율 그대로 적용
정산서 2개+: EMA로 스무딩

#### 2-4. 신뢰 구간

오차율 = `(actual - predicted) / predicted` (부호 포함).

과거 오차율의 표준편차 기반:

```
예상값 = 예측값 × 보정계수
stdDev = stdev(과거 오차율들)
최소값 = 예상값 × (1 - stdDev)
최대값 = 예상값 × (1 + stdDev)
```

정산서 3개 미만이면 신뢰구간 대신 "데이터 부족" 표시.

### 3. 데이터 저장 (`lib/storage.js`)

추가 키:

```js
DAILY_ORDERS: 'oddCalc_dailyOrders'     // 일별 집계
CORRECTION_FACTORS: 'oddCalc_corrections' // 항목별 보정 계수
```

구조 (집계 데이터만 저장 — localStorage 용량 절약):

```js
dailyOrders: {
  "2026-05": {
    "2026-05-01": {
      orderCount: 8,
      revenue: 120000,
      boxDist: { "소": 5, "중": 2, "대": 1 },
      productDist: { "5개입": 10, "30개입": 3 },
      comboCount: 2
    }
  }
}

correctionFactors: {
  "보관비": { factor: 1.15, history: [{ month: "2026-03", predicted: 90000, actual: 103500 }] },
  "입고비": { factor: 1.05, history: [...] },
  "스티커작업비": { factor: 1.0, history: [...] }
}
```

**정리 전략**: 6개월 이전 dailyOrders는 월별 합계만 남기고 일별 상세 삭제.

### 4. UI 변경

모든 차트는 **recharts** (이미 설치됨) 사용. ComposedChart 기반.

#### 4-1. HeroCard 개선

- 예상 정산비 + 신뢰구간 (min ~ max)
- "예상 750,000원 (700,000 ~ 800,000원)"
- 정산서 3개 미만이면 신뢰구간 비표시

#### 4-2. 일별 주문 차트 (신규 컴포넌트: `DailyOrderChart.js`)

- recharts `ComposedChart` 사용
- X축: 일자 (1~31)
- Y축: 주문 건수
- 스택 Bar: 5개입(파랑) / 30개입(보라) 색상 구분
- 실측 구간: 채워진 막대
- 예측 구간: 반투명 막대 (opacity 0.3)

#### 4-3. 시뮬레이터 개선

- 제품별 수량 직접 입력 (5개입: ___건, 30개입: ___건)
- 합포 규칙 자동 적용하여 박스 분포 + 비용 표시
- 수량 수정 시 실시간 업데이트

#### 4-4. 교차검증 개선

- 항목별 보정 계수 현황 표시
- 정산서 입력 시 "예측 vs 실제" 비교 테이블

### 5. AppContext 변경 (`context/AppContext.js`)

추가 state:
```js
dailyOrders: {},        // 월별 > 일별 집계
correctionFactors: {},  // 항목별 보정 계수
```

추가 action types:
```js
SET_DAILY_ORDERS     // { month: "2026-05", payload: { "2026-05-01": {...}, ... } }
SET_CORRECTION_FACTORS  // { payload: { "보관비": {...}, ... } }
UPDATE_CORRECTION    // 정산서 입력 시 보정계수 자동 업데이트
```

### 6. 검증: 4월 테스트 케이스

4/15 기준으로 4/30 정산비 예측 테스트:

1. 3월 정산서 실적 로드
2. 4/1~4/15 주문 데이터에서 일별 추이 추출
3. 가중평균으로 4/16~4/30 투영
4. 합포 규칙으로 박스 분포 계산
5. 항목별 보정 계수 적용
6. 예측 결과와 실제 4월 정산서 비교

**합격 기준**: 예측 오차율 15% 이내.
(정산서 데이터가 1개월분만 있는 초기이므로 15% 허용. 3개월+ 이후 목표: 10% 이내.)

## 파일 변경 목록

| 파일 | 변경 |
|------|------|
| `app/api/naver-orders/route.js` | 일별 집계(dailySummary) 반환, 주문 그룹핑 |
| `app/api/coupang-orders/route.js` | 일별 집계 반환, 상품명 분류 |
| `lib/calculator.js` | predictCurrentMonth 교체(가중평균), 보정계수, 신뢰구간, 합포 규칙 함수 추가 |
| `lib/storage.js` | dailyOrders, correctionFactors 저장/정리 추가 |
| `context/AppContext.js` | dailyOrders/correctionFactors state, SET_DAILY_ORDERS/SET_CORRECTION_FACTORS/UPDATE_CORRECTION actions |
| `components/HeroCard.js` | 신뢰구간 표시 |
| `components/DailyOrderChart.js` | 신규 — recharts ComposedChart 일별 주문 차트 |
| `components/Simulator.js` | 제품별(5개입/30개입) 수량 입력 + 합포 계산 |
| `components/CrossValidation.js` | 항목별 보정 계수 표시 |
| `app/page.js` | 새 컴포넌트 연결, predictCurrentMonth 호출부 변경, dailyOrders 데이터 흐름 |
