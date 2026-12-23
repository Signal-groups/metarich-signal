// 실행: node lib/insurance/underwriting.check.mjs  (추천 순서가 깨지면 오류가 난다)
import assert from "node:assert/strict"
import { rankCompanies } from "./underwriting.ts"

const co = (id) => ({ id, name: id, type: "손해" })
const r = rankCompanies([co("자료없음"), co("불가"), co("조건부"), co("가능")], ["A", "B"], {
  A: { 불가: { status: "ng", score: 0 }, 조건부: { status: "conditional", score: 3 }, 가능: { status: "ok", score: 5 } },
  B: { 조건부: { status: "ok", score: 5 }, 가능: { status: "ok", score: 4 } },
})
assert.deepEqual(r.map((x) => [x.company.id, x.grade]), [["가능", "ok"], ["조건부", "conditional"], ["불가", "ng"], ["자료없음", "none"]])
assert.equal(rankCompanies([co("가능")], ["없는질환"], {})[0].grade, "none")
console.log("추천 순서 확인 완료")
