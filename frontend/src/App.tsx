import { useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { CinematicIntro } from "./components/CinematicIntro";
import { PublicLayout } from "./components/PublicLayout";
import { StudioLayout } from "./components/StudioLayout";
import { useHealth } from "./hooks/useHealth";
import { useStudioSession } from "./hooks/useStudioSession";
import { About } from "./pages/About";
import { Auth, getAuthRedirectTarget } from "./pages/Auth";
import { Contact } from "./pages/Contact";
import { Dashboard } from "./pages/Dashboard";
import { Features } from "./pages/Features";
import { Generate } from "./pages/Generate";
import { History } from "./pages/History";
import { Home } from "./pages/Home";
import { Privacy } from "./pages/Privacy";
import { Profile } from "./pages/Profile";
import { Results } from "./pages/Results";
import { Showcase } from "./pages/Showcase";
import { Terms } from "./pages/Terms";
import { Viewer } from "./pages/Viewer";

function SessionLoader() {
  return (
    <div className="min-h-screen bg-[#0B0907] text-[#FFF8ED] flex flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-[#F4D9A0]" />
      <p className="text-sm text-[#F5EBDD]/70">Restoring your studio session...</p>
    </div>
  );
}

function ProtectedRoute({
  loading,
  isAuthenticated,
  children,
}: {
  loading: boolean;
  isAuthenticated: boolean;
  children: ReactNode;
}) {
  const location = useLocation();
  if (loading) {
    return <SessionLoader />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

function AuthRoute({
  initialView,
  loading,
  isAuthenticated,
  onLogin,
  onRegister,
}: {
  initialView: "login" | "signup";
  loading: boolean;
  isAuthenticated: boolean;
  onLogin: ReturnType<typeof useStudioSession>["login"];
  onRegister: ReturnType<typeof useStudioSession>["register"];
}) {
  const location = useLocation();
  if (loading) {
    return <SessionLoader />;
  }
  if (isAuthenticated) {
    return <Navigate to={getAuthRedirectTarget(location.state)} replace />;
  }
  return (
    <Auth
      initialView={initialView}
      onLogin={onLogin}
      onRegister={onRegister}
    />
  );
}

function shouldShowInitialIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname !== "/") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  try {
    return sessionStorage.getItem("ditto3d_intro_seen") !== "1";
  } catch {
    return false;
  }
}

export function App() {
  const { health, error } = useHealth();
  const {
    user,
    loading,
    isAuthenticated,
    login,
    register,
    logout,
  } = useStudioSession();
  const [showIntro, setShowIntro] = useState<boolean>(shouldShowInitialIntro);

  const handleIntroComplete = () => {
    try {
      sessionStorage.setItem("ditto3d_intro_seen", "1");
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
    setShowIntro(false);
  };

  const wrapStudio = (element: JSX.Element, headerLeft?: JSX.Element) => (
    <ProtectedRoute loading={loading} isAuthenticated={isAuthenticated}>
      <StudioLayout
        user={user}
        health={health}
        healthError={error}
        onLogout={logout}
        headerLeft={headerLeft}
      >
        {element}
      </StudioLayout>
    </ProtectedRoute>
  );

  const wrapPublic = (element: JSX.Element) => (
    <PublicLayout
      isAuthenticated={isAuthenticated}
      user={user}
      onLogout={logout}
    >
      {element}
    </PublicLayout>
  );

  const greetingHeader = (
    <div>
      <h2 className="font-serif-display text-xl sm:text-2xl font-semibold text-[#FFF8ED] truncate">
        Hello, {user?.username || "Creator"}
      </h2>
      <p className="text-xs text-[#F5EBDD]/65 hidden sm:block">
        Your private 3D creation studio
      </p>
    </div>
  );

  return (
    <>
      {showIntro && <CinematicIntro onComplete={handleIntroComplete} />}
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route
            path="/"
            element={wrapPublic(<Home isAuthenticated={isAuthenticated} />)}
          />
          <Route path="/about" element={wrapPublic(<About />)} />
          <Route path="/features" element={wrapPublic(<Features />)} />
          <Route path="/showcase" element={wrapPublic(<Showcase />)} />
          <Route path="/contact" element={wrapPublic(<Contact />)} />
          <Route path="/privacy" element={wrapPublic(<Privacy />)} />
          <Route path="/terms" element={wrapPublic(<Terms />)} />

          <Route
            path="/login"
            element={
              <AuthRoute
                initialView="login"
                loading={loading}
                isAuthenticated={isAuthenticated}
                onLogin={login}
                onRegister={register}
              />
            }
          />

          <Route
            path="/register"
            element={
              <AuthRoute
                initialView="signup"
                loading={loading}
                isAuthenticated={isAuthenticated}
                onLogin={login}
                onRegister={register}
              />
            }
          />

          {/* Protected Studio Routes */}
          <Route
            path="/dashboard"
            element={wrapStudio(<Dashboard health={health} />, greetingHeader)}
          />
          <Route path="/generate" element={wrapStudio(<Generate />)} />
          <Route path="/history" element={wrapStudio(<History />)} />
          <Route path="/results/:jobId" element={wrapStudio(<Results />)} />
          <Route path="/viewer" element={wrapStudio(<Viewer />)} />
          <Route
            path="/profile"
            element={wrapStudio(
              <Profile user={user} health={health} onLogout={logout} />
            )}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
