import type { SampleSculptureKind } from '../components/ModelViewer3D'

export const SHOWCASE_CATEGORIES = [
  'All',
  'Furniture',
  'Electronics',
  'Fashion',
  'Vehicles',
  'Toys',
  'Home Decor',
  'Art and Sculptures',
] as const

export type ShowcaseCategory = (typeof SHOWCASE_CATEGORIES)[number]

export interface ShowcaseItem {
  id: string
  title: string
  category: Exclude<ShowcaseCategory, 'All'>
  subtitle: string
  sampleKind: SampleSculptureKind
  accentNote: string
}

export const ILLUSTRATIVE_SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'sample-chair',
    title: 'Atelier Lounge Chair',
    category: 'Furniture',
    subtitle: 'Clean edges and balanced seat proportions ready for room previews.',
    sampleKind: 'chair',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-headphones',
    title: 'Studio Reference Headphones',
    category: 'Electronics',
    subtitle: 'Crisp curved headband and metallic ear-cup detailing from a single photo.',
    sampleKind: 'headphones',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-camera',
    title: 'Heritage Rangefinder Camera',
    category: 'Fashion',
    subtitle: 'Sharp accessory geometry crafted for editorial lookbooks and wearables.',
    sampleKind: 'camera',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-car',
    title: 'Grand Tourer Miniature',
    category: 'Vehicles',
    subtitle: 'Smooth aerodynamic silhouette with clean wheel arches and balanced stance.',
    sampleKind: 'car',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-totem',
    title: 'Geometric Puzzle Totem',
    category: 'Toys',
    subtitle: 'Playful interlocking forms with smooth, kid-safe rounded surfaces.',
    sampleKind: 'totem',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-lamp',
    title: 'Warm Linen Table Lamp',
    category: 'Home Decor',
    subtitle: 'Soft tapered shade and brass stem ideal for interior styling.',
    sampleKind: 'lamp',
    accentNote: 'Illustrative Sample',
  },
  {
    id: 'sample-sculpture',
    title: 'Gilded Ribbon Sculpture',
    category: 'Art and Sculptures',
    subtitle: 'Continuous flowing form checked for smooth outer surfaces.',
    sampleKind: 'sculpture',
    accentNote: 'Illustrative Sample',
  },
]
