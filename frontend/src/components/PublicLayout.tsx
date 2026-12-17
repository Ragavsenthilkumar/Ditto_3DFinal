import type { ReactNode } from "react";
import type { StudioUser } from "../hooks/useStudioSession";
import { Footer } from "./Footer";
import { PublicNavbar } from "./PublicNavbar";
import { SilkBackdrop } from "./SilkBackdrop";

interface PublicLayoutProps {
  children: ReactNode;
  isAuthenticated: boolean;
  user: StudioUser | null;
  onLogout: () => Promise<void> | void;
}

export function PublicLayout({
  children,
  isAuthenticated,
  user,
  onLogout,
}: PublicLayoutProps) {
  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EBDD] flex flex-col overflow-x-clip">
      <SilkBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">
        <PublicNavbar
          isAuthenticated={isAuthenticated}
          user={user}
          onLogout={onLogout}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
