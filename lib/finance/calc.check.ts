// 실행: npx tsx lib/finance/calc.check.ts
import assert from "node:assert/strict"
import * as c from "./calc"

const near = (a: number, b: number, tolerance = 1) => assert(Math.abs(a - b) <= tolerance, `${a} ≠ ${b}`)

// 금액 표시
assert.equal(c.formatWon(150_000_000), "1억 5,000만원")
assert.equal(c.formatWon(199_999_999), "2억원")
assert.equal(c.formatWon(-3_004_000), "-300만원")
assert.equal(c.formatWon(9_500), "9,500원")

// 공식을 쓰지 않고 한 달씩 직접 굴린 값과 비교
const loop = (monthly: number, rate: number, months: number) => {
  let sum = 0
  for (let i = 0; i < months; i++) sum = (sum + monthly) * Math.pow(1 + rate / 100, 1 / 12)
  return sum
}
near(c.savingFutureValue(500_000, 5, 120), loop(500_000, 5, 120))
near(c.savingFutureValue(500_000, -1, 120), loop(500_000, -1, 120))
assert.equal(c.savingFutureValue(500_000, 0, 120), 60_000_000)
let left = 100_000_000
const pay = c.annuityPayment(left, 2.42, 240)
for (let i = 0; i < 240; i++) left = left * Math.pow(1.0242, 1 / 12) - pay
near(left, 0)

// 국민연금: 40년 가입·평균소득이면 소득대체율 43%
near(c.nationalPension(40, c.NPS.aValue), c.NPS.aValue * 0.43)
assert.equal(c.nationalPension(9, 3_000_000), 0)
assert.deepEqual([58, 57].map(c.nationalPensionStartAge), [64, 65])

const base: c.RetirementInput = {
  age: 40, retireAge: 65, lifeAge: 90, monthlyExpense: 2_000_000, nationalJoinYears: 20, nationalAvgIncome: 3_500_000, pensionType: "db",
  salary: 4_000_000, workYears: 20, dcAnnualSalary: 48_000_000, dcYears: 20, dcRate: 0, irpMonthly: 300_000, irpYears: 20, irpRate: 0,
  monthlyPrivatePension: 0, monthlyAssetIncome: 0, savingRate: 0, inflation: 3,
}
const r = c.calcRetirement(base)
near(r.balance, r.monthlyBalance * 300)
near(r.monthlySaving! * 300, -r.balance)
near(c.calcRetirement({ ...base, pensionType: "dc" }).lump, 80_000_000)
// 60세 은퇴면 국민연금이 없는 5년치가 부족액에 들어가야 한다
const early = c.calcRetirement({ ...base, retireAge: 60 })
near(early.balance, early.monthlyBalance * 360 - early.national * 60)
assert.equal(c.calcRetirement({ ...base, age: 70 }).monthlySaving, null)

// 은행 단리 적금: 50만원 12개월 3.5% → 세전 이자 113,750원
near(c.bankAfterTax(500_000, 1, 3.5, "simple", 1), 6_000_000 + 113_750 * 0.846)
near(c.grow(c.savingFutureValue(1, c.equivalentAnnualRate(124, 5, 10), 60), c.equivalentAnnualRate(124, 5, 10), 5), 74.4, 0.001)
near(c.equivalentAnnualRate(100, 5, 10), 0, 0.0001)

// 복리
const m = c.calcCompound({ mode: "monthly", currentAge: 40, startAge: 65, principal: 0, monthly: 500_000, saveYears: 10, rate: 5 })
near(m.final, loop(500_000, 5, 120) * Math.pow(1.05, 15), 10)
let simple = 0
for (let i = 0; i < 120; i++) simple += 500_000 * (1 + 0.05 * (300 - i) / 12)
near(m.simple, simple)
assert.equal(c.calcCompound({ mode: "monthly", currentAge: 60, startAge: 65, principal: 0, monthly: 1, saveYears: 10, rate: 5 }).paid, 60)

// 코스트 애버리지: 오르기만 하면 일시납이, 출렁이면 적립식이 유리
const up = c.calcAverage(1, c.pricePath("up", 6)), wave = c.calcAverage(1, c.pricePath("wave", 6))
assert(up.lumpValue > up.monthlyValue && wave.monthlyValue > wave.lumpValue)

// 소득세 구간 경계에서 끊기지 않는지, 노란우산 권장액이 한도를 넘지 않는지
for (const limit of [14e6, 50e6, 88e6, 150e6, 300e6, 500e6, 1e9]) near(c.incomeTax(limit), c.incomeTax(limit + 1), 1)
for (const income of [3e7, 5e7, 8e7, 2e8]) { const n = c.calcNoran(income, income); assert(n.monthly * 12 <= n.limit) }
near(c.calcNoran(50e6, 50e6).total, 5_000_000 * 0.15 * 1.1)
assert.equal(c.calcNoran(80e6, 80e6, 6_000_000).over, 2_000_000)

// 연금
assert.equal(c.lifeAnnuityRate("male", 65), 6)
near(c.lifeAnnuityRate("male", 67), 6.72, 1e-9)
const pension: c.PensionInput = { age: 40, monthly: 500_000, payYears: 20, wantedStartAge: 65, growth: 4, fee: 8, payoutRate: 2.42, lifeRate: 6, guarantee: 100, untilAge: 85, payType: "20y" }
const p = c.calcPension(pension)
near(p.accumulated, loop(460_000, 4, 240) * Math.pow(1.04, 5), 10)
near(p.reserveAt(65), p.reserve); near(p.reserveAt(85), 0)
assert(c.calcPension({ ...pension, growth: -1 }).guaranteed)
// 손실이면 거치 기간에도 줄어야 한다
assert(c.calcPension({ ...pension, growth: -1, guarantee: 0 }).reserve < c.calcPension({ ...pension, growth: -1, guarantee: 0, wantedStartAge: 60 }).reserve)
assert.equal(c.pensionSavingTax({ yearlyPaid: 7e6, salary: 5e7, yearlyPension: 12e6, startAge: 65, lifetime: false }).credit, 990_000)

// 장기요양
const care: c.CareInput = { grade: "3", service: "daycare", daycareTime: "8to10", visitTime: "180", burden: "general", weeklyCount: 7, weeks: 4, facilityDays: 30, nonCoveredPerDay: 0, welfareToolMonthly: 0, miscMonthly: 0, monthlyBenefit: 0 }
assert.equal(c.calcCare(care).limit, 1_833_840)
assert.equal(c.calcCare(care).over, 0)
const visit = c.calcCare({ ...care, service: "visitCare" })
assert.equal(visit.customer, Math.round(1_528_200 * 0.15) + 57_020 * 28 - 1_528_200)
assert.equal(c.calcCare({ ...care, service: "nursingHome", grade: "1" }).selfPay, 558_420)

console.log("금융계산기 계산식 점검 통과")
