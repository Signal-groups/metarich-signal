'use client'

import { DB_SOURCES, dbSource, isDbCustomer, withKind } from '@/lib/customerKind'

/** 고객 상태. DB에 저장되는 값(key)은 바꾸지 않는다. */
export const STATUSES: { key: string; label: string; tone: string }[] = [
  { key: 'new', label: '신규', tone: '' },
  { key: 'analysis', label: '분석', tone: '' },
  { key: 'consulting', label: '상담', tone: 'warn' },
  { key: 'proposal', label: '제안', tone: 'warn' },
  { key: 'contracted', label: '계약', tone: 'ok' },
  { key: 'managing', label: '관리', tone: 'ok' },
  { key: 'hold', label: '보류', tone: 'no' },
]

export function StatusBadge({ status }: { status?: string }) {
  const found = STATUSES.find((item) => item.key === status)
  return <span className={`im-badge ${found?.tone ?? ''}`}>{found?.label ?? (status || '-')}</span>
}

/** DB 고객에게만 붙는다. 일반 고객은 표시하지 않아 목록이 복잡해지지 않는다. */
export function KindBadge({ tags }: { tags?: string[] | null }) {
  if (!isDbCustomer(tags)) return null
  const source = dbSource(tags)
  return <span className="im-badge db">DB{source && ` · ${source}`}</span>
}

/** 일반/DB 선택. DB면 유입 경로 칸이 열린다. */
export function KindField({ tags, onChange }: { tags?: string[] | null; onChange: (tags: string[]) => void }) {
  const isDb = isDbCustomer(tags)
  return (
    <div>
      <span className="im-label">고객 구분</span>
      <div className="im-seg" role="group" aria-label="고객 구분">
        <button type="button" className={isDb ? '' : 'on'} aria-pressed={!isDb} onClick={() => onChange(withKind(tags, false))}>일반 고객</button>
        <button type="button" className={isDb ? 'on' : ''} aria-pressed={isDb} onClick={() => onChange(withKind(tags, true, dbSource(tags)))}>DB 고객</button>
      </div>
      {isDb && (
        <label className="im-field-gap">
          <span className="im-label">유입 경로 <small>(선택)</small></span>
          <input className="im-input" list="db-sources" maxLength={20} placeholder="예: 당근, 인스타그램" defaultValue={dbSource(tags)}
            onChange={(event) => onChange(withKind(tags, true, event.target.value))} />
          <datalist id="db-sources">{DB_SOURCES.map((source) => <option key={source} value={source} />)}</datalist>
        </label>
      )}
    </div>
  )
}

export function formatAge(birthDate?: string | null) {
  const birth = birthDate ? new Date(birthDate) : null
  if (!birth || Number.isNaN(birth.getTime())) return '-'
  const today = new Date()
  const passed = today >= new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
  return `${today.getFullYear() - birth.getFullYear() - (passed ? 0 : 1)}세`
}

export function formatWon(value?: number | null) {
  const v = Number(value) || 0
  if (v === 0) return '-'
  if (v >= 100_000_000) return `${(v / 100_000_000).toFixed(1)}억원`
  if (v >= 10_000) return `${Math.round(v / 10_000).toLocaleString()}만원`
  return `${v.toLocaleString()}원`
}
