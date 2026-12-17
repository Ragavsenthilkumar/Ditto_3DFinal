import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Box,
  Check,
  Download,
  Eye,
  Layers,
  Lock,
  Play,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { DemoStudioModal } from "../components/DemoStudioModal";
import { HeroInteractiveModel } from "../components/HeroInteractiveModel";
import { TiltCard } from "../components/TiltCard";
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_EXAMPLES,
  type ShowcaseCategory,
} from "../data/showcaseCatalog";

interface HomeProps {
  isAuthenticated: boolean;
}

const workflowSteps = [
  {
    number: "01",
    icon: UploadCloud,
    title: "Upload Your Photo",
    description:
      "Pick any clear JPG or PNG picture of a product, object, or design idea.",
  },
  {
    number: "02",
    icon: Sparkles,
    title: "Create Your 3D Model",
    description:
      "Ditto3D cleans up the background and builds a full 3D model automatically.",
  },
  {
    number: "03",
    icon: Eye,
    title: "Explore Every Angle",
    description:
      "Spin, zoom, and look closely at your finished creation right in your browser.",
  },
  {
    number: "04",
    icon: Download,
    title: "Download Your 3D Model",
    description:
      "Save your finished 3D model as a single file or download a whole folder together.",
  },
];

const featureCards = [
  {
    icon: Sparkles,
    title: "AI-Powered 3D Creation",
    description:
      "Turn ordinary everyday photos into detailed 3D models with just a few clicks.",
  },
  {
    icon: Box,
    title: "Interactive 3D Preview",
    description:
      "Explore your 3D model from every angle, zoom in close, and check all sides.",
  },
  {
    icon: Layers,
    title: "Remove Background Automatically",
    description:
      "Separate your object from busy backgrounds so your 3D model looks clean and clear.",
  },
  {
    icon: Eye,
    title: "Saved Model Library",
    description:
      "Find your past creations anytime, preview them again, and organize your work.",
  },
  {
    icon: Download,
    title: "Easy Downloads",
    description:
      "Download one 3D model or save several models together in one simple folder.",
  },
  {
    icon: Lock,
    title: "Private Personal Workspace",
    description:
      "Only you can view and download the 3D models created inside your account.",
  },
];

const studioBenefits = [
  "Simple and friendly for beginners, creators, and business owners",
  "No prior 3D software or design experience needed",
  "Preview every angle of your 3D model before downloading",
  "Choose how detailed you want your 3D model to look",
  "Create one model at a time or upload several photos together",
  "Private personal account keeping all of your creations yours",
];

