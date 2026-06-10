import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
})

const numberFormatter = new Intl.NumberFormat('fr-FR')

const EMPTY_PLACEHOLDER = '—'

export function formatCurrency(cents: number | null | undefined): string {
  if (cents == null) return EMPTY_PLACEHOLDER
  return currencyFormatter.format(cents / 100)
}

export function formatDate(value: Date | string | null | undefined): string {
  if (value == null) return EMPTY_PLACEHOLDER
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY_PLACEHOLDER
  return format(date, 'dd MMMM yyyy', { locale: fr })
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null) return EMPTY_PLACEHOLDER
  return numberFormatter.format(value)
}

export function eurosToCents(value: string | number | null | undefined): number | null {
  if (value == null || value === '') return null
  const num = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(',', '.'))
  if (Number.isNaN(num)) return null
  return Math.round(num * 100)
}
