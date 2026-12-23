"use client"

import { useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { formatWon } from "@/lib/finance/calc"

/** 모든 계산기의 공통 틀: ① 입력 → ② 가정 → ③ 결과 */
export function CalcLayout({ input, assume, summary, children }: {
  input: React.ReactNode
  assume: React.ReactNode
  /** 휴대폰에서 가정 칸을 접었을 때 보이는 한 줄 */
  summary: string
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)
  return (
    <div className="im-split wide">
      <form
        className="im-stack"
        onSubmit={(e) => {
          e.preventDefault()
          ;(document.activeElement as HTMLElement | null)?.blur()
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        }}
      >
        <section className="im-card">
          <h2 className="im-step"><i>1</i>입력</h2>
          <div className="im-fields">{input}</div>
        </section>
        <section className={`im-card im-fold${open ? " open" : ""}`}>
          <button type="button" className="im-fold-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span><b className="im-step"><i>2</i>가정</b><small>{summary}</small></span>
            <ChevronDown size={20} className="chev" />
          </button>
          <div className="im-fold-body">{assume}</div>
        </section>
        <button type="submit" className="im-btn primary im-jump">결과 보기</button>
      </form>
      <div className="im-stack im-result" ref={resultRef}>
        <h2 className="im-step"><i>3</i>결과</h2>
        {children}
      </div>
    </div>
  )
}

/** 숫자 칸. 쓰는 동안은 지우거나 소수점을 찍을 수 있고, 계산에는 항상 min~max 안의 값만 넘긴다 */
export function Num({ label, value, onChange, unit, min = 0, max = 1e9, step = 1 }: {
  label: string; value: number; onChange: (v: number) => void; unit: string; min?: number; max?: number; step?: number
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="im-amount">
      <span title={label}>{label}</span>
      <input
        className="im-input"
        type="number"
        inputMode={min < 0 ? "text" : step < 1 ? "decimal" : "numeric"}
        enterKeyHint="done"
        step="any"
        value={draft ?? String(value)}
        onChange={(e) => {
          setDraft(e.target.value)
          const n = Number(e.target.value) || 0
          onChange(Math.min(max, Math.max(min, step < 1 ? n : Math.round(n))))
        }}
        onFocus={(e) => e.target.select()}
        onBlur={() => setDraft(null)}
      />
      <i>{unit}</i>
    </label>
  )
}

/** 만원 단위로 받고 원으로 돌려준다 */
export function Money(p: { label: string; value: number; onChange: (won: number) => void; max?: number }) {
  return <Num label={p.label} value={Math.round(p.value / 10_000)} onChange={(v) => p.onChange(v * 10_000)} unit="만원" max={p.max ?? 10_000_000} />
}

export function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="im-label">{label}</p>
      <div className="im-types auto">
        {options.map(([id, text]) => <button key={id} type="button" className={value === id ? "on" : ""} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
      </div>
    </div>
  )
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  const id = useId()
  return (
    <div>
      <label className="im-label" htmlFor={id}>{label}</label>
      <select id={id} className="im-input" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  )
}

/** 가장 먼저 보여 줄 답 하나 */
export function Answer({ label, value, bad, children }: { label: string; value: string; bad?: boolean; children?: React.ReactNode }) {
  return (
    <section className={`im-card im-answer${bad ? " bad" : ""}`} aria-live="polite">
      <p>{label}</p>
      <strong>{value}</strong>
      {children && <div>{children}</div>}
    </section>
  )
}

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="im-card"><div className="im-card-head"><h2>{title}</h2></div>{children}</section>
}

export function Rows({ rows }: { rows: ([label: string, value: string, sub?: string] | false)[] }) {
  return (
    <dl className="im-pay">
      {rows.map((row) => row && <div key={row[0]}><dt>{row[0]}{row[2] && <small>{row[2]}</small>}</dt><dd>{row[1]}</dd></div>)}
    </dl>
  )
}

/** 금액 비교 막대. 0부터 시작하고 값은 옆에 바로 적는다 */
export function Bars({ rows, format = formatWon }: { rows: [label: string, value: number, main?: boolean][]; format?: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => r[1]), 1)
  return (
    <ul className="im-bars">
      {rows.map(([label, value, main]) => (
        <li key={label} className={main ? "main" : ""}>
          <span>{label}</span><b>{format(value)}</b>
          <span className="bar"><i style={{ width: `${Math.max(value / max, 0) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  )
}
