import React, { useState } from 'react'
import { Eye, Sparkles, X } from 'lucide-react'
import {
  ILLUSTRATIVE_SHOWCASE_ITEMS,
  SHOWCASE_CATEGORIES,
  type ShowcaseCategory,
  type ShowcaseItem,
} from '../data/showcaseSamples'
import { FloatingCard3D } from './FloatingCard3D'
import { ModelViewer3D } from './ModelViewer3D'

export const ShowcaseSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<ShowcaseCategory>('All')
  const [activePreviewItem, setActivePreviewItem] = useState<ShowcaseItem | null>(null)

  const filteredItems =
    selectedCategory === 'All'
      ? ILLUSTRATIVE_SHOWCASE_ITEMS
      : ILLUSTRATIVE_SHOWCASE_ITEMS.filter((item) => item.category === selectedCategory)

  return (
    <section id="showcase" className="section-anchor relative py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="text-xs font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
              Showcase Gallery
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#FFF8ED] sm:text-4xl">
              Explore 3D Objects Across Every Craft
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F5EBDD]/75 sm:text-base">
              Browse illustrative 3D samples across seven everyday categories. Click any item to
              rotate and inspect it right inside your browser—no account needed.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/80 px-3.5 py-1.5 text-xs font-medium text-[#F4D9A0]">
            <Sparkles className="h-3.5 w-3.5" />
            Illustrative Samples
          </span>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-8 flex flex-wrap gap-2">
          {SHOWCASE_CATEGORIES.map((category) => {
            const active = selectedCategory === category
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? 'btn-champagne font-semibold'
                    : 'border border-[#F4D9A0]/20 bg-[#21170F]/65 text-[#F5EBDD]/80 hover:border-[#F4D9A0]/45 hover:text-[#FFF8ED]'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>

        {/* Showcase Cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <FloatingCard3D
              key={item.id}
              maxTilt={6}
              elevationZ={12}
              innerClassName="glass-espresso flex h-full flex-col rounded-3xl p-4"
            >
              <div className="overflow-hidden rounded-2xl border border-[#F4D9A0]/15">
                <ModelViewer3D
                  sampleKind={item.sampleKind}
                  heightClass="h-56"
                  isIllustrativeSample
                  badgeLabel={item.accentNote}
                  showControls={false}
                />
              </div>

              <div className="mt-4 flex flex-1 flex-col justify-between px-1 pb-1">
                <div>
                  <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
                    {item.category}
                  </span>
                  <h3 className="mt-1 font-display text-xl font-semibold text-[#FFF8ED]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F5EBDD]/72">
                    {item.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActivePreviewItem(item)}
                  className="btn-outline-gold mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
                >
                  <Eye className="h-3.5 w-3.5 text-[#F4D9A0]" />
                  <span>Inspect Sample in 3D</span>
                </button>
              </div>
            </FloatingCard3D>
          ))}
        </div>
      </div>

      {/* Interactive 3D Showcase Modal */}
      {activePreviewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePreviewItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0907]/85 p-4 backdrop-blur-md"
          onClick={() => setActivePreviewItem(null)}
        >
          <div
            className="glass-espresso relative w-full max-w-3xl rounded-3xl p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
                  {activePreviewItem.category} • Illustrative Sample
                </span>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
                  {activePreviewItem.title}
                </h3>
                <p className="mt-1 text-sm text-[#F5EBDD]/75">
                  {activePreviewItem.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePreviewItem(null)}
                aria-label="Close 3D preview"
                className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] p-2 text-[#FFF8ED] transition hover:border-[#F4D9A0]/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ModelViewer3D
              sampleKind={activePreviewItem.sampleKind}
              heightClass="h-[360px] sm:h-[440px]"
              isIllustrativeSample
              badgeLabel="Illustrative Sample"
              showControls
            />
          </div>
        </div>
      )}
    </section>
  )
}
