"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronDown, Search, X } from "lucide-react"
import LoadingScreen from "../../components/LoadingScreen"
import { rankCompanies, type Company, type Conditions, type Grade, type Status } from "../../../lib/insurance/underwriting"

// 자료는 public/underwriting/data/*.json 에서 관리한다 (수정 방법: 같은 폴더의 README.md)
type Disease = { code: string; name: string; cat: string; body?: string[]; aliases?: string[] }
type Job = { name: string; grade: number; desc: string; keywords: string[] }
type Data = { companies: Company[]; diseases: Disease[]; conditions: Conditions; jobs: Job[] }

const QUICK = ["I10", "E11", "E78", "M10", "D12", "D34", "M51", "D27", "N20", "D25", "H26", "I83", "K80", "K64", "J35"]
const PRODUCTS = ["실손보험", "종신/정기", "건강보험", "간병보험", "치매보험", "암보험"]
const GRADE_LABEL: Record<number, string> = { 1: "1급 (표준체)", 2: "2급 (표준체)", 3: "3급 (위험직)", 4: "4급 (초위험직)" }
const STATUS_LABEL: Record<Status, string> = { ok: "가능", conditional: "조건부", ng: "불가", none: "자료 없음" }
const GROUPS: { grade: Grade; title: string; desc: string; cls: string }[] = [
  { grade: "ok", title: "모두 인수 가능", desc: "고른 질환 전부 가능으로 등록된 회사", cls: "ok" },
  { grade: "conditional", title: "조건부 포함", desc: "입원일수, 부담보 등 조건이 붙는 회사", cls: "warn" },
  { grade: "ng", title: "일부 인수 불가", desc: "고른 질환 중 불가로 등록된 것이 있는 회사", cls: "no" },
  { grade: "none", title: "자료 없음", desc: "인수 기준이 등록되지 않아 회사에 직접 확인해야 하는 회사", cls: "none" },
]

