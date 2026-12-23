"use client"

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowUpRight, ChevronDown, Star } from "lucide-react"
import { CONSULTING_TOOL_CATEGORIES, type ConsultingTool } from "../../../lib/consultingTools"
import { supabase } from "../../../lib/supabase"
import CalendarWidget from "./CalendarWidget"
import InsurerCodes from "./InsurerCodes"
import ToolIcon from "./ToolIcon"

const MAX_FAV = 10
const STAGES = ["초기상담", "분석중", "제안중", "계약완료"]
const STAGE_OF_STATUS: Record<string, string> = { analysis: "분석중", proposal: "제안중", contracted: "계약완료", managing: "계약완료" }
/** 단계를 따로 적지 않은 고객은 고객관리의 상태로 단계를 정한다. */
const stageOf = (c: any) => (STAGES.includes(c.sales_stage) ? c.sales_stage : STAGE_OF_STATUS[c.status] ?? "초기상담")
const STATUS_LABEL: Record<string, string> = { new: "신규", analysis: "분석", consulting: "상담", proposal: "제안", hold: "보류", contracted: "계약", managing: "관리" }
const LINKS = [
  { label: "보험의 기준 카페", url: "https://cafe.naver.com/signal1035", mobileUrl: "https://m.cafe.naver.com/signal1035" },
  { label: "보험의 기준 오픈채팅", url: "https://open.kakao.com/o/g8ND5toi" },
  { label: "메타리치 시그널그룹", url: "https://signal-groups.github.io/insuclass/" },
  { label: "CJ온스타일 GA", url: "https://signal-groups.github.io/cjon/" },
  { label: "시그널 홈페이지", url: "https://signalgroup-sigma.vercel.app/index.html" },
]
const openNew = (url: string) => window.open(url, "_blank", "noopener,noreferrer")

type Props = {
  user: any
  /** 고객관리(CRM) 권한이 있는 화면인지. 오늘 업무와 고객 찾기가 추가된다. */
  pro: boolean
  canUseCrm: boolean
  isApproved: boolean
  announcements: any[]
  favorites: string[]
  isFavEditMode: boolean
  visibleTools: ConsultingTool[]
  onFavEditToggle: () => void
  onFavToggle: (id: string) => void
  onFavReorder: (ids: string[]) => void
  onNavigate: (tool: ConsultingTool) => void
  onNoticeClick: () => void
  onStrategyClick: () => void
}

export default function Home(p: Props) {
  const name = p.user?.name || p.user?.email?.split("@")[0] || ""
  const today = new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" })

  return (
    <div className="im im-home">
      <header className="im-head">
        <div>
          <h1>{name}님, 안녕하세요</h1>
          <p>{today}</p>
        </div>
        <div className="im-head-actions">
          <button className="im-btn" onClick={p.onNoticeClick}>
            공지 {p.announcements.length > 0 && <span className="count">{p.announcements.length}</span>}
          </button>
          <button className="im-btn" onClick={p.onStrategyClick}>이달의 전략</button>
          <button className="im-btn" onClick={() => window.open("/guide.html", "_blank", "width=1100,height=800,menubar=no,toolbar=no,location=no")}>사용가이드</button>
        </div>
      </header>

      {!p.isApproved && (
        <p className="im-notice">관리자 승인 전이라 공개 도구만 쓸 수 있습니다. 승인되면 전체 도구가 열립니다.</p>
      )}

      <Favorites {...p} />
      {p.pro && <Today userId={p.user?.id} tools={p.visibleTools} onNavigate={p.onNavigate} />}
      {p.pro && <CustomerFinder userId={p.user?.id} />}
      <AllTools tools={p.visibleTools} onNavigate={p.onNavigate} />

      <div className="im-lower">
        <CalendarWidget user={p.user} canUseCrm={p.canUseCrm} />
        <InsurerCodes uid={p.user?.id || "guest"} />
      </div>

      <nav className="im-links" aria-label="바로가기">
        {LINKS.map(l => (
          <button key={l.label} className="im-btn" onClick={() => openNew(l.mobileUrl && /Android|iPhone|iPad/i.test(navigator.userAgent) ? l.mobileUrl : l.url)}>
            {l.label}<ArrowUpRight size={15} color="var(--im-sub)" className="shrink-0" aria-hidden />
          </button>
        ))}
      </nav>
    </div>
  )
}

