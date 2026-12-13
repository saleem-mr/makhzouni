// Catalog taxonomy: product subtype -> its own representative image.
// Kept side-effect-free so both the seeder and the agent can import it.

export const CATEGORIES = {
  "ملابس": ["قميص قطني", "بنطال جينز", "جاكيت خفيف", "فستان صيفي", "حذاء رياضي", "وشاح شتوي"],
  "إلكترونيات": ["سماعات بلوتوث", "شاحن سريع", "ماوس لاسلكي", "لابتوب", "ميكروفون", "كيبورد ميكانيكي"],
  "تجميل": ["كريم مرطب", "عطر صغير", "أحمر شفاه", "سيروم فيتامين", "شامبو", "مجفف شعر"],
} as const;

export type Category = keyof typeof CATEGORIES;

export const IMAGE_BY_SUBTYPE: Record<string, string> = {
  "قميص قطني": "/products/clothing-tshirt.jpg",
  "بنطال جينز": "/products/clothing-jeans.jpg",
  "جاكيت خفيف": "/products/clothing-jacket.jpg",
  "فستان صيفي": "/products/clothing-dress.jpg",
  "حذاء رياضي": "/products/clothing-shoes.jpg",
  "وشاح شتوي": "/products/clothing-scarf.jpg",
  "سماعات بلوتوث": "/products/electronics-headphones.jpg",
  "شاحن سريع": "/products/electronics-charger.jpg",
  "ماوس لاسلكي": "/products/electronics-mouse.jpg",
  "لابتوب": "/products/electronics-laptop.jpg",
  "ميكروفون": "/products/electronics-mic.jpg",
  "كيبورد ميكانيكي": "/products/electronics-keyboard.jpg",
  "كريم مرطب": "/products/cosmetics-cream.jpg",
  "عطر صغير": "/products/cosmetics-perfume.jpg",
  "أحمر شفاه": "/products/cosmetics-lipstick.jpg",
  "سيروم فيتامين": "/products/cosmetics-serum.jpg",
  "شامبو": "/products/cosmetics-shampoo.jpg",
  "مجفف شعر": "/products/cosmetics-hairdryer.jpg",
};

const CATEGORY_COVER: Record<string, string> = {
  "ملابس": "/products/clothing-tshirt.jpg",
  "إلكترونيات": "/products/electronics-headphones.jpg",
  "تجميل": "/products/cosmetics-cream.jpg",
};

export function imageForSubtype(subtype: string, category: string): string {
  return IMAGE_BY_SUBTYPE[subtype] ?? CATEGORY_COVER[category] ?? "/products/electronics-headphones.jpg";
}

/** Best-effort: infer the subtype from a (possibly free-text) product name. */
export function inferSubtype(name: string): string | null {
  const n = name.trim();
  for (const sub of Object.keys(IMAGE_BY_SUBTYPE)) {
    if (n.includes(sub)) return sub;
  }
  return null;
}
