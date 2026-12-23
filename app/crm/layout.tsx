'use client'

import './crm.css'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { Bell, ExternalLink, FileText, House, LayoutGrid, Menu, MessageSquareText, RefreshCw, Settings, ShieldCheck, SquareKanban, Users, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { canAccessCrm, isApprovedUser, normalizeRole } from '../../lib/roles'
import { ensureUserProfile } from '../../lib/userProfile'
import { trackPageView } from '../../lib/trackActivity'
import LoadingScreen from '@/app/components/LoadingScreen'

const NAV = [
  { href: '/crm', label: '대시보드', Icon: LayoutGrid },
  { href: '/crm/customers', label: '고객관리', Icon: Users },
  { href: '/crm/board', label: '업무보드', Icon: SquareKanban },
  { href: '/crm/family', label: '가족관리', Icon: House },
  { href: '/crm/alerts', label: '알림관리', Icon: Bell },
  { href: '/crm/renewals', label: '만기·갱신', Icon: RefreshCw },
  { href: '/crm/dm-cards', label: 'DM 카드', Icon: MessageSquareText },
  { href: '/crm/reports', label: 'PDF 리포트', Icon: FileText },
  { href: '/crm/settings', label: '설정', Icon: Settings },
]
// 휴대폰 아래 메뉴. 나머지는 '전체'에서 연다.
const TABS = [
  { href: '/crm', label: '홈', Icon: LayoutGrid },
  { href: '/crm/customers', label: '고객', Icon: Users },
  { href: '/crm/board', label: '업무', Icon: SquareKanban },
]
const isActive = (pathname: string, href: string) => (href === '/crm' ? pathname === href : pathname.startsWith(href))

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [checking, setChecking] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    const checkAndLoad = async () => {
      const redirectTo = encodeURIComponent(pathname || '/crm')
      try {
        let { data: { session } } = await supabase.auth.getSession()
        // 세션이 없으면 갱신 1회 시도 (팝업 or 탭 간 토큰 동기화 지연 대응)
        if (!session) {
          const { data: refreshed } = await supabase.auth.refreshSession()
          session = refreshed.session
        }
        if (!session) { router.replace(`/login?redirectTo=${redirectTo}`); return }

        const { data: authUser, error: authError } = await supabase.auth.getUser()
        if (authError || !authUser.user) {
          await supabase.auth.signOut().catch(() => {})
          router.replace(`/login?redirectTo=${redirectTo}`)
          return
        }
        let { data: userData } = await supabase
          .from('users').select('*').eq('id', authUser.user.id).maybeSingle()
        if (!userData) {
          try { userData = await ensureUserProfile(supabase, authUser.user) }
          catch { userData = null }
        }
        if (!userData) { router.replace(`/login?redirectTo=${redirectTo}`); return }

        const mergedUser = { ...authUser.user, ...userData, email: authUser.user.email }
        const effectiveRole = normalizeRole(mergedUser)

        if (!isApprovedUser(mergedUser)) {
          setUser({ ...mergedUser, effectiveRole, _blocked: 'pending' })
          setChecking(false)
          return
        }
        if (!canAccessCrm(mergedUser)) {
          setUser({ ...mergedUser, effectiveRole, _blocked: 'no_crm' })
          setChecking(false)
          return
        }
        setUser({ ...mergedUser, effectiveRole })
        setChecking(false)
      } catch {
        router.replace(`/login?redirectTo=${redirectTo}`)
      }
    }
    checkAndLoad()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, router])

  // 페이지 이동 시 활동 로그 기록 (fire-and-forget)
  useEffect(() => {
    if (user?.id && pathname) {
      void trackPageView(user.id, pathname)
    }
  }, [user?.id, pathname])


  if (checking) {
    return (
      <LoadingScreen />
    )
  }

  if (user?._blocked) {
    const pending = user._blocked === 'pending'
    return (
      <main className="im im-page">
        <div className="im-card im-empty">
          <b>{pending ? '승인 대기 중입니다' : '고객관리 사용 권한이 없습니다'}</b>
          <p>{pending ? '관리자가 계정을 승인하면 사용할 수 있습니다.' : '관리자에게 고객관리 권한을 요청해 주세요.'}</p>
          {pending && <p>{user?.email || ''}</p>}
          <button
            className="im-btn primary"
            onClick={async () => {
              if (!pending) { router.replace('/dashboard'); return }
              await supabase.auth.signOut()
              router.replace('/login')
            }}
          >
            {pending ? '로그아웃' : '홈으로'}
          </button>
        </div>
      </main>
    )
  }

  const advisorName = user?.name || user?.email?.split('@')[0] || '담당자'
  const closeCrmWindow = () => {
    if (window.opener) {
      window.close()
      return
    }
    router.replace('/dashboard')
  }

  return (
    <div className="crm-app">
      <aside className={`crm-sidebar im im-side${sidebarOpen ? ' open' : ''}`}>
        <div className="sb-logo">
          <div>
            <div className="sb-logo-text">시그널 고객관리</div>
            <div className="sb-logo-sub">{advisorName}{user?.phone ? ` · ${user.phone}` : ''}</div>
          </div>
          <button type="button" className="crm-side-close" aria-label="메뉴 닫기" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
        </div>

        <nav className="crm-nav" aria-label="고객관리 메뉴">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`im-nav${isActive(pathname, href) ? ' on' : ''}`} aria-current={isActive(pathname, href) ? 'page' : undefined} onClick={() => setSidebarOpen(false)}>
              <Icon aria-hidden />{label}
            </Link>
          ))}
          <button type="button" className="im-nav" onClick={() => { window.open('/coverage-pro', '_blank', 'noopener,noreferrer'); setSidebarOpen(false) }}>
            <ShieldCheck aria-hidden />보장분석 PRO<ExternalLink className="out" aria-hidden />
          </button>
        </nav>

        <div className="sb-footer"><button type="button" className="im-nav" onClick={closeCrmWindow}><X aria-hidden />고객관리 닫기</button></div>
      </aside>

      {sidebarOpen && <div className="crm-dim" onClick={() => setSidebarOpen(false)} />}

      <main className="crm-main"><div className="crm-page">{children}</div></main>

      <nav className="im im-tabbar crm-tabbar" aria-label="빠른 메뉴">
        {TABS.map(({ href, label, Icon }) => (
          <button key={href} type="button" className={isActive(pathname, href) ? 'on' : ''} onClick={() => { setSidebarOpen(false); router.push(href) }}><Icon size={21} aria-hidden />{label}</button>
        ))}
        <button type="button" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><Menu size={21} aria-hidden />전체</button>
      </nav>
    </div>
  )
}
