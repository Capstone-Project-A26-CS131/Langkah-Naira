import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import axios from "axios";
import Header from "./components/layout/Header";
import SiteFooter from "./components/layout/SiteFooter";
import LogoutConfirmModal from "./components/common/LogoutConfirmModal";
import ProfileModal from "./components/common/ProfileModal";
import { initialForm } from "./data/appData";
import {
  clearStoredAuthSession,
  isTokenExpired,
  readValidSession,
} from "./lib/authSession";
const DashboardPage = lazy(() =>
  import("./features/admin-dashboard/pages/DashboardPage"),
);
const HomePage = lazy(() => import("./features/home/HomePage"));
const RegistrationPage = lazy(() =>
  import("./features/registration/pages/RegistrationPage"),
);
const SchedulePage = lazy(() =>
  import("./features/booking/pages/SchedulePage"),
);
const ParentPortalPage = lazy(() =>
  import("./features/parent-portal/pages/ParentPortalPage"),
);
const EmployeePortalPage = lazy(() =>
  import("./features/employee-portal/pages/EmployeePortalPage"),
);
const AuthPage = lazy(() => import("./features/auth/pages/AuthPage"));

const VALID_PAGES = new Set([
  "home",
  "auth",
  "portal",
  "students",
  "status",
  "history",
  "register",
  "schedule",
  "dashboard",
  "employee",
]);
const PORTAL_TAB_ROUTES = new Set(["students", "status", "history", "register", "schedule"]);
const MAX_TIMEOUT_MS = 2147483647;
const isEmployeeRole = (role) => role === "employee" || role === "therapist";
const getDefaultPageForRole = (role) => {
  if (role === "admin") return "dashboard";
  if (isEmployeeRole(role)) return "employee";
  if (role === "parent") return "portal";
  return "auth";
};

const getPageFromHash = () => {
  const hash = window.location.hash || "";
  if (!hash.startsWith("#/")) return "home";
  const rawRoute = hash.slice(2).split("?")[0].trim().toLowerCase();
  return VALID_PAGES.has(rawRoute) ? rawRoute : "home";
};

const resolveRoute = (requestedPage) => {
  const { hasToken, activeUser } = readValidSession();

  if (
    !hasToken &&
    (requestedPage === "employee" ||
      requestedPage === "portal" ||
      PORTAL_TAB_ROUTES.has(requestedPage))
  ) {
    return { page: "auth", portalTab: "students", hashRoute: "auth" };
  }

  if (requestedPage === "employee") {
    if (!isEmployeeRole(activeUser?.role)) {
      const target = getDefaultPageForRole(activeUser?.role);
      return { page: target, portalTab: "students", hashRoute: target };
    }
    return { page: "employee", portalTab: "students", hashRoute: "employee" };
  }

  if (requestedPage === "portal" || PORTAL_TAB_ROUTES.has(requestedPage)) {
    if (activeUser?.role !== "parent") {
      const target = getDefaultPageForRole(activeUser?.role);
      return { page: target, portalTab: "students", hashRoute: target };
    }
  }

  if (
    requestedPage === "dashboard" &&
    (!hasToken || activeUser?.role !== "admin")
  ) {
    const target = hasToken ? getDefaultPageForRole(activeUser?.role) : "auth";
    return { page: target, portalTab: "students", hashRoute: target };
  }

  if (requestedPage === "portal" || requestedPage === "students") {
    return { page: "portal", portalTab: "students", hashRoute: "portal" };
  }

  if (PORTAL_TAB_ROUTES.has(requestedPage)) {
    return { page: "portal", portalTab: requestedPage, hashRoute: requestedPage };
  }

  return { page: requestedPage, portalTab: "students", hashRoute: requestedPage };
};

