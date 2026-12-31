import React, { useState } from "react";
import {
  SquaresFour as LayoutDashboard,
  TreeStructure as ListTree,
  Package,
  CurrencyInr as IndianRupee,
  FileText,
  List as Menu,
  X,
  Users,
  Truck,
  Wrench,
  ClipboardText as ClipboardCheck,
  ArrowsLeftRight as ArrowLeftRight,
  DotsThree as MoreHorizontal,
  Plus,
  HardHat,
  TestTube,
  Calculator,
  CheckCircle as CheckCircle2,
  Sparkle as Sparkles,
  FolderOpen,
} from "@phosphor-icons/react";
import { BrandLogo } from "./BrandLogo";
import { SyncStatus } from "./SyncStatus";
import { useAuthStore, useUIStore, useProjectStore } from "../store";
import { useBreakpoint } from "../hooks/useBreakpoint";
import { useTranslation } from "../i18n";
import { Tooltip } from "./Tooltip";
import { initialsOf } from "../utils/initials";
import { useCanSeeMoney, MONEY_TABS } from "../lib/moneyAccess";

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { t } = useTranslation();
  const breakpoint = useBreakpoint();
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => breakpoint === "desktop",
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);

  const user = useAuthStore((state) => state.user);
  const activeTab = useUIStore((state) => state.activeTab);
  const setActiveTab = useUIStore((state) => state.setActiveTab);
  const uiMode = useUIStore((state) => state.uiMode);

  const activeProject = useProjectStore((state) => state.activeProject);
  const setActiveProject = useProjectStore((state) => state.setActiveProject);
  const updateProjectStatus = useProjectStore(
    (state) => state.updateProjectStatus,
  );

  const seeMoney = useCanSeeMoney();
  const allMenuItems = [
    { id: "dashboard", label: t("nav.dashboard"), icon: LayoutDashboard },
    { id: "insights", label: t("nav.insights"), icon: Sparkles },
    { id: "wbs", label: t("nav.wbs"), icon: ListTree },
    { id: "dailylogs", label: t("nav.dailylogs"), icon: CheckCircle2 },
    { id: "labor", label: t("nav.labor"), icon: Users },
    { id: "inventory", label: t("nav.inventory"), icon: Package },
    { id: "equipment", label: t("nav.equipment"), icon: Wrench },
    { id: "procurement", label: t("nav.procurement"), icon: Truck },
    { id: "consumption", label: t("nav.consumption"), icon: ClipboardCheck },
    { id: "costs", label: t("nav.costs"), icon: IndianRupee },
    { id: "estimates", label: t("nav.estimates"), icon: Calculator },
    { id: "reports", label: t("nav.reports"), icon: FileText },
    { id: "documents", label: t("nav.documents"), icon: FolderOpen },
  ];
  // Site Engineers don't see the money-only modules (lib/moneyAccess.ts).
  const menuItems = seeMoney ? allMenuItems : allMenuItems.filter((m) => !MONEY_TABS.includes(m.id));

  const bottomNavIds = ["dashboard", "dailylogs", "procurement", seeMoney ? "costs" : "inventory"];
  const bottomNavItems = bottomNavIds
    .map((id) => menuItems.find((item) => item.id === id))
    .filter(Boolean) as typeof menuItems;

  const SidebarContent = ({ showLabels = true }) => (
    <div className="flex flex-col h-full">
      <div
        className={`flex items-center shrink-0 transition-all duration-500 overflow-hidden ${uiMode === "site" ? "hidden sm:flex" : ""} ${showLabels ? "p-6 md:p-10 gap-4" : "justify-center p-6 md:py-10 md:px-0"}`}
      >
        <BrandLogo className="w-10 h-10 md:w-12 md:h-12 rounded-[14px] md:rounded-[16px] shadow-lg shadow-surface-dark/25 shrink-0" />
        {showLabels && (
          <span className="font-brand font-extrabold text-2xl md:text-3xl tracking-tight text-ink truncate shrink-0">
            Sitetru
          </span>
        )}
      </div>

      <nav
        data-tour="nav"
        className={`flex-1 space-y-1.5 md:space-y-2 overflow-y-auto mt-2 md:mt-6 scrollbar-hide ${uiMode === "site" ? "pt-8" : ""} ${showLabels ? "px-4 md:px-6" : "px-2 md:px-0"}`}
      >
        {menuItems.map((item) => (
          <Tooltip label={showLabels ? undefined : item.label} key={item.id}>
            <button
             
              data-tour={`nav-${item.id}`}
              onClick={() => {
                setActiveTab(item.id);
                setIsMobileMenuOpen(false);
              }}
              // Collapsed, these are icon-only. Without a name they are twelve
              // unlabelled buttons to a screen reader, so label them always and
              // show a tooltip when the text label is hidden.
              aria-label={item.label}
              aria-current={activeTab === item.id ? "page" : undefined}
             
              className={`flex items-center apple-transition group ${
                showLabels
                  ? "w-full gap-4 md:gap-5 px-4 md:px-5 py-3 md:py-4"
                  : "w-12 h-12 md:w-14 md:h-14 mx-auto justify-center"
              } rounded-[14px] md:rounded-[18px] ${
                activeTab === item.id
                  ? "bg-primary text-on-primary shadow-xl shadow-primary/20 ring-1 ring-primary/50"
                  : "text-ink-muted hover:text-ink hover:bg-surface/40"
              } ${uiMode === "site" ? (showLabels ? "!py-3 !rounded-lg" : "!rounded-lg") : ""}`}
            >
              <item.icon
                className={`w-5 h-5 md:w-6 md:h-6 shrink-0 apple-transition transform ${activeTab === item.id ? "text-white" : "group-hover:text-primary"}`}
                strokeWidth={1.5}
              />
              {showLabels && (
                <span
                  className={`font-display font-bold text-[14px] md:text-[15px] tracking-tight truncate ${uiMode === "site" ? "!text-sm" : ""}`}
                >
                  {item.label}
                </span>
              )}
            </button>
          </Tooltip>
        ))}
      </nav>

      <div className="p-6 md:p-8 shrink-0 mt-auto">
        <div
          className={`soft-card rounded-[16px] md:rounded-[24px] p-4 md:p-6 ${uiMode === "site" ? "!bg-transparent !p-2 !shadow-none !border-0" : ""}`}
        >
          {user && showLabels && (
            <div className="flex items-center gap-3 md:gap-4">
              <div className="relative">
                {/*
                  Initials, not a third-party image.

                  The fallback here used to be ui-avatars.com, which meant every
                  signed-in user's sidebar made a request to someone else's
                  server carrying their display name in the query string -- a
                  name leak on every page load, for a coloured square with a
                  letter in it. It also failed visibly: demo data sets photoURL
                  to undefined, so anywhere that host is unreachable the sidebar
                  rendered a broken-image icon. That is what was sitting in
                  nearly every frame of the walkthrough film.
                */}
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-[12px] md:rounded-[16px] object-cover shadow-2xl ${uiMode === "site" ? "!rounded-full" : ""}`}
                    alt=""
                  />
                ) : (
                  <div
                    aria-hidden
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-[12px] md:rounded-[16px] shadow-2xl bg-primary text-on-primary flex items-center justify-center font-display font-bold text-[15px] md:text-[17px] tracking-tight select-none ${uiMode === "site" ? "!rounded-full" : ""}`}
                  >
                    {initialsOf(user.displayName)}
                  </div>
                )}
                <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 md:w-4 md:h-4 bg-success border-2 border-white rounded-full shadow-sm" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold truncate text-ink text-[14px] md:text-[15px] tracking-tight">
                  {user.displayName}
                </div>
                <div className="text-[10px] md:text-[13px] font-medium text-ink-muted uppercase tracking-widest mt-0.5">
                  {user.role}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`h-[100dvh] bg-panel sm:min-h-screen flex text-ink font-sans relative overflow-hidden sm:p-4 md:p-6 gap-0 sm:gap-4 lg:gap-6 ${uiMode === "site" ? "!p-0 !gap-0 !bg-page" : ""}`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex soft-card rounded-[32px] transition-all duration-700 ease-[cubic-bezier(0.2,0,0,1)] flex-col relative z-20 ${isSidebarOpen ? "w-[280px] xl:w-80" : "w-24 overflow-hidden"} ${uiMode === "site" ? "!rounded-none !shadow-none border-r border-divider !bg-surface" : ""}`}
      >
        <SidebarContent showLabels={isSidebarOpen} />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-surface-dark/40 backdrop-blur-md z-[100] md:hidden animate-in fade-in duration-300"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Drawer (Only for More menu) */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-panel z-[101] flex flex-col shadow-2xl transition-all duration-500 ease-[cubic-bezier(0.2,0,0,1)] transform md:hidden ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent showLabels={true} />
      </aside>

      {/* Main Content */}
      <main
        data-tour="content"
        className={`flex-1 flex flex-col min-w-0 h-full sm:h-[calc(100vh-32px)] md:h-[calc(100vh-48px)] ${uiMode === "site" ? "!h-[100dvh] pb-16 md:pb-0" : ""}`}
      >
        {/* Top Bar Navigation */}
        <header
          className={`soft-card rounded-none sm:rounded-[24px] px-4 py-3 sm:px-6 sm:py-4 lg:px-8 lg:py-5 flex items-center justify-between z-20 shrink-0 ${uiMode === "site" ? "!rounded-none !bg-panel !border-b !border-divider !py-3" : ""}`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
            <Tooltip label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}>
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
                aria-expanded={isSidebarOpen}
               
                className={`hidden md:block p-2 sm:p-3 hover:bg-surface/40 rounded-[10px] sm:rounded-[12px] apple-transition active:scale-95 ${uiMode === "site" ? "!p-2" : ""}`}
              >
                {isSidebarOpen ? (
                  <X className="w-5 h-5 sm:w-6 sm:h-6 text-ink-muted" />
                ) : (
                  <Menu className="w-5 h-5 sm:w-6 sm:h-6 text-ink-muted" />
                )}
              </button>
            </Tooltip>
            <div
              className={`hidden sm:block h-6 w-px bg-surface/30 mx-1 lg:mx-2 ${uiMode === "site" ? "!bg-divider" : ""}`}
            />
            <div className="min-w-0 flex items-center gap-3 sm:gap-4">
              <div className="min-w-0">
                <h1
                  className={`font-display font-bold text-base sm:text-lg tracking-tight text-ink truncate min-w-0 ${uiMode === "site" ? "!text-lg" : ""}`}
                >
                  {activeProject?.name || t("header.portfolio")}
                </h1>
                <div className="hidden sm:block text-[10px] font-black text-primary-strong uppercase tracking-widest mt-0.5">
                  {uiMode === "site" ? t("header.siteModeLive") : t("header.controlCenter")}
                </div>
              </div>
              {activeProject?.status && (
                <div className="hidden sm:block">
                  <select
                    value={activeProject.status}
                    onChange={(e) =>
                      updateProjectStatus(activeProject.id, e.target.value)
                    }
                    className="text-[10px] sm:text-xs font-bold bg-surface/50 border border-divider text-ink rounded-md sm:rounded-lg px-2 py-1 sm:px-3 sm:py-1.5 outline-none apple-transition hover:bg-surface focus:bg-surface"
                  >
                    <option value="Planning">{t("status.planning")}</option>
                    <option value="Active">{t("status.active")}</option>
                    <option value="On Hold">{t("status.onHold")}</option>
                    <option value="Completed">{t("status.completed")}</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              <SyncStatus />
            </div>
            <Tooltip label={t("header.switchProject")}>
              <button
                onClick={() => setActiveProject(null)}
                className="flex items-center justify-center w-9 h-9 sm:w-auto sm:px-3 sm:py-2 md:px-4 md:py-2.5 sm:gap-2 rounded-full sm:rounded-[12px] md:rounded-[14px] apple-transition active:scale-95 border border-surface-dark/5 bg-surface-dark/5 sm:bg-surface/40 sm:hover:bg-surface text-ink-muted sm:hover:text-ink sm:border-white/60 shadow-none sm:shadow-sm"
               
              >
                <ArrowLeftRight
                  className="w-4 h-4 sm:w-5 sm:h-5"
                  strokeWidth={2}
                />
                <span className="hidden sm:inline-block font-bold text-[13px] md:text-[14px] tracking-tight">
                  {t("header.switch")}
                </span>
              </button>
            </Tooltip>
          </div>
        </header>

        {/* Dynamic Content Surface */}
        <div className="flex-1 overflow-y-auto scroll-smooth pb-20 md:pb-4 px-3 sm:px-0 mt-3 sm:mt-4 lg:mt-6 -mx-3 sm:mx-0">
          <div className="space-y-4 sm:space-y-6 lg:space-y-10 px-3 sm:px-0">
            {children}
          </div>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav
          className={`fixed md:hidden bottom-0 left-0 right-0 bg-panel border-t border-divider pb-[env(safe-area-inset-bottom)] pt-2 px-2 z-[60] flex justify-around items-center ${uiMode === "site" ? "!bg-panel !border-divider" : ""}`}
        >
          {bottomNavItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className="flex flex-col items-center justify-center w-16 h-12 relative gap-1"
            >
              <item.icon
                className={`w-5 h-5 sm:w-6 sm:h-6 ${activeTab === item.id ? "text-primary" : "text-ink-muted"}`}
                strokeWidth={activeTab === item.id ? 2.5 : 1.5}
              />
              <span
                className={`text-[10px] font-medium leading-none ${activeTab === item.id ? "text-primary" : "text-ink-muted"}`}
              >
                {item.label.split(" ")[0]}
              </span>
            </button>
          ))}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center w-16 h-12 relative gap-1"
          >
            <MoreHorizontal
              className="w-5 h-5 sm:w-6 sm:h-6 text-ink-muted"
              strokeWidth={1.5}
            />
            <span className="text-[10px] font-medium leading-none text-ink-muted">
              {t("nav.more")}
            </span>
          </button>
        </nav>

        {/* Site Mode Global FAB (Mobile Only) */}
        {uiMode === "site" && (
          <div className="fixed bottom-24 right-4 z-[70] md:hidden flex flex-col items-end gap-3">
            {isFabOpen && (
              <div className="flex flex-col gap-3 animate-in slide-in-from-bottom-5">
                <button
                  onClick={() => {
                    setActiveTab("dailylogs");
                    setIsFabOpen(false);
                  }}
                  className="bg-panel border border-divider shadow-lg rounded-full px-4 py-3 flex items-center gap-3 text-sm font-bold text-ink"
                >
                  <ClipboardCheck className="w-5 h-5 text-primary" />
                  {t("header.newDprEntry")}
                </button>
              </div>
            )}
            <Tooltip label={t("header.quickActions")}>
              <button aria-label={t("header.quickActions")}
                onClick={() => setIsFabOpen(!isFabOpen)}
                className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl shadow-primary/30 text-white transition-transform ${isFabOpen ? "bg-ink rotate-45" : "bg-primary"}`}
              >
                <Plus className="w-7 h-7" />
              </button>
            </Tooltip>
          </div>
        )}
      </main>
    </div>
  );
};
