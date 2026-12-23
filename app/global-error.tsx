"use client"

import { useEffect, useState } from "react"

const RELOAD_KEY = "im-reloaded-at"
/** 새 버전이 배포되면 예전에 열어 둔 창은 없어진 파일을 찾다가 멈춘다. 새로고침하면 풀린다. */
const isOldVersion = (e: Error) => e.name === "ChunkLoadError" || /load(ing)? chunk|dynamically imported module|module factory is not available/i.test(e.message)

const button = { minHeight: 48, padding: "0 20px", borderRadius: 10, border: "1px solid #1A2744", fontSize: 16, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" } as const

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [path, setPath] = useState("")

  useEffect(() => {
    console.error(error)
    setPath(window.location.pathname)
    if (!isOldVersion(error)) return
    try {
      // 1분 안에 다시 났으면 새로고침으로 풀리는 문제가 아니므로 안내 화면을 보여 준다
      if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < 60_000) return
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
      window.location.reload()
    } catch { /* 저장소를 못 쓰면 버튼으로 새로고침한다 */ }
  }, [error])

  return (
    <html lang="ko">
      <body style={{ margin: 0, background: "#f5f7fa", color: "#1A2744", fontFamily: "'Pretendard Variable',Pretendard,-apple-system,sans-serif", wordBreak: "keep-all" }}>
        <title>화면을 열지 못했습니다</title>
        <main role="alert" style={{ maxWidth: 440, margin: "0 auto", padding: "18vh 24px 40px" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>화면을 열지 못했습니다</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 24px" }}>새로고침하면 대부분 해결됩니다. 저장한 자료는 그대로 있습니다. 계속 나오면 이 화면을 캡처해 관리자에게 보내 주세요.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button style={{ ...button, background: "#1A2744", color: "#fff" }} onClick={() => window.location.reload()}>새로고침</button>
            <button style={{ ...button, background: "#fff", color: "#1A2744" }} onClick={() => window.location.assign("/dashboard")}>홈으로</button>
          </div>
          <p style={{ fontSize: 13, lineHeight: 1.5, color: "#5b6780", marginTop: 28, overflowWrap: "anywhere", wordBreak: "normal" }}>
            위치: {path}<br />원인: {error.name} {error.message.slice(0, 300)}
          </p>
        </main>
      </body>
    </html>
  )
}
