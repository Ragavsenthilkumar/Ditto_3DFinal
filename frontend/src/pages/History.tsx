import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, PlusSquare } from "lucide-react";
import { ModelCard } from "../components/ModelCard";
import { TiltCard } from "../components/TiltCard";
import { api } from "../services/api";
import type { HistoryItem } from "../types/api";

export function History() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHistory();
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load models");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (jobId: string) => {
    try {
      await api.deleteHistoryItem(jobId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete model");
    }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#FFF8ED]">
            My 3D Models
          </h1>
          <p className="mt-1 text-sm text-[#F5EBDD]/68">
            Inspect, download, or manage your private generated 3D GLB assets.
          </p>
        </div>
        <Link
          to="/generate"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-5 py-2.5 text-sm font-semibold text-[#0B0907] shadow-[0_8px_22px_rgba(244,217,160,0.2)] hover:brightness-105 transition-all"
        >
          <PlusSquare className="h-4 w-4" />
          Create 3D
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#D97C73]/35 bg-[#D97C73]/10 px-4 py-3 text-sm text-[#F8D0CB]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-12 text-center text-sm text-[#F5EBDD]/68">
          Loading your 3D models...
        </div>
      ) : items.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ModelCard
              key={item.job_id}
              item={item}
              onDelete={handleDelete}
              onDownloadError={setError}
            />
          ))}
        </div>
      ) : (
        <TiltCard
          maxTilt={4}
          depthZ={10}
          className="rounded-3xl mocha-glass border border-dashed border-[#F4D9A0]/25 p-12 text-center space-y-3"
        >
          <Layers className="mx-auto h-8 w-8 text-[#F4D9A0]" strokeWidth={1.6} />
          <p className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            No 3D models yet
          </p>
          <p className="text-xs text-[#F5EBDD]/65">
            Generated 3D creations will appear in your private library automatically.
          </p>
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-5 py-2.5 text-xs font-semibold text-[#0B0907] hover:brightness-105 transition-all"
          >
            Create First Model
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </TiltCard>
      )}
    </div>
  );
}
