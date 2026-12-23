/** 금융계산기 계산식. 화면은 여기 함수만 쓴다. 금액은 모두 원, 이율은 % 단위.
 *  이율은 전부 "연 실효이율"로 본다(1년에 딱 그만큼 늘어남). 돈은 매월 초에 넣는다고 본다. */

export const BASIS = "2026년 12월 확인"
export const INTEREST_TAX = 0.154

/** 1억 5,000만원처럼 쓴다. 만원 미만은 원으로 */
export function formatWon(won: number): string {
  if (!Number.isFinite(won)) return "0원"
  const sign = won < 0 ? "-" : ""
  const abs = Math.abs(won)
  if (abs < 10_000) return `${Math.round(abs) ? sign : ""}${Math.round(abs).toLocaleString("ko-KR")}원`
  const man = Math.round(abs / 10_000)
  const eok = Math.floor(man / 10_000)
  const rest = man % 10_000
  return `${sign}${[eok && `${eok.toLocaleString("ko-KR")}억`, rest && `${rest.toLocaleString("ko-KR")}만`].filter(Boolean).join(" ")}원`
}

export const monthlyRate = (annual: number) => Math.pow(1 + annual / 100, 1 / 12) - 1
export const grow = (won: number, annual: number, years: number) => won * Math.pow(1 + annual / 100, years)

/** 매월 초 같은 금액을 넣었을 때 months 뒤 금액 */
export function savingFutureValue(monthly: number, annual: number, months: number): number {
  if (months <= 0) return 0
  const r = monthlyRate(annual)
  return Math.abs(r) < 1e-9 ? monthly * months : monthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r)
}

/** 목돈을 months 동안 나눠 받을 때 매월 금액(월말 수령) */
export function annuityPayment(lump: number, annual: number, months: number): number {
  if (months <= 0 || lump <= 0) return 0
  const r = monthlyRate(annual)
  return Math.abs(r) < 1e-9 ? lump / months : (lump * r) / (1 - Math.pow(1 + r, -months))
}

// ── 노후 자금 ─────────────────────────────────────────────
export const NPS = { year: 2026, aValue: 3_193_511, factor: 1.29, minIncome: 410_000, maxIncome: 6_590_000 }

/** 국민연금 월액 = 1.29 × (A값 + 내 평균소득) × 가입연수/20 ÷ 12. 10년 미만은 연금이 없다(일시금) */
export function nationalPension(years: number, avgIncome: number): number {
  if (years < 10) return 0
  const b = Math.min(Math.max(avgIncome, NPS.minIncome), NPS.maxIncome)
  return (NPS.factor * (NPS.aValue + b) * (Math.min(years, 40) / 20)) / 12
}

/** 국민연금을 받기 시작하는 나이(출생연도 기준) */
export function nationalPensionStartAge(age: number): number {
  const birth = NPS.year - age
  return birth >= 1969 ? 65 : birth >= 1965 ? 64 : birth >= 1961 ? 63 : birth >= 1957 ? 62 : birth >= 1953 ? 61 : 60
}

export type RetirementInput = {
  age: number; retireAge: number; lifeAge: number; monthlyExpense: number
  nationalJoinYears: number; nationalAvgIncome: number
  pensionType: "db" | "dc" | "irp"
  salary: number; workYears: number
  dcAnnualSalary: number; dcYears: number; dcRate: number
  irpMonthly: number; irpYears: number; irpRate: number
  monthlyPrivatePension: number; monthlyAssetIncome: number
  savingRate: number; inflation: number
}

