import { ArrowRight, Box, Download, Layers, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { TiltCard } from "../components/TiltCard";

const pillars = [
  {
    icon: Sparkles,
    title: "Built for Everyday Creators",
    description:
      "You do not need any experience with 3D design tools. Upload a clear photo and Ditto3D creates a 3D model for you automatically.",
  },
  {
    icon: Layers,
    title: "Clean Background Removal",
    description:
      "Ditto3D gently separates your object from busy backgrounds so your finished 3D model looks neat and focused.",
  },
  {
    icon: Box,
    title: "Preview Every Angle First",
    description:
      "Spin around your finished creation right in your browser—zoom in, turn it over, and check how it looks.",
  },
  {
    icon: Download,
    title: "Easy to Save & Share",
    description:
      "Download single models in standard 3D file format (GLB) or save several models together inside one zipped folder.",
  },
];

export function About() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 py-14 sm:py-20 space-y-12">
      <TiltCard
        maxTilt={4}
        depthZ={14}
        className="rounded-3xl mocha-glass border border-[#F4D9A0]/20 p-8 sm:p-12 space-y-4"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
          About Ditto3D
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
          Dream &bull; Design &bull; Create in Three Dimensions
        </h1>
        <p className="max-w-3xl text-base text-[#F5EBDD]/75 leading-relaxed">
          Ditto3D is an AI-powered 3D creation platform built for designers,
          founders, online sellers, and everyday creators. Turn regular photos into
          interactive 3D models without complex software.
        </p>
      </TiltCard>

      <div className="grid gap-6 sm:grid-cols-2">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <TiltCard
              key={pillar.title}
              maxTilt={8}
              depthZ={15}
              className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-6 space-y-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#0B0907]/85 text-[#F4D9A0]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
                {pillar.title}
              </h2>
              <p className="text-sm text-[#F5EBDD]/70 leading-relaxed">
                {pillar.description}
              </p>
            </TiltCard>
          );
        })}
      </div>

      <TiltCard
        maxTilt={4}
        depthZ={14}
        className="rounded-3xl mocha-glass border border-[#F4D9A0]/22 p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="space-y-2">
          <h2 className="font-serif-display text-2xl font-semibold text-[#FFF8ED]">
            Step Inside the Creation Studio
          </h2>
          <p className="text-sm text-[#F5EBDD]/72">
            Explore our curated category inspiration or upload your own photo to start.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/showcase"
            className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/80 px-5 py-3 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/50 transition-all"
          >
            Explore Showcase
          </Link>
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-6 py-3 text-sm font-semibold text-[#0B0907] shadow-[0_10px_26px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all"
          >
            Start Creating
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </TiltCard>
    </div>
  );
}
