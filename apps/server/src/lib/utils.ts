import { createId } from '@paralleldrive/cuid2'

export function generateId(): string {
  return createId()
}

export function toCents(euros: number): number {
  return Math.round(euros * 100)
}

export function fromCents(cents: number): number {
  return cents / 100
}

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(
    fromCents(cents),
  )
}

export function formatDate(date: Date | null): string {
  if (!date) return '-'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date instanceof Date ? date : new Date(date))
}

export function now(): Date {
  return new Date()
}