export function calcRetirement(s: RetirementInput) {
  const months = Math.max(s.lifeAge - s.retireAge, 0) * 12
  const national = nationalPension(s.nationalJoinYears, s.nationalAvgIncome)
  const nationalStart = nationalPensionStartAge(s.age)
  const nationalMonths = Math.max(s.lifeAge - Math.max(s.retireAge, nationalStart), 0) * 12
  // DC: 회사가 해마다 연봉의 1/12을 넣는다
  const lump = s.pensionType === "db" ? s.salary * s.workYears
    : s.pensionType === "dc" ? savingFutureValue(s.dcAnnualSalary / 144, s.dcRate, s.dcYears * 12)
    : savingFutureValue(s.irpMonthly, s.irpRate, s.irpYears * 12)
  const severance = months ? lump / months : 0
  const own = s.monthlyPrivatePension + s.monthlyAssetIncome
  const totalNeeded = s.monthlyExpense * months
  const totalPension = national * nationalMonths + severance * months
  const totalOwn = own * months
  const balance = totalPension + totalOwn - totalNeeded // +면 여유, -면 부족
  const yearsToRetire = Math.max(s.retireAge - s.age, 0)
  const saveMonths = yearsToRetire * 12
  return {
    months, national, nationalStart, lump, severance, own, totalNeeded, totalPension, totalOwn, balance, yearsToRetire,
    monthlyIncome: national + severance + own,
    monthlyBalance: national + severance + own - s.monthlyExpense,
    /** 은퇴 때 부족분을 채우려면 지금부터 넣을 월 금액. 은퇴까지 남은 기간이 없으면 null */
    monthlySaving: balance >= 0 ? 0 : saveMonths ? -balance / savingFutureValue(1, s.savingRate, saveMonths) : null,
    futureExpense: grow(s.monthlyExpense, s.inflation, yearsToRetire),
  }
}

// ── 보험 vs 은행 ──────────────────────────────────────────
export type InterestType = "simple" | "compound"

/** 은행 적금 세후. simple은 적금에서 쓰는 단리(먼저 넣은 돈일수록 이자가 길게 붙음), 납입이 끝나면 세후 이율로 굴린다 */
export function bankAfterTax(monthly: number, payYears: number, rate: number, type: InterestType, year: number): number {
  const n = Math.min(year, payYears) * 12
  const principal = monthly * n
  const interest = type === "simple" ? monthly * (rate / 100 / 12) * (n * (n + 1)) / 2 : savingFutureValue(monthly, rate, n) - principal
  return grow(principal + interest * (1 - INTEREST_TAX), rate * (1 - INTEREST_TAX), Math.max(year - payYears, 0))
}

