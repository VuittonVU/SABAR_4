
import {
  Home,
  Calendar,
  Users,
  FileText,
  Clock,
  Bell,
  Ticket,
  Database,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

export const Sidebar = ({
  currentPath,
  user,
  onNavigate,
  collapsed = false,
  onToggle,
  mobileOpen = false,
  onCloseMobile,
  adminTab,
  onAdminTabChange,
}) => {
  const role = (user?.role || "Mahasiswa").toLowerCase();

  const getMenuIcon = (path) => {
    switch (path) {
      case "/dashboard-dosen":
      case "/dashboard-mahasiswa":
        return <Home className="w-5 h-5 flex-shrink-0" />;
      case "/kelola-jadwal":
        return <Calendar className="w-5 h-5 flex-shrink-0" />;
      case "/kelola-antrean":
        return <Users className="w-5 h-5 flex-shrink-0" />;
      case "/ambil-antrean":
        return <Ticket className="w-5 h-5 flex-shrink-0" />;
      case "/berkas-revisi":
        return <FileText className="w-5 h-5 flex-shrink-0" />;
      case "/riwayat":
        return <Clock className="w-5 h-5 flex-shrink-0" />;
      case "/notifikasi":
        return <Bell className="w-5 h-5 flex-shrink-0" />;
      default:
        return <Home className="w-5 h-5 flex-shrink-0" />;
    }
  };

  const getMenuItems = () => {
    if (role === "dosen") {
      return [
        { path: "/dashboard-dosen", label: "Beranda" },
        { path: "/kelola-jadwal", label: "Jadwal & Kuota" },
        { path: "/kelola-antrean", label: "Kelola Antrean" },
        { path: "/riwayat", label: "Riwayat Bimbingan" },
        { path: "/notifikasi", label: "Pusat Notifikasi" },
      ];
    }
    if (role === "admin") {
      return [
        { path: "/notifikasi", label: "Pusat Notifikasi" },
      ];
    }
    return [
      { path: "/dashboard-mahasiswa", label: "Beranda" },
      { path: "/ambil-antrean", label: "Ambil Antrean" },
      { path: "/berkas-revisi", label: "Berkas & Catatan Revisi" },
      { path: "/notifikasi", label: "Pusat Notifikasi" },
    ];
  };

  const items = getMenuItems();

  const handleNavClick = (path) => {
    onNavigate?.(path);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const handleAdminTabClick = (tab) => {
    onAdminTabChange?.(tab);
    if (currentPath !== "/dashboard-admin") {
      onNavigate?.("/dashboard-admin");
    }
    onCloseMobile?.();
  };

  return (
    <aside
      className={`
        bg-[#1b382b] text-white flex flex-col h-screen flex-shrink-0 select-none
        transition-all duration-300 ease-in-out z-50
        fixed inset-y-0 left-0 md:relative md:translate-x-0
        ${mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0"}
        ${collapsed ? "md:w-[76px]" : "w-64 md:w-64"}
      `}
    >
      {/* Brand Header */}
      <div className="h-[68px] flex items-center justify-between px-5 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-[#c4f036] text-[#153b36] font-black text-xl flex items-center justify-center flex-shrink-0 shadow-xs">
            S
          </div>
          {(!collapsed || mobileOpen) && (
            <div className="flex flex-col leading-none">
              <span className="text-xl font-extrabold text-[#c4f036] tracking-tight">
                Sabar
              </span>
              <span className="text-[10px] font-semibold tracking-widest text-[#a3b899] uppercase mt-0.5">
                {role}
              </span>
            </div>
          )}
        </div>

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="md:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigasi Menu */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {role === "admin" &&
          [
            { id: "pengguna", label: "Pengguna", Icon: Users },
            { id: "referensi", label: "Data Referensi", Icon: Database },
            { id: "audit", label: "Audit Log", Icon: ClipboardList },
          ].map(({ id, label, Icon }) => {
            const isAktif = currentPath === "/dashboard-admin" && adminTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleAdminTabClick(id)}
                title={collapsed ? label : undefined}
                aria-pressed={isAktif}
                className={`
                  w-full flex items-center gap-3.5 px-3 py-3 rounded-xl text-sm font-semibold
                  transition-all duration-150 text-left cursor-pointer group relative
                  ${isAktif ? "bg-[#c4f036] text-[#153b36] shadow-xs" : "text-slate-300 hover:text-white hover:bg-white/10"}
                  ${collapsed ? "md:justify-center md:px-0" : ""}
                `}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${isAktif ? "text-[#153b36]" : "text-slate-300 group-hover:text-white"}`} />
                <span className={`truncate ${collapsed ? "md:hidden" : "inline-block"}`}>{label}</span>
                {collapsed && (
                  <div className="hidden md:group-hover:block absolute left-full ml-3 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-xl whitespace-nowrap z-50 pointer-events-none">
                    {label}
                  </div>
                )}
              </button>
            );
          })}
        {items.map((item) => {
          const isAktif = currentPath === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNavClick(item.path)}
              title={collapsed ? item.label : undefined}
              className={`
                w-full flex items-center gap-3.5 px-3 py-3 rounded-xl text-sm font-semibold
                transition-all duration-150 text-left cursor-pointer group relative
                ${
                  isAktif
                    ? "bg-[#c4f036] text-[#153b36] shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/10"
                }
                ${collapsed ? "md:justify-center md:px-0" : ""}
              `}
            >
              <span
                className={`transition-colors ${
                  isAktif ? "text-[#153b36]" : "text-slate-300 group-hover:text-white"
                }`}
              >
                {getMenuIcon(item.path)}
              </span>

              {/* Label Teks (sembunyi saat collapsed di desktop, tampil di mobile) */}
              <span
                className={`truncate ${
                  collapsed ? "md:hidden" : "inline-block"
                }`}
              >
                {item.label}
              </span>

              {/* Tooltip Hover saat Collapsed di Desktop */}
              {collapsed && (
                <div className="hidden md:group-hover:block absolute left-full ml-3 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-xl whitespace-nowrap z-50 pointer-events-none">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info / Toggle di Desktop */}
      <div className="p-3 border-t border-white/10 hidden md:block">
        <button
          type="button"
          onClick={onToggle}
          className="w-full flex items-center justify-center p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer"
          title={collapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <div className="flex items-center gap-2">
              <ChevronLeft className="w-4 h-4" />
              <span>Kecilkan Menu</span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
