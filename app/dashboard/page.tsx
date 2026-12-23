"use client"

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Dashboard Page (Main Entry) - Sidebar Sync & Route Fix
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import React, { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabase"

import Sidebar from "./components/Sidebar"
import AgentView from "./components/AgentView"
import MasterView from "./components/MasterView"
import LeaderView from "./components/LeaderView"
import ManagerView from "./components/ManagerView"
import BrandingAIPage from "./components/BrandingAIPage"
import ProductStrategyBoard from "./components/ProductStrategyBoard"
import Home from "./components/Home"
import { CONSULTING_TOOLS, type ConsultingTool, DEFAULT_MENU_STATUS } from "../../lib/consultingTools"
import { MENU_LAYOUT_KEY, type MenuLayout, defaultMenuLayout, isToolHidden, parseMenuLayout } from "../../lib/menuLayout"
import { normalizeRole, isApprovedUser, canAccessBranding, canAccessOffice, canAccessCrm, canAccessProposalGenerator } from "../../lib/roles"
import { ensureUserProfile } from "../../lib/userProfile"
import LoadingScreen from "@/app/components/LoadingScreen"

// ── 공지사항 팝업 모달 ────────────────────────────────────────────────────
function AnnouncementModal({ item, onClose, onSave, onDelete, isMaster }: {
  item: any; onClose: () => void; onSave?: (id: string, title: string, content: string) => void; onDelete?: (id: string) => void; isMaster: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [content, setContent] = useState(item.content)
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,20,40,0.45)" }}
      onClick={onClose}>
      <div style={{ background: "white", borderRadius: 14, maxWidth: 520, width: "calc(100% - 32px)", padding: "28px 28px 24px", boxShadow: "0 8px 40px rgba(0,0,0,0.18)", position: "relative", maxHeight: "80vh", overflowY: "auto" }}
        onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: "absolute", top: 8, right: 8, background: "none", border: "none", cursor: "pointer", fontSize: 24, width: 44, height: 44, color: "#46526a" }} aria-label="닫기">×</button>
        {editing ? (
          <>
            <input value={title} onChange={e => setTitle(e.target.value)}
              style={{ width: "100%", fontSize: 16, fontWeight: 700, color: "#1a2d42", border: "1px solid #c5d8ec", borderRadius: 8, padding: "8px 10px", marginBottom: 12, fontFamily: "inherit", boxSizing: "border-box" }} />
            <textarea value={content} onChange={e => setContent(e.target.value)} rows={8}
              style={{ width: "100%", fontSize: 13, color: "#2a3f55", border: "1px solid #c5d8ec", borderRadius: 8, padding: "8px 10px", fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", lineHeight: 1.7 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button onClick={() => setEditing(false)} style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid #d4e0eb", background: "white", color: "#5a7a92", cursor: "pointer", fontFamily: "inherit", fontSize: 13 }}>취소</button>
              <button onClick={() => { onSave?.(item.id, title, content); setEditing(false) }}
                style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: "#1a2744", color: "white", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600 }}>저장</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ fontSize: 11, color: item.category === 'update' ? "#0f6e56" : "#185fa5", fontWeight: 600, marginBottom: 8, background: item.category === 'update' ? "#e1f5ee" : "#eef4fb", display: "inline-block", padding: "2px 8px", borderRadius: 12 }}>
              {item.category === 'update' ? '업데이트' : '공지사항'}
            </p>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "#1a2d42", marginBottom: 14 }}>{title}</h3>
            <p style={{ fontSize: 15, color: "#2a3f55", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{content}</p>
            <p style={{ fontSize: 11, color: "#9ab4c8", marginTop: 16 }}>{item.created_at ? new Date(item.created_at).toLocaleDateString('ko-KR') : ''}</p>
            {isMaster && (
              <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                <button onClick={() => setEditing(true)}
                  style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid #c5d8ec", background: "#f4f8fd", color: "#185fa5", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600 }}>
                  수정
                </button>
                <button onClick={() => {
                    if (!confirm("정말 삭제하시겠습니까?")) return;
                    onDelete?.(item.id);
                    onClose();
                  }}
                  style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid #fcc", background: "#fff5f5", color: "#c0392b", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600 }}>
                  삭제
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const initializedRef = useRef(false);   // init 완료 여부 — 팝업창 TOKEN_REFRESHED 재초기화 방지
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'office' | 'consulting'>('consulting');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [menuStatus, setMenuStatus] = useState<any>({});
  const [menuLayout, setMenuLayout] = useState<MenuLayout>(() => defaultMenuLayout());
  // 공지사항
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<any | null>(null);
  // 즐겨찾기
  const [favorites, setFavorites] = useState<string[]>([]);
  const [isFavEditMode, setIsFavEditMode] = useState(false);
  const [recentCustomers, setRecentCustomers] = useState<any[]>([]);
  const [showNoticePopup, setShowNoticePopup] = useState(false);
  const [noticePopupTab, setNoticePopupTab] = useState<'notice' | 'update'>('notice');
  // 마스터 전용: 일반/프로 미리보기 토글
  const [masterPreviewMode, setMasterPreviewMode] = useState<'pro' | 'general'>('pro');

  const init = useCallback(async () => {
    try {
      // 1. 세션 확인 — null이면 refresh 1회 시도 후 재확인
      let { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        session = refreshed.session;
      }
      if (!session) return router.replace("/login");

      // 2. session.user.id로 직접 사용 (getUser() 불필요 — 네트워크 1회 절약)
      const userId = session.user?.id;
      if (!userId) { await supabase.auth.signOut().catch(() => {}); return router.replace("/login"); }

      // 3. DB 사용자 정보 조회
      let { data: userInfo } = await supabase.from("users").select("*").eq("id", userId).maybeSingle();
      if (!userInfo) {
        try {
          userInfo = await ensureUserProfile(supabase, session.user);
        } catch {
          userInfo = null;
        }
      }
      if (!userInfo) return router.replace("/login");

      const [{ data: layoutSetting }, { data: booleanSettings }, { data: annData }] = await Promise.all([
        supabase.from("team_settings").select("value").eq("key", MENU_LAYOUT_KEY).maybeSingle(),
        supabase.from("team_settings").select("key, value").in("value", ["true", "false"]),
        supabase.from("announcements").select("*").eq("is_active", true).order("created_at", { ascending: false }),
      ]);
      if (annData) setAnnouncements(annData);
      const layoutValue = layoutSetting?.value;
      setMenuLayout(parseMenuLayout(layoutValue));
      const statusMap = booleanSettings?.reduce((acc: any, curr: any) => {
        if (curr.value === "true" || curr.value === "false") acc[curr.key] = curr.value === "true";
        return acc;
      }, { ...DEFAULT_MENU_STATUS }) || { ...DEFAULT_MENU_STATUS };

      const effectiveRole = normalizeRole(userInfo);
      const hydratedUser = { ...userInfo, effectiveRole };
      setMenuStatus(statusMap);
      setUser(hydratedUser);

      // 즐겨찾기 로드 (사용자별 localStorage)
      try {
        const defaultFavorites = canAccessCrm(hydratedUser)
          ? ["show_first_coverage_check", "show_insu", ...(canAccessProposalGenerator(hydratedUser) ? ["show_proposal"] : []), "show_financial_portfolio"]
          : ["show_dm", "show_premium_compare", "show_surgery", "show_disease", "show_cont", "show_coverage_stats"];
        const savedFavs = localStorage.getItem(`mr-favorites-${userId}`);
        if (savedFavs) {
          const parsedFavs = JSON.parse(savedFavs).filter((id: string) => id !== "show_exam");
          setFavorites(parsedFavs);
        } else {
          setFavorites(defaultFavorites);
          localStorage.setItem(`mr-favorites-${userId}`, JSON.stringify(defaultFavorites));
        }
      } catch { /* ignore */ }

      if (canAccessCrm(hydratedUser)) {
        const { data: recentCustomerData } = await supabase
          .from("customers")
          .select("*")
          .eq("advisor_id", userId)
          .is("deleted_at", null)
          .order("join_date", { ascending: false })
          .limit(5);

        setRecentCustomers(recentCustomerData || []);
      } else {
        setRecentCustomers([]);
      }

      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()
      if (urlParams.get("tab") === "branding" && canAccessBranding(hydratedUser)) {
        setActiveTab("branding");
        setViewMode("consulting");
      }

      if (effectiveRole !== 'guest' && isApprovedUser(userInfo) && urlParams.get('mode') === 'office') {
        setViewMode('office');
      }

      initializedRef.current = true;
      setLoading(false);
    } catch {
      // 네트워크 오류 등 예외 상황 — 로딩만 해제, 로그인 redirect 안 함
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    init();

    // 토큰 갱신 이벤트 감지 — 세션 복원 시 자동 재초기화
    // ⚠️ 이미 초기화 완료된 경우(팝업창 열린 후 TOKEN_REFRESHED)에는 재초기화 생략 — 도구 사라짐 방지
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "TOKEN_REFRESHED" && initializedRef.current) return;
      if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") {
        init();
      }
      if (event === "SIGNED_OUT") {
        // ⚠️ 팝업창(DM, 브랜딩 등)의 토큰 갱신 시 부모창에도 SIGNED_OUT 이벤트가
        // 잠깐 발화될 수 있음. 실제 세션 여부를 확인한 뒤 로그인으로 이동.
        setTimeout(async () => {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) router.replace("/login");
        }, 800);
      }
    });

    return () => subscription.unsubscribe();
  }, [init, router]);

  // ✅ [네비게이션 통합 핸들러] 모든 도구는 새 창으로 열리도록 일치화
  const toggleFavorite = (toolId: string) => {
    setFavorites(prev => {
      const next = prev.includes(toolId) ? prev.filter(id => id !== toolId) : [...prev, toolId];
      if (user?.id) localStorage.setItem(`mr-favorites-${user.id}`, JSON.stringify(next));
      return next;
    });
  };

  // 즐겨찾기 순서 변경 (드래그앤드롭)
  const reorderFavorites = (newIds: string[]) => {
    setFavorites(newIds);
    if (user?.id) localStorage.setItem(`mr-favorites-${user.id}`, JSON.stringify(newIds));
  };

  const saveAnnouncement = async (id: string, title: string, content: string) => {
    await supabase.from("announcements").update({ title, content, updated_at: new Date().toISOString() }).eq("id", id);
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, title, content } : a));
    setSelectedAnnouncement((prev: any) => prev?.id === id ? { ...prev, title, content } : prev);
  };

  const deleteAnnouncement = async (id: string) => {
    if (id.startsWith('new-')) {
      setAnnouncements(prev => prev.filter(a => a.id !== id));
      return;
    }
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (!error) {
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } else {
      // delete 권한 없을 때 is_active=false 폴백
      await supabase.from("announcements").update({ is_active: false }).eq("id", id);
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    }
  };

  const addAnnouncement = async (category: 'notice' | 'update') => {
    const defaultTitle = category === 'notice' ? '새 공지사항' : '새 업데이트 소식';
    const { data } = await supabase.from("announcements").insert({ title: defaultTitle, content: '내용을 입력하세요.', category, created_by: user?.id, is_active: true }).select().single();
    if (data) {
      setAnnouncements(prev => [data, ...prev]);
      setSelectedAnnouncement(data);
    }
  };

  const handleNavigation = (item: ConsultingTool) => {
    const { url } = item;
    if (!url) return;

    // 1. 탭 전환 (계산기 등 내부 탭)
    if (url.startsWith('tab:')) {
      const targetTab = url.split(':')[1];
      setActiveTab(targetTab);
      return;
    }

    // ✅ 2. 모든 링크(내부/외부/HTML)를 새 창으로 열기 (사이드바 로직과 동기화)
    const finalUrl = url.startsWith('/') 
      ? `${window.location.origin}${url}` 
      : (url.startsWith('http') ? url : `https://${url}`);

    if (item.chromeRecommended) {
      navigator.clipboard?.writeText(finalUrl).catch(() => {});
      alert("숨은 보험금 찾기 링크를 복사했습니다.\n크롬을 열고 주소창에 붙여넣어 접속해주세요.\n\n" + finalUrl);
      return;
    }

    window.open(finalUrl, "_blank", "noopener,noreferrer");
  };

  if (loading || !user) return <LoadingScreen />;

  const userRole = normalizeRole(user);
  const isMaster = userRole === 'master';
  const isHeadquarters = userRole === 'headquarters';
  const isLeader = userRole === 'leader';
  const isManager = userRole === 'manager';
  
  const isApproved = isApprovedUser(user);
  const isGuest = !isApproved;

  // 공지 카운트 — 컴포넌트 전역 
  const noticeCnt = announcements.filter(a => a.category === 'notice').length;
  const updateCnt = announcements.filter(a => a.category === 'update').length;
  const canUseOffice = canAccessOffice(user);
  const canUseCrm = canAccessCrm(user);
  const visibleConsultingTools = CONSULTING_TOOLS.filter((m) => {
    if (isToolHidden(menuLayout, m.id)) return false;
    if (m.placement === "office") return false;
    if (!isApproved && m.category === "face") return false;
    if (!isApproved) return m.guestVisible === true;
    // "office" 접근 레벨: 설계사 이상 + 사무실업무(office_access) 체크된 경우만 노출. fixed=true 항목은 항상 노출
    if (m.access === "admin") return canAccessProposalGenerator(user);
    if (m.access === "office") return canUseOffice && (m.fixed || menuStatus[m.id] !== false);
    // fixed=true 항목은 menuStatus 무시 — 항상 노출 (대면상담 6개 도구 클릭 후 사라지는 문제 방지)
    if (m.access === "guest_approved") return m.fixed || menuStatus[m.id] !== false;
    if (m.access === "approved") return !isGuest && (m.fixed || menuStatus[m.id] !== false);
    return m.access === "public";
  });


  return (
    <div className="dashboard-shell min-h-screen bg-[#f5f7fa] flex flex-col lg:flex-row overflow-x-hidden [overflow-wrap:anywhere] [text-wrap:pretty] [word-break:keep-all]">
      {/* ── 공지·업데이트 통합 팝업 ── */}
      {showNoticePopup && (
        <div style={{ position:"fixed",inset:0,zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(10,20,40,0.45)" }}
          onClick={() => setShowNoticePopup(false)}>
          <div style={{ background:"white",borderRadius:16,maxWidth:540,width:"calc(100% - 32px)",padding:"0",boxShadow:"0 8px 40px rgba(0,0,0,0.18)",overflow:"hidden",maxHeight:"78vh",display:"flex",flexDirection:"column" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display:"flex",borderBottom:"1px solid #eef3f8",padding:"16px 20px 0" }}>
              <div style={{ display:"flex",gap:0,flex:1 }}>
                {(['notice','update'] as const).map(tab => (
                  <button key={tab} onClick={() => setNoticePopupTab(tab)}
                    style={{ padding:"10px 20px",fontSize:15,fontWeight:900,border:"none",background:"none",cursor:"pointer",borderBottom: noticePopupTab === tab ? "2.5px solid #1a2744" : "2.5px solid transparent",color: noticePopupTab === tab ? "#1a2744" : "#66718a",transition:"all 0.15s",fontFamily:"inherit",position:"relative" }}>
                    {tab === 'notice' ? '공지사항' : '업데이트'}
                    {tab === 'notice' && noticeCnt > 0 && (
                      <span style={{ position:"absolute",top:4,right:4,background:"#e63946",color:"white",borderRadius:"50%",width:16,height:16,display:"grid",placeItems:"center",fontSize:10,fontWeight:900 }}>{noticeCnt}</span>
                    )}
                    {tab === 'update' && updateCnt > 0 && (
                      <span style={{ position:"absolute",top:4,right:4,background:"#0f6e56",color:"white",borderRadius:"50%",width:16,height:16,display:"grid",placeItems:"center",fontSize:10,fontWeight:900 }}>{updateCnt}</span>
                    )}
                  </button>
                ))}
              </div>
              <div style={{ display:"flex",gap:6,alignItems:"center",paddingBottom:8 }}>
                {isMaster && (
                  <button onClick={() => { addAnnouncement(noticePopupTab); setShowNoticePopup(false); }}
                    style={{ fontSize:13,minHeight:36,fontWeight:700,color: noticePopupTab === 'notice' ? "#1b54ad" : "#0f6e56",background: noticePopupTab === 'notice' ? "#eef4fb" : "#e1f5ee",border:"none",borderRadius:8,padding:"3px 10px",cursor:"pointer",fontFamily:"inherit" }}>
                    + 추가
                  </button>
                )}
                <button aria-label="닫기" onClick={() => setShowNoticePopup(false)}
                  style={{ background:"none",border:"none",cursor:"pointer",fontSize:24,color:"#46526a",width:44,height:40,lineHeight:1 }}>×</button>
              </div>
            </div>
            <div style={{ overflowY:"auto",padding:"12px 20px 20px",flex:1 }}>
              {announcements.filter(a => a.category === noticePopupTab).length === 0 ? (
                <p style={{ fontSize:13,color:"#66718a",fontWeight:700,marginTop:12 }}>
                  {noticePopupTab === 'notice' ? '공지사항이 없습니다.' : '업데이트 소식이 없습니다.'}
                </p>
              ) : announcements.filter(a => a.category === noticePopupTab).map(ann => (
                <button key={ann.id} onClick={() => { setSelectedAnnouncement(ann); setShowNoticePopup(false); }}
                  style={{ display:"block",width:"100%",textAlign:"left",padding:"12px 0",borderBottom:"1px solid #eef3f8",background:"none",border:"none",cursor:"pointer",fontFamily:"inherit" }}>
                  {noticePopupTab === 'update' && (
                    <span style={{ background:"#dcfce7",color:"#15803d",fontSize:9,fontWeight:900,borderRadius:12,padding:"2px 8px",marginRight:8 }}>NEW</span>
                  )}
                  <span style={{ fontSize:15,fontWeight:700,color:"#10203a" }}>{ann.title.replace(/^\[.*?\]\s*/, '')}</span>
                  <p style={{ fontSize:13,color:"#66718a",marginTop:4 }}>{new Date(ann.created_at).toLocaleDateString("ko-KR")}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {selectedAnnouncement && (
        <AnnouncementModal
          item={selectedAnnouncement}
          onClose={() => setSelectedAnnouncement(null)}
          onSave={saveAnnouncement}
          onDelete={deleteAnnouncement}
          isMaster={isMaster}
        />
      )}

      <Sidebar
        user={user}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        mode={viewMode}
        onBack={undefined}
        externalMenuStatus={menuStatus}
        onMenuStatusChange={setMenuStatus}
        menuLayout={menuLayout}
        onMenuLayoutChange={setMenuLayout}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        onOpenOffice={() => { setViewMode('office'); setActiveTab(null); }}
        onOpenConsulting={() => { setViewMode('consulting'); setActiveTab(null); }}
        onTabChange={(val: string) => setActiveTab(val.startsWith('tab:') ? val.split(':')[1] : val)}
        activeTab={activeTab}
        recentCustomers={recentCustomers}
      />

      <main className="dashboard-main flex-1 min-w-0 p-5 pb-28 sm:p-7 lg:ml-[260px] lg:p-10 xl:p-12 2xl:p-14">
        {isMaster && viewMode === 'consulting' && !activeTab && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <div style={{ display: 'inline-flex', background: '#e8eef5', borderRadius: 10, padding: 3, gap: 2 }}>
              {(['pro', 'general'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setMasterPreviewMode(mode)}
                  style={{
                    padding: '6px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                    background: masterPreviewMode === mode ? '#1a2744' : 'transparent',
                    color: masterPreviewMode === mode ? '#fff' : '#4b5d76',
                    transition: 'all 0.15s', fontFamily: 'inherit',
                  }}
                >
                  {mode === 'pro' ? '프로 보기' : '일반 보기'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="dashboard-content mx-auto max-w-[1520px] min-w-0">
          {activeTab === 'strategy' ? (
            <ProductStrategyBoard user={user} />
          ) : activeTab === 'branding' ? (
            <BrandingAIPage user={user} />
          ) : viewMode === 'office' ? (
            isGuest || !isApproved ? (
              <div className="flex flex-col items-center justify-center py-28 gap-4 text-center">
                <div className="text-5xl">{isGuest ? '⛔' : '⏳'}</div>
                <p className="text-xl font-black text-slate-700">
                  {isGuest ? '타사 게스트 계정은 사무실 업무를 이용할 수 없습니다' : '관리자 승인 후 이용 가능합니다'}
                </p>
              </div>
            ) : (
              (() => {
                const props = { user, selectedDate, onTabChange: setActiveTab, currentUserRole: userRole };
                if (isMaster || isHeadquarters) return <MasterView {...props} />;
                if (isLeader) return <LeaderView {...props} />;
                if (isManager) return <ManagerView {...props} />;
                return <AgentView {...props} />;
              })()
            )
          ) : (() => {
            // 고객관리(CRM) 권한이 있으면 오늘 업무·고객 찾기가 추가된다. 마스터는 두 화면을 전환해 볼 수 있다.
            return (
              <Home
                user={user}
                pro={isMaster ? masterPreviewMode === 'pro' : canUseCrm}
                canUseCrm={canUseCrm}
                isApproved={isApproved}
                announcements={announcements}
                favorites={favorites}
                isFavEditMode={isFavEditMode}
                visibleTools={visibleConsultingTools}
                onFavEditToggle={() => setIsFavEditMode(!isFavEditMode)}
                onFavToggle={toggleFavorite}
                onFavReorder={reorderFavorites}
                onNavigate={handleNavigation}
                onNoticeClick={() => { setShowNoticePopup(true); setNoticePopupTab('notice') }}
                onStrategyClick={() => setActiveTab('strategy')}
              />
            )
          })()}
        </div>

      </main>
    </div>
  )
}
