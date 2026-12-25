export interface Category {
  id: string;
  label: string;
  clinic?: boolean;
}

/** Template categories, in the order chips appear. */
export const CATEGORIES: Category[] = [
  { id: "peptide", label: "Peptide", clinic: true },
  { id: "medicine", label: "Medicine", clinic: true },
  { id: "vial", label: "Vial", clinic: true },
  { id: "lab", label: "Lab", clinic: true },
  { id: "signs", label: "Clinic signs", clinic: true },
  { id: "kitchen", label: "Kitchen" },
  { id: "organise", label: "Organise" },
  { id: "office", label: "Office" },
  { id: "shipping", label: "Shipping" },
  { id: "retail", label: "Retail" },
  { id: "events", label: "Events & gifts" },
  { id: "kids", label: "Kids & school" },
  { id: "tech", label: "Tech" },
  { id: "qr", label: "QR codes" },
];

export interface ChipFilter {
  id: string;
  label: string;
  match: (category: string) => boolean;
}

const CLINIC = new Set(CATEGORIES.filter((c) => c.clinic).map((c) => c.id));

export const CHIP_FILTERS: ChipFilter[] = [
  { id: "all", label: "All", match: () => true },
  { id: "clinic", label: "Clinic", match: (c) => CLINIC.has(c) },
  ...CATEGORIES.map((c) => ({ id: c.id, label: c.label, match: (x: string) => x === c.id })),
];
