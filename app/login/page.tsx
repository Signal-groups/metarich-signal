"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabase"

const rememberedEmailKey = "insu-remembered-email"
const rememberIdKey = "insu-remember-id"
const autoLoginKey = "insu-auto-login"
const publicRedirectFallbacks = new Set(["/card-consult"])

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [rememberId, setRememberId] = useState(true)
  const [autoLogin, setAutoLogin] = useState(true)
  const [loading, setLoading] = useState(false)
  const [redirectPath, setRedirectPath] = useState("/dashboard")
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const router = useRouter()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const value = params.get("redirectTo") || "/dashboard"
    const safeRedirect = value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard"
    const nextRedirect = publicRedirectFallbacks.has(safeRedirect) ? "/dashboard" : safeRedirect
    const savedRemember = localStorage.getItem(rememberIdKey) !== "false"
    const savedAutoLogin = localStorage.getItem(autoLoginKey) === "true"
    const savedEmail = localStorage.getItem(rememberedEmailKey) || ""

    setRedirectPath(nextRedirect)
    setRememberId(savedRemember)
    setAutoLogin(savedAutoLogin)
    if (savedRemember && savedEmail) setEmail(savedEmail)

    supabase.auth.getSession()
      .then(async ({ data: { session } }) => {
        if (!session) return
        // 자동 로그인 OFF + 새 브라우저 세션 → 기존 세션 파기
        const autoLoginSaved = localStorage.getItem(autoLoginKey) === "true"
        const activeSession = sessionStorage.getItem("insu-active-session") === "true"
        if (!autoLoginSaved && !activeSession) {
          await supabase.auth.signOut()
          return
        }
        const { data: userData, error: userError } = await supabase.auth.getUser()
        if (userError || !userData.user) { await supabase.auth.signOut(); return }
        router.replace(nextRedirect)
      })
      .catch(async () => { await supabase.auth.signOut() })
  }, [router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    try {
      const loginEmail = email.trim()
      localStorage.setItem(rememberIdKey, rememberId ? "true" : "false")
      localStorage.setItem(autoLoginKey, autoLogin ? "true" : "false")
      if (rememberId) localStorage.setItem(rememberedEmailKey, loginEmail)
      else localStorage.removeItem(rememberedEmailKey)
      await supabase.auth.signOut().catch(() => {})
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password })
      if (error) setMessage({ text: error.message === "Invalid login credentials" ? "이메일 또는 비밀번호가 맞지 않습니다." : "로그인에 실패했습니다: " + error.message })
      else {
        sessionStorage.setItem("insu-active-session", "true")
        router.push(redirectPath)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async () => {
    const loginEmail = email.trim()
    if (!loginEmail) return setMessage({ text: "비밀번호를 재설정할 이메일을 먼저 입력해 주세요." })
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) setMessage({ text: error.message })
    else setMessage({ text: "비밀번호 재설정 메일을 보냈습니다.", ok: true })
  }

  return (
    <main className="im-login">
      <section className="im-login-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/bohum-logo-sidebar.png" alt="보험의 기준" />
        <div>
          <h2>고객 관리부터 리쿠르팅까지 하나로</h2>
          <dl>
            <div><dt>고객관리</dt><dd>고객 정보, 상담 기록, 일정을 한 화면에서</dd></div>
            <div><dt>보장분석</dt><dd>가입 담보 정리와 비교, 제안서 준비까지</dd></div>
            <div><dt>교육·조직</dt><dd>교육자료, 자격시험, 조직관리와 리쿠르팅</dd></div>
          </dl>
        </div>
        <small>보험설계사 전용 플랫폼 · Insu-Work Center</small>
      </section>

      <section className="im-login-form">
        <h1>로그인</h1>
        <p className="lead">보험의 기준 · Insu-Work Center</p>
        <form onSubmit={handleLogin}>
          <label className="f" htmlFor="email">이메일</label>
          <input id="email" className="im-input" type="email" autoComplete="username" enterKeyHint="next" placeholder="email@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
          <label className="f" htmlFor="password">비밀번호</label>
          <input id="password" className="im-input" type="password" autoComplete="current-password" enterKeyHint="go" value={password} onChange={e => setPassword(e.target.value)} required />
          <div className="checks">
            <label><input type="checkbox" checked={rememberId} onChange={e => setRememberId(e.target.checked)} />아이디 기억</label>
            <label title="이 기기에서 다시 접속해도 로그인 상태가 유지됩니다."><input type="checkbox" checked={autoLogin} onChange={e => setAutoLogin(e.target.checked)} />자동 로그인</label>
          </div>
          {message && <p role="alert" className={`im-login-msg ${message.ok ? "ok" : ""}`}>{message.text}</p>}
          <button type="submit" className="im-btn primary" disabled={loading}>{loading ? "확인 중" : "로그인"}</button>
          <button type="button" className="im-link" onClick={handleResetPassword}>비밀번호 찾기</button>
        </form>
        <div className="join">
          <button type="button" className="im-btn" onClick={() => router.push("/signup")}>회원가입</button>
        </div>
      </section>
    </main>
  )
}