export function Home({ isAuthenticated }: HomeProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<ShowcaseCategory>("All");
  const [showAllGallery, setShowAllGallery] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace("#", "");
    const target = document.getElementById(id);
    if (target) {
      setTimeout(() => {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }, [location.hash]);

  const filteredExamples =
    selectedCategory === "All"
      ? SHOWCASE_EXAMPLES
      : SHOWCASE_EXAMPLES.filter((item) => item.category === selectedCategory);

  const visibleExamples = showAllGallery
    ? filteredExamples
    : filteredExamples.slice(0, 6);

  const scrollToShowcase = () => {
    const el = document.getElementById("showcase");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      {/* SECTION 1 — HOME / HERO */}
      <section
        id="home"
        className="scroll-mt-24 relative overflow-hidden pt-10 pb-20 sm:pt-16 sm:pb-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/80 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0] shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F4D9A0] shadow-[0_0_8px_#F4D9A0]" />
                Dream &bull; Design &bull; Create
              </div>

              <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[4.15rem] font-semibold tracking-tight leading-[1.05] text-[#FFF8ED]">
                Turn Ideas Into{" "}
                <span className="gold-gradient-text">3D Reality.</span>
              </h1>

              <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#F5EBDD]/80">
                Turn your images into detailed 3D models with just a few clicks.
                Upload a photo, explore your 3D model from every angle, and
                download it when you are ready.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to={isAuthenticated ? "/dashboard" : "/generate"}
                  className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-7 py-3.5 text-sm font-semibold text-[#0B0907] shadow-[0_14px_38px_rgba(244,217,160,0.28)] hover:brightness-105 transition-all"
                >
                  <span>Start Creating</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={scrollToShowcase}
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/70 px-6 py-3.5 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/50 hover:bg-[#584632]/35 transition-all cursor-pointer"
                >
                  <span>Explore Showcase</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4D9A0]/85 hover:text-[#F4D9A0] transition-colors cursor-pointer px-2 py-2"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Try Live Preview</span>
                </button>
              </div>
            </div>

            {/* Hero Floating 3D Showcase Composition */}
            <div className="lg:col-span-6 relative">
              <div className="relative py-4 sm:py-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 bottom-0 h-28 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(200,121,44,0.26)_0%,rgba(88,70,50,0.12)_52%,transparent_75%)] blur-xl"
                />

                {/* Main Floating Window with Live Interactive 3D Preview */}
                <TiltCard
                  maxTilt={7}
                  depthZ={18}
                  float
                  floatDuration={8}
                  floatAmplitude={8}
                  className="rounded-3xl mocha-glass border border-[#F4D9A0]/22 overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.75)]"
                >
                  <div className="flex items-center justify-between border-b border-[#F4D9A0]/12 bg-[#0B0907]/70 px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#B98245]/60" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#584632]/70" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F4D9A0]/45" />
                    </div>
                    <span className="text-[10px] font-medium tracking-[0.16em] uppercase text-[#F4D9A0]/80">
                      3D Studio Preview
                    </span>
                    <span className="text-[10px] text-[#F5EBDD]/50">Ready</span>
                  </div>

                  <div className="h-72 sm:h-[340px] w-full">
                    <HeroInteractiveModel />
                  </div>
                </TiltCard>

                {/* Suspended Left Glass Panel — Photo Preview */}
                <div className="hidden sm:block sm:absolute -left-6 -bottom-4 w-52 z-20">
                  <TiltCard
                    maxTilt={11}
                    depthZ={24}
                    float
                    floatDuration={6.8}
                    floatDelay={0.6}
                    floatAmplitude={7}
                    baseRotateX={3}
                    baseRotateY={-6}
                    className="rounded-2xl mocha-glass border border-[#F4D9A0]/25 p-3 shadow-[0_24px_55px_rgba(0,0,0,0.75)]"
                  >
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#F4D9A0] mb-2">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <UploadCloud className="h-3 w-3" />
                        Your Photo
                      </span>
                      <span className="text-[#F5EBDD]/50">JPG</span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-[#F4D9A0]/15 bg-[#0B0907]">
                      <img
                        src="/hero-camera.jpg"
                        alt="Sample product photo of a camera"
                        className="h-24 w-full object-cover"
                      />
                    </div>
                  </TiltCard>
                </div>

                {/* Suspended Top-Right Glass Panel — Simple Settings */}
                <div className="hidden sm:block sm:absolute -right-4 top-2 w-52 z-20">
                  <TiltCard
                    maxTilt={11}
                    depthZ={24}
                    float
                    floatDuration={7.5}
                    floatDelay={1.2}
                    floatAmplitude={6}
                    baseRotateX={-3}
                    baseRotateY={6}
                    className="rounded-2xl mocha-glass border border-[#F4D9A0]/25 p-3.5 shadow-[0_24px_55px_rgba(0,0,0,0.75)] space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#F4D9A0]">
                      <SlidersHorizontal className="h-3 w-3" />
                      Easy Settings
                    </div>
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between text-[#F5EBDD]/75">
                        <span>Background</span>
                        <span className="rounded-full bg-[#584632]/45 px-2 py-0.5 text-[10px] text-[#F4D9A0]">
                          Removed
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#F5EBDD]/75">
                        <span>Look &amp; Detail</span>
                        <span className="text-[#FFF8ED] font-medium">Balanced</span>
                      </div>
                      <div className="flex items-center justify-between text-[#F5EBDD]/75">
                        <span>Download</span>
                        <span className="text-[#FFF8ED] font-medium">3D File</span>
                      </div>
                    </div>
                  </TiltCard>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — 3D MODEL SHOWCASE */}
      <section
        id="showcase"
        className="scroll-mt-24 relative py-20 sm:py-24 border-t border-[#F4D9A0]/12"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
                Showcase Gallery
              </p>
              <h2 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
                See What You Can Create
              </h2>
              <p className="text-sm sm:text-base text-[#F5EBDD]/70 leading-relaxed">
                Browse sample ideas across furniture, electronics, fashion,
                vehicles, toys, decor, and art. Sign in to build and save your
                own private 3D creations.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full mocha-glass-subtle px-4 py-2 text-xs text-[#F5EBDD]/75 shrink-0">
              <span className="h-2 w-2 rounded-full bg-[#B98245]" />
              <span>Sample ideas &bull; Your creations stay private</span>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {SHOWCASE_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    setShowAllGallery(false);
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907] font-semibold shadow-[0_6px_20px_rgba(244,217,160,0.22)]"
                      : "border border-[#F4D9A0]/16 bg-[#21170F]/65 text-[#F5EBDD]/75 hover:border-[#F4D9A0]/40 hover:text-[#FFF8ED]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* 3D Tilt Showcase Grid */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleExamples.map((item) => (
              <TiltCard
                key={item.id}
                maxTilt={8}
                depthZ={18}
                className="group overflow-hidden rounded-2xl mocha-glass border border-[#F4D9A0]/16 hover:border-[#F4D9A0]/42 transition-colors flex flex-col"
              >
                <div className="relative h-64 overflow-hidden bg-[#0B0907]">
                  <img
                    src={item.image}
                    alt={`${item.title} — ${item.category} example`}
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
                    <h3 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#F5EBDD]/68">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#F4D9A0]/12 flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#F5EBDD]/45">
                      Example Idea
                    </span>
                    <Link
                      to={isAuthenticated ? "/generate" : "/login"}
                      state={
                        !isAuthenticated
                          ? { from: { pathname: "/generate" } }
                          : undefined
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
                    >
                      <span>Create Yours</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </TiltCard>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {filteredExamples.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllGallery((v) => !v)}
                className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/75 px-6 py-3 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/50 transition-all cursor-pointer"
              >
                {showAllGallery
                  ? "Show Fewer Examples"
                  : `View All (${filteredExamples.length}) Examples`}
              </button>
            )}
            <Link
              to="/showcase"
              className="inline-flex items-center gap-2 rounded-full border border-[#F4D9A0]/20 px-6 py-3 text-sm font-medium text-[#F4D9A0] hover:bg-[#584632]/30 transition-all"
            >
              Open Full Showcase
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 3 — HOW IT WORKS */}
      <section
        id="how-it-works"
        className="scroll-mt-24 relative py-20 sm:py-24 border-t border-[#F4D9A0]/12"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
              How It Works
            </p>
            <h2 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
              Four Simple Steps From Photo to 3D Model
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {workflowSteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <TiltCard
                  key={step.number}
                  maxTilt={9}
                  depthZ={16}
                  float
                  floatDuration={6.5 + index * 0.7}
                  floatDelay={index * 0.45}
                  floatAmplitude={5}
                  className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-6 flex flex-col justify-between gap-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#0B0907]/80 text-[#F4D9A0]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-serif-display text-2xl font-semibold text-[#F4D9A0]/45">
                      {step.number}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-base font-semibold text-[#FFF8ED]">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#F5EBDD]/68">
                      {step.description}
                    </p>
                  </div>
                </TiltCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4 — FEATURES */}
      <section
        id="features"
        className="scroll-mt-24 relative py-20 sm:py-24 border-t border-[#F4D9A0]/12"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
                Features
              </p>
              <h2 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
                Everything You Need to Create in 3D
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
            >
              See All Features
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featureCards.map((feature) => {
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
                  <h3 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
                    {feature.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#F5EBDD]/70">
                    {feature.description}
                  </p>
                </TiltCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5 — ABOUT / WHY CHOOSE DITTO3D */}
      <section
        id="about"
        className="scroll-mt-24 relative py-20 sm:py-24 border-t border-[#F4D9A0]/12"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Layered Floating Visual Stack */}
            <div className="lg:col-span-6 relative">
              <div className="relative grid grid-cols-12 gap-4 items-center">
                <div className="col-span-8">
                  <TiltCard
                    maxTilt={8}
                    depthZ={20}
                    float
                    floatDuration={7.2}
                    floatAmplitude={6}
                    baseRotateY={-5}
                    className="overflow-hidden rounded-3xl mocha-glass border border-[#F4D9A0]/22 shadow-[0_30px_70px_rgba(0,0,0,0.75)]"
                  >
                    <img
                      src="/studio-showcase.jpg"
                      alt="Product display example"
                      className="h-72 sm:h-80 w-full object-cover"
                    />
                    <div className="border-t border-[#F4D9A0]/12 bg-[#0B0907]/75 px-4 py-3 flex items-center justify-between text-xs">
                      <span className="text-[#FFF8ED] font-medium">
                        Personal Model Library
                      </span>
                      <span className="text-[#F4D9A0]">Private Account</span>
                    </div>
                  </TiltCard>
                </div>

                <div className="col-span-4 space-y-4">
                  <TiltCard
                    maxTilt={10}
                    depthZ={22}
                    float
                    floatDuration={6.4}
                    floatDelay={0.8}
                    floatAmplitude={5}
                    baseRotateY={6}
                    className="overflow-hidden rounded-2xl mocha-glass border border-[#F4D9A0]/22 p-2.5"
                  >
                    <img
                      src="/showcase-headphones.jpg"
                      alt="Headphones product photo"
                      className="h-28 w-full rounded-xl object-cover"
                    />
                    <p className="mt-2 text-[11px] font-medium text-[#FFF8ED]">
                      Spin &amp; Zoom
                    </p>
                  </TiltCard>

                  <TiltCard
                    maxTilt={10}
                    depthZ={22}
                    float
                    floatDuration={8}
                    floatDelay={1.3}
                    floatAmplitude={6}
                    baseRotateY={6}
                    className="rounded-2xl mocha-glass border border-[#F4D9A0]/22 p-4 space-y-1.5"
                  >
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#F4D9A0] font-semibold">
                      Ready to Save
                    </p>
                    <p className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
                      3D Files
                    </p>
                    <p className="text-[11px] text-[#F5EBDD]/65">
                      Easy to share &amp; open
                    </p>
                  </TiltCard>
                </div>
              </div>
            </div>

            {/* Narrative Benefits */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
                About Ditto3D
              </p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#FFF8ED] leading-tight">
                Made for Everyone, Not Just 3D Experts
              </h2>
              <p className="text-sm sm:text-base text-[#F5EBDD]/72 leading-relaxed">
                Whether you run an online shop, design new products, or simply
                want to bring an idea to life, Ditto3D lets you create 3D
                models from ordinary photos in one calm workspace.
              </p>

              <ul className="grid gap-3 sm:grid-cols-2 pt-1">
                {studioBenefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-2.5 text-sm text-[#F5EBDD]/85"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#F4D9A0]/35 bg-[#584632]/35 text-[#F4D9A0]">
                      <Check className="h-3 w-3" />
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
                >
                  Read More About Ditto3D
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 — FINAL CTA */}
      <section className="py-20 sm:py-28 border-t border-[#F4D9A0]/12">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <TiltCard
            maxTilt={5}
            depthZ={16}
            className="relative overflow-hidden rounded-3xl mocha-glass border border-[#F4D9A0]/28 p-10 sm:p-16 text-center space-y-6 shadow-[0_32px_90px_rgba(0,0,0,0.8)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-60 w-[440px] rounded-full bg-[#C8792C]/15 blur-3xl"
            />
            <p className="relative text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F4D9A0]">
              Dream &bull; Design &bull; Create
            </p>
            <h2 className="relative font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
              Your Ideas Deserve a Third Dimension.
            </h2>
            <p className="relative mx-auto max-w-xl text-sm sm:text-base text-[#F5EBDD]/75 leading-relaxed">
              Open your private workspace, upload a photo, and turn it into a 3D
              model you can spin, save, and download.
            </p>
            <div className="relative pt-2">
              <Link
                to={isAuthenticated ? "/dashboard" : "/generate"}
                className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-8 py-4 text-sm font-semibold text-[#0B0907] shadow-[0_14px_40px_rgba(244,217,160,0.28)] hover:brightness-105 transition-all"
              >
                <span>Start Creating Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </TiltCard>
        </div>
      </section>

      <DemoStudioModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}
