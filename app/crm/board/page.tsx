'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { isDbCustomer } from '@/lib/customerKind'
import LoadingScreen from '@/app/components/LoadingScreen'
import { KindBadge, STATUSES, formatWon } from '../crmShared'

/* 업무보드에서만 쓰는 긴 이름 */
const COLUMN_LABEL: Record<string, string> = {
  new: '신규 접수', analysis: '분석 중', consulting: '상담 진행', proposal: '제안 완료',
  contracted: '계약 체결', managing: '관리 중', hold: '보류',
}

interface Customer {
  id: string
  name: string
  phone?: string
  status: string
  monthly_premium?: number
  join_date?: string
  gender?: string
  tags?: string[] | null
  memo?: string
}

export default function BoardPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<'all' | 'normal' | 'db'>('all')
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  // 휴대폰에서는 한 번에 한 단계만 보인다. 대시보드에서 넘어온 단계가 있으면 그것부터 연다.
  const [picked, setPicked] = useState(() => (typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('status') || ''))

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        const { data, error } = await supabase
          .from('customers').select('id,name,phone,status,monthly_premium,join_date,gender,tags,memo:consulting_summary')
          .eq('advisor_id', session.user.id).is('deleted_at', null)
          .order('join_date', { ascending: false })
        setCustomers(data || [])
        setFailed(!!error)
      }
      setLoading(false)
    }
    void load()
  }, [])

  const move = async (id: string, status: string) => {
    const before = customers.find((c) => c.id === id)
    setDragOver(null)
    if (!before || before.status === status) return
    const apply = (value: string) => setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, status: value } : c)))
    setSaving(id)
    apply(status)
    const { error } = await supabase.from('customers').update({ status }).eq('id', id)
    if (error) {
      apply(before.status)
      alert('상태를 바꾸지 못했습니다. 다시 시도해 주세요.')
    }
    setSaving(null)
  }

  if (loading) return <LoadingScreen />

  const keyword = search.trim()
  const visible = customers.filter((c) =>
    (kind === 'all' || isDbCustomer(c.tags) === (kind === 'db')) && (!keyword || c.name?.includes(keyword) || c.phone?.includes(keyword)))
  const countOf = (key: string) => visible.filter((c) => c.status === key).length
  const current = picked || STATUSES.find((s) => countOf(s.key) > 0)?.key || 'new'

  return (
    <div className="im im-stack">
      <header className="im-page-head">
        <div>
          <h1>업무보드</h1>
          <p className="im-pc-only">카드를 끌어 옮기거나 카드 안에서 단계를 고르세요.</p>
        </div>
        <Link href="/crm/customers/new" className="im-btn primary"><Plus size={17} aria-hidden />고객 등록</Link>
      </header>

      {failed && <p className="im-warn">고객을 불러오지 못했습니다. 새로고침해 주세요.</p>}

      <div className="im-list-tools">
        <div className="im-search-box">
          <Search size={18} aria-hidden />
          <input className="im-input" type="search" enterKeyHint="search" aria-label="고객 검색" placeholder="이름, 연락처" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="im-seg three" role="group" aria-label="고객 구분">
          {([['all', '전체'], ['normal', '일반'], ['db', 'DB']] as const).map(([key, label]) => (
            <button key={key} type="button" className={kind === key ? 'on' : ''} aria-pressed={kind === key} onClick={() => setKind(key)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="im-scroll im-phone-only" role="group" aria-label="단계">
        {STATUSES.map(({ key, label }) => (
          <button key={key} type="button" className={`im-chip ${current === key ? 'on' : ''}`} aria-pressed={current === key} onClick={() => setPicked(key)}>{label} {countOf(key)}</button>
        ))}
      </div>

      <div className="im-board">
        {STATUSES.map(({ key }) => {
          const cards = visible.filter((c) => c.status === key)
          return (
            <section
              key={key}
              className={`${current === key ? 'current' : ''}${dragOver === key ? ' over' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragOver(key) }}
              onDragLeave={() => setDragOver(null)}
              onDrop={() => { if (dragging) void move(dragging, key) }}
            >
              <h2>{COLUMN_LABEL[key]} <span>{cards.length}</span></h2>
              {cards.length === 0 && <p className="im-hint">{dragOver === key ? '여기에 놓으세요' : '고객이 없습니다'}</p>}
              {cards.map((c) => (
                <article key={c.id} draggable aria-busy={saving === c.id} className={dragging === c.id ? 'drag' : ''} onDragStart={() => setDragging(c.id)} onDragEnd={() => { setDragging(null); setDragOver(null) }}>
                  <Link href={`/crm/customers/${c.id}`}>
                    <span className="top"><b>{c.name}</b>{c.gender && <small>{c.gender === 'M' ? '남' : '여'}</small>}<KindBadge tags={c.tags} /></span>
                    <small>{[c.phone, c.monthly_premium ? `월 ${formatWon(c.monthly_premium)}` : ''].filter(Boolean).join(' · ')}</small>
                    {c.memo && <small className="memo">{c.memo}</small>}
                    {c.join_date && <small>{c.join_date} 등록 ({Math.max(0, Math.round((Date.now() - new Date(c.join_date).getTime()) / 86_400_000))}일 전)</small>}
                  </Link>
                  <select className="im-input" aria-label={`${c.name} 단계 바꾸기`} value={c.status} disabled={saving === c.id} onChange={(event) => void move(c.id, event.target.value)}>
                    {STATUSES.map((s) => <option key={s.key} value={s.key}>{COLUMN_LABEL[s.key]}</option>)}
                  </select>
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}
