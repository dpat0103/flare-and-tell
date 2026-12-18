// Fictional products with realistic INCI-style ingredient panels. The product names are
// invented; the ingredient names are generic chemical and botanical names.
export interface Label {
  id: string
  product: string
  ingredients: string[]
  directions: string
  font: string
}

export const labels: Label[] = [
  {
    id: 'cream',
    product: 'Calmleaf Daily Cream',
    ingredients: ['Water (Aqua)', 'Glycerin', 'Cetearyl Alcohol', 'Caprylic/Capric Triglyceride', 'Petrolatum', 'Dimethicone', 'Ceteareth-20', 'Phenoxyethanol', 'Ethylhexylglycerin', 'Tocopheryl Acetate', 'Sodium Hydroxide'],
    directions: 'Apply to clean skin twice daily.',
    font: 'Arial',
  },
  {
    id: 'lotion',
    product: 'Brightfield Body Lotion',
    ingredients: ['Aqua', 'Isopropyl Palmitate', 'Glyceryl Stearate', 'PEG-100 Stearate', 'Lanolin', 'Parfum (Fragrance)', 'Limonene', 'Linalool', 'Methylisothiazolinone', 'Citric Acid'],
    directions: 'Massage into skin after bathing.',
    font: 'Verdana',
  },
  {
    id: 'shampoo',
    product: 'Riverstone Gentle Shampoo',
    ingredients: ['Water', 'Sodium Laureth Sulfate', 'Cocamidopropyl Betaine', 'Sodium Chloride', 'Glycol Distearate', 'Fragrance', 'Polyquaternium-10', 'DMDM Hydantoin', 'Citric Acid', 'Tetrasodium EDTA', 'Hexyl Cinnamal', 'Benzyl Salicylate'],
    directions: 'Lather into wet hair and rinse well.',
    font: 'Tahoma',
  },
  {
    id: 'cleanser',
    product: 'Oakmere Foaming Cleanser',
    ingredients: ['Aqua', 'Cocamidopropyl Hydroxysultaine', 'Glycerin', 'Sodium Cocoyl Isethionate', 'Panthenol', 'Niacinamide', 'Allantoin', 'Propanediol', 'Sodium Benzoate', 'Potassium Sorbate'],
    directions: 'Massage onto damp face, then rinse.',
    font: 'Georgia',
  },
  {
    id: 'balm',
    product: 'Hollowberry Lip Balm',
    ingredients: ['Ricinus Communis (Castor) Seed Oil', 'Cera Alba (Beeswax)', 'Butyrospermum Parkii (Shea) Butter', 'Cocos Nucifera (Coconut) Oil', 'Tocopherol', 'Aroma', 'Benzyl Benzoate', 'Eugenol'],
    directions: 'Apply to lips as needed.',
    font: 'Arial Narrow',
  },
  {
    id: 'ointment',
    product: 'Stillwater Barrier Ointment',
    ingredients: ['Petrolatum', 'Mineral Oil', 'Ceresin', 'Lanolin Alcohol', 'Panthenol', 'Glycerin', 'Bisabolol'],
    directions: 'Smooth a thin layer over dry areas.',
    font: 'Segoe UI',
  },
  {
    id: 'conditioner',
    product: 'Northwind Smoothing Conditioner',
    ingredients: ['Water', 'Cetearyl Alcohol', 'Behentrimonium Chloride', 'Amodimethicone', 'Stearamidopropyl Dimethylamine', 'Isopropyl Alcohol', 'Methylchloroisothiazolinone', 'Methylisothiazolinone', 'Cinnamal', 'Coumarin', 'Geraniol', 'Citronellol', 'Hydrolyzed Wheat Protein', 'Lactic Acid'],
    directions: 'Leave on for one minute, then rinse.',
    font: 'Calibri',
  },
  {
    id: 'soap',
    product: 'Meadowgate Hand Soap',
    ingredients: ['Water', 'Sodium Lauryl Sulfate', 'Cocamide MEA', 'Glycol Stearate', 'Propylene Glycol', 'Fragrance', 'Quaternium-15', 'Iron Oxides (CI 77491)', 'Yellow 5 (CI 19140)'],
    directions: 'Lather with water and rinse.',
    font: 'Times New Roman',
  },
]

// Each condition imitates something that goes wrong in a phone photo of a package.
export const conditions = ['clean', 'small', 'lowContrast', 'curved', 'glare', 'blur', 'dim', 'rotated', 'inverted', 'partial'] as const
export type Condition = (typeof conditions)[number]
