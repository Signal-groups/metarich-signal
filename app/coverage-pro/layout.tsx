'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { canAccessProposalGenerator, isApprovedUser } from '../../lib/roles'
import { ensureUserProfile } from '../../lib/userProfile'
import { ProposalAccess } from './ProAccess'
import './coverage-pro.css'
import LoadingScreen from '@/app/components/LoadingScreen'

export default function CoverageProLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [access, setAccess] = useState<'checking' | 'blocked' | 'failed' | 'analysis' | 'proposal'>('checking')

  useEffect(() => {
    const check = async () => {
      let { data: { session } } = await supabase.auth.getSession()

      // 세션 없으면 refreshSession 시도 (만료 토큰 갱신)
      if (!session) {
        const { data: refreshed } = await supabase.auth.refreshSession()
        session = refreshed.session
      }

      if (!session) {
        const redirectTo = encodeURIComponent(window.location.pathname + window.location.search)
        router.replace(`/login?redirectTo=${redirectTo}`)
        return
      }

      const { data, error } = await supabase.from('users').select('*').eq('id', session.user.id).maybeSingle()
      if (error) { setAccess('failed'); return }
      const profile = data ?? await ensureUserProfile(supabase, session.user).catch(() => null)
      const user = { ...profile, email: session.user.email }
      setAccess(!isApprovedUser(user) ? 'blocked' : canAccessProposalGenerator(user) ? 'proposal' : 'analysis')
    }
    void check()
  }, [router])

  if (access === 'checking') return <LoadingScreen />

  if (access === 'blocked' || access === 'failed') {
    return (
      <main className="im im-page">
        <div className="im-card im-empty">
          <b>{access === 'blocked' ? '승인 후 사용할 수 있습니다' : '사용 권한을 확인하지 못했습니다'}</b>
          <p>{access === 'blocked' ? '관리자가 계정을 승인하면 보장분석 PRO가 열립니다.' : '인터넷 연결을 확인하고 새로고침해 주세요.'}</p>
          <button type="button" className="im-btn primary" onClick={() => (access === 'blocked' ? router.replace('/dashboard') : window.location.reload())}>{access === 'blocked' ? '홈으로' : '새로고침'}</button>
        </div>
      </main>
    )
  }

  return (
    <ProposalAccess.Provider value={access === 'proposal'}>
      <div className="coverage-pro-shell">{children}</div>
    </ProposalAccess.Provider>
  )
}