function Favorites({ favorites, isFavEditMode: edit, visibleTools, onFavEditToggle, onFavToggle, onFavReorder, onNavigate }: Props) {
  const dragId = useRef<string | null>(null)
  const favs = favorites.map(id => visibleTools.find(t => t.id === id)).filter(Boolean).slice(0, MAX_FAV) as ConsultingTool[]
  const rest = edit ? visibleTools.filter(t => !favs.some(f => f.id === t.id)) : []

  const moveBefore = (targetId: string) => {
    const from = dragId.current
    dragId.current = null
    if (!from || from === targetId) return
    const next = [...favorites]
    const to = next.indexOf(targetId)
    next.splice(next.indexOf(from), 1)
    next.splice(to, 0, from)
    onFavReorder(next)
  }

  return (
    <section className="im-card">
      <div className="im-card-head">
        <h2>자주 쓰는 도구</h2>
        <button className="im-link" onClick={onFavEditToggle}>{edit ? "완료" : "편집"}</button>
      </div>
      {edit && <p className="im-hint" style={{ marginBottom: 10 }}>눌러서 넣거나 뺍니다. 최대 {MAX_FAV}개. PC에서는 끌어서 순서를 바꿀 수 있습니다.</p>}
      {favs.length === 0 && !edit && <p className="im-hint">편집을 눌러 자주 쓰는 도구를 골라 주세요.</p>}
      <div className={`im-favs ${favs.length <= 6 && !edit ? "few" : ""}`}>
        {favs.map(t => (
          <button
            key={t.id}
            className={`im-fav ${edit ? "on" : ""}`}
            aria-pressed={edit ? true : undefined}
            draggable={edit}
            onDragStart={() => { dragId.current = t.id }}
            onDragOver={e => e.preventDefault()}
            onDrop={() => moveBefore(t.id)}
            onClick={() => (edit ? onFavToggle(t.id) : onNavigate(t))}
          >
            {edit && <Star size={12} fill="var(--im-gold)" color="var(--im-gold)" className="mark" aria-hidden />}
            <ToolIcon icon={t.icon} size={22} />{t.title}
          </button>
        ))}
        {rest.map(t => (
          <button key={t.id} className="im-fav" aria-pressed={false} disabled={favs.length >= MAX_FAV} onClick={() => onFavToggle(t.id)}>
            <ToolIcon icon={t.icon} size={22} />{t.title}
          </button>
        ))}
      </div>
    </section>
  )
}

function Today({ userId, tools, onNavigate }: { userId?: string; tools: ConsultingTool[]; onNavigate: (t: ConsultingTool) => void }) {
  const [customers, setCustomers] = useState<any[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!userId) return
    supabase
      .from("customers")
      .select("id, status, sales_stage, join_date, contract_date")
      .eq("advisor_id", userId)
      .is("deleted_at", null)
      .then(({ data, error }) => { setFailed(!!error); setCustomers(data) })
  }, [userId])

  const list = customers ?? []
  const today = new Date().toLocaleDateString("en-CA") // 한국 날짜 기준 YYYY-MM-DD
  const count = (f: (c: any) => boolean) => (customers ? list.filter(f).length : "–")
  const stats = [
    ["오늘 상담", count(c => c.join_date?.startsWith(today) || c.contract_date?.startsWith(today))],
    ["후속 연락", count(c => c.sales_stage === "후속연락" || c.status === "hold")],
    ["분석 대기", count(c => stageOf(c) === "분석중" || c.status === "new")],
    ["제안 중", count(c => stageOf(c) === "제안중")],
  ]
  const pipe = STAGES.map(s => list.filter(c => stageOf(c) === s).length)
  const max = Math.max(...pipe, 1)
  const openTool = (id: string) => { const t = tools.find(x => x.id === id); if (t) onNavigate(t) }

  return (
    <section className="im-card">
      <div className="im-card-head"><h2>오늘의 업무</h2></div>
      {failed && <p className="im-hint" style={{ marginBottom: 10 }}>고객 현황을 불러오지 못했습니다. 새로고침해 주세요.</p>}
      <dl className="im-stats">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse"><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <div className="im-quick">
        <button className="im-btn primary" onClick={() => openNew("/crm/customers/new")}>새 고객 등록</button>
        <button className="im-btn" onClick={() => openTool("show_first_coverage_check")}>첫 상담 준비</button>
        <button className="im-btn" onClick={() => openNew("/coverage-pro")}>보장분석 시작</button>
        {tools.some(t => t.id === "show_proposal")
          ? <button className="im-btn" onClick={() => openTool("show_proposal")}>제안서 만들기</button>
          : <button className="im-btn" onClick={() => openNew("/crm/customers")}>고객 목록</button>}
      </div>
      <details className="im-more">
        <summary>단계별 고객 현황</summary>
        {STAGES.map((s, i) => (
          <div key={s} className="im-pipe">
            <span>{s}</span>
            <span className="track"><i style={{ width: `${(pipe[i] / max) * 100}%` }} /></span>
            <b>{pipe[i]}명</b>
          </div>
        ))}
      </details>
    </section>
  )
}

