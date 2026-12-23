// 정적 페이지용 로딩 화면. app/components/LoadingScreen.tsx 와 같은 모양으로 맞춘다.
(function () {
  var el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#1a2744;color:#fff;text-align:center;transition:opacity .2s';
  el.innerHTML = '<style>@import url("https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap")</style>' +
    '<img src="/loading.svg" alt="" width="132" height="132">' +
    '<strong style="margin-top:24px;font:400 60px/1.2 \'Nanum Pen Script\',cursive">보험의 기준</strong>' +
    '<p style="margin:10px 0 0;color:rgba(255,255,255,.72);font-size:15px">잠시만 기다려 주세요</p>';
  document.body.appendChild(el);
  var started = Date.now(), closed = false;
  function hide() {
    if (closed) return;
    closed = true;
    setTimeout(function () { el.style.opacity = 0; setTimeout(function () { el.remove(); }, 200); }, Math.max(0, 500 - (Date.now() - started)));
  }
  if (document.readyState === 'complete') hide(); else window.addEventListener('load', hide);
  setTimeout(hide, 8000); // 외부 글꼴 등이 늦어도 화면을 막지 않는다
})();
