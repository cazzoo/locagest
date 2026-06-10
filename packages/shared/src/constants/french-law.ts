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
  '2026_T1': 149.39,
  '2025_T4': 148.07,
  '2025_T3': 146.79,
  '2025_T2': 145.51,
  '2025_T1': 144.18,
  '2024_T4': 143.81,
  '2024_T3': 142.55,
  '2024_T2': 141.01,
  '2024_T1': 140.62,
  '2023_T4': 140.06,
  '2023_T3': 139.68,
  '2023_T2': 139.12,
  '2023_T1': 138.78,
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