/** 휴대폰 전용. PC에서는 메뉴의 고객관리를 쓴다. */
function CustomerFinder({ userId }: { userId?: string }) {
  const [query, setQuery] = useState("")
  const [result, setResult] = useState<any[] | null>(null)
  const [searched, setSearched] = useState("")

  const search = useCallback(async (q: string) => {
    if (!userId) return
    let req = supabase
      .from("customers")
      .select("id, name, birth_date, sales_stage, status, gender")
      .eq("advisor_id", userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(q ? 30 : 3)
    if (q) req = req.ilike("name", `%${q}%`)
    const { data } = await req
    setSearched(q)
    setResult(data ?? [])
  }, [userId])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- 첫 화면에 최근 고객 3명 표시
  useEffect(() => { void search("") }, [search])

  return (
    <section className="im-card im-mobile-only">
      <div className="im-card-head"><h2>고객 보장 조회</h2></div>
      <form className="im-search" onSubmit={e => { e.preventDefault(); void search(query.trim()) }}>
        <input className="im-input" type="search" enterKeyHint="search" aria-label="고객 이름" placeholder="고객 이름" value={query} onChange={e => setQuery(e.target.value)} />
        <button className="im-btn primary">검색</button>
      </form>
      {result?.length === 0 && <p className="im-hint" style={{ marginTop: 10 }}>{searched ? "검색 결과가 없습니다." : "등록된 고객이 없습니다."}</p>}
      <ul className="im-people">
        {result?.map(c => (
          <li key={c.id}>
            <div className="min-w-0">
              <b className="truncate">{c.name}</b>
              <small>{[STATUS_LABEL[c.status] || "미분류", c.birth_date && `${c.birth_date.slice(0, 4)}년생`, { M: "남", F: "여" }[c.gender as string]].filter(Boolean).join(" · ")}</small>
            </div>
            <button className="im-btn" onClick={() => window.open(`/mobile?customerId=${c.id}`, "_blank")}>보장 보기</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function AllTools({ tools, onNavigate }: { tools: ConsultingTool[]; onNavigate: (t: ConsultingTool) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const cats = CONSULTING_TOOL_CATEGORIES
    .map(c => ({ ...c, tools: tools.filter(t => t.category === c.id) }))
    .filter(c => c.tools.length > 0)

  return (
    <section className="im-card">
      <div className="im-card-head"><h2>전체 도구</h2></div>
      <div className="im-cats">
        {cats.map(c => (
          <div key={c.id} className={`im-cat ${open === c.id ? "open" : ""}`}>
            <button className="cat" aria-expanded={open === c.id} onClick={() => setOpen(o => (o === c.id ? null : c.id))}>
              {c.title}<span className="n">{c.tools.length}</span>
              <ChevronDown size={18} className="chev" aria-hidden />
            </button>
            <ul>
              {c.tools.map(t => (
                <li key={t.id}>
                  <button className="im-tool" onClick={() => onNavigate(t)}><ToolIcon icon={t.icon} size={17} />{t.title}</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
