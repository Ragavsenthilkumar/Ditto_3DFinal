import { useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { DemoStudioModal } from "../components/DemoStudioModal";
import { TiltCard } from "../components/TiltCard";
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_EXAMPLES,
  type ShowcaseCategory,
} from "../data/showcaseCatalog";

export function Showcase() {
  const [selectedCategory, setSelectedCategory] =
    useState<ShowcaseCategory>("All");
  const [demoOpen, setDemoOpen] = useState(false);

  const visibleItems =
    selectedCategory === "All"
      ? SHOWCASE_EXAMPLES
      : SHOWCASE_EXAMPLES.filter((item) => item.category === selectedCategory);

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-14 sm:py-20 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
            3D Showcase Gallery
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
            See What&apos;s Possible with Ditto3D
          </h1>
          <p className="text-base text-[#F5EBDD]/72 leading-relaxed">
            Explore sample ideas across products, art, and everyday objects.
            Any 3D models you create inside Ditto3D stay completely private inside
            your personal account.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDemoOpen(true)}
          className="inline-flex items-center gap-2 rounded-full mocha-glass border border-[#F4D9A0]/28 px-5 py-3 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/55 transition-all cursor-pointer shrink-0"
        >
          <Play className="h-4 w-4 text-[#F4D9A0] fill-current" />
          <span>Interactive 3D Preview</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {SHOWCASE_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907] font-semibold shadow-[0_6px_20px_rgba(244,217,160,0.2)]"
                  : "border border-[#F4D9A0]/16 bg-[#21170F]/65 text-[#F5EBDD]/75 hover:border-[#F4D9A0]/42 hover:text-[#FFF8ED]"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item) => (
          <TiltCard
            key={item.id}
            maxTilt={8}
            depthZ={16}
            className="group overflow-hidden rounded-2xl mocha-glass border border-[#F4D9A0]/16 hover:border-[#F4D9A0]/45 transition-colors flex flex-col"
          >
            <div className="relative h-64 overflow-hidden bg-[#0B0907]">
              <img
                src={item.image}
                alt={`${item.title} — ${item.category} showcase visual`}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0907] via-[#0B0907]/20 to-transparent" />
              <span className="absolute top-3.5 left-3.5 rounded-full border border-[#F4D9A0]/30 bg-[#0B0907]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F4D9A0]">
                {item.category}
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-6 space-y-4">
              <div className="space-y-2">
                <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
                  {item.title}
                </h2>
                <p className="text-sm text-[#F5EBDD]/70 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F4D9A0]/12 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[#F5EBDD]/45">
                  Sample Inspiration
                </span>
                <Link
                  to="/generate"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
                >
                  <span>Create Your Own</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </TiltCard>
        ))}
      </div>

      <TiltCard
        maxTilt={4}
        depthZ={14}
        className="rounded-3xl mocha-glass border border-[#F4D9A0]/24 p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="space-y-2">
          <h3 className="font-serif-display text-2xl font-semibold text-[#FFF8ED]">
            Ready to Turn Your Own Photo Into 3D?
          </h3>
          <p className="text-sm text-[#F5EBDD]/72">
            Sign in to upload a photo, preview your 3D model from every angle, and
            download it whenever you like.
          </p>
        </div>
        <Link
          to="/generate"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-7 py-3.5 text-sm font-semibold text-[#0B0907] shadow-[0_10px_28px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all shrink-0"
        >
          Start Creating
          <ArrowRight className="h-4 w-4" />
        </Link>
      </TiltCard>

      <DemoStudioModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}
