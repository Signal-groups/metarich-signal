'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import LoadingScreen from '@/app/components/LoadingScreen'
import { isDbCustomer } from '@/lib/customerKind'
import { KindBadge, STATUSES, StatusBadge, formatWon } from './crmShared'

/* ─── 날짜 계산 유틸 ─────────────────────────────────────── */
function daysDiff(dateStr: string | null | undefined, from: Date = new Date()): number {
  if (!dateStr) return 9999
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return 9999
  return Math.round((d.getTime() - from.getTime()) / 86_400_000)
}

/** 올해 생일까지 남은 일수 (0 = 오늘) */
function birthdayDaysLeft(birthDate: string | null | undefined): number {
  if (!birthDate) return 9999
  const birth = new Date(birthDate)
  if (Number.isNaN(birth.getTime())) return 9999
  const today = new Date()
  const thisYear = new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
  let diff = Math.round((thisYear.getTime() - today.getTime()) / 86_400_000)
  if (diff < 0) diff += 365   // 이미 지났으면 내년으로
  return diff
}

/** join_date 기준 목표일까지 남은 일수 */
function followUpDaysLeft(joinDate: string | null | undefined, targetDays: number): number {
  if (!joinDate) return 9999
  const joined = new Date(joinDate)
  if (Number.isNaN(joined.getTime())) return 9999
  const target = new Date(joined.getTime() + targetDays * 86_400_000)
  return Math.round((target.getTime() - Date.now()) / 86_400_000)
}

/* ─── 오늘 업무 항목 계산 ────────────────────────────────── */
interface TodoItem {
  type: 'birthday' | 'followup_90' | 'followup_180' | 'followup_365' | 'notif'
  customer?: { id: string; name: string; phone?: string }
  daysLeft: number
  label: string
  badge: string
}

function computeTodayItems(customers: any[], notifications: any[]): TodoItem[] {
  const items: TodoItem[] = []
  const WINDOW = 7   // 7일 이내

  for (const c of customers) {
    const bDay = birthdayDaysLeft(c.birth_date)
    if (bDay <= WINDOW) {
      items.push({
        type: 'birthday', customer: c,
        daysLeft: bDay,
        label: bDay === 0 ? '오늘 생일' : `생일 D-${bDay}`,
        badge: bDay === 0 ? '오늘' : `D-${bDay}`,
      })
    }
    const f90 = followUpDaysLeft(c.join_date, 90)
    if (f90 >= -1 && f90 <= 3) {
      items.push({
        type: 'followup_90', customer: c,
        daysLeft: f90,
        label: '가입 90일 연락',
        badge: f90 <= 0 ? '오늘' : `D-${f90}`,
      })
    }
    const f180 = followUpDaysLeft(c.join_date, 180)
    if (f180 >= -1 && f180 <= 3) {
      items.push({
        type: 'followup_180', customer: c,
        daysLeft: f180,
        label: '가입 6개월 연락',
        badge: f180 <= 0 ? '오늘' : `D-${f180}`,
      })
    }
    const f365 = followUpDaysLeft(c.join_date, 365)
    if (f365 >= -1 && f365 <= 3) {
      items.push({
        type: 'followup_365', customer: c,
        daysLeft: f365,
        label: '가입 1년 연락',
        badge: f365 <= 0 ? '오늘' : `D-${f365}`,
      })
    }
  }

  // 미완료 알림 추가 (D-7 이내)
  for (const n of notifications) {
    if (n.is_done) continue
    const diff = daysDiff(n.due_date)
    if (diff >= -1 && diff <= 7) {
      items.push({
        type: 'notif',
        customer: { id: n.customer_id, name: n.customer_name || '고객' },
        daysLeft: diff,
        label: `${NOTIF_LABEL[n.type] || n.type}`,
        badge: diff <= 0 ? '오늘' : `D-${diff}`,
      })
    }
  }

  return items.sort((a, b) => a.daysLeft - b.daysLeft)
}

const NOTIF_LABEL: Record<string, string> = {
  birthday: '생일',
  indemnity_end: '면책 종료',
  reduction_end: '감액 종료',
  car_renewal_d60: '자동차 D-60',
  car_renewal_d30: '자동차 D-30',
  indemnity_renewal: '실손 재가입',
  join_30: '가입 30일',
  join_90: '가입 90일',
  join_180: '가입 6개월',
  join_365: '가입 1년',
  consulting: '상담 예정',
}