export default function App() {
  const [initialRoute] = useState(() => resolveRoute(getPageFromHash()));
  const [page, setPage] = useState(initialRoute.page);
  const [portalTab, setPortalTab] = useState(initialRoute.portalTab);
  const [form, setForm] = useState(initialForm);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");
  const [user, setUser] = useState(() => readValidSession().activeUser);

  const syncHash = useCallback((route, replace = false) => {
    const nextHash = `#/${route}`;
    if (window.location.hash === nextHash) return;
    if (replace) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${nextHash}`);
      return;
    }
    window.location.hash = nextHash;
  }, []);

  useEffect(() => {
    if (window.location.hash.startsWith("#/") && getPageFromHash() !== initialRoute.hashRoute) {
      syncHash(initialRoute.hashRoute, true);
    }
  }, [initialRoute.hashRoute, syncHash]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || "";
      if (hash && !hash.startsWith("#/")) return;
      const resolved = resolveRoute(getPageFromHash());
      setPage(resolved.page);
      setPortalTab(resolved.portalTab);
      if (hash.startsWith("#/") && getPageFromHash() !== resolved.hashRoute) {
        syncHash(resolved.hashRoute, true);
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [syncHash]);

  const clearAuthSession = useCallback(() => {
    clearStoredAuthSession();
    setUser(null);
    setForm(initialForm);
  }, []);

  const handleSessionExpired = useCallback(
    (noticeMessage = "Sesi login Anda telah berakhir. Silakan masuk kembali.") => {
      setLogoutConfirmOpen(false);
      setProfileModalOpen(false);
      clearAuthSession();
      setSessionNotice(noticeMessage);
      setPortalTab("students");
      setPage("auth");
      syncHash("auth", true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [clearAuthSession, syncHash],
  );

  useEffect(() => {
    if (!user) return undefined;

    const { token, expiresAtMs } = readValidSession();
    if (!token) {
      handleSessionExpired();
      return undefined;
    }

    let timeoutId;
    const scheduleExpiryCheck = () => {
      if (!expiresAtMs) return;
      const remainingMs = expiresAtMs - Date.now();
      if (remainingMs <= 0) {
        handleSessionExpired();
        return;
      }
      timeoutId = window.setTimeout(
        scheduleExpiryCheck,
        Math.min(remainingMs, MAX_TIMEOUT_MS),
      );
    };

    scheduleExpiryCheck();

    const handleVisibilityOrStorage = () => {
      const currentToken =
        localStorage.getItem("token") || localStorage.getItem("parent_token");
      if (!currentToken || isTokenExpired(currentToken)) {
        handleSessionExpired();
      }
    };

    window.addEventListener("storage", handleVisibilityOrStorage);
    document.addEventListener("visibilitychange", handleVisibilityOrStorage);

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      window.removeEventListener("storage", handleVisibilityOrStorage);
      document.removeEventListener("visibilitychange", handleVisibilityOrStorage);
    };
  }, [user, handleSessionExpired]);

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response?.status;
        const requestUrl = String(error.config?.url || "");
        const errorCode = error.response?.data?.error || "";
        const isAuthEndpoint =
          requestUrl.includes("/api/auth/login") ||
          requestUrl.includes("/api/auth/register");

        if (
          status === 401 &&
          !isAuthEndpoint &&
          (localStorage.getItem("token") ||
            localStorage.getItem("parent_token") ||
            errorCode === "TOKEN_EXPIRED" ||
            errorCode === "INVALID_TOKEN")
        ) {
          handleSessionExpired(
            error.response?.data?.message ||
              "Sesi login Anda telah berakhir. Silakan masuk kembali.",
          );
        }

        return Promise.reject(error);
      },
    );

    return () => axios.interceptors.response.eject(interceptorId);
  }, [handleSessionExpired]);

  const navigate = (nextPage) => {
    const resolved = resolveRoute(nextPage);
    setPortalTab(resolved.portalTab);
    setPage(resolved.page);
    syncHash(resolved.hashRoute);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePortalTabChange = (nextTab) => {
    setPortalTab(nextTab);
    const routeName = nextTab === "students" ? "portal" : nextTab;
    syncHash(routeName);
  };

  const handleLogout = () => {
    setLogoutConfirmOpen(false);
    clearAuthSession();
    setPortalTab("students");
    setPage("home");
    syncHash("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pageContent = {
    home: <HomePage onNavigate={navigate} />,
    auth: (
      <AuthPage
        onNavigate={navigate}
        onAuthenticated={(authenticatedUser) => {
          setSessionNotice("");
          setUser(authenticatedUser);
        }}
        sessionNotice={sessionNotice}
        onClearSessionNotice={() => setSessionNotice("")}
      />
    ),
    portal: (
      <ParentPortalPage
        user={user}
        form={form}
        setForm={setForm}
        onNavigate={navigate}
        activeTab={portalTab}
        onTabChange={handlePortalTabChange}
      />
    ),
    employee: <EmployeePortalPage user={user} />,
    register: <RegistrationPage form={form} setForm={setForm} onNavigate={navigate} />,
    schedule: <SchedulePage form={form} onNavigate={navigate} />,
    dashboard: (
      <DashboardPage
        form={form}
        setForm={setForm}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    ),
  }[page];

  return (
    <div className={`app-shell app-shell-${page}`}>
      {page !== "auth" && page !== "dashboard" && (
        <Header
          page={page}
          user={user}
          onNavigate={navigate}
          onOpenProfile={() => setProfileModalOpen(true)}
          onLogout={() => setLogoutConfirmOpen(true)}
        />
      )}
      <Suspense
        fallback={
          <div
            className="flex min-h-[50vh] items-center justify-center text-sm text-[#6E698A]"
            role="status"
            aria-live="polite"
          >
            Memuat halaman…
          </div>
        }
      >
        {pageContent}
      </Suspense>
      {page !== "dashboard" && <SiteFooter />}
      <ProfileModal
        open={profileModalOpen && Boolean(user)}
        user={user}
        onClose={() => setProfileModalOpen(false)}
        onUserUpdated={(updatedUser) => setUser(updatedUser)}
      />
      <LogoutConfirmModal
        open={logoutConfirmOpen && Boolean(user)}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        userName={user?.name || "Orang Tua Siswa"}
        userEmail={user?.email || ""}
        roleLabel={
          user?.role === "admin"
            ? "Admin Naira"
            : isEmployeeRole(user?.role)
              ? "Karyawan"
              : "Orang Tua / Wali"
        }
        title={
          user?.role === "admin"
            ? "Keluar dari Admin Portal?"
            : isEmployeeRole(user?.role)
              ? "Keluar dari Portal Karyawan?"
              : "Keluar dari Akun Orang Tua?"
        }
        description={
          isEmployeeRole(user?.role)
            ? "Pastikan perubahan status sesi sudah tersimpan sebelum mengakhiri sesi."
            : "Pastikan data pendaftaran anak atau pilihan jadwal terapi sudah tersimpan sebelum mengakhiri sesi."
        }
      />
    </div>
  );
}