export default function UnderwritingPage() {
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [products, setProducts] = useState<string[]>(["실손보험"])
  const [q, setQ] = useState("")
  const [type, setType] = useState<"전체" | "손해" | "생명">("전체")
  const [customer, setCustomer] = useState({ age: "", gender: "", job: "" })
  const [customerOpen, setCustomerOpen] = useState(false)
  const [message, setMessage] = useState("")
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const load = (name: string) => fetch(`/underwriting/data/${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json() })
    Promise.all(["companies", "diseases", "conditions", "jobs"].map(load))
      .then(([companies, diseases, conditions, jobs]) => {
        // 같은 코드가 두 번 적힌 질환은 하나로 합친다
        const unique = new Map<string, Disease>()
        for (const d of diseases as Disease[]) if (!unique.has(d.code)) unique.set(d.code, d)
        setData({ companies, diseases: [...unique.values()], conditions, jobs })
      })
      .catch(() => setFailed(true))
  }, [])

  const matches = useMemo(() => {
    const k = q.trim().toLowerCase()
    if (!data || !k) return []
    return data.diseases.filter((d) => [d.name, d.code, ...(d.body ?? []), ...(d.aliases ?? [])].some((t) => t.toLowerCase().includes(k)))
  }, [data, q])

  if (failed) return (
    <div className="im im-page">
      <div className="im-card im-empty">
        <b>자료를 불러오지 못했습니다</b>
        <p>인터넷 연결을 확인한 뒤 다시 시도하세요.</p>
        <button type="button" className="im-btn primary" onClick={() => location.reload()}>다시 불러오기</button>
      </div>
    </div>
  )
  if (!data) return <LoadingScreen message="인수 기준을 불러오고 있습니다" />

  const toggle = (code: string) => {
    if (!selected.includes(code) && selected.length >= 5) { setMessage("질환은 최대 5개까지 고를 수 있습니다."); return }
    setMessage("")
    setSelected((prev) => prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code])
  }
  const disease = (code: string) => data.diseases.find((d) => d.code === code)
  const registered = data.diseases.filter((d) => data.conditions[d.code]).length
  const ranked = rankCompanies(data.companies.filter((c) => type === "전체" || c.type === type), selected, data.conditions)
  const jobMatches = customer.job.trim() ? data.jobs.filter((j) => j.keywords.some((k) => k.includes(customer.job.trim()) || customer.job.includes(k))).slice(0, 4) : []
  const list = q.trim() ? matches : QUICK.map(disease).filter((d): d is Disease => !!d)
  const summary = [customer.age && `만 ${customer.age}세`, customer.gender, customer.job, ...products].filter(Boolean).join(" · ")

  return (
    <div className="im im-page">
      <header className="im-page-head">
        <div>
          <h1>고지 질환별 인수 확인</h1>
          <p>간편보험 {data.companies.length}개사의 인수 기준을 비교합니다. 2025년 기준이며 최종 심사는 각 회사에 확인하세요.</p>
        </div>
        <button type="button" className="im-btn" onClick={() => window.close()}>창 닫기</button>
      </header>

      <div className="im-split wide">
        <div className="im-stack">
          <section className="im-card">
            <div className="im-card-head"><h2>고지할 질환</h2><span className="im-hint">{selected.length}/5</span></div>
            <form className="im-search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur() }}>
              <div className="im-search-box">
                <Search size={18} aria-hidden />
                <input className="im-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="병명, 부위, 질병코드" aria-label="질환 검색" enterKeyHint="search" />
                {q && <button type="button" className="im-icon-btn" onClick={() => setQ("")} aria-label="검색어 지우기"><X size={18} /></button>}
              </div>
            </form>
            {selected.length > 0 && (
              <div className="im-wrap">
                {selected.map((code) => (
                  <button key={code} type="button" className="im-chip on" onClick={() => toggle(code)} aria-label={`${disease(code)?.name} 빼기`}>{disease(code)?.name}<X size={14} /></button>
                ))}
              </div>
            )}
            {message && <p className="im-warn" role="alert">{message}</p>}
            <p className="im-label">{q.trim() ? `검색 결과 ${matches.length}건` : "자주 고지되는 질환"}</p>
            <div className="im-picks">
              {list.map((d) => {
                const on = selected.includes(d.code)
                return (
                  <button key={d.code} type="button" className={on ? "on" : ""} aria-pressed={on} onClick={() => toggle(d.code)}>
                    <span className="box">{on && <Check size={14} />}</span>
                    <span><b>{d.name}</b><small>{d.code} · {d.cat}{!data.conditions[d.code] && " · 기준 미등록"}</small></span>
                  </button>
                )
              })}
            </div>
            {q.trim() && !matches.length && <p className="im-hint">검색 결과가 없습니다. 다른 단어로 검색해 보세요.</p>}
          </section>

          <section className={`im-card im-fold${customerOpen ? " open" : ""}`}>
            <button type="button" className="im-fold-head" aria-expanded={customerOpen} onClick={() => setCustomerOpen((o) => !o)}>
              <span><b>고객 정보와 희망 상품</b><small>{summary || "상담 메모용"}</small></span>
              <ChevronDown size={20} className="chev" />
            </button>
            <div className="im-fold-body">
              <p className="im-hint">상담 메모로만 쓰이며 아래 비교 결과에는 반영되지 않습니다.</p>
              <div className="im-two">
                <input className="im-input" type="number" inputMode="numeric" min={0} max={100} placeholder="만 나이" aria-label="만 나이" value={customer.age} onChange={(e) => setCustomer({ ...customer, age: e.target.value })} />
                <select className="im-input" aria-label="성별" value={customer.gender} onChange={(e) => setCustomer({ ...customer, gender: e.target.value })}>
                  <option value="">성별</option><option>남성</option><option>여성</option>
                </select>
              </div>
              <input className="im-input" placeholder="직업 (예: 배달기사, 간호사)" aria-label="직업" value={customer.job} onChange={(e) => setCustomer({ ...customer, job: e.target.value })} />
              {jobMatches.length > 0 && (
                <ul className="im-people">
                  {jobMatches.map((j) => <li key={j.name}><span><b>{j.name}</b><small>{j.desc}</small></span><span className="im-badge none">상해 {GRADE_LABEL[j.grade]}</span></li>)}
                </ul>
              )}
              <div className="im-wrap">
                {PRODUCTS.map((p) => (
                  <button key={p} type="button" className={`im-chip${products.includes(p) ? " on" : ""}`} aria-pressed={products.includes(p)} onClick={() => setProducts((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p])}>{p}</button>
                ))}
              </div>
            </div>
          </section>
          {selected.length > 0 && (
            <button type="button" className="im-btn primary im-jump" onClick={() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              비교 결과 보기 <span>질환 {selected.length}개</span>
            </button>
          )}
        </div>

        <div className="im-stack im-result" ref={resultRef}>
          {selected.length === 0 ? (
            <div className="im-card im-empty">
              <b>질환을 고르면 바로 비교합니다</b>
              <p>질환 {data.diseases.length}개 중 {registered}개에 회사별 인수 기준이 등록되어 있습니다.</p>
            </div>
          ) : (
            <>
              <div className="im-result-head">
                <h2>비교 결과</h2>
                <div className="im-seg small" role="group" aria-label="보험사 종류">
                  {(["전체", "손해", "생명"] as const).map((t) => <button key={t} type="button" className={type === t ? "on" : ""} aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}
                </div>
              </div>
              <dl className="im-card im-stats">
                {GROUPS.map((g) => <div key={g.grade}><dd>{ranked.filter((r) => r.grade === g.grade).length}</dd><dt>{g.title}</dt></div>)}
              </dl>
              {GROUPS.map((g) => {
                const rows = ranked.filter((r) => r.grade === g.grade)
                if (!rows.length) return null
                return (
                  <section key={g.grade} className="im-card">
                    <div className="im-card-head"><h2>{g.title} <span className={`im-badge ${g.cls}`}>{rows.length}개사</span></h2></div>
                    <p className="im-hint">{g.desc}</p>
                    <ul className="im-uw">
                      {rows.map((r) => (
                        <li key={r.company.id}>
                          <span className="co"><b>{r.company.name}</b><small>{r.company.type}보험{r.company.note && ` · ${r.company.note}`}</small></span>
                          {r.grade !== "none" && (
                            <ul>
                              {r.details.map((d) => (
                                <li key={d.code}><span className={`im-badge ${d.status === "ok" ? "ok" : d.status === "conditional" ? "warn" : d.status === "ng" ? "no" : "none"}`}>{STATUS_LABEL[d.status]}</span> {disease(d.code)?.name}{d.note && <small>{d.note}</small>}</li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
              <p className="im-hint">본 자료는 설계 참고용이며 최종 심사결과는 각사 확인이 필요합니다. 직업 3~4급 고위험직종은 병력 외 상해담보가 제한될 수 있습니다. NH농협손보는 예외질환 4개까지이며 5년 내 동일질환 치료 시 인수가 불가합니다.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
