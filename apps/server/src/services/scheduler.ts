import { detectExpiringDocuments } from './documents.ts'
import { checkAndNotifyRentRevisions } from './irl-revision.ts'
import { runAllChecks } from './notifications.ts'
import { getSetting, setSetting } from './settings.ts'

const SCHEDULER_KEY = 'scheduler_last_run'
const SCHEDULER_INTERVAL_MS = 24 * 60 * 60 * 1000

export interface SchedulerResult {
  rentLate: number
  documentExpiry: number
  leaseEvents: number
  rentRevisions: number
  documentsMarkedExpired: number
}

export async function runScheduledChecks(): Promise<SchedulerResult> {
  const [notifs, revisions, expiredDocs] = await Promise.all([
    runAllChecks(),
    safeRun(checkAndNotifyRentRevisions),
    safeRun(() => detectExpiringDocuments()),
  ])

  const result: SchedulerResult = {
    rentLate: notifs.rentLate,
    documentExpiry: notifs.documentExpiry,
    leaseEvents: notifs.leaseEvents,
    rentRevisions: revisions,
    documentsMarkedExpired: expiredDocs.length ?? 0,
  }

  await setSetting(SCHEDULER_KEY, new Date().toISOString())
  return result
}

export async function runAutoRenewal(): Promise<number> {
  const { autoRenewExpiringDocuments } = await import('./documents.ts')
  return autoRenewExpiringDocuments()
}

export async function getSchedulerStatus(): Promise<{
  lastRun: string | null
  nextRun: string | null
}> {
  const lastRun = await getSetting(SCHEDULER_KEY)
  const nextRun = lastRun
    ? new Date(new Date(lastRun).getTime() + SCHEDULER_INTERVAL_MS).toISOString()
    : null
  return { lastRun, nextRun }
}

async function safeRun<T>(fn: () => Promise<T>): Promise<T extends number ? number : unknown> {
  try {
    return (await fn()) as T extends number ? number : unknown
  } catch {
    return 0 as T extends number ? number : never
  }
}
