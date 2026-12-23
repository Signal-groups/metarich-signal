"use client"

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/immutability */

import { useState, useEffect, useMemo } from "react"
import type React from "react"
import Calendar from "react-calendar"
import 'react-calendar/dist/Calendar.css'
import {
  BookOpen, Bot, Building2, ClipboardList, FileText, GraduationCap, House, LayoutGrid, Menu,
  MessageSquareText, Palette, Search, Settings, ShieldCheck, Smartphone, UserCog, Users, X,
} from "lucide-react"
import { supabase } from "../../../lib/supabase"
import { useRouter } from "next/navigation"
import { CONSULTING_TOOLS, CONSULTING_TOOL_GROUPS, DEFAULT_MENU_STATUS } from "../../../lib/consultingTools"
import { MENU_LAYOUT_KEY, MENU_LAYOUT_LABELS, type MenuLayout, type MenuLayoutZone, defaultMenuLayout, isToolHidden, normalizeMenuLayout, orderToolsByLayout } from "../../../lib/menuLayout"
import { canAccessCrm, canAccessOffice, canAccessClaim, canAccessBranding, canAccessProposalGenerator, normalizeRole, isApprovedUser } from "../../../lib/roles"
import LibrarySearchPopup from "./LibrarySearchPopup"
import ToolIcon from "./ToolIcon"

