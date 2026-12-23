export type Status = "ok" | "conditional" | "ng" | "none"
export type Grade = Status
export type Company = { id: string; name: string; type: "손해" | "생명"; note?: string }
export type Conditions = Record<string, Record<string, { status: "ok" | "conditional" | "ng"; note?: string; score: number }>>

/**
 * 고른 질환에 대해 회사별 인수 결과를 묶고 순서를 정한다.
 * 기준이 등록되지 않은 질환이 하나라도 있으면 "자료 없음"이다. 예전에는 이 경우를
 * 조건부(2점)로 계산해서 자료가 없는 회사가 실제 확인된 회사와 같은 순위로 추천됐다.
 * 단, 이미 불가로 등록된 질환이 있으면 나머지와 상관없이 "불가"다.
 */
export function rankCompanies(companies: Company[], codes: string[], conditions: Conditions) {
  const order: Grade[] = ["ok", "conditional", "ng", "none"]
  return companies.map((company) => {
    const details = codes.map((code) => {
      const c = conditions[code]?.[company.id]
      return { code, status: (c?.status ?? "none") as Status, note: c?.note, score: c?.score ?? 0 }
    })
    const has = (s: Status) => details.some((d) => d.status === s)
    const grade: Grade = has("ng") ? "ng" : has("none") ? "none" : has("conditional") ? "conditional" : "ok"
    return { company, details, grade, score: details.reduce((sum, d) => sum + d.score, 0) }
  }).sort((a, b) => order.indexOf(a.grade) - order.indexOf(b.grade) || b.score - a.score)
}
