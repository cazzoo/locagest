export const TAX_REGIMES = {
  microFoncier: 'micro_foncier',
  reel: 'reel',
  sciIR: 'sci_ir',
  sciIS: 'sci_is',
  lmnpReel: 'lmnp_reel',
  lmnpMicro: 'lmnp_micro',
} as const

export type TaxRegime = (typeof TAX_REGIMES)[keyof typeof TAX_REGIMES]

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  micro_foncier: 'Micro-foncier',
  reel: 'Réel',
  sci_ir: "SCI à l'IR",
  sci_is: "SCI à l'IS",
  lmnp_reel: 'LMNP Réel',
  lmnp_micro: 'LMNP Micro-BIC',
}

export const MICRO_FONCIER_THRESHOLD_CENTS = 1_500_000
export const MICRO_FONCIER_ABATTEMENT_PCT = 30

export const DEDUCTIBLE_CHARGE_CATEGORIES = [
  'property_tax',
  'housing_tax',
  'insurance',
  'copropriety_fees',
  'maintenance',
  'repair',
  'management_fees',
  'dpe',
] as const

export const TAX_REGIME_DESCRIPTIONS: Record<TaxRegime, string> = {
  micro_foncier:
    'Régime micro-foncier : abattement forfaitaire de 30% sur les revenus locatifs. Disponible si revenus fonciers < 15 000 €/an. Déclaration sur la 2042 uniquement.',
  reel: 'Régime réel : déduction des charges réelles. Obligatoire si revenus fonciers ≥ 15 000 €/an. Déclaration sur la 2044.',
  sci_ir:
    "SCI transparente à l'IR : chaque associé déclare sa quote-part de revenus fonciers. Déclaration sur la 2072.",
  sci_is:
    "SCI à l'IS : imposition sur les bénéfices au taux société. Amortissement possible du bien.",
  lmnp_reel:
    'LMNP au réel : location meublée avec déduction des charges réelles et amortissement. Déclaration sur la 2031.',
  lmnp_micro:
    'LMNP micro-BIC : abattement forfaitaire de 50% sur les recettes locatives meublées. Disponible si recettes < 77 700 €/an.',
}