export default function Sidebar({
  user, selectedDate, onDateChange, mode, onBack,
  externalMenuStatus, onMenuStatusChange, onTabChange, activeTab,
  isOpen, setIsOpen, onOpenOffice, onOpenConsulting,
  menuLayout, onMenuLayoutChange, recentCustomers
}: any) {
  const router = useRouter();
  
  const [dailyAdminNotice, setDailyAdminNotice] = useState("");
  const [threeMonthAvg, setThreeMonthAvg] = useState({ amt: 0, cnt: 0 });
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [isLibrarySearchOpen, setIsLibrarySearchOpen] = useState(false);
  const dateStr = selectedDate.toLocaleDateString('en-CA');

  const currentRole = normalizeRole(user);
  const isMaster = currentRole === 'master';
  const isLeader = currentRole === 'leader' || currentRole === 'headquarters';
  const isManager = currentRole === 'manager';
  const isAgent = currentRole === 'agent' || isManager || isLeader || isMaster;
  
  const isAdmin = isMaster;
  const isStaff = isAgent;
  const isApproved = isApprovedUser(user);
  const canUseOffice = canAccessOffice(user);
  const canUseCrm = canAccessCrm(user);
  const canUseClaim = canAccessClaim(user);
  const canUseBranding = canAccessBranding(user);

  const [menuStatus, setMenuStatus] = useState<any>(externalMenuStatus || DEFAULT_MENU_STATUS);
  const [isEditMode, setIsEditMode] = useState(false);
  const [menuModalTab, setMenuModalTab] = useState<'tools' | 'layout'>('tools');
  const activeMenuLayout = useMemo(() => normalizeMenuLayout(menuLayout), [menuLayout]);
  const [layoutDraft, setLayoutDraft] = useState<MenuLayout>(() => activeMenuLayout);
  const [draggedTool, setDraggedTool] = useState<{ id: string; from: MenuLayoutZone } | null>(null);
  useEffect(() => {
    if (isApproved) {
      fetchDailyData();
      fetch3MonthAvg();
    }
    fetchMenuSettings();
    // 시험 허브 오답노트가 사용자별로 분리되도록 localStorage에 사용자 정보 저장
    if (user?.id) {
      try {
        localStorage.setItem('mrsg_uid', user.id);
        localStorage.setItem('mrsg_uname', user?.name || '사용자');
      } catch(e) { /* ignore */ }
    }
  }, [dateStr, user?.id, isApproved]);

  useEffect(() => {
    if (externalMenuStatus) setMenuStatus(externalMenuStatus);
  }, [externalMenuStatus]);

  useEffect(() => {
    if (isConsultModalOpen) setLayoutDraft(activeMenuLayout);
  }, [activeMenuLayout, isConsultModalOpen]);

  async function fetchMenuSettings() {
    const { data } = await supabase
      .from("team_settings")
      .select("key, value")
      .in("value", ["true", "false"]);
    if (data) {
      const settings = data.reduce((acc: any, curr: any) => {
        if (curr.value === "true" || curr.value === "false") acc[curr.key] = curr.value === "true";
        return acc;
      }, {});
      setMenuStatus((prev: any) => ({ ...prev, ...settings }));
      if (onMenuStatusChange) onMenuStatusChange(settings);
    }
  }

  const toggleMenu = async (key: string) => {
    if (!isAdmin) return; 
    const newValue = !((menuStatus as any)[key]);
    const updatedStatus = { ...menuStatus, [key]: newValue };
    setMenuStatus(updatedStatus);
    if (onMenuStatusChange) onMenuStatusChange(updatedStatus);
    await supabase.from("team_settings").upsert({ key: key, value: String(newValue) }, { onConflict: 'key' });
  };

  async function fetchDailyData() {
    const { data } = await supabase.from("team_settings").select("value").eq("key", `daily_instruction_${dateStr}`).maybeSingle();
    setDailyAdminNotice(data ? data.value : "해당 날짜의 전달사항이 없습니다.");
  }

  async function fetch3MonthAvg() {
    const d = new Date(selectedDate);
    const startOfRange = new Date(d.getFullYear(), d.getMonth() - 2, 1).toISOString().split('T')[0];
    const endOfRange = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString().split('T')[0];
    let queryBuilder = supabase.from("daily_perf").select("contract_amt, contract_cnt, user_id, date").gte("date", startOfRange).lt("date", endOfRange);
    if (!isMaster && !isLeader) queryBuilder = queryBuilder.eq("user_id", user?.id);
    const { data } = await queryBuilder; 
    if (data && data.length > 0) {
      const totalAmt = data.reduce((acc, curr) => acc + (Number(curr.contract_amt) || 0), 0);
      const totalCnt = data.reduce((acc, curr) => acc + (Number(curr.contract_cnt) || 0), 0);
      setThreeMonthAvg({ amt: Math.round(totalAmt / 3), cnt: Number((totalCnt / 3).toFixed(1)) });
    }
  }

  const saveDailyNotice = async (val: string) => {
    if (!isAdmin) return;
    setDailyAdminNotice(val);
    await supabase.from("team_settings").upsert({ key: `daily_instruction_${dateStr}`, value: val }, { onConflict: 'key' });
  };

  const consultTools = CONSULTING_TOOLS.filter((tool) => tool.placement !== "office");
  const visibleConsultTools = consultTools.filter((tool) => {
    if (isToolHidden(activeMenuLayout, tool.id)) return false;
    if (!isApproved && tool.category === "face") return false;
    if (tool.staffOnly && !isApproved) return false;
    if (!isApproved) return tool.guestVisible === true;
    // "office" 접근 레벨: 설계사 이상 + 사무실업무(office_access) 체크된 경우만 노출. fixed=true 항목은 항상 노출
    if (tool.access === "admin") return canAccessProposalGenerator(user);
    if (tool.access === "office") return canUseOffice && (tool.fixed || menuStatus[tool.id] || isEditMode);
    if (tool.access === "approved") return isStaff && (tool.fixed || menuStatus[tool.id] || isEditMode);
    if (tool.access === "guest_approved") return isApproved && (tool.fixed || menuStatus[tool.id] || isEditMode);
    return tool.access === "public";
  });
  const sidebarLayoutTools = orderToolsByLayout(
    visibleConsultTools.filter((tool) => activeMenuLayout.desktopSidebar.includes(tool.id)),
    activeMenuLayout.desktopSidebar
  );
  const quickTools = sidebarLayoutTools.filter((tool) => !["show_dm", "show_exam"].includes(tool.id));

  const moveLayoutTool = (toolId: string, targetZone: MenuLayoutZone) => {
    setLayoutDraft((prev) => {
      const next = normalizeMenuLayout(prev);
      const zonesToEdit: MenuLayoutZone[] =
        targetZone === "hidden"
          ? ["desktopHome", "desktopSidebar", "mobileQuick", "mobileMore", "hidden"]
          : targetZone === "desktopHome" || targetZone === "desktopSidebar"
            ? ["desktopHome", "desktopSidebar", "hidden"]
            : ["mobileQuick", "mobileMore", "hidden"];
      zonesToEdit.forEach((zone) => {
        next[zone] = next[zone].filter((id) => id !== toolId);
      });
      next[targetZone] = [...next[targetZone], toolId];
      return normalizeMenuLayout(next);
    });
  };

  const saveMenuLayout = async () => {
    if (!isMaster) return;
    const normalized = normalizeMenuLayout(layoutDraft);
    setLayoutDraft(normalized);
    onMenuLayoutChange?.(normalized);
    await supabase
      .from("team_settings")
      .upsert({ key: MENU_LAYOUT_KEY, value: JSON.stringify(normalized) }, { onConflict: "key" });
    alert("메뉴 배치가 저장되었습니다.");
  };

  const resetMenuLayout = () => {
    setLayoutDraft(defaultMenuLayout());
  };

  const layoutZones: MenuLayoutZone[] = ["desktopHome", "desktopSidebar", "mobileQuick", "mobileMore", "hidden"];

  const getLayoutTool = (toolId: string) => CONSULTING_TOOLS.find((tool) => tool.id === toolId);

  const handleLinkClick = (item: any) => {
    if (isEditMode) return; 

    if (item.url && item.url.startsWith('tab:')) {
      const targetTab = item.url.split(':')[1];
      if (onTabChange) onTabChange(targetTab);
      setIsOpen(false);
      setIsConsultModalOpen(false);
      return;
    }

    if (item.url) {
      let finalUrl = "";

      if (item.url.startsWith('http')) {
        finalUrl = item.url;
      } else {
        // ✅ [수정] 경로가 슬래시(/)로 시작하도록 보정하여 도메인과 결합
        const cleanPath = item.url.startsWith('/') ? item.url : `/${item.url}`;
        finalUrl = `${window.location.origin}${cleanPath}`;
      }

      if (item.chromeRecommended) {
        navigator.clipboard?.writeText(finalUrl).catch(() => {});
        alert("숨은 보험금 찾기 링크를 복사했습니다.\n크롬을 열고 주소창에 붙여넣어 접속해주세요.\n\n" + finalUrl);
        setIsOpen(false);
        setIsConsultModalOpen(false);
        return;
      }

      window.open(finalUrl, "_blank", "noopener,noreferrer");

      setIsOpen(false);
      setIsConsultModalOpen(false);
      return;
    }
  };

  const openContentStudio = () => {
    const popup = window.open(
      `${window.location.origin}/dm`,
      "metarich-dm",
      "width=1280,height=920,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes"
    );
    if (!popup) window.open(`${window.location.origin}/dm`, "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  const openCustomerSupportApp = () => {
    window.open("https://drive.google.com/file/d/1VWrxYq8sal3CB-c7eRv-mKQOocfw_IIa/view?usp=sharing", "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  const openCrm = () => {
    window.open("/crm", "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  const openInsuranceLibrary = () => {
    setIsLibrarySearchOpen(true);
    setIsOpen(false);
  };

  const openExamHub = () => {
    window.open(`${window.location.origin}/exam-hub/index.html`, "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  const showClaimAutomationStatus = () => {
    alert("보험금 청구 자동화는 준비 중입니다. 현재는 마스터만 진행 상태를 확인할 수 있습니다.");
    setIsOpen(false);
  };

  const showAiAutomationStatus = () => {
    alert("AI 자동화 도구는 준비 중입니다. 카카오 자동전송, 네이버 키워드 분석, 금소법 검토 기능을 순차 검토 중입니다.");
    setIsOpen(false);
  };

  const openOffice = () => {
    if (onOpenOffice) onOpenOffice();
    else router.push('/dashboard');
    setIsOpen(false);
  };

  const openConsulting = () => {
    if (onOpenConsulting) onOpenConsulting();
    setIsOpen(false);
  };

  return (
    <>
      <aside className={`im im-side fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col transition-transform duration-300 lg:w-[260px] lg:transition-none lg:visible lg:translate-x-0 ${isOpen ? 'translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="flex h-full flex-col">
          <div className="flex flex-shrink-0 items-center justify-between px-5 pb-3 pt-5">
            <img src="/bohum-logo-sidebar.png" alt="보험의 기준" className="block h-[50px] w-auto object-contain" />
            <button aria-label="메뉴 닫기" onClick={() => setIsOpen(false)} className="grid h-11 w-11 place-items-center rounded-lg text-white/80 hover:bg-white/10 lg:hidden">
              <X size={22} aria-hidden />
            </button>
          </div>

          <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-2">
            <nav aria-label="주 메뉴">
              <NavItem icon={<House />} label="홈" active={mode === 'consulting' && !activeTab} onClick={openConsulting} />
              <NavItem icon={<Building2 />} label="보험회사 공시실" onClick={() => {
                window.open(`${window.location.origin}/gongsi.html`, "_blank", "noopener,noreferrer");
                setIsOpen(false);
              }} />
              {canUseOffice && <NavItem icon={<ClipboardList />} label="사무실업무" active={mode === 'office'} onClick={openOffice} />}
              {canUseCrm && <NavItem icon={<Users />} label="고객관리" onClick={openCrm} />}
              {isApproved && <NavItem icon={<MessageSquareText />} label="고객 DM 발송" onClick={openContentStudio} />}
              <NavItem icon={<Search />} label="자료조회" onClick={openInsuranceLibrary} />
              <NavItem icon={<GraduationCap />} label="자격시험" onClick={openExamHub} />
              {!canUseCrm && (
                <NavItem icon={<BookOpen />} label="사용가이드" onClick={() => {
                  window.open("/guide.html", "_blank", "width=1100,height=800,menubar=no,toolbar=no,location=no");
                  setIsOpen(false);
                }} />
              )}

              {quickTools.length > 0 && (
                <>
                  <p className="im-side-group">빠른 메뉴</p>
                  {quickTools.map((tool) => (
                    <NavItem key={tool.id} icon={<ToolIcon icon={tool.icon} />} label={tool.title} onClick={() => handleLinkClick(tool)} />
                  ))}
                </>
              )}

              {(canUseClaim || canUseBranding || isMaster) && <p className="im-side-group">업무</p>}
              {canUseClaim && <NavItem icon={<FileText />} label="보험금 청구 자동화" badge="준비 중" onClick={showClaimAutomationStatus} />}
              {canUseClaim && <NavItem icon={<Bot />} label="AI 자동화 도구" badge="준비 중" onClick={showAiAutomationStatus} />}
              {canUseBranding && (
                <NavItem icon={<Palette />} label="설계사 브랜딩 AI" active={activeTab === 'branding'} onClick={() => { if (onTabChange) onTabChange('branding'); setIsOpen(false); }} />
              )}
              {isMaster && <NavItem icon={<LayoutGrid />} label="메뉴 배치 관리" active={isConsultModalOpen} onClick={() => setIsConsultModalOpen(true)} />}
              {isMaster && <NavItem icon={<UserCog />} label="회원관리" onClick={() => window.open(`${window.location.origin}/dashboard/users`, "_blank", "noopener,noreferrer")} />}
            </nav>

            {canUseCrm && recentCustomers?.length > 0 && (
              <div>
                <div className="flex items-center justify-between">
                  <p className="im-side-group" style={{ marginTop: 0 }}>최근 상담 고객</p>
                  <button
                    onClick={() => { window.open(`${window.location.origin}/crm/customers`, "_blank", "noopener,noreferrer"); setIsOpen(false); }}
                    className="min-h-[36px] px-3 text-[12.5px] text-white/70 hover:text-white"
                  >
                    전체 보기
                  </button>
                </div>
                {recentCustomers.slice(0, 5).map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => { window.open(`${window.location.origin}/crm/customers/${c.id}`, "_blank", "noopener,noreferrer"); setIsOpen(false); }}
                    className="im-nav"
                    style={{ minHeight: 40 }}
                  >
                    <span className="truncate">{c.name || '이름 없음'}</span>
                  </button>
                ))}
              </div>
            )}

            {isApproved && mode === 'office' && (
              <div className="space-y-4">
                {/* Calendar Card */}
                <div className="bg-white rounded-xl p-2 text-[#1a2744]">
                  <Calendar 
                    onChange={(d: any) => onDateChange(d)} 
                    value={selectedDate} 
                    calendarType="gregory"
                    formatDay={(_, date) => date.getDate().toString()} 
                    className="border-0 w-full text-[11px] font-bold sidebar-calendar" 
                  />
                </div>

                {/* Performance Card */}
                <div className="bg-white/10 p-4 rounded-xl text-white">
                  <p className="text-[12px] text-white/70 font-bold tracking-widest mb-3 text-center">최근 3개월 평균</p>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="border-r border-white/10">
                      <p className="text-[12px] opacity-75 font-bold">월평균 금액</p>
                      <p className="text-lg font-montserrat font-black">{threeMonthAvg.amt.toLocaleString()}만</p>
                    </div>
                    <div>
                      <p className="text-[12px] opacity-75 font-bold">월평균 건수</p>
                      <p className="text-lg font-montserrat font-black">{threeMonthAvg.cnt}건</p>
                    </div>
                  </div>
                </div>

                {/* Instruction Box */}
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10 flex flex-col gap-2">
                  <p className="text-[12px] font-bold text-white/70">전달사항</p>
                  <textarea 
                    value={dailyAdminNotice} 
                    onChange={(e) => isAdmin && saveDailyNotice(e.target.value)} 
                    readOnly={!isAdmin} 
                    className="w-full bg-transparent text-[14px] font-medium outline-none resize-none leading-relaxed text-white/80 min-h-[80px]" 
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex-shrink-0 border-t border-white/15 px-3 py-3">
            <NavItem icon={<Smartphone />} label="고객관리 서포트앱" onClick={openCustomerSupportApp} />
            <NavItem icon={<Settings />} label="설정" onClick={() => router.push("/dashboard/settings")} />
            <div className="mt-2 flex items-center justify-between gap-2 px-3 text-[13px] text-white/70">
              <span className="min-w-0 truncate">{[user?.name, user?.department_name || user?.headquarter_name || "메타리치 시그널그룹"].filter(Boolean).join(" · ")}</span>
              <button onClick={async () => { await supabase.auth.signOut(); router.replace("/login") }} className="min-h-[36px] shrink-0 text-white/80 underline underline-offset-4 hover:text-white">로그아웃</button>
            </div>
            <a href="tel:01034302565" className="flex min-h-[36px] items-center px-3 text-[13px] text-white/70 hover:text-white">관리자 문의 010-3430-2565</a>
          </div>
        </div>
      </aside>

      {!isOpen && (
        <nav className="im im-tabbar" aria-label="빠른 이동">
          <button className={mode === 'consulting' && !activeTab ? 'on' : ''} onClick={openConsulting}><House size={21} aria-hidden />홈</button>
          <button onClick={() => window.open('/gongsi.html', '_blank')}><Building2 size={21} aria-hidden />공시실</button>
          <button onClick={() => window.open('/mobile', '_blank')}><ShieldCheck size={21} aria-hidden />고객조회</button>
          <button onClick={() => setIsOpen(true)}><Menu size={21} aria-hidden />메뉴</button>
        </nav>
      )}

      {isConsultModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white w-full max-w-[1180px] max-h-[92vh] rounded-2xl overflow-hidden shadow-2xl flex flex-col">

            {/* ── 헤더 ── */}
            <div className="bg-[#1a2744] px-4 py-3 flex flex-wrap items-center justify-between gap-4 flex-shrink-0">
              {/* 탭 */}
              <div className="flex items-center gap-1">
                {isMaster ? (
                  <>
                    <button
                      onClick={() => setMenuModalTab('tools')}
                      className={`px-4 py-1.5 rounded-full text-[12px] font-black transition ${menuModalTab === 'tools' ? 'bg-[#c9a96e] text-black' : 'bg-white/10 text-white/50 hover:text-white'}`}
                    >
                      도구 관리
                    </button>
                    <button
                      onClick={() => setMenuModalTab('layout')}
                      className={`px-4 py-1.5 rounded-full text-[12px] font-black transition ${menuModalTab === 'layout' ? 'bg-[#c9a96e] text-black' : 'bg-white/10 text-white/50 hover:text-white'}`}
                    >
                      메뉴 배치
                    </button>
                  </>
                ) : (
                  <span className="text-[#c9a96e] font-black text-xl tracking-tighter">메뉴 배치 관리</span>
                )}
              </div>
              {/* 오른쪽 버튼 */}
              <div className="flex items-center gap-3">
                {isMaster && menuModalTab === 'tools' && (
                  <button onClick={() => setIsEditMode(!isEditMode)} className={`text-[11px] px-3 py-1 rounded-full font-black ${isEditMode ? 'bg-[#c9a96e] text-black' : 'bg-white/10 text-white/50 border border-white/20'}`}>
                    {isEditMode ? "완료" : "편집"}
                  </button>
                )}
                {isMaster && menuModalTab === 'layout' && (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={resetMenuLayout} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-black text-white/70 hover:bg-white/20">
                      기본값
                    </button>
                    <button type="button" onClick={saveMenuLayout} className="rounded-xl bg-[#c9a96e] px-4 py-1.5 text-[11px] font-black text-black hover:bg-[#c49a52]">
                      배치 저장
                    </button>
                  </div>
                )}
                <button onClick={() => setIsConsultModalOpen(false)} className="text-[#c9a96e] text-2xl font-black leading-none">×</button>
              </div>
            </div>

            {/* ── 탭 콘텐츠 ── */}
            <div className="flex-1 overflow-y-auto">

              {/* ── 도구 관리 탭 ── */}
              {menuModalTab === 'tools' && (
                <>
                  {isMaster && isEditMode && (
                    <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-black text-slate-600 mr-1">프리셋</span>
                      {([
                        { label: "게스트 승인", keys: ["show_coverage_stats","show_car_accident","show_premium_compare","show_surgery","show_disability","show_underwriting","show_calc","show_financial_portfolio"], off: ["show_insu","show_finance"] },
                        { label: "설계사 전체", keys: ["show_coverage_stats","show_car_accident","show_premium_compare","show_surgery","show_disability","show_underwriting","show_calc","show_financial_portfolio","show_insu","show_finance"], off: [] },
                        { label: "모두 끄기", keys: [], off: ["show_coverage_stats","show_car_accident","show_premium_compare","show_surgery","show_disability","show_underwriting","show_calc","show_financial_portfolio","show_insu","show_finance"] },
                      ] as const).map((preset) => (
                        <button
                          key={preset.label}
                          onClick={async () => {
                            const updates: Record<string, boolean> = {};
                            preset.keys.forEach((k) => { updates[k] = true; });
                            preset.off.forEach((k) => { updates[k] = false; });
                            const newStatus = { ...menuStatus, ...updates };
                            setMenuStatus(newStatus);
                            if (onMenuStatusChange) onMenuStatusChange(newStatus);
                            await Promise.all([...preset.keys, ...preset.off].map((k) =>
                              supabase.from("team_settings").upsert({ key: k, value: String(updates[k]) }, { onConflict: "key" })
                            ));
                          }}
                          className="text-[10px] px-3 py-1 rounded-full font-black bg-white text-slate-700 border border-slate-200 hover:bg-[#c9a96e] hover:text-black transition"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="p-6 space-y-5">
                    {CONSULTING_TOOL_GROUPS.map((category) => {
                      const catTools = category.toolIds
                        .map((id) => visibleConsultTools.find((tool) => tool.id === id))
                        .filter(Boolean) as typeof visibleConsultTools;
                      if (catTools.length === 0) return null;
                      return (
                        <section key={category.id} className="space-y-3">
                          <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                            <p className="text-[13px] font-black text-slate-900">{category.title}</p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-500">{catTools.length}</span>
                            <p className="text-[10px] font-bold text-slate-400 ml-1">{category.desc}</p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {catTools.map((item) => (
                              <div key={item.id} className="relative">
                                <button
                                  onClick={() => handleLinkClick(item)}
                                  className={`w-full min-h-[60px] flex items-center gap-3 px-4 py-2.5 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 transition-all ${!item.fixed && !menuStatus[item.id] && 'opacity-30'}`}
                                >
                                  <ToolIcon icon={item.icon} />
                                  <span className="text-[12px] font-black text-left leading-tight">{item.label}</span>
                                  {item.premium && (
                                    <span className="ml-auto rounded-full bg-[#1a2744] px-2 py-0.5 text-[8px] font-black text-white shadow-sm">
                                      PREMIUM
                                    </span>
                                  )}
                                </button>
                                {isMaster && isEditMode && item.editable && !item.fixed && (
                                  <input
                                    type="checkbox"
                                    checked={menuStatus[item.id]}
                                    onChange={() => toggleMenu(item.id)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 accent-black"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </>
              )}

              {/* ── 메뉴 배치 탭 ── */}
              {menuModalTab === 'layout' && isMaster && (
                <div className="p-5">
                  <p className="text-[11px] font-bold text-slate-400 mb-4">
                    카드를 원하는 영역으로 드래그하거나 버튼으로 이동한 뒤 <strong className="text-slate-600">배치 저장</strong>을 누르세요. 저장 즉시 전체 직원 화면에 반영됩니다.
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    {layoutZones.map((zone) => (
                      <div
                        key={zone}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          if (draggedTool) moveLayoutTool(draggedTool.id, zone);
                          setDraggedTool(null);
                        }}
                        className={`min-h-[160px] rounded-2xl border-2 border-dashed p-3 ${
                          zone === "hidden"
                            ? "border-rose-200 bg-rose-50"
                            : zone === "desktopSidebar"
                              ? "border-[#0a3268]/25 bg-[#eef4fb]"
                              : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-[12px] font-black text-slate-900">{MENU_LAYOUT_LABELS[zone]}</p>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-slate-500 shadow-sm">
                            {layoutDraft[zone].length}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {layoutDraft[zone].map((toolId) => {
                            const tool = getLayoutTool(toolId);
                            if (!tool) return null;
                            return (
                              <div
                                key={`${zone}-${toolId}`}
                                draggable
                                onDragStart={() => setDraggedTool({ id: toolId, from: zone })}
                                onDragEnd={() => setDraggedTool(null)}
                                className="cursor-grab rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm active:cursor-grabbing"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#eef4fb] text-[#0a3268]">
                                    <ToolIcon icon={tool.icon} />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[11px] font-black text-slate-900">{tool.title}</p>
                                    <p className="truncate text-[9px] font-bold text-slate-400">{tool.label}</p>
                                  </div>
                                  {tool.premium && (
                                    <span className="rounded-full bg-[#1a2744] px-2 py-0.5 text-[8px] font-black text-white shadow-sm">
                                      PREMIUM
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-1">
                                  {layoutZones.filter((target) => target !== zone).slice(0, 4).map((target) => (
                                    <button
                                      key={target}
                                      type="button"
                                      onClick={() => moveLayoutTool(toolId, target)}
                                      className="rounded-lg bg-slate-100 px-2 py-1 text-[9px] font-black text-slate-500 hover:bg-[#10203a] hover:text-white"
                                    >
                                      {MENU_LAYOUT_LABELS[target]}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                          {layoutDraft[zone].length === 0 && (
                            <div className="grid min-h-[64px] place-items-center rounded-xl border border-dashed border-slate-200 bg-white/60 text-[11px] font-black text-slate-300">
                              이곳으로 끌어오기
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {isOpen && <div onClick={() => setIsOpen(false)} className="lg:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" />}

      {isLibrarySearchOpen && (
        <LibrarySearchPopup
          onClose={() => setIsLibrarySearchOpen(false)}
          isApproved={isApproved}
        />
      )}
    </>
  );
}

function NavItem({ icon, label, active, onClick, badge }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void; badge?: string }) {
  return (
    <button onClick={onClick} className={`im-nav ${active ? 'on' : ''}`} aria-current={active ? 'page' : undefined}>
      {icon}
      <span>{label}</span>
      {badge && <span className="badge">{badge}</span>}
    </button>
  )
}
