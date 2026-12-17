export const SHOWCASE_CATEGORIES = [
  "All",
  "Furniture",
  "Electronics",
  "Fashion",
  "Vehicles",
  "Toys",
  "Home Decor",
  "Art and Sculptures",
] as const;

export type ShowcaseCategory = (typeof SHOWCASE_CATEGORIES)[number];

export interface ShowcaseExample {
  id: string;
  category: Exclude<ShowcaseCategory, "All">;
  title: string;
  description: string;
  image: string;
  featured: boolean;
}

export const SHOWCASE_EXAMPLES: ShowcaseExample[] = [
  {
    id: "furniture-chair",
    category: "Furniture",
    title: "Bouclé Lounge Chair",
    description:
      "Soft upholstery, sculpted wooden legs, and organic proportions ready for 360-degree viewing.",
    image: "/studio-showcase.jpg",
    featured: true,
  },
  {
    id: "electronics-camera",
    category: "Electronics",
    title: "Rangefinder Camera",
    description:
      "Precision dials, metallic lens ring, and leather body captured cleanly from a single product photo.",
    image: "/hero-camera.jpg",
    featured: true,
  },
  {
    id: "fashion-handbag",
    category: "Fashion",
    title: "Structured Leather Handbag",
    description:
      "Tailored silhouette and champagne hardware prepared for interactive storefront previews.",
    image: "/showcase-handbag.jpg",
    featured: true,
  },
  {
    id: "decor-vase",
    category: "Home Decor",
    title: "Sculptural Ceramic Vase",
    description:
      "Warm stone contours and subtle surface curves turned into a refined 3D centerpiece.",
    image: "/showcase-vase.jpg",
    featured: true,
  },
  {
    id: "vehicles-coupe",
    category: "Vehicles",
    title: "Concept Sports Coupe",
    description:
      "Aerodynamic panels, recessed glazing, and wheel proportions crafted for spatial inspection.",
    image: "/showcase-car.jpg",
    featured: true,
  },
  {
    id: "toys-astronaut",
    category: "Toys",
    title: "Collectible Space Figurine",
    description:
      "Character silhouette and tactile surface highlights converted for viewing, archiving, and export.",
    image: "/showcase-figurine.jpg",
    featured: true,
  },
  {
    id: "electronics-headphones",
    category: "Electronics",
    title: "Studio Reference Headphones",
    description:
      "Cushioned earcups and brushed headband geometry framed directly from a catalog shot.",
    image: "/showcase-headphones.jpg",
    featured: false,
  },
  {
    id: "fashion-sneaker",
    category: "Fashion",
    title: "Architectural Low-Top Sneaker",
    description:
      "Layered outsole geometry and stitched leather panels captured cleanly from a single side angle.",
    image: "/showcase-sneaker.jpg",
    featured: false,
  },
  {
    id: "decor-lamp",
    category: "Home Decor",
    title: "Articulated Desk Lamp",
    description:
      "Minimalist brass joints and warm shade depth ideal for interior visualization scenes.",
    image: "/showcase-lamp.jpg",
    featured: false,
  },
  {
    id: "decor-kettle",
    category: "Home Decor",
    title: "Gooseneck Pour-Over Kettle",
    description:
      "Smooth metallic curvature and slender spout turned into a lightweight interactive asset.",
    image: "/showcase-kettle.jpg",
    featured: false,
  },
  {
    id: "art-sculpture",
    category: "Art and Sculptures",
    title: "Twisted Bronze Sculpture",
    description:
      "Flowing gallery contours and warm specular depth preserved from every angle.",
    image: "/showcase-sculpture.jpg",
    featured: false,
  },
];
