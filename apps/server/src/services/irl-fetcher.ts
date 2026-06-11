import { getDb } from '@locagest/db'
import { irlHistory } from '@locagest/db/schema'
import { IRL_BASE, type IrlQuarter } from '@locagest/shared'
import { desc, eq } from 'drizzle-orm'

const INSEE_API_URL =
  'https://www.bdm.insee.fr/series/sdmx/data/SERIES_BDM/001515333?startPeriod=2022&detail=dataonly'

const EXTERNAL_API_TIMEOUT_MS = 15_000

export interface IrlEntry {
  quarter: IrlQuarter
  value: number
}

export async function fetchIrlFromInsee(): Promise<IrlEntry[]> {
  const response = await fetch(INSEE_API_URL, {
    headers: { Accept: 'application/xml' },
    signal: AbortSignal.timeout(EXTERNAL_API_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`INSEE API returned ${response.status}: ${response.statusText}`)
  }

  const xml = await response.text()
  return parseInseeXml(xml)
}

function parseInseeXml(xml: string): IrlEntry[] {
  const entries: IrlEntry[] = []
  const regex = /<Obs\s+TIME_PERIOD="(\d{4})-Q(\d)"\s+OBS_VALUE="([\d.]+)"/g
  let match: RegExpExecArray | null

  while ((match = regex.exec(xml)) !== null) {
    const year = match[1]
    const quarterNum = match[2]
    const value = Number.parseFloat(match[3])
    const quarter = `${year}_T${quarterNum}` as IrlQuarter
    entries.push({ quarter, value })
  }

  return entries.sort((a, b) => b.quarter.localeCompare(a.quarter))
}

export async function syncIrlToDb(entries: IrlEntry[]): Promise<number> {
  const db = getDb()
  let upserted = 0

  for (const entry of entries) {
    const existing = await db
      .select()
      .from(irlHistory)
      .where(eq(irlHistory.quarter, entry.quarter))
      .limit(1)

    if (existing.length > 0) {
      await db
        .update(irlHistory)
        .set({ value: entry.value, fetchedAt: new Date() })
        .where(eq(irlHistory.quarter, entry.quarter))
    } else {
      await db.insert(irlHistory).values({
        quarter: entry.quarter,
        value: entry.value,
        source: 'insee',
        fetchedAt: new Date(),
      })
      upserted++
    }
  }

  return upserted
}

export async function getLatestIrlFromDb(): Promise<IrlEntry | null> {
  const db = getDb()
  const rows = await db.select().from(irlHistory).orderBy(desc(irlHistory.quarter)).limit(1)
  if (rows.length === 0) return null
  return { quarter: rows[0].quarter as IrlQuarter, value: rows[0].value }
}

export async function getLatestIrlValue(): Promise<{ quarter: IrlQuarter; value: number }> {
  const fromDb = await getLatestIrlFromDb()
  if (fromDb) return fromDb

  const { getLatestIrl } = await import('@locagest/shared')
  return getLatestIrl()
}

export async function getIrlValueForQuarter(
  quarter: string,
): Promise<{ quarter: IrlQuarter; value: number } | null> {
  const typed = quarter as IrlQuarter
  if (IRL_BASE[typed] != null) {
    return { quarter: typed, value: IRL_BASE[typed] }
  }
  const db = getDb()
  const [row] = await db.select().from(irlHistory).where(eq(irlHistory.quarter, typed)).limit(1)
  if (row) return { quarter: row.quarter as IrlQuarter, value: row.value }
  return null
}

export async function getIrlHistory(): Promise<IrlEntry[]> {
  const db = getDb()
  const rows = await db.select().from(irlHistory).orderBy(desc(irlHistory.quarter))
  return rows.map((r) => ({ quarter: r.quarter as IrlQuarter, value: r.value }))
}

export async function seedIrlFromConstants(): Promise<number> {
  const db = getDb()
  const entries = Object.entries(IRL_BASE) as Array<[IrlQuarter, number]>
  let count = 0

  for (const [quarter, value] of entries) {
    const existing = await db
      .select()
      .from(irlHistory)
      .where(eq(irlHistory.quarter, quarter))
      .limit(1)

    if (existing.length === 0) {
      await db.insert(irlHistory).values({
        quarter,
        value,
        source: 'manual',
        fetchedAt: new Date(),
      })
      count++
    }
  }

  return count
}
