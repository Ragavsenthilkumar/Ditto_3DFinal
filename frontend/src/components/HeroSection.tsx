import React, { useEffect, useState } from 'react'
import { ArrowRight, Eye, Image as ImageIcon, SlidersHorizontal, Sparkles } from 'lucide-react'
import { dittoApi, hasLocalGlbPreview } from '../services/api'
import { FloatingCard3D } from './FloatingCard3D'
import { ModelViewer3D } from './ModelViewer3D'

interface HeroSectionProps {
  onStartCreating: () => void
  onExploreShowcase: () => void
  onTryLivePreview: () => void
  livePreviewFocusSignal?: number
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onStartCreating,
  onExploreShowcase,
  onTryLivePreview,
  livePreviewFocusSignal = 0,
}) => {
  const [realModelUrl, setRealModelUrl] = useState<string | null>(null)
  const [realPhotoUrl, setRealPhotoUrl] = useState<string | null>(null)
  const [lighting, setLighting] = useState<'warm-gold' | 'soft-ivory'>('warm-gold')
  const [wireframe, setWireframe] = useState(false)
  const [autoSpin, setAutoSpin] = useState(true)
  const [previewHighlighted, setPreviewHighlighted] = useState(false)

  // Load a real backend model and uploaded photo preview if available; never fabricate user data
  useEffect(() => {
    let active = true
    const fetchAvailablePreview = async () => {
      try {
        const [candidates, artifacts] = await Promise.all([
          dittoApi.listCandidates(),
          dittoApi.listArtifacts('input_image'),
        ])
        if (!active) return

        const liveCandidate = candidates.find((c) => hasLocalGlbPreview(c))
        if (liveCandidate) {
          setRealModelUrl(dittoApi.getMeshPreviewUrl(liveCandidate.candidate_id))
        }
        if (artifacts.length > 0) {
          setRealPhotoUrl(dittoApi.getArtifactDownloadUrl(artifacts[0].artifact_id))
        }
      } catch {
        // Backend may be offline while browsing public site; gracefully show clearly labelled sample
      }
    }
    fetchAvailablePreview()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (livePreviewFocusSignal <= 0) return
    const startTimer = setTimeout(() => setPreviewHighlighted(true), 0)
    const endTimer = setTimeout(() => setPreviewHighlighted(false), 1800)
    return () => {
      clearTimeout(startTimer)
      clearTimeout(endTimer)
    }
  }, [livePreviewFocusSignal])

  return (
    <section
      id="home"
      className="section-anchor relative pt-28 pb-16 sm:pt-36 sm:pb-24 lg:pt-40 lg:pb-28"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* LEFT SIDE: Brand label, serif headline, description, 3 action buttons */}
        <div className="lg:col-span-5 text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/75 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
            <span>DREAM • DESIGN • CREATE</span>
          </div>

          <h1 className="mt-6 font-display text-4xl leading-[1.08] font-semibold tracking-tight text-[#FFF8ED] sm:text-5xl lg:text-[3.5rem]">
            Turn Ideas Into{' '}
            <span className="bg-gradient-to-r from-[#FFF8ED] via-[#F4D9A0] to-[#C8792C] bg-clip-text text-transparent">
              3D Reality.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#F5EBDD]/82 sm:text-lg">
            Turn your images into detailed 3D models with just a few clicks. Upload a photo,
            explore your creation from every angle, and download it when you&apos;re ready.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onStartCreating}
              className="btn-champagne inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
            >
              <span>Start Creating</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onExploreShowcase}
              className="btn-outline-gold inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium"
            >
              <span>Explore Showcase</span>
            </button>

            <button
              type="button"
              onClick={onTryLivePreview}
              className="inline-flex items-center gap-2 rounded-full border border-[#F4D9A0]/25 bg-[#19120D]/80 px-5 py-3 text-sm font-medium text-[#F4D9A0] transition hover:border-[#F4D9A0]/55 hover:bg-[#584632]/35 hover:text-[#FFF8ED]"
            >
              <Eye className="h-4 w-4" />
              <span>Try Live Preview</span>
            </button>
          </div>
        </div>

        {/* RIGHT SIDE: Layered floating 3D Studio Preview + Easy Settings + Your Photo */}
        <div
          id="hero-live-preview"
          className="relative lg:col-span-7 lg:pl-4"
        >
          {/* Warm halo behind the preview */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[40px] opacity-60 blur-3xl"
            style={{
              background:
                'radial-gradient(circle at 55% 45%, rgba(244,217,160,0.22), rgba(200,121,44,0.12) 48%, transparent 74%)',
            }}
          />

          <div className="relative pt-8 pb-10 sm:pt-10 sm:pb-12">
            {/* Main floating 3D Studio Preview window */}
            <FloatingCard3D
              floatMode="slow"
              maxTilt={4.5}
              elevationZ={10}
              innerClassName={`glass-espresso rounded-[28px] p-3 sm:p-4 transition-all duration-500 ${
                previewHighlighted
                  ? 'ring-2 ring-[#F4D9A0]/70 shadow-[0_30px_80px_-15px_rgba(244,217,160,0.38)]'
                  : ''
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between px-1.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F4D9A0]" />
                  <span className="text-xs font-medium tracking-wide text-[#FFF8ED]">
                    3D Studio Preview
                  </span>
                </div>
                <span className="text-[11px] text-[#F5EBDD]/65">
                  {realModelUrl ? 'Live Studio Model' : 'Illustrative Sample'}
                </span>
              </div>

              <ModelViewer3D
                modelUrl={realModelUrl}
                sampleKind="vessel"
                lightingPreset={lighting}
                wireframe={wireframe}
                controlledAutoRotate={autoSpin}
                heightClass="h-[320px] sm:h-[390px]"
                isIllustrativeSample={!realModelUrl}
                badgeLabel={realModelUrl ? 'Live Studio Model' : 'Illustrative Sample'}
              />
            </FloatingCard3D>

            {/* Small floating Easy Settings panel above/top-right */}
            <FloatingCard3D
              floatMode="subtle"
              maxTilt={6}
              elevationZ={16}
              className="mt-4 sm:mt-0 sm:absolute sm:top-0 sm:right-2 sm:z-20 sm:w-[248px]"
              innerClassName="glass-espresso rounded-2xl p-3.5 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.9)]"
            >
              <div className="flex items-center justify-between border-b border-[#F4D9A0]/15 pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFF8ED]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#F4D9A0]" />
                  Easy Settings
                </span>
                <span className="text-[10px] font-medium text-[#F4D9A0]">Live</span>
              </div>

              <div className="mt-2.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#F5EBDD]/75">Studio Light</span>
                  <div className="inline-flex rounded-full border border-[#F4D9A0]/20 bg-[#0B0907]/70 p-0.5">
                    <button
                      type="button"
                      onClick={() => setLighting('warm-gold')}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                        lighting === 'warm-gold'
                          ? 'bg-[#F4D9A0] text-[#160F09]'
                          : 'text-[#F5EBDD]/70'
                      }`}
                    >
                      Gold
                    </button>
                    <button
                      type="button"
                      onClick={() => setLighting('soft-ivory')}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                        lighting === 'soft-ivory'
                          ? 'bg-[#F4D9A0] text-[#160F09]'
                          : 'text-[#F5EBDD]/70'
                      }`}
                    >
                      Ivory
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#F5EBDD]/75">Surface Look</span>
                  <button
                    type="button"
                    onClick={() => setWireframe((v) => !v)}
                    className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-2.5 py-0.5 text-[10px] font-medium text-[#F4D9A0] transition hover:border-[#F4D9A0]/55"
                  >
                    {wireframe ? 'Structure Lines' : 'Smooth Finish'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#F5EBDD]/75">Gentle Spin</span>
                  <button
                    type="button"
                    onClick={() => setAutoSpin((v) => !v)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition ${
                      autoSpin
                        ? 'bg-[#F4D9A0]/20 text-[#F4D9A0] border border-[#F4D9A0]/40'
                        : 'bg-[#0B0907]/70 text-[#F5EBDD]/65 border border-[#F4D9A0]/15'
                    }`}
                  >
                    {autoSpin ? 'On' : 'Paused'}
                  </button>
                </div>
              </div>
            </FloatingCard3D>

            {/* Small floating Your Photo card near lower-left */}
            <FloatingCard3D
              floatMode="subtle"
              maxTilt={6}
              elevationZ={18}
              className="mt-4 sm:mt-0 sm:absolute sm:bottom-0 sm:-left-4 sm:z-20 sm:w-[228px]"
              innerClassName="glass-espresso rounded-2xl p-3 shadow-[0_22px_50px_-12px_rgba(0,0,0,0.92)]"
            >
              <div className="flex items-center gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#F4D9A0]/25 bg-[#160F09]">
                  {realPhotoUrl ? (
                    <img
                      src={realPhotoUrl}
                      alt="Uploaded reference photo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_35%_30%,#F4D9A0_0%,#B98245_38%,#21170F_88%)]">
                      <ImageIcon className="h-5 w-5 text-[#FFF8ED]/90 drop-shadow" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#FFF8ED]">Your Photo</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#F5EBDD]/70">
                    {realPhotoUrl ? 'Latest studio upload' : 'Sample studio photo'}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#F4D9A0]/25 bg-[#F4D9A0]/12 px-2 py-0.5 text-[10px] font-medium text-[#F4D9A0]">
                    <Sparkles className="h-2.5 w-2.5" />
                    Ready in 3D
                  </span>
                </div>
              </div>
            </FloatingCard3D>
          </div>
        </div>
      </div>
    </section>
  )
}