/* ─── 메인 컴포넌트 ─────────────────────────────────────── */
export default function CrmDashboard() {
  const [loading, setLoading]           = useState(true)
  const [advisorName, setAdvisorName]   = useState('담당자')
  const [customers, setCustomers]       = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [genBulk, setGenBulk]           = useState<'idle' | 'running' | 'done' | 'err'>('idle')
  const [genMsg, setGenMsg]             = useState('')

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const [{ data: userData }, { data: custs }] = await Promise.all([
        supabase.from('users').select('name').eq('id', session.user.id).single(),
        supabase.from('customers').select('*')
          .eq('advisor_id', session.user.id).is('deleted_at', null)
          .order('join_date', { ascending: false }),
      ])

      setAdvisorName(userData?.name || session.user.email?.split('@')[0] || '담당자')
      const custList = custs || []
      setCustomers(custList)

      const custIds = custList.map((c: any) => c.id)
      if (custIds.length > 0) {
        const { data: notifs } = await supabase
          .from('notifications').select('*')
          .in('customer_id', custIds)
          .order('due_date', { ascending: true }).limit(50)
        setNotifications(notifs || [])
      }
      setLoading(false)
    }
    load()
  }, [])

  const today = new Date()
  const todayStr = today.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })

  const stats = useMemo(() => {
    const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
    const totalPremium = customers.reduce((s, c) => s + (c.monthly_premium || 0), 0)
    const contracted = customers.filter((c) => c.status === 'contracted' || c.status === 'managing')
    return {
      total: customers.length,
      thisMonth: customers.filter((c) => c.join_date?.startsWith(thisMonth)).length,
      totalPremium,
      contracted: contracted.length,
      contractedPremium: contracted.reduce((s, c) => s + (c.monthly_premium || 0), 0),
      pendingNotif: notifications.filter((n) => !n.is_done).length,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, notifications])

  const todayItems = useMemo(
    () => computeTodayItems(customers, notifications),
    [customers, notifications]
  )

  const runBulkGenerate = async () => {
    setGenBulk('running')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token || ''
      const res = await fetch('/api/crm/generate-notifications', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setGenMsg(json.message)
      setGenBulk('done')
    } catch (e: any) {
      setGenMsg(e.message || '오류')
      setGenBulk('err')
    }
    setTimeout(() => { setGenBulk('idle'); setGenMsg('') }, 4000)
  }

  if (loading) {
    return (
      <LoadingScreen />
    )
  }

  const dbCount = customers.filter((c) => isDbCustomer(c.tags)).length
  const countOf = (key: string) => customers.filter((c) => c.status === key).length
  const maxCount = Math.max(...STATUSES.map((s) => countOf(s.key)), 1)

  return (
    <div className="im im-stack">
      <header className="im-head">
        <div>
          <h1>{todayItems.length > 0 ? `${advisorName}님, 오늘 챙길 일이 ${todayItems.length}건 있습니다` : `${advisorName}님, 오늘은 급한 일이 없습니다`}</h1>
          <p>{todayStr}</p>
        </div>
        <div className="im-crm-actions">
          <Link href="/crm/customers/new" className="im-btn primary">고객 등록</Link>
          <a href="/coverage-pro" target="_blank" rel="noopener noreferrer" className="im-btn">보장분석 PRO</a>
          <Link href="/crm/board" className="im-btn">업무보드</Link>
          <button type="button" className="im-btn" onClick={runBulkGenerate} disabled={genBulk === 'running'}>{genBulk === 'running' ? '만드는 중' : '전체 알림 생성'}</button>
        </div>
      </header>
      {genMsg && <p className="im-notice" role="status">{genBulk === 'err' ? `알림을 만들지 못했습니다. ${genMsg}` : genMsg}</p>}

      <section className="im-card">
        <dl className="im-stats">
          <div className="flex flex-col-reverse"><dt>전체 고객</dt><dd>{stats.total}</dd></div>
          <div className="flex flex-col-reverse"><dt>이달 신규</dt><dd>{stats.thisMonth}</dd></div>
          <div className="flex flex-col-reverse"><dt>계약·관리</dt><dd>{stats.contracted}</dd></div>
          <div className="flex flex-col-reverse"><dt><Link href="/crm/alerts">남은 알림</Link></dt><dd>{stats.pendingNotif}</dd></div>
        </dl>
        <div className="im-two im-kinds">
          <Link href="/crm/customers?kind=normal" className="im-btn">일반 고객 <b>{stats.total - dbCount}명</b></Link>
          <Link href="/crm/customers?kind=db" className="im-btn">DB 고객 <b>{dbCount}명</b></Link>
        </div>
      </section>

      <div className="im-crm-grid">
        <section className="im-card">
          <div className="im-card-head"><h2>오늘의 할 일</h2><Link href="/crm/alerts" className="im-link">전체 알림</Link></div>
          {todayItems.length === 0 ? <p className="im-hint">일주일 안에 예정된 생일, 연락, 알림이 없습니다.</p> : (
            <ul className="im-people">
              {todayItems.slice(0, 8).map((item, i) => (
                <li key={i}>
                  <Link href={item.customer ? `/crm/customers/${item.customer.id}` : '/crm/alerts'}>
                    <b>{item.customer?.name}</b><small>{[item.label, item.customer?.phone].filter(Boolean).join(' · ')}</small>
                  </Link>
                  <span className={`im-badge ${item.daysLeft <= 0 ? 'warn' : ''}`}>{item.badge}</span>
                </li>
              ))}
            </ul>
          )}
          {todayItems.length > 8 && <p className="im-hint">외 {todayItems.length - 8}건은 <Link href="/crm/alerts">전체 알림</Link>에서 볼 수 있습니다.</p>}
        </section>

        <section className="im-card">
          <div className="im-card-head"><h2>이번 주 예정</h2></div>
          <WeeklyPreview customers={customers} />
        </section>

        <section className="im-card">
          <div className="im-card-head"><h2>고객 상태</h2><Link href="/crm/board" className="im-link">업무보드</Link></div>
          {customers.length === 0 && <p className="im-hint">등록된 고객이 없습니다.</p>}
          {STATUSES.filter((s) => countOf(s.key) > 0).map((s) => (
            <Link key={s.key} href={`/crm/board?status=${s.key}`} className="im-pipe">
              <span>{s.label}</span>
              <span className="track"><i style={{ width: `${(countOf(s.key) / maxCount) * 100}%` }} /></span>
              <b>{countOf(s.key)}명</b>
            </Link>
          ))}
        </section>

        <section className="im-card">
          <div className="im-card-head"><h2>최근 등록 고객</h2><Link href="/crm/customers" className="im-link">전체 보기</Link></div>
          {customers.length === 0 ? <p className="im-hint">등록된 고객이 없습니다.</p> : (
            <ul className="im-people">
              {customers.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link href={`/crm/customers/${c.id}`}><b>{c.name}</b><small>{c.join_date || '-'} 등록</small></Link>
                  <span className="im-wrap"><KindBadge tags={c.tags} /><StatusBadge status={c.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="im-card">
          <div className="im-card-head"><h2>월 보험료</h2></div>
          <dl className="im-pay">
            <div><dt>전체 고객 합계</dt><dd>{formatWon(stats.totalPremium)}</dd></div>
            <div><dt>계약·관리 고객 합계</dt><dd>{formatWon(stats.contractedPremium)}</dd></div>
            <div><dt>고객 평균</dt><dd>{stats.total > 0 ? formatWon(Math.round(stats.totalPremium / stats.total)) : '-'}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  )
}

/* ─── 이번 주 예정 컴포넌트 ─────────────────────────────── */
function WeeklyPreview({ customers }: { customers: any[] }) {
  const items: { daysLeft: number; label: string; customerName: string; customerId: string }[] = []

  for (const c of customers) {
    const bDay = birthdayDaysLeft(c.birth_date)
    if (bDay <= 7) items.push({ daysLeft: bDay, label: '생일', customerName: c.name, customerId: c.id })
    const f90 = followUpDaysLeft(c.join_date, 90)
    if (f90 >= 0 && f90 <= 7) items.push({ daysLeft: f90, label: '가입 90일', customerName: c.name, customerId: c.id })
    const f180 = followUpDaysLeft(c.join_date, 180)
    if (f180 >= 0 && f180 <= 7) items.push({ daysLeft: f180, label: '가입 6개월', customerName: c.name, customerId: c.id })
    const f365 = followUpDaysLeft(c.join_date, 365)
    if (f365 >= 0 && f365 <= 7) items.push({ daysLeft: f365, label: '가입 1년', customerName: c.name, customerId: c.id })
  }

  items.sort((a, b) => a.daysLeft - b.daysLeft)

  if (items.length === 0) return <p className="im-hint">이번 주 예정된 일정이 없습니다.</p>

  return (
    <ul className="im-people">
      {items.slice(0, 7).map((item, i) => (
        <li key={i}>
          <Link href={`/crm/customers/${item.customerId}`}><b>{item.customerName}</b><small>{item.label}</small></Link>
          <span className={`im-badge ${item.daysLeft === 0 ? 'warn' : ''}`}>{item.daysLeft === 0 ? '오늘' : `D-${item.daysLeft}`}</span>
        </li>
      ))}
    </ul>
  )
}
