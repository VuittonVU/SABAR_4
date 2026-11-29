import React, { useState, useRef, useEffect } from "react";
import { Menu, X, ChevronDown, User, LogOut, LayoutDashboard } from "lucide-react";

function getInitials(name) {
  if (!name) return "SB";
  const clean = name.replace(/^(dr\.|ir\.|prof\.)\s+/i, "").replace(/,\s*.*$/, "");
  const parts = clean.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (clean.slice(0, 2) || "SB").toUpperCase();
}

export const Navbar = ({
  pageTitle = "Halaman",
  user,
  onNavigate,
  onLogout,
  onToggleSidebar,
  isSidebarCollapsed = false,
  isMobileOpen = false,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const nama = user?.nama || (user?.role === "dosen" ? "Dosen Pembimbing" : user?.role === "admin" ? "Administrator" : "Mahasiswa");
  const role = (user?.role || "Pengguna").toUpperCase();
  const identitas = user?.username || user?.nim || "-";
  const inisial = getInitials(nama);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }

    if (dropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  return (
    <header className="h-[68px] bg-white border-b border-[#e7eeeb] flex items-center justify-between px-4 sm:px-6 md:px-8 sticky top-0 z-30 shadow-xs flex-shrink-0 select-none">
      {/* Kiri: Burger Button + Indikator Page Saat Ini */}
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={isSidebarCollapsed ? "Perbesar Sidebar" : "Kecilkan Sidebar"}
            className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#153b36] transition-colors cursor-pointer"
            aria-label="Toggle menu navigasi"
          >
            {isMobileOpen ? (
              <X className="w-5 h-5 text-[#153b36]" />
            ) : (
              <Menu className="w-5 h-5 text-[#153b36]" />
            )}
          </button>
        )}

        {/* Breadcrumb Halaman Aktif */}
        <div className="flex items-center gap-2 text-sm">
          <span className="hidden sm:inline-flex items-center gap-1.5 font-semibold text-slate-400">
            <LayoutDashboard className="w-4 h-4 text-slate-400" />
            <span>SABAR</span>
            <span className="text-slate-300">/</span>
          </span>
          <span className="font-bold text-[#153b36] text-sm sm:text-base tracking-tight truncate max-w-[180px] sm:max-w-xs md:max-w-md">
            {pageTitle}
          </span>
        </div>
      </div>

      {/* Kanan: Avatar Pill Pengguna & Menu Dropdown */}
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen((prev) => !prev)}
          className={`flex items-center gap-2.5 py-1.5 px-2 sm:px-3 rounded-full transition-all border cursor-pointer ${
            dropdownOpen
              ? "bg-slate-100/80 border-slate-300 shadow-xs"
              : "bg-slate-50 hover:bg-slate-100 border-slate-200"
          }`}
          aria-expanded={dropdownOpen}
          aria-haspopup="true"
        >
          {/* Avatar Inisial */}
          <div className="w-8 h-8 rounded-full bg-[#153b36] text-[#c4f036] flex items-center justify-center font-bold text-xs tracking-wide shadow-xs flex-shrink-0">
            {inisial}
          </div>

          {/* Info Pengguna Desktop */}
          <div className="hidden sm:flex flex-col text-left leading-tight">
            <span className="text-xs font-bold text-[#153b36] truncate max-w-[130px]">
              {nama}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 tracking-wider">
              {role}
            </span>
          </div>

          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
              dropdownOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown Menu */}
        {dropdownOpen && (
          <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-[#e7eeeb] py-2 z-50 text-left animate-in fade-in zoom-in-95 duration-100">
            {/* Header Profil */}
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 rounded-t-xl">
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Masuk Sebagai
              </p>
              <p className="text-sm font-bold text-[#153b36] truncate mt-0.5">
                {nama}
              </p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {identitas} • {role}
              </p>
            </div>

            {/* Menu Items */}
            <div className="p-1">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onNavigate?.("/profil");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-[#153b36] hover:bg-slate-100 rounded-lg transition-colors text-left cursor-pointer"
              >
                <User className="w-4 h-4 text-slate-500" />
                <span>Profil Akun</span>
              </button>

              <div className="my-1 border-t border-slate-100" />

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onLogout?.();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-600" />
                <span>Keluar dari SABAR</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
