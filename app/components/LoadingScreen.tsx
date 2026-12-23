/**
 * 보험의 기준 — 공통 로딩 화면 (모양은 app/ui.css 의 .im-loading, 그림은 public/loading.svg)
 * - 기본: 화면 전체를 덮는다. 화면 이동(ClientLayout)과 자료를 기다리는 화면이 같은 모습이라 이어져 보인다.
 * - inline: 화면 일부(목록·카드)만 기다릴 때 그 자리에 작게 보여 준다.
 * React 밖의 정적 페이지(public/*.html)는 public/loading.js 가 같은 모양을 띄운다.
 */
export default function LoadingScreen({ message = "잠시만 기다려 주세요", inline = false }: { message?: string; inline?: boolean }) {
  return (
    <div className={inline ? "im-loading-inline" : "im-loading"} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/loading.svg" alt="" />
      {!inline && <strong>보험의 기준</strong>}
      <p>{message}</p>
    </div>
  )
}
