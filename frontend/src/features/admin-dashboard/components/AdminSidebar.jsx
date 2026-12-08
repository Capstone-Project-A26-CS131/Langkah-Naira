import React from "react";
import { ChevronsLeft, ChevronsRight, LogOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminSidebar({
  logoSrc,
  brandTitle = "Langkah Naira",
  brandSubtitle = "Layanan Portal Admin",
  adminName = "Admin Naira",
  adminEmail = "admin@lknaira.id",
  initials = "AN",
  navigation,
  activeNavId,
  sidebarOpen,
  setSidebarOpen,
  desktopSidebarOpen,
  setDesktopSidebarOpen,
  onSelectMenu,
  onLogout,
}) {
  const handleLogoToggle = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const handleSidebarAreaClick = (event) => {
    if (event.target.closest("button, a, input, select, textarea, [data-no-sidebar-toggle]")) {
      return;
    }
    handleLogoToggle();
  };

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#1B1438]/40 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        onClick={handleSidebarAreaClick}
        className={`bg-[#0077B6] text-white shrink-0 fixed inset-y-0 left-0 z-50 w-[240px] flex flex-col overflow-hidden transition-all duration-300 ease-in-out cursor-pointer lg:inset-y-0 lg:left-0 lg:h-screen lg:z-40 lg:translate-x-0 ${sidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
          } ${desktopSidebarOpen ? "lg:w-[240px]" : "lg:w-[80px]"}`}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-5">
          <div
            className={`flex items-center px-4 pb-6 ${desktopSidebarOpen
                ? "justify-between"
                : "lg:flex-col lg:gap-3 justify-between"
              }`}
          >
            <button
              type="button"
              onClick={handleLogoToggle}
              aria-label={desktopSidebarOpen ? "Perkecil sidebar" : "Perlebar sidebar"}
              title={desktopSidebarOpen ? "Perkecil sidebar" : "Perlebar sidebar"}
              className="flex items-center gap-3 min-w-0 text-left rounded-xl p-1 -m-1 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src={logoSrc}
                  alt={`Logo ${brandTitle}`}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className={`min-w-0 ${desktopSidebarOpen ? "block" : "lg:hidden"}`}>
                <strong className="font-display text-sm font-bold tracking-wide text-white leading-tight block truncate">
                  {brandTitle}
                </strong>
                <small className="text-[10px] text-[#BAE6FD] block truncate">
                  {brandSubtitle}
                </small>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              className="hidden lg:inline-flex w-8 h-8 rounded-full hover:bg-white/25 text-white items-center justify-center shrink-0 transition-colors"
              aria-label={desktopSidebarOpen ? "Perkecil sidebar" : "Perlebar sidebar"}
              title={desktopSidebarOpen ? "Perkecil sidebar" : "Perlebar sidebar"}
            >
              {desktopSidebarOpen ? <ChevronsLeft size={20} /> : <ChevronsRight size={20} />}
            </button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white/80 hover:text-white hover:bg-white/15 h-8 w-8 rounded-full shrink-0"
              aria-label="Tutup sidebar"
            >
              <X size={18} />
            </Button>
          </div>

          <nav className="space-y-2 px-3">
            {navigation.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMenu(item)}
                  title={!desktopSidebarOpen ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs font-semibold transition-all text-left rounded-full ${!desktopSidebarOpen
                      ? "lg:w-11 lg:h-11 lg:mx-auto lg:px-0 lg:justify-center"
                      : ""
                    } ${isActive
                      ? "bg-[#0096C7] text-white font-bold shadow-sm"
                      : "text-white/85 hover:text-white hover:bg-white/10"
                    }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className={`truncate ${desktopSidebarOpen ? "block" : "lg:hidden"}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="shrink-0 p-3 border-t border-white/15">
          {!desktopSidebarOpen && (
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen(true)}
              title={`${adminName} (${adminEmail}) • Klik untuk detail`}
              aria-label={`Lihat profil ${adminName}`}
              className="hidden lg:flex w-11 h-11 mx-auto rounded-2xl bg-[#F3EEFA] hover:bg-[#EAE2F7] border border-[#DDD3F0] items-center justify-center shadow-sm transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-[#524480] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                {initials}
              </div>
            </button>
          )}

          <div
            data-no-sidebar-toggle
            className={`w-full items-center gap-2.5 rounded-2xl bg-[#FAF8FE] border border-[#ECE7F6] px-3 py-2.5 shadow-sm cursor-default ${
              desktopSidebarOpen ? "flex" : "flex lg:hidden"
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#2A2345] truncate leading-tight">
                {adminName}
              </p>
              <p className="text-[10px] text-[#78718E] truncate mt-0.5">
                {adminEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Keluar"
              aria-label="Keluar dari Admin Portal"
              className="w-8 h-8 rounded-full bg-[#FDF2F2] hover:bg-[#DC2626] text-[#B33939] hover:text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
