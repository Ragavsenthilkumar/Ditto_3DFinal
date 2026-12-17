import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { adminApi, type AdminProfile } from "./api";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminLogin } from "./pages/AdminLogin";

export function App() {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adminApi
      .me()
      .then((profile) => {
        if (active) setAdmin(profile);
      })
      .catch(() => {
        if (active) setAdmin(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await adminApi.logout();
    } catch {
      // ignore if already expired
    } finally {
      setAdmin(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#D9B68C]" />
        <p className="text-sm text-[#A8A298]">Checking admin session...</p>
      </div>
    );
  }

  if (!admin) {
    return <AdminLogin onSuccess={setAdmin} />;
  }

  return <AdminDashboard admin={admin} onLogout={handleLogout} />;
}

export default App;
