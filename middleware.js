import { NextResponse } from 'next/server';

// 점검 모드
// Vercel 환경변수 MAINTENANCE_MODE 를 on 으로 두고 다시 배포하면 모든 페이지에 점검 화면이 떠요.
// off 로 바꾸거나 지우고 다시 배포하면 원래 사이트로 돌아와요.
// 점검 화면은 Supabase를 전혀 쓰지 않아서, DB·저장소가 멈춰 있어도 떠요.
// 관리자 화면(/admin)은 점검 중에도 열려요.

// 이 버전은 파일을 올리기만 하면 바로 점검 화면이 떠요. 끝내려면 이 파일을 지우세요.
const ON = true;
const MESSAGE = process.env.MAINTENANCE_MESSAGE || '더 쾌적한 홈페이지를 위해 잠시 손보고 있어요.\n곧 다시 열게요.';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const HTML = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>점검 중 | YOOBROS STUDIO</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;600;800&display=swap">
<style>
  :root { --ink: #1C1C1F; --paper: #FFFFFF; --muted: #6B6B70; --line: #E1E1DD; --point: #F2613F; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { background: var(--paper); color: var(--ink); font-family: 'Gothic A1', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; word-break: keep-all; display: flex; align-items: center; justify-content: center; padding: 32px 20px; }
  main { width: 100%; max-width: 560px; }
  .brand { display: block; font-size: 15px; font-weight: 800; letter-spacing: .3em; }
  h1 { font-size: clamp(30px, 8vw, 44px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.25; margin: 20px 0 16px; }
  p { margin: 0; font-size: 17px; line-height: 1.75; color: var(--muted); white-space: pre-line; }
  .track { display: flex; width: 180px; margin-top: 40px; }
  .track span { flex: 1; height: 26px; border: 2px solid var(--ink); border-right-width: 0; display: flex; align-items: center; justify-content: center; }
  .track span:last-child { border-right-width: 2px; }
  .track i { width: 11px; height: 11px; border-radius: 50%; background: var(--point); animation: hop 4s steps(1) infinite; opacity: 0; }
  .track span:nth-child(1) i { animation-delay: 0s; }
  .track span:nth-child(2) i { animation-delay: .8s; }
  .track span:nth-child(3) i { animation-delay: 1.6s; }
  .track span:nth-child(4) i { animation-delay: 2.4s; }
  .track span:nth-child(5) i { animation-delay: 3.2s; }
  @keyframes hop { 0% { opacity: 1; } 20% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .track i { animation: none; opacity: 0; } .track span:nth-child(3) i { opacity: 1; } }
</style>
</head>
<body>
<main>
  <span class="brand">YOOBROS GAME STUDIO</span>
  <h1>홈페이지 점검 중입니다</h1>
  <p>${esc(MESSAGE)}</p>
  <div class="track" aria-hidden="true"><span><i></i></span><span><i></i></span><span><i></i></span><span><i></i></span><span><i></i></span></div>
</main>
</body>
</html>`;

export function middleware(request) {
  // 앱에서 연결하는 방침·삭제 안내는 점검 중에도 공개합니다.
  const pathname = request.nextUrl.pathname.replace(/\/+$/, '') || '/';
  if (['/privacy', '/privacy/cursor-survivor', '/delete-account', '/terms'].includes(pathname)) return NextResponse.next();
  if (!ON) return NextResponse.next();
  // 503 + Retry-After: 검색엔진에 "잠시 점검 중"이라고 알려서 검색 순위에 영향이 없게 해요.
  return new Response(HTML, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '3600', 'Cache-Control': 'no-store' },
  });
}

export const config = {
  // 관리자 화면, API, Next.js 내부 파일, 아이콘은 점검 화면 대상에서 빼요.
  matcher: ['/((?!admin|api/|_next/|icon\\.svg|logo\\.png|og-default\\.png|favicon\\.ico).*)'],
};
