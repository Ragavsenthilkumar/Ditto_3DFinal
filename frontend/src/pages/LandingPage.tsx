import React, { useState } from 'react'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Download,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { DittoLogo } from '../components/DittoLogo'
import { FloatingCard3D } from '../components/FloatingCard3D'
import { HeroSection } from '../components/HeroSection'
import { PublicNavbar, type PublicSectionId } from '../components/PublicNavbar'
import { ShowcaseSection } from '../components/ShowcaseSection'
import { WaveBackground } from '../components/WaveBackground'

interface LandingPageProps {
  onProtectedAction: (targetPath: string) => void
  hasWorkspaceAccess: boolean
}

const FEATURES = [
  {
    icon: Camera,
    title: 'Photo to 3D Model',
    description:
      'Upload a product or object photo. Ditto3D cleanly separates your subject from its background and prepares a 3D shape.',
  },
  {
    icon: ShieldCheck,
    title: 'Automatic Quality Check',
    description:
      'Every created 3D model is automatically checked for closed surfaces, smooth edges, and reliable file opening.',
  },
  {
    icon: Sparkles,
    title: 'Compare Model Versions',
    description:
      'Review generated versions side by side in interactive 3D and choose the version that looks right for your project.',
  },
  {
    icon: Layers,
    title: 'Combine Multiple Models',
    description:
      'Place two or more 3D objects into a single balanced scene, adjust spacing and angles, and preview together.',
  },
  {
    icon: Download,
    title: 'Ready-to-Use Downloads',
    description:
      'Export clean GLB files for websites and 3D viewers, or PLY files for 3D printing and design software.',
  },
  {
    icon: FileCheck2,
    title: 'Check Existing 3D Files',
    description:
      'Already have a 3D file? Upload it anytime to get a plain-English quality report before sharing or printing.',
  },
]

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: Camera,
    title: 'Upload Your Image',
    description:
      'Pick any clear photo of your product or object. Drag and drop it into a new project in seconds.',
  },
  {
    step: '02',
    icon: Wand2,
    title: 'Create Your 3D Model',
    description:
      'Watch real step-by-step progress as Ditto3D trims the background, shapes your model, and checks its quality.',
  },
  {
    step: '03',
    icon: CheckCircle2,
    title: 'Explore Your Creation',
    description:
      'Spin, zoom, and inspect your 3D model from every angle, review the quality check, and pick your favorite version.',
  },
  {
    step: '04',
    icon: Download,
    title: 'Download Your Model',
    description:
      'Save your finished 3D file in GLB or PLY format, or combine multiple creations into one scene.',
  },
]

