import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  History,
  LogOut,
  Menu,
  UserRound,
  Users,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import logoImage from "../../assets/images/logo-naira-kencana.webp";

const landingNavLinks = [
  { label: "Beranda", anchor: "pusat-terapi" },
  { label: "Visi & Misi", anchor: "visi-misi" },
  { label: "Aktivitas", anchor: "aktivitas" },
  { label: "Tentang Kami", anchor: "tentang-kami" },
];

export default function Header({ page, user, onNavigate, onOpenProfile, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12);
  const [activeAnchor, setActiveAnchor] = useState("pusat-terapi");
  const profileDropdownRef = useRef(null);
  const programmaticScrollTimerRef = useRef(null);
  const isProgrammaticScrollRef = useRef(false);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolled(currentScrollY > 12);

      if (!isProgrammaticScrollRef.current) {
        const delta = currentScrollY - lastScrollY;
        if (currentScrollY <= 80) {
          setHidden(false);
          lastScrollY = currentScrollY;
        } else if (delta > 5) {
          setHidden(true);
          lastScrollY = currentScrollY;
        } else if (delta < -5) {
          setHidden(false);
          lastScrollY = currentScrollY;
        }
      } else {
        lastScrollY = currentScrollY;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handlePointerMove = (event) => {
      if (event.clientY <= 24) {
        setHidden(false);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useEffect(() => {
    if (page !== "home") return undefined;

    const sections = ["pusat-terapi", "visi-misi", "aktivitas", "tentang-kami"];

    const updateActiveSection = () => {
      const marker = window.scrollY + 160;
      let current = "pusat-terapi";

      for (const anchor of sections) {
        const element = document.getElementById(anchor);
        if (element && element.offsetTop <= marker) {
          current = anchor;
        }
      }

      setActiveAnchor(current);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveSection);
  }, [page]);

  const navigate = (nextPage) => {
    setMenuOpen(false);
    setProfileOpen(false);
    onNavigate(nextPage);
  };

  const scrollToLandingSection = (anchor) => {
    const element = document.getElementById(anchor);
    if (!element) return;

    if (anchor === "pusat-terapi") {
      setHidden(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const elementTop = element.getBoundingClientRect().top + window.scrollY;

    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 700);

    setHidden(true);

    window.scrollTo({
      top: Math.max(0, elementTop),
      behavior: "smooth",
    });
  };

  const navigateToLandingSection = (anchor) => {
    setMenuOpen(false);
    setProfileOpen(false);
    setActiveAnchor(anchor);

    if (page !== "home") {
      onNavigate("home");
      window.setTimeout(() => scrollToLandingSection(anchor), 150);
      return;
    }

    scrollToLandingSection(anchor);
  };

  const navigateToHome = () => {
    setMenuOpen(false);
    setActiveAnchor("pusat-terapi");
    if (page === "home") {
      scrollToLandingSection("pusat-terapi");
      return;
    }

    onNavigate("home");
  };

  const getUserInitials = () => {
    if (!user || !user.name) return "U";
    return user.name
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };
  const isAdmin = user?.role === "admin";
  const isEmployee = user?.role === "employee" || user?.role === "therapist";
  const roleLabel = isAdmin
    ? "Admin Naira"
    : isEmployee
      ? "Karyawan"
      : "Orang Tua / Wali";

  return (
    <header
      className={`site-header ${
        page === "home" ? "fixed top-0 left-0 right-0" : "sticky top-0"
      } z-50 scroll-mt-10 backdrop-blur-md will-change-transform transition-transform duration-300 ${
        hidden ? "-translate-y-full" : "translate-y-0"
      } ${scrolled ? "is-scrolled" : ""}`}
    >
      <div className="reference-header-inner mx-auto flex h-[80px] w-[min(1120px,calc(100%-64px))] items-center justify-between max-md:w-[calc(100%-40px)]">
        <Button
          variant="ghost"
          onClick={navigateToHome}
          className="relative flex items-center gap-2.5 border-0 bg-transparent p-0 h-auto hover:bg-transparent text-left"
          aria-label="Langkah Naira"
        >
          <img
            src={logoImage}
            alt="Logo Langkah Naira"
            className="h-14 w-14 object-contain"
          />
          <span className="flex flex-col">
            <span className="site-brand-name font-display text-[15px] font-semibold tracking-tight">
              Langkah Naira
            </span>
            <span className="text-[9px] font-semibold tracking-widest text-slate-500 uppercase">
              LK NAIRA KENCANA
            </span>
          </span>
        </Button>

        <nav className={menuOpen ? "main-nav is-open" : "main-nav"}>
          {landingNavLinks.map((link) => (
            <Button
              key={link.anchor}
              variant="ghost"
              className={`h-auto border-0 bg-transparent px-2.5 py-2 text-[15px] font-semibold text-slate-600 hover:text-[#524480] hover:bg-transparent ${
                page === "home" && activeAnchor === link.anchor
                  ? "active text-[#524480] font-bold"
                  : ""
              }`}
              onClick={() => navigateToLandingSection(link.anchor)}
            >
              {link.label}
            </Button>
          ))}

          {menuOpen && (
            <div className="lg:hidden mt-4 pt-4 border-t border-white/20 space-y-2.5 w-full">
              {user ? (
                <>
                  <div className="flex flex-col items-center text-center gap-2 px-4 py-3.5 bg-[#FAF8FE] rounded-2xl shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-[#524480] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                      {getUserInitials()}
                    </div>
                    <div className="min-w-0 w-full">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span className="text-xs font-bold text-[#2A2345] truncate">
                          {user.name || "Pengguna Terdaftar"}
                        </span>
                        <span className="bg-[#FFF6D6] text-[#7A610A] border border-[#FBEEC2] text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                          {isAdmin ? "Admin Naira" : isEmployee ? "Karyawan" : "Orang Tua"}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#78718E] block truncate mt-0.5">
                        {user.email || "Orang Tua Siswa"}
                      </span>
                    </div>
                  </div>
                  {isAdmin ? (
                    <Button
                      type="button"
                      onClick={() => navigate("dashboard")}
                      className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                    >
                      <Activity size={15} />
                      Dashboard Admin
                    </Button>
                  ) : isEmployee ? (
                    <>
                      <Button
                        type="button"
                        onClick={() => navigate("employee")}
                        className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                      >
                        <CalendarDays size={15} />
                        Jadwal Saya
                      </Button>
                      {onOpenProfile && (
                        <Button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenProfile();
                          }}
                          className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                        >
                          <UserRound size={15} />
                          Profil Saya
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        onClick={() => navigate("students")}
                        className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                      >
                        <Users size={15} />
                        Data Siswa
                      </Button>
                      <Button
                        type="button"
                        onClick={() => navigate("history")}
                        className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                      >
                        <History size={15} />
                        Riwayat Jadwal
                      </Button>
                      {onOpenProfile && (
                        <Button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenProfile();
                          }}
                          className="mobile-nav-pill w-full justify-center gap-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2.5 h-auto text-xs font-bold text-white shadow-sm"
                        >
                          <UserRound size={15} />
                          Profil Saya
                        </Button>
                      )}
                    </>
                  )}
                  <Button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="mobile-logout-btn w-full justify-center gap-2 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] py-2.5 text-xs font-bold text-white shadow-sm mt-2"
                  >
                    <LogOut size={15} />
                    Keluar Akun
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => navigate("auth")}
                  className="theme-action bg-[#22B559] hover:bg-[#1C9E4C] text-white w-full rounded-full py-2.5 text-xs font-bold shadow-sm"
                >
                  <UserRound size={16} className="mr-2" />
                  Masuk / Daftar
                </Button>
              )}
            </div>
          )}
        </nav>

        <div className="header-actions flex items-center gap-3">
          {user ? (
            <div className="relative hidden lg:block" ref={profileDropdownRef}>
              <Button
                variant="outline"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 bg-[#F3EEFA] hover:bg-[#EAE2F7] border-[#DDD3F0] text-[#2A2345] pl-1.5 pr-2.5 py-1 h-auto rounded-full transition-all shadow-sm focus:outline-none"
                aria-expanded={profileOpen}
                aria-label="Menu profil pengguna"
              >
                <div className="w-8 h-8 rounded-full bg-[#524480] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                  {getUserInitials()}
                </div>
                <span className="text-xs font-bold max-w-[110px] truncate hidden sm:inline text-[#2A2345]">
                  {user.name || "Akun Saya"}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-[#524480] transition-transform duration-200 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </Button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#ECE7F6] p-2 z-50 animate-in fade-in zoom-in-95">
                  <div className="px-3 py-2.5 bg-[#FAF8FE] rounded-xl border border-[#ECE7F6] mb-1.5 text-center">
                    <span className="text-xs font-bold text-[#2A2345] block truncate">
                      {user.name || "Pengguna Terdaftar"}
                    </span>
                    <span className="text-[10px] text-[#78718E] block truncate mt-0.5">
                      {user.email || "Pengguna Langkah Naira"}
                    </span>
                    <span className="inline-block mt-2 bg-[#FFF6D6] text-[#7A610A] border border-[#FBEEC2] text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {roleLabel}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {isAdmin ? (
                      <Button
                        variant="ghost"
                        onClick={() => navigate("dashboard")}
                        className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#F3EEFA] transition-colors h-auto"
                      >
                        <Activity size={15} className="text-[#524480]" />
                        <span>Dashboard Admin</span>
                      </Button>
                    ) : isEmployee ? (
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => navigate("employee")}
                          className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#F3EEFA] transition-colors h-auto"
                        >
                          <CalendarDays size={15} className="text-[#524480]" />
                          <span>Jadwal Saya</span>
                        </Button>
                        {onOpenProfile && (
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setProfileOpen(false);
                              onOpenProfile();
                            }}
                            className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#F3EEFA] transition-colors h-auto"
                          >
                            <UserRound size={15} className="text-[#524480]" />
                            <span>Profil Saya</span>
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => navigate("students")}
                          className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#F3EEFA] transition-colors h-auto"
                        >
                          <Users size={15} className="text-[#524480]" />
                          <span>Data Siswa</span>
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => navigate("history")}
                          className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#DDEBFA] transition-colors h-auto"
                        >
                          <History size={15} className="text-[#3B6998]" />
                          <span>Riwayat Jadwal</span>
                        </Button>
                        {onOpenProfile && (
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setProfileOpen(false);
                              onOpenProfile();
                            }}
                            className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#2A2345] hover:bg-[#F3EEFA] transition-colors h-auto"
                          >
                            <UserRound size={15} className="text-[#524480]" />
                            <span>Profil Saya</span>
                          </Button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="my-1.5 border-t border-[#ECE7F6]" />

                  <Button
                    variant="ghost"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full flex justify-start items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#B33939] hover:bg-[#FDF2F2] transition-colors h-auto"
                  >
                    <LogOut size={15} />
                    <span>Keluar Akun</span>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Button
              onClick={() => navigate("auth")}
              className="theme-action bg-[#22B559] hover:bg-[#1C9E4C] text-white hidden rounded-full px-5 py-2.5 text-sm font-bold shadow-sm transition-all gap-2 lg:inline-flex"
            >
              <UserRound size={14} />
              <span>Masuk / Daftar</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="p-1.5 text-white hover:text-white hover:bg-white/15 rounded-lg lg:hidden h-9 w-9"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label="Buka menu"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </Button>
        </div>
      </div>
    </header>
  );
}
