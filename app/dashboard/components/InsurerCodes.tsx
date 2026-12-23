"use client"

import { useEffect, useState } from "react"
import { ChevronDown, GripVertical } from "lucide-react"

type Code = { id: string; company: string; code: string; pw: string }
type Tab = "life" | "non"

const toRows = (prefix: string, names: string[]): Code[] =>
  names.map((company, i) => ({ id: `${prefix}${String(i + 1).padStart(2, "0")}`, company, code: "", pw: "" }))

// 공시실 등록 보험사 (2025). 순서가 저장된 id와 연결되므로 새 회사는 맨 뒤에 추가한다.
const DEFAULTS: Record<Tab, Code[]> = {
  life: toRows("l", ["삼성생명", "한화생명", "교보생명", "신한라이프", "NH농협생명", "흥국생명", "동양생명", "ABL생명", "DB생명보험", "AIA생명", "메트라이프생명", "처브라이프생명", "미래에셋생명", "라이나생명", "KDB생명", "카디프생명", "하나생명", "푸본현대생명", "교보라이프플래닛", "iM라이프"]),
  non: toRows("n", ["삼성화재", "현대해상", "KB손보", "DB손보", "메리츠화재", "한화손보", "롯데손보", "MG손보", "흥국화재", "NH농협손보", "하나손보", "캐롯손보", "AIG손보", "AXA손보", "처브손보", "더케이손보"]),
}

function load(tab: Tab, uid: string): Code[] {
  if (typeof window === "undefined") return DEFAULTS[tab]
  try { return JSON.parse(localStorage.getItem(`insu-${tab}-${uid}`) || "null") || DEFAULTS[tab] } catch { return DEFAULTS[tab] }
}

export default function InsurerCodes({ uid }: { uid: string }) {
  const [rows, setRows] = useState(() => ({ life: load("life", uid), non: load("non", uid) }))
  const [tab, setTab] = useState<Tab>("life")
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [copied, setCopied] = useState("")
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)

  // PC에서는 펼치고 휴대폰에서는 접어 둔다.
  useEffect(() => {
    const q = window.matchMedia("(min-width: 768px)")
    const sync = () => setOpen(q.matches)
    sync()
    q.addEventListener("change", sync)
    return () => q.removeEventListener("change", sync)
  }, [])

  const save = (next: Code[]) => {
    setRows(prev => ({ ...prev, [tab]: next }))
    localStorage.setItem(`insu-${tab}-${uid}`, JSON.stringify(next))
  }
  const update = (id: string, field: "code" | "pw", value: string) =>
    save(rows[tab].map(r => (r.id === id ? { ...r, [field]: value } : r)))
  const drop = (to: number) => {
    if (drag !== null && drag !== to) {
      const next = [...rows[tab]]
      next.splice(to, 0, next.splice(drag, 1)[0])
      save(next)
    }
    setDrag(null); setOver(null)
  }
  const copy = (text: string, cell: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(cell)
      setTimeout(() => setCopied(""), 1500)
    }).catch(() => {})
  }
  const mask = (pw: string) => (showPw ? pw : "•".repeat(Math.min(pw.length, 8)))

  return (
    <section className="im-card">
      <div className="im-card-head" style={open ? undefined : { marginBottom: 0 }}>
        <h2>보험사 코드·비밀번호</h2>
        <button className="im-link inline-flex items-center gap-1" aria-expanded={open} onClick={() => setOpen(p => !p)}>
          {open ? "접기" : "펼치기"}
          <ChevronDown size={16} style={{ transform: open ? "rotate(180deg)" : undefined }} aria-hidden />
        </button>
      </div>

      {open && (
        <>
          <div className="im-codes-bar">
            <div className="im-seg">
              {(["life", "non"] as const).map(t => (
                <button key={t} className={tab === t ? "on" : ""} aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t === "life" ? "생명보험" : "손해보험"}
                </button>
              ))}
            </div>
            <button className="im-btn" onClick={() => setShowPw(p => !p)}>{showPw ? "비밀번호 숨기기" : "비밀번호 보기"}</button>
            <button className={`im-btn ${edit ? "primary" : ""}`} onClick={() => setEdit(p => !p)}>{edit ? "완료" : "수정"}</button>
          </div>
          <div className={`im-code-row head ${edit ? "edit" : ""}`}>
            <span>보험사</span><span>코드</span><span>비밀번호</span>
          </div>
          <div className="im-code-list">
            {rows[tab].map((r, i) => (
              <div
                key={r.id}
                className={`im-code-row ${edit ? "edit" : ""} ${over === i && drag !== null && drag !== i ? "over" : ""}`}
                draggable={edit}
                onDragStart={() => { setDrag(i); setOver(i) }}
                onDragOver={e => { e.preventDefault(); setOver(i) }}
                onDrop={() => drop(i)}
                onDragEnd={() => { setDrag(null); setOver(null) }}
              >
                <span className="truncate">{r.company}</span>
                {edit ? (
                  <>
                    <input className="im-input" aria-label={`${r.company} 코드`} value={r.code} maxLength={15} autoComplete="off" onChange={e => update(r.id, "code", e.target.value)} />
                    <input className="im-input" aria-label={`${r.company} 비밀번호`} value={r.pw} maxLength={20} autoComplete="new-password" type={showPw ? "text" : "password"} onChange={e => update(r.id, "pw", e.target.value)} />
                    <GripVertical size={16} color="var(--im-sub)" aria-hidden />
                  </>
                ) : (
                  <>
                    <button disabled={!r.code} title="누르면 복사" onClick={() => copy(r.code, `${r.id}c`)}>{copied === `${r.id}c` ? "복사됨" : r.code || "–"}</button>
                    <button disabled={!r.pw} title="누르면 복사" onClick={() => copy(r.pw, `${r.id}p`)}>{copied === `${r.id}p` ? "복사됨" : r.pw ? mask(r.pw) : "–"}</button>
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="im-hint" style={{ marginTop: 10 }}>누르면 복사됩니다. 이 기기에만 저장됩니다.</p>
        </>
      )}
    </section>
  )
}
