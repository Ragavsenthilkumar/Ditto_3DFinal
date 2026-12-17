import { Box, Globe, Home, Layers, LogOut, PlusSquare, User } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { StudioLogo } from "./StudioLogo";

interface SidebarProps {
  onLogout?: () => Promise<void> | void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: Home },
  { to: "/generate", label: "Create 3D", icon: PlusSquare },
  { to: "/history", label: "My Models", icon: Layers },
  { to: "/viewer", label: "3D Viewer", icon: Box },
  { to: "/profile", label: "Profile", icon: User },
];

export function Sidebar({ onLogout, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    onCloseMobile?.();
    if (onLogout) {
      await onLogout();
    }
    navigate("/", { replace: true });
  };

  const isItemActive = (to: string) => {
    if (to === "/history" && location.pathname.startsWith("/results/")) {
      return true;
    }
    return location.pathname === to;
  };

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#0E0B08]/95 backdrop-blur-md px-4 py-6 border-r border-[#F4D9A0]/14">
      <div className="space-y-8">
        <div className="px-2">
          <NavLink to="/dashboard" onClick={onCloseMobile}>
            <StudioLogo size="sm" subtitle="3D Creation Studio" />
          </NavLink>
        </div>

        <nav className="space-y-1.5" aria-label="Studio navigation">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = isItemActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907] font-semibold shadow-[0_8px_22px_rgba(244,217,160,0.2)]"
                    : "text-[#F5EBDD]/72 hover:bg-[#584632]/30 hover:text-[#FFF8ED]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-[#0B0907]" : "text-[#F4D9A0]/70"}`}
                  strokeWidth={1.9}
                />
                {label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-[#F4D9A0]/12 space-y-1.5">
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex w-full items-center gap-3 rounded-full px-4 py-2 text-xs font-medium text-[#F5EBDD]/65 hover:bg-[#584632]/25 hover:text-[#FFF8ED] transition-colors"
        >
          <Globe className="h-4 w-4 text-[#F4D9A0]/65" strokeWidth={1.9} />
          Public Showcase
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-[#F5EBDD]/72 hover:bg-[#584632]/25 hover:text-[#FFF8ED] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 text-[#F4D9A0]/65" strokeWidth={1.9} />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0B0907]/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