export const LandingPage: React.FC<LandingPageProps> = ({
  onProtectedAction,
  hasWorkspaceAccess,
}) => {
  const [livePreviewSignal, setLivePreviewSignal] = useState(0)

  const scrollToSection = (id: PublicSectionId) => {
    const el = document.getElementById(id)
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - 98
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  const handleTryLivePreview = () => {
    setLivePreviewSignal((n) => n + 1)
    const el = document.getElementById('hero-live-preview')
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 110
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    }
  }

  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EBDD]">
      <WaveBackground />
      <PublicNavbar
        onProtectedAction={onProtectedAction}
        hasWorkspaceAccess={hasWorkspaceAccess}
      />

      <main className="relative z-10">
        {/* A. Home / Hero */}
        <HeroSection
          onStartCreating={() => onProtectedAction('/studio/create')}
          onExploreShowcase={() => scrollToSection('showcase')}
          onTryLivePreview={handleTryLivePreview}
          livePreviewFocusSignal={livePreviewSignal}
        />

        {/* B. Features */}
        <section id="features" className="section-anchor relative py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
                Studio Capabilities
              </span>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#FFF8ED] sm:text-4xl">
                Crafted for Clarity, Built for Real 3D Files
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#F5EBDD]/75 sm:text-base">
                Everything you need to turn photos into clean 3D models, verify their structure,
                combine objects, and download with confidence.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon
                return (
                  <FloatingCard3D
                    key={feat.title}
                    maxTilt={6}
                    elevationZ={12}
                    innerClassName="glass-espresso flex h-full flex-col rounded-3xl p-6"
                  >
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#F4D9A0]/28 bg-[#21170F] text-[#F4D9A0]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 font-display text-xl font-semibold text-[#FFF8ED]">
                      {feat.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#F5EBDD]/75">
                      {feat.description}
                    </p>
                  </FloatingCard3D>
                )
              })}
            </div>
          </div>
        </section>

        {/* C. Showcase */}
        <ShowcaseSection />

        {/* D. How It Works */}
        <section className="relative py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <span className="text-xs font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
                How It Works
              </span>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#FFF8ED] sm:text-4xl">
                From Everyday Photo to 3D in Four Steps
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon
                return (
                  <FloatingCard3D
                    key={item.step}
                    maxTilt={5}
                    elevationZ={10}
                    innerClassName="glass-espresso flex h-full flex-col rounded-3xl p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-2xl font-semibold text-[#F4D9A0]/75">
                        {item.step}
                      </span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-semibold text-[#FFF8ED]">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#F5EBDD]/75">
                      {item.description}
                    </p>
                  </FloatingCard3D>
                )
              })}
            </div>
          </div>
        </section>

        {/* E. About */}
        <section id="about" className="section-anchor relative py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <FloatingCard3D
              maxTilt={3.5}
              elevationZ={8}
              innerClassName="glass-espresso rounded-[32px] p-8 sm:p-12"
            >
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <span className="text-xs font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
                    About Ditto3D
                  </span>
                  <h2 className="mt-3 font-display text-3xl font-semibold text-[#FFF8ED] sm:text-4xl">
                    Making Trusted 3D Creation Effortless for Everyone
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-[#F5EBDD]/80 sm:text-base">
                    Ditto3D brings studio-grade 3D model creation and automatic quality checks
                    together in one calm workspace. Whether you run an online shop, design physical
                    products, or showcase creative prototypes, you can go from a single photo to a
                    dependable 3D file without wrestling with complicated tools.
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-[#F5EBDD]/72 sm:text-base">
                    Every model you create is verified for clean surfaces and reliable downloads,
                    so you always know your 3D files are ready for websites, presentations, and
                    collaborative scenes.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
                  <div className="rounded-2xl border border-[#F4D9A0]/18 bg-[#140E0A]/75 p-5">
                    <p className="font-display text-2xl font-semibold text-[#F4D9A0]">
                      Simple English
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F5EBDD]/75">
                      Clear guidance at every step, with zero confusing technical jargon.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#F4D9A0]/18 bg-[#140E0A]/75 p-5">
                    <p className="font-display text-2xl font-semibold text-[#F4D9A0]">
                      Quality First
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F5EBDD]/75">
                      Automatic checks highlight whether a model is ready or needs another look.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#F4D9A0]/18 bg-[#140E0A]/75 p-5">
                    <p className="font-display text-2xl font-semibold text-[#F4D9A0]">
                      Combine Scenes
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F5EBDD]/75">
                      Arrange multiple 3D objects together and export one unified scene.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#F4D9A0]/18 bg-[#140E0A]/75 p-5">
                    <p className="font-display text-2xl font-semibold text-[#F4D9A0]">
                      GLB &amp; PLY
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F5EBDD]/75">
                      Standard 3D file formats ready for web viewers, AR, and design studios.
                    </p>
                  </div>
                </div>
              </div>
            </FloatingCard3D>
          </div>
        </section>

        {/* F. Final CTA */}
        <section className="relative py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <span className="text-xs font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
              Ready When You Are
            </span>
            <h2 className="mt-4 font-display text-4xl font-semibold text-[#FFF8ED] sm:text-5xl">
              Your Ideas Deserve a Third Dimension.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#F5EBDD]/75 sm:text-base">
              Start a project, upload your first photo, and inspect your 3D creation from every
              angle in minutes.
            </p>
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => onProtectedAction('/studio/create')}
                className="btn-champagne inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold"
              >
                <span>Start Creating</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* G. Footer */}
      <footer className="relative z-10 border-t border-[#F4D9A0]/15 bg-[#0B0907]/90 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <DittoLogo size="sm" />
            <p className="text-xs text-[#F5EBDD]/60">
              Dream • Design • Create — Turn everyday photos into interactive 3D models.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-[#F5EBDD]/75">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault()
                scrollToSection('home')
              }}
              className="transition hover:text-[#F4D9A0]"
            >
              Home
            </a>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault()
                scrollToSection('features')
              }}
              className="transition hover:text-[#F4D9A0]"
            >
              Features
            </a>
            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault()
                scrollToSection('showcase')
              }}
              className="transition hover:text-[#F4D9A0]"
            >
              Showcase
            </a>
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault()
                scrollToSection('about')
              }}
              className="transition hover:text-[#F4D9A0]"
            >
              About
            </a>
            <button
              type="button"
              onClick={() => onProtectedAction('/studio')}
              className="font-medium text-[#F4D9A0] transition hover:text-[#FFF8ED]"
            >
              {hasWorkspaceAccess ? 'Studio' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
