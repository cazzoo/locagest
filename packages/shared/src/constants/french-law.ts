export const LEASE_DURATIONS = {
  residential_unfurnished: { years: 3, noticeMonths: 6 },
  residential_furnished: { years: 1, noticeMonths: 1 },
  mobility: { months: 10, noticeMonths: 1 },
  commercial: { years: 9, noticeMonths: 6 },
} as const

export const DEPOSIT_LIMITS = {
  residential_unfurnished: 1,
  residential_furnished: 2,
  student: 1,
} as const

export const REQUIRED_DIAGNOSTICS = {
  dpe: { validityYears: 10, mandatory: true },
  amiante: { validityYears: null, mandatory: true },
  plomb: { validityYears: null, mandatory: true },
  gaz: { validityYears: 6, mandatory: true },
  electricite: { validityYears: 6, mandatory: true },
  ernt: { validityYears: 6, mandatory: true },
  carrez: { validityYears: null, mandatory: true },
} as const

export const IRL_BASE = {
  '2026_T1': 146.6,
  '2025_T4': 145.78,
  '2025_T3': 145.77,
  '2025_T2': 146.68,
  '2025_T1': 145.47,
  '2024_T4': 144.64,
  '2024_T3': 144.51,
  '2024_T2': 145.17,
  '2024_T1': 143.46,
  '2023_T4': 142.06,
  '2023_T3': 141.03,
  '2023_T2': 140.59,
  '2023_T1': 138.61,
} as const

export type IrlQuarter = keyof typeof IRL_BASE

export function getLatestIrl(): { quarter: IrlQuarter; value: number } {
  const entries = Object.entries(IRL_BASE) as Array<[IrlQuarter, number]>
  const first = entries[0]
  if (!first) throw new Error('No IRL values defined')
  return { quarter: first[0], value: first[1] }
}

export function getIrlValue(quarter: IrlQuarter): number {
  return IRL_BASE[quarter]
}

export const LATE_FEE_RATE = 0.03

export const CHARGE_REGULARIZATION_DEADLINE_MONTH = 6

export const DEPOSIT_RETURN_DEADLINE_DAYS = {
  matchingInventory: 1,
  differentInventory: 2,
} as const
