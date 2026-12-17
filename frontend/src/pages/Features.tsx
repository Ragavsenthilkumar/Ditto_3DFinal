import {
  ArrowRight,
  Box,
  Download,
  Layers,
  Lock,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { Link } from "react-router-dom";
import { TiltCard } from "../components/TiltCard";

const featureGroups = [
  {
    icon: Sparkles,
    title: "AI-Powered 3D Creation",
    description:
      "Turn ordinary JPG or PNG photos into detailed 3D models in minutes without needing any 3D modeling experience.",
  },
  {
    icon: Layers,
    title: "Remove Background Automatically",
    description:
      "Separate your subject cleanly from unwanted surroundings so every 3D creation stands out clearly.",
  },
  {
    icon: Box,
    title: "Interactive 3D Preview",
    description:
      "Spin, zoom, and look closely at every angle of your 3D model right inside your browser.",
  },
  {
    icon: SlidersHorizontal,
    title: "Easy Creation Settings",
    description:
      "Choose how detailed you want your 3D model to look and adjust object framing before creating.",
  },
  {
    icon: UploadCloud,
    title: "Create One or Multiple Models",
    description:
      "Make one 3D model at a time or upload several product photos together.",
  },
  {
    icon: Download,
    title: "Easy Downloads",
    description:
      "Save individual 3D files (GLB) or download several models together in one convenient folder (ZIP).",
  },
  {
    icon: Lock,
    title: "Private Personal Workspace",
    description:
      "Only you can browse, inspect, and download the 3D creations saved inside your account.",
  },
];

export function Features() {
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-14 sm:py-20 space-y-12">
      <div className="max-w-2xl space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
          Capabilities
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
          Crafted for Effortless 3D Creation
        </h1>
        <p className="text-base text-[#F5EBDD]/72 leading-relaxed">
          Every detail of Ditto3D is tailored to transform flat photography into
          dimensional assets inside a tranquil, high-craft studio.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {featureGroups.map((feature) => {
          const Icon = feature.icon;
          return (
            <TiltCard
              key={feature.title}
              maxTilt={8}
              depthZ={15}
              className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-6 space-y-4"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#0B0907]/85 text-[#F4D9A0]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
                {feature.title}
              </h2>
              <p className="text-sm text-[#F5EBDD]/70 leading-relaxed">
                {feature.description}
              </p>
            </TiltCard>
          );
        })}
      </div>

      <TiltCard
        maxTilt={4}
        depthZ={14}
        className="rounded-3xl mocha-glass border border-[#F4D9A0]/24 p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="space-y-2">
          <h3 className="font-serif-display text-2xl font-semibold text-[#FFF8ED]">
            Experience the Creation Studio
          </h3>
          <p className="text-sm text-[#F5EBDD]/72">
            Open your workspace and generate your first 3D asset from any product photo.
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
    </div>
  );
}
