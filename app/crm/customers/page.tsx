'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Phone, Plus, Search } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { dbSource, isDbCustomer, plainTags } from '@/lib/customerKind'
import LoadingScreen from '@/app/components/LoadingScreen'
import { KindBadge, STATUSES, StatusBadge, formatAge, formatWon } from '../crmShared'

type Kind = 'all' | 'normal' | 'db'

const COLUMNS = [
  { key: 'name', label: '이름' },
  { key: 'phone', label: '연락처' },
  { key: 'birth_date', label: '나이' },
  { key: 'monthly_premium', label: '월 보험료' },
  { key: 'policy_count', label: '보험' },
  { key: 'indemnity_generation', label: '실손' },
  { key: 'family_count', label: '가족' },
  { key: 'status', label: '상태' },
  { key: 'join_date', label: '등록일' },
]
const SORTS = [['join_date', '최근 등록순'], ['name', '이름순'], ['monthly_premium', '보험료순'], ['status', '상태순']]
const NUMERIC = ['monthly_premium', 'policy_count', 'indemnity_generation', 'family_count']

const digits = (value: unknown) => String(value ?? '').replace(/\D/g, '')

export default function CustomersPage() {
  const router = useRouter()
  const [customers, setCustomers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  // 화면은 로그인 확인 뒤 브라우저에서만 그려지므로 주소를 바로 읽어도 된다.
  const [kind, setKind] = useState<Kind>(() => {
    const value = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('kind')
    return value === 'db' || value === 'normal' ? value : 'all'
  })
  const [source, setSource] = useState('')
  const [status, setStatus] = useState('all')
  const [sortKey, setSortKey] = useState('join_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('advisor_id', session.user.id)
        .is('deleted_at', null)
        .order('join_date', { ascending: false })
      setCustomers(data || [])
      setFailed(!!error)
    }
    setLoading(false)
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- 첫 화면에서 고객 목록을 불러온다
  useEffect(() => { void load() }, [load])

  const dbCount = customers.filter((c) => isDbCustomer(c.tags)).length
  const ofKind = customers.filter((c) => kind === 'all' || isDbCustomer(c.tags) === (kind === 'db'))
  const sources = kind === 'db' ? [...new Set(ofKind.map((c) => dbSource(c.tags)).filter(Boolean))] : []
  const inSource = source ? ofKind.filter((c) => dbSource(c.tags) === source) : ofKind
  const keyword = search.trim().toLowerCase()
  const phoneKeyword = digits(keyword)
  const rows = inSource
    .filter((c) => status === 'all' || c.status === status)
    .filter((c) => !keyword
      || [c.name, c.phone, c.consulting_summary, ...(c.tags || [])].some((v) => String(v || '').toLowerCase().includes(keyword))
      || (phoneKeyword.length >= 3 && digits(c.phone).includes(phoneKeyword)))
    .sort((a, b) => {
      const result = NUMERIC.includes(sortKey)
        ? Number(a[sortKey] || 0) - Number(b[sortKey] || 0)
        : String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? ''))
      return sortDir === 'asc' ? result : -result
    })

  const chooseKind = (next: Kind) => { setKind(next); setSource(''); setStatus('all') }
  const sortBy = (key: string) => {
    if (key === sortKey) setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir(key === 'name' ? 'asc' : 'desc') }
  }

  if (loading) return <LoadingScreen />

  const DirIcon = sortDir === 'asc' ? ArrowUp : ArrowDown

  return (
    <div className="im im-stack">
      <header className="im-page-head">
        <h1>고객관리</h1>
        <div className="im-wrap">
          <Link href="/crm/upload" className="im-btn">엑셀 등록</Link>
          <Link href="/crm/customers/new" className="im-btn primary"><Plus size={17} aria-hidden />고객 등록</Link>
        </div>
      </header>

      <div className="im-seg three" role="group" aria-label="고객 구분">
        {([['all', '전체', customers.length], ['normal', '일반', customers.length - dbCount], ['db', 'DB', dbCount]] as const).map(([key, label, count]) => (
          <button key={key} type="button" className={kind === key ? 'on' : ''} aria-pressed={kind === key} onClick={() => chooseKind(key)}>{label} {count}</button>
        ))}
      </div>

      <div className="im-list-tools">
        <div className="im-search-box">
          <Search size={18} aria-hidden />
          <input className="im-input" type="search" enterKeyHint="search" aria-label="고객 검색" placeholder="이름, 연락처, 메모, 태그" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="im-sort">
          <select className="im-input" aria-label="정렬 기준" value={sortKey} onChange={(event) => sortBy(event.target.value)}>
            {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            {!SORTS.some(([value]) => value === sortKey) && <option value={sortKey}>{COLUMNS.find((c) => c.key === sortKey)?.label}순</option>}
          </select>
          <button type="button" className="im-icon-btn" aria-label={sortDir === 'asc' ? '내림차순으로 바꾸기' : '오름차순으로 바꾸기'} onClick={() => setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))}><DirIcon size={18} /></button>
        </div>
      </div>

      <div className="im-scroll" role="group" aria-label="상태">
        <button type="button" className={`im-chip ${status === 'all' ? 'on' : ''}`} onClick={() => setStatus('all')}>모든 상태</button>
        {STATUSES.map(({ key, label }) => {
          const count = inSource.filter((c) => c.status === key).length
          return count > 0 && (
            <button key={key} type="button" className={`im-chip ${status === key ? 'on' : ''}`} aria-pressed={status === key} onClick={() => setStatus(key)}>{label} {count}</button>
          )
        })}
      </div>
      {sources.length > 0 && (
        <div className="im-scroll" role="group" aria-label="유입 경로">
          <button type="button" className={`im-chip ${source ? '' : 'on'}`} onClick={() => setSource('')}>모든 경로</button>
          {sources.map((name) => (
            <button key={name} type="button" className={`im-chip ${source === name ? 'on' : ''}`} aria-pressed={source === name} onClick={() => setSource(name)}>{name}</button>
          ))}
        </div>
      )}

      {failed && <p className="im-warn">고객 목록을 불러오지 못했습니다. 새로고침해 주세요.</p>}
      {!failed && rows.length === 0 && (
        <div className="im-card im-empty">
          {customers.length === 0
            ? <><b>아직 등록된 고객이 없습니다</b><p>첫 고객을 등록하면 여기에 표시됩니다.</p><Link href="/crm/customers/new" className="im-btn primary">첫 고객 등록</Link></>
            : kind === 'db' && dbCount === 0
              ? <><b>DB 고객이 없습니다</b><p>고객 등록이나 수정 화면에서 &lsquo;DB 고객&rsquo;을 고르면 여기에 모입니다.</p></>
              : <><b>조건에 맞는 고객이 없습니다</b><p>검색어나 상태를 바꿔 보세요.</p></>}
        </div>
      )}

      {rows.length > 0 && (
        <>
          {/* 휴대폰 */}
          <ul className="im-rows im-cust-list">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/crm/customers/${c.id}`}>
                  <span className="top"><b>{c.name || '이름 없음'}</b><StatusBadge status={c.status} /><KindBadge tags={c.tags} /></span>
                  <small>{[c.phone, c.birth_date && formatAge(c.birth_date), c.monthly_premium ? `월 ${formatWon(c.monthly_premium)}` : '', c.policy_count ? `보험 ${c.policy_count}건` : ''].filter(Boolean).join(' · ') || '연락처 없음'}</small>
                  {c.consulting_summary && <small className="memo">{c.consulting_summary}</small>}
                  {plainTags(c.tags).length > 0 && <small className="tags">{plainTags(c.tags).slice(0, 4).join(' ')}</small>}
                </Link>
                <span className="act">
                  {c.phone && <a className="im-icon-btn" href={`tel:${c.phone}`} aria-label={`${c.name} 전화`}><Phone size={19} /></a>}
                  <Link className="im-btn" href={`/crm/analysis?customerId=${c.id}`}>분석</Link>
                </span>
              </li>
            ))}
          </ul>

          {/* PC */}
          <div className="im-rows im-cust-table">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map(({ key, label }) => (
                    <th key={key} aria-sort={sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}>
                      <button type="button" onClick={() => sortBy(key)}>{label}{sortKey === key && <DirIcon size={13} aria-hidden />}</button>
                    </th>
                  ))}
                  <th>태그</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} onClick={() => router.push(`/crm/customers/${c.id}`)}>
                    <td className="who">
                      <Link href={`/crm/customers/${c.id}`}>{c.name || '이름 없음'}</Link> <KindBadge tags={c.tags} />
                      {c.consulting_summary && <small>{c.consulting_summary}</small>}
                    </td>
                    <td className="nowrap">{c.phone || '-'}</td>
                    <td>{formatAge(c.birth_date)}</td>
                    <td className="nowrap"><b>{formatWon(c.monthly_premium)}</b></td>
                    <td>{c.policy_count ? `${c.policy_count}건` : '-'}</td>
                    <td>{c.indemnity_generation ? `${c.indemnity_generation}세대` : '-'}</td>
                    <td>{c.family_count ? `${c.family_count}명` : '-'}</td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="nowrap">{c.join_date || '-'}</td>
                    <td className="tags">{plainTags(c.tags).join(' ')}</td>
                    <td onClick={(event) => event.stopPropagation()}><Link className="im-btn" href={`/crm/analysis?customerId=${c.id}`}>분석</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="im-hint">{rows.length}명 표시 중</p>
        </>
      )}
    </div>
  )
}
