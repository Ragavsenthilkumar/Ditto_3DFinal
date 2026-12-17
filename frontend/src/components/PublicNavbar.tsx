import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { StudioUser } from "../hooks/useStudioSession";
import { StudioLogo } from "./StudioLogo";

interface PublicNavbarProps {
  isAuthenticated: boolean;
  user: StudioUser | null;
  onLogout: () => Promise<void> | void;
}

type NavSectionId = "home" | "showcase" | "features" | "about";

const SECTION_IDS: readonly NavSectionId[] = [
  "home",
  "showcase",
  "features",
  "about",
];

function getInitialActiveSection(
  pathname: string,
  hash: string
): NavSectionId | null {
  const cleanHash = hash.replace(/^#/, "") as NavSectionId;
  if (pathname === "/") {
    return SECTION_IDS.includes(cleanHash) ? cleanHash : "home";
  }
  if (pathname === "/features") return "features";
  if (pathname === "/showcase") return "showcase";
  if (pathname === "/about") return "about";
  return null;
}

export function PublicNavbar({
  isAuthenticated,
  user,
  onLogout,
}: PublicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const [activeNav, setActiveNav] = useState<NavSectionId | null>(() =>
    getInitialActiveSection(location.pathname, location.hash)
  );
  const clickLockUntilRef = useRef<number>(0);

  // Sync active indicator on route or hash changes
  useEffect(() => {
    const next = getInitialActiveSection(location.pathname, location.hash);
    if (next !== null || location.pathname !== "/") {
      setActiveNav(next);
    }
    if (location.pathname === "/" && location.hash) {
      clickLockUntilRef.current = Date.now() + 850;
    }
  }, [location.pathname, location.hash]);

  // Dynamic scroll-spy using IntersectionObserver on the landing page
  useEffect(() => {
    if (location.pathname !== "/") return;

    const elements = SECTION_IDS.map((id) => ({
      id,
      el: document.getElementById(id),
    })).filter((item): item is { id: NavSectionId; el: HTMLElement } =>
      Boolean(item.el)
    );

    if (elements.length === 0) return;

    const visibleRatios = new Map<NavSectionId, number>();

    const updateFromVisible = () => {
      if (Date.now() < clickLockUntilRef.current) return;

      if (window.scrollY < 90) {
        setActiveNav("home");
        return;
      }

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 48;
      if (nearBottom && document.getElementById("about")) {
        setActiveNav("about");
        return;
      }

      let bestId: NavSectionId | null = null;
      let bestRatio = 0;

      for (const id of SECTION_IDS) {
        const ratio = visibleRatios.get(id) ?? 0;
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestId = id;
        }
      }

      if (bestId && bestRatio > 0) {
        setActiveNav(bestId);
        return;
      }

      // Fallback to viewport offset calculation when sections are taller than the viewport
      const anchorY = 160;
      let fallbackId: NavSectionId = "home";
      for (const { id, el } of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY && rect.bottom > anchorY) {
          fallbackId = id;
          break;
        }
        if (rect.top <= anchorY) {
          fallbackId = id;
        }
      }
      setActiveNav(fallbackId);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as NavSectionId;
          visibleRatios.set(
            id,
            entry.isIntersecting ? entry.intersectionRatio : 0
          );
        }
        updateFromVisible();
      },
      {
        root: null,
        rootMargin: "-22% 0px -48% 0px",
        threshold: [0, 0.1, 0.25, 0.45, 0.65],
      }
    );

    for (const { el } of elements) {
      observer.observe(el);
    }

    let scrollRaf = 0;
    const handleScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        updateFromVisible();
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    };
  }, [location.pathname]);

  const navigateToSection = useCallback(
    (sectionId: NavSectionId) => {
      setMobileOpen(false);
      setActiveNav(sectionId);
      clickLockUntilRef.current = Date.now() + 900;

      if (location.pathname === "/") {
        if (sectionId === "home") {
          window.scrollTo({ top: 0, behavior: "smooth" });
          if (location.hash) {
            navigate("/", { replace: true });
          }
          return;
        }
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }

      navigate(sectionId === "home" ? "/" : `/#${sectionId}`);
    },
    [location.hash, location.pathname, navigate]
  );

  const handleLogout = async () => {
    setMobileOpen(false);
    await onLogout();
    navigate("/", { replace: true });
  };

  const navLinkClass = (active: boolean) =>
    `relative px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 cursor-pointer border ${
      active
        ? "bg-[#584632]/45 text-[#FFF8ED] border-[#F4D9A0]/38 shadow-[0_4px_18px_rgba(244,217,160,0.14)]"
        : "border-transparent text-[#F5EBDD]/68 hover:text-[#FFF8ED] hover:bg-white/[0.04]"
    }`;

  const mobileLinkClass = (active: boolean) =>
    `text-left rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200 border cursor-pointer ${
      active
        ? "bg-[#584632]/45 text-[#FFF8ED] border-[#F4D9A0]/35"
        : "border-transparent text-[#F5EBDD]/72 hover:text-[#FFF8ED] hover:bg-white/[0.04]"
    }`;

  return (
    <header className="sticky top-3 z-40 px-4 sm:px-6 pointer-events-none">
      <div className="mx-auto max-w-7xl pointer-events-auto">
        <div className="mocha-glass rounded-2xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4 border border-[#F4D9A0]/18 shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={() => navigateToSection("home")}
            className="shrink-0 text-left cursor-pointer"
          >
            <StudioLogo size="sm" subtitle="3D Creation Studio" />
          </button>

          {/* Desktop Nav */}
          <nav
            className="hidden md:flex items-center gap-1.5"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => navigateToSection("home")}
              aria-current={activeNav === "home" ? "page" : undefined}
              className={navLinkClass(activeNav === "home")}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateToSection("features")}
              aria-current={activeNav === "features" ? "page" : undefined}
              className={navLinkClass(activeNav === "features")}
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => navigateToSection("showcase")}
              aria-current={activeNav === "showcase" ? "page" : undefined}
              className={navLinkClass(activeNav === "showcase")}
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={() => navigateToSection("about")}
              aria-current={activeNav === "about" ? "page" : undefined}
              className={navLinkClass(activeNav === "about")}
            >
              About
            </button>
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full border border-[#F4D9A0]/20 bg-[#21170F]/80 px-3.5 py-2 text-xs font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/45 hover:bg-[#584632]/40 transition-all"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#F4D9A0]" />
                  <span>
                    {user?.username
                      ? `${user.username.split(" ")[0]}'s Studio`
                      : "Dashboard"}
                  </span>
                </Link>
                <Link
                  to="/generate"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-4 py-2 text-xs font-semibold text-[#0B0907] shadow-[0_6px_22px_rgba(244,217,160,0.2)] hover:brightness-105 transition-all"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#F4D9A0]/15 bg-[#21170F]/70 text-[#F5EBDD]/65 hover:text-[#FFF8ED] hover:border-[#F4D9A0]/35 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2 text-xs sm:text-sm font-medium text-[#F5EBDD]/90 hover:text-[#F4D9A0] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/generate"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-4.5 py-2 text-xs font-semibold text-[#0B0907] shadow-[0_8px_24px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F]/80 text-[#FFF8ED] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4.5 w-4.5" />
            ) : (
              <Menu className="h-4.5 w-4.5" />
            )}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden mt-2 mocha-glass rounded-2xl border border-[#F4D9A0]/20 px-5 py-5 space-y-4">
            <div className="flex flex-col space-y-1.5">
              <button
                type="button"
                onClick={() => navigateToSection("home")}
                className={mobileLinkClass(activeNav === "home")}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => navigateToSection("features")}
                className={mobileLinkClass(activeNav === "features")}
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => navigateToSection("showcase")}
                className={mobileLinkClass(activeNav === "showcase")}
              >
                Showcase
              </button>
              <button
                type="button"
                onClick={() => navigateToSection("about")}
                className={mobileLinkClass(activeNav === "about")}
              >
                About
              </button>
            </div>

            <div className="pt-3 border-t border-[#F4D9A0]/12 flex flex-col gap-2.5">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#F4D9A0]/20 bg-[#21170F] px-4 py-2.5 text-sm font-medium text-[#FFF8ED]"
                  >
                    <LayoutDashboard className="h-4 w-4 text-[#F4D9A0]" />
                    Open Dashboard
                  </Link>
                  <Link
                    to="/generate"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-4 py-2.5 text-sm font-semibold text-[#0B0907]"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#F4D9A0]/15 px-4 py-2 text-xs font-medium text-[#F5EBDD]/70"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F] px-4 py-2.5 text-sm font-medium text-[#FFF8ED]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/generate"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-4 py-2.5 text-sm font-semibold text-[#0B0907]"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
