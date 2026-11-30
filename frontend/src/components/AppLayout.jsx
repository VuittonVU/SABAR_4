import { useState, useEffect } from 'react';
import { Sidebar } from "./Sidebar.jsx";
import { Navbar } from "./Navbar.jsx";

export const AppLayout = ({
  currentPath,
  pageTitle = "Halaman",
  user,
  onNavigate,
  onLogout,
  adminTab,
  onAdminTabChange,
  children,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sabar_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Auto close mobile drawer on route change
  useEffect(() => {
    const timer = setTimeout(() => setIsMobileOpen(false), 0);
    return () => clearTimeout(timer);
  }, [currentPath]);

  const toggleSidebar = () => {
    if (window.innerWidth < 768) {
      setIsMobileOpen((prev) => !prev);
    } else {
      setIsCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem("sabar_sidebar_collapsed", String(next));
        } catch { /* Storage or optional reload is unavailable. */ }
        return next;
      });
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f4f7f7] font-sans relative antialiased">
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Terpadu (Desktop: fixed in place; Mobile: off-canvas drawer) */}
      <Sidebar
        collapsed={isCollapsed}
        onToggle={toggleSidebar}
        mobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        currentPath={currentPath}
        user={user}
        onNavigate={onNavigate}
        adminTab={adminTab}
        onAdminTabChange={onAdminTabChange}
      />

      {/* Area Konten Utama */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden relative">
        {/* Top Navbar Terpadu */}
        <Navbar
          pageTitle={pageTitle}
          user={user}
          onNavigate={onNavigate}
          onLogout={onLogout}
          onToggleSidebar={toggleSidebar}
          isSidebarCollapsed={isCollapsed}
          isMobileOpen={isMobileOpen}
        />

        {/* Scrollable Container untuk Konten Halaman */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col min-h-0 bg-[#f4f7f7]">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AppLayout;