/** 보험 환급률을 연이율로 바꾼다(매월 납입, holdYears에 환급) */
export function equivalentAnnualRate(refundPercent: number, payYears: number, holdYears: number): number {
  const target = payYears * 12 * (refundPercent / 100)
  let lo = -50, hi = 100
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (grow(savingFutureValue(1, mid, payYears * 12), mid, holdYears - payYears) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export const realRate = (rate: number, inflation: number) => ((1 + rate / 100) / (1 + inflation / 100) - 1) * 100

// ── 복리 ─────────────────────────────────────────────────
export function calcCompound(p: { mode: "single" | "monthly"; currentAge: number; startAge: number; principal: number; monthly: number; saveYears: number; rate: number }) {
  const total = Math.max(p.startAge - p.currentAge, 0)
  const saveYears = p.mode === "single" ? 0 : Math.min(p.saveYears, total) // 개시 나이를 넘겨 저축할 수 없다
  const holdYears = total - saveYears
  const n = saveYears * 12
  const paid = p.mode === "single" ? p.principal : p.monthly * n
  const saved = p.mode === "single" ? p.principal : savingFutureValue(p.monthly, p.rate, n)
  const avgYears = p.mode === "single" ? total : total - (n - 1) / 24 // 납입금이 평균적으로 굴러간 기간
  return { total, saveYears, holdYears, paid, saved, final: grow(saved, p.rate, holdYears), simple: paid * (1 + (p.rate / 100) * (paid ? avgYears : 0)) }
}
export const doublingYears = (rate: number) => rate > 0 ? Math.log(2) / Math.log(1 + rate / 100) : null

// ── 코스트 애버리지 ────────────────────────────────────────
export type PricePath = "wave" | "up" | "down"
const WAVE = [1000, 1200, 800, 600, 900, 1100, 950, 720, 860, 1040, 1180, 980]
export function pricePath(path: PricePath, months: number): number[] {
  return Array.from({ length: months }, (_, i) =>
    path === "up" ? Math.round(1000 * Math.pow(1.03, i))
    : path === "down" ? Math.round(1000 * Math.pow(0.97, i))
    : Math.round(WAVE[i % 12] * (1 + Math.floor(i / 12) * 0.045)))
}
/** 같은 총액을 한 번에 넣을 때와 매월 나눠 넣을 때 */
export function calcAverage(monthly: number, prices: number[]) {
  const principal = monthly * prices.length
  const end = prices[prices.length - 1]
  const qty = prices.reduce((sum, price) => sum + monthly / price, 0)
  const lumpQty = principal / prices[0]
  return { principal, end, qty, lumpQty, averageCost: principal / qty, monthlyValue: qty * end, lumpValue: lumpQty * end }
}

// ── 노란우산 ─────────────────────────────────────────────
const TAX_BRACKETS: [limit: number, rate: number, deduction: number][] = [
  [14_000_000, 6, 0], [50_000_000, 15, 1_260_000], [88_000_000, 24, 5_760_000], [150_000_000, 35, 15_440_000],
  [300_000_000, 38, 19_940_000], [500_000_000, 40, 25_940_000], [1_000_000_000, 42, 35_940_000], [Infinity, 45, 65_940_000],
]
const bracket = (taxable: number) => TAX_BRACKETS.find(([limit]) => taxable <= limit)!
export const incomeTaxRate = (taxable: number) => bracket(taxable)[1]
export function incomeTax(taxable: number): number {
  if (taxable <= 0) return 0
  const [, rate, deduction] = bracket(taxable)
  return taxable * rate / 100 - deduction
}
/** 조세특례제한법 제86조의3, 2025년 납입분부터 */
export const noranLimit = (business: number) => business <= 40_000_000 ? 6_000_000 : business <= 60_000_000 ? 5_000_000 : business <= 100_000_000 ? 4_000_000 : 2_000_000

/** yearly를 비우면 한도까지 넣는다고 본다 */
export function calcNoran(business: number, taxable: number, yearly?: number) {
  const limit = noranLimit(business)
  const deducted = Math.min(yearly ?? limit, limit, Math.max(business, 0)) // 사업소득보다 많이 공제할 수 없다
  const income = incomeTax(taxable) - incomeTax(taxable - deducted)
  return { limit, deducted, over: Math.max((yearly ?? 0) - limit, 0), monthly: Math.floor(limit / 12 / 10_000) * 10_000, income, local: income * 0.1, total: income * 1.1 }
}

// ── 연금 ─────────────────────────────────────────────────
const LIFE_RATES: Record<"male" | "female", [age: number, rate: number][]> = {
  male: [[55, 3.6], [60, 4.2], [65, 6.0], [70, 7.8], [75, 10.0], [80, 13.0]],
  female: [[55, 3.1], [60, 3.8], [65, 5.4], [70, 7.2], [75, 9.3], [80, 12.0]],
}
/** 종신형 지급률. 표에 없는 나이는 앞뒤 값 사이를 고르게 나눈다 */
export function lifeAnnuityRate(gender: "male" | "female", age: number): number {
  const table = LIFE_RATES[gender]
  const next = table.findIndex(([a]) => a >= age)
  if (next === 0) return table[0][1]
  if (next < 0) return table[table.length - 1][1]
  const [a0, r0] = table[next - 1], [a1, r1] = table[next]
  return r0 + (r1 - r0) * (age - a0) / (a1 - a0)
}

export type PayType = "5y" | "10y" | "15y" | "20y" | "lifetime" | "inherit"
export type PensionInput = {
  age: number; monthly: number; payYears: number; wantedStartAge: number
  growth: number; fee: number; payoutRate: number; lifeRate: number
  /** 연금 개시 때 최저 보증(납입액의 %). 변액만 쓴다 */
  guarantee: number
  untilAge: number; payType: PayType
}
export function calcPension(p: PensionInput) {
  const paidUpAge = p.age + p.payYears
  const startAge = Math.max(paidUpAge, p.wantedStartAge)
  const deferYears = startAge - paidUpAge
  const totalPaid = p.monthly * p.payYears * 12
  const net = p.monthly * (1 - p.fee / 100)
  const accumulated = grow(savingFutureValue(net, p.growth, p.payYears * 12), p.growth, deferYears)
  const minimum = totalPaid * p.guarantee / 100
  const reserve = Math.max(accumulated, minimum)
  const months = p.payType === "lifetime" || p.payType === "inherit" ? Math.max(p.untilAge - startAge, 10) * 12 : parseInt(p.payType) * 12
  const pay = (type: PayType) =>
    type === "lifetime" ? reserve * p.lifeRate / 100 / 12
    : type === "inherit" ? reserve * monthlyRate(p.payoutRate)
    : annuityPayment(reserve, p.payoutRate, parseInt(type) * 12)
  const monthlyPension = pay(p.payType)
  const endAge = startAge + months / 12
  /** 나이별 적립금. 종신형은 회사가 끝까지 주는 구조라 고르게 줄어드는 모습으로만 그린다 */
  const reserveAt = (age: number) => {
    const years = age - p.age
    if (years <= p.payYears) return savingFutureValue(net, p.growth, years * 12)
    if (age < startAge) return grow(savingFutureValue(net, p.growth, p.payYears * 12), p.growth, years - p.payYears)
    if (p.payType === "inherit") return reserve
    if (p.payType === "lifetime") return reserve * Math.max(1 - (age - startAge) / (endAge - startAge), 0)
    const m = (age - startAge) * 12, r = monthlyRate(p.payoutRate)
    return Math.max(Math.abs(r) < 1e-9 ? reserve - monthlyPension * m : reserve * Math.pow(1 + r, m) - monthlyPension * ((Math.pow(1 + r, m) - 1) / r), 0)
  }
  return { paidUpAge, startAge, deferYears, totalPaid, accumulated, reserve, guaranteed: minimum > accumulated, months, endAge, monthlyPension, totalReceived: monthlyPension * months, pay, reserveAt }
}

/** 연금저축(세제적격)만 해당. 변액·공시이율·달러 연금보험에는 쓰지 않는다 */
export function pensionSavingTax(p: { yearlyPaid: number; salary: number; yearlyPension: number; startAge: number; lifetime: boolean }) {
  const creditRate = p.salary <= 55_000_000 ? 0.165 : 0.132
  const over = p.yearlyPension > 15_000_000 // 넘으면 16.5% 분리과세나 종합과세 중 고른다
  const rate = over ? 0.165 : p.lifetime || p.startAge >= 80 ? 0.033 : p.startAge >= 70 ? 0.044 : 0.055
  return { creditRate, credit: Math.min(p.yearlyPaid, 6_000_000) * creditRate, over, rate, tax: p.yearlyPension * rate }
}

// ── 장기요양 (2026년 고시) ─────────────────────────────────
export type CareGrade = "1" | "2" | "3" | "4" | "5" | "cognitive"
export type CareService = "daycare" | "visitCare" | "bathCar" | "bathHome" | "bathNoCar" | "nursingHome" | "groupHome"
export type CareBurden = "general" | "reduce40" | "reduce60" | "exempt"
export type DaycareTime = "3to6" | "6to8" | "8to10" | "10to13" | "13plus"
export type VisitCareTime = "30" | "60" | "90" | "120" | "150" | "180" | "210" | "240"

export const CARE_LIMITS: Record<CareGrade, number> = { "1": 2512900, "2": 2331200, "3": 1528200, "4": 1409700, "5": 1208900, cognitive: 676320 }
/** 2026.10.30 장기요양위원회 의결. 2027년 하루 수가까지 확인되면 위 표들과 함께 바꾼다 */
export const CARE_LIMITS_2027: Record<CareGrade, number> = { "1": 2891400, "2": 2682300, "3": 1586300, "4": 1462000, "5": 1254900, cognitive: 700200 }
export const DAYCARE_RATES: Record<DaycareTime, Record<CareGrade, number>> = {
  "3to6": { "1": 41820, "2": 38720, "3": 35740, "4": 34120, "5": 32490, cognitive: 32490 },
  "6to8": { "1": 56060, "2": 51930, "3": 47940, "4": 46300, "5": 44650, cognitive: 44650 },
  "8to10": { "1": 69730, "2": 64590, "3": 59640, "4": 58010, "5": 56360, cognitive: 56360 },
  "10to13": { "1": 76820, "2": 71160, "3": 65750, "4": 64090, "5": 62460, cognitive: 56360 },
  "13plus": { "1": 82370, "2": 76310, "3": 70500, "4": 68860, "5": 67240, cognitive: 56360 },
}
export const VISIT_CARE_RATES: Record<VisitCareTime, number> = { "30": 17450, "60": 25320, "90": 34120, "120": 43430, "150": 50640, "180": 57020, "210": 63530, "240": 70080 }
const BATH_RATES = { bathCar: 88990, bathHome: 80230, bathNoCar: 50100 }
export const FACILITY_RATES = {
  nursingHome: { "1": 93070, "2": 86340, "3": 81540 },
  groupHome: { "1": 74590, "2": 69210, "3": 63800 },
}
export const BURDEN_RATES: Record<CareBurden, { home: number; facility: number }> = {
  general: { home: 15, facility: 20 }, reduce40: { home: 9, facility: 12 }, reduce60: { home: 6, facility: 8 }, exempt: { home: 0, facility: 0 },
}

export type CareInput = {
  grade: CareGrade; service: CareService; daycareTime: DaycareTime; visitTime: VisitCareTime; burden: CareBurden
  weeklyCount: number; weeks: number; facilityDays: number
  nonCoveredPerDay: number; welfareToolMonthly: number; miscMonthly: number; monthlyBenefit: number
}
export function calcCare(p: CareInput) {
  const facility = p.service === "nursingHome" || p.service === "groupHome"
  const days = facility ? p.facilityDays : p.weeklyCount * p.weeks
  const burdenRate = BURDEN_RATES[p.burden][facility ? "facility" : "home"]
  const unitCost = p.service === "daycare" ? DAYCARE_RATES[p.daycareTime][p.grade]
    : p.service === "visitCare" ? VISIT_CARE_RATES[p.visitTime]
    : p.service === "nursingHome" || p.service === "groupHome" ? FACILITY_RATES[p.service][p.grade === "1" || p.grade === "2" ? p.grade : "3"]
    : BATH_RATES[p.service]
  // 주야간보호를 하루 8시간 이상, 월 15일 이상 쓰면 한도가 늘어난다(1·2등급 10%, 3~5등급 20%)
  const longDay = p.daycareTime === "8to10" || p.daycareTime === "10to13" || p.daycareTime === "13plus"
  const extra = p.service === "daycare" && longDay && days >= 15 && p.grade !== "cognitive" ? (p.grade === "1" || p.grade === "2" ? 10 : 20) : 0
  const limit = Math.round(CARE_LIMITS[p.grade] * (100 + extra) / 100)
  const total = unitCost * days
  const covered = facility ? total : Math.min(total, limit)
  const over = total - covered
  const selfPay = Math.round(covered * burdenRate / 100)
  const nonCovered = p.nonCoveredPerDay * days + p.welfareToolMonthly + p.miscMonthly
  const customer = selfPay + over + nonCovered
  return { facility, days, burdenRate, unitCost, extra, limit, total, over, selfPay, publicPay: covered - selfPay, nonCovered, customer, remaining: Math.max(customer - p.monthlyBenefit, 0) }
}
