import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  History,
  List,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface DashboardData {
  propertiesCount: number
  activeLeases: number
  tenantsCount: number
  monthlyIncome: number
  pendingPayments: number
  latePayments: number
  expiringDocuments: number
  upcomingLeaseEnds: number
  vacantProperties: number
  vacancyLostRevenue: number
  complianceExpired: number
  complianceExpiring: number
  complianceMissing: number
}

type CalendarEvent = {
  id: string
  date: string
  type: 'lease_start' | 'lease_end' | 'rent_due' | 'document_expiry' | 'compliance'
  label: string
  detail: string
  entityId: string
  entityType: 'lease' | 'payment' | 'document' | 'property'
}

type CalView = 'month' | 'year' | 'upcoming'

const EVENT_STYLES: Record<
  CalendarEvent['type'],
  { bg: string; badge: string; label: string; icon: typeof Calendar }
> = {
  lease_start: { bg: 'bg-info/10', badge: 'badge-info', label: 'Début bail', icon: FileText },
  lease_end: { bg: 'bg-warning/10', badge: 'badge-warning', label: 'Fin bail', icon: FileText },
  rent_due: { bg: 'bg-success/10', badge: 'badge-success', label: 'Loyer', icon: Receipt },
  document_expiry: {
    bg: 'bg-error/10',
    badge: 'badge-error',
    label: 'Expiration',
    icon: AlertTriangle,
  },
  compliance: {
    bg: 'bg-secondary/10',
    badge: 'badge-secondary',
    label: 'Conformité',
    icon: ShieldCheck,
  },
}

const MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
]

const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

const EVENT_TYPE_LINKS: Record<CalendarEvent['entityType'], string> = {
  lease: '/leases',
  payment: '/rent',
  document: '/documents',
  property: '/properties',
}

export function HomePage(): React.ReactElement {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => unwrap(api.get<DashboardData>('/api/v1/dashboard')),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  const d = data ?? {
    propertiesCount: 0,
    activeLeases: 0,
    tenantsCount: 0,
    monthlyIncome: 0,
    pendingPayments: 0,
    latePayments: 0,
    expiringDocuments: 0,
    upcomingLeaseEnds: 0,
    vacantProperties: 0,
    vacancyLostRevenue: 0,
    complianceExpired: 0,
    complianceExpiring: 0,
    complianceMissing: 0,
  }

  const fmt = (v: number) => formatCurrency(v)

  const cards: Array<{
    label: string
    value: string
    icon: React.ComponentType<{ className?: string }>
    to: string
    color: string
  }> = [
    {
      label: 'Propriétés',
      value: String(d.propertiesCount),
      icon: Building2,
      to: '/properties',
      color: 'text-primary',
    },
    {
      label: 'Baux actifs',
      value: String(d.activeLeases),
      icon: FileText,
      to: '/leases',
      color: 'text-secondary',
    },
    {
      label: 'Locataires',
      value: String(d.tenantsCount),
      icon: Users,
      to: '/tenants',
      color: 'text-accent',
    },
    {
      label: 'Revenus du mois',
      value: fmt(d.monthlyIncome),
      icon: Receipt,
      to: '/rent',
      color: 'text-success',
    },
    {
      label: 'Paiements en attente',
      value: String(d.pendingPayments),
      icon: Clock,
      to: '/rent',
      color: 'text-warning',
    },
    {
      label: 'Retards de paiement',
      value: String(d.latePayments),
      icon: AlertTriangle,
      to: '/rent',
      color: 'text-error',
    },
    {
      label: 'Biens vacants',
      value: String(d.vacantProperties),
      icon: Building2,
      to: '/properties',
      color: d.vacantProperties > 0 ? 'text-error' : 'text-base-content',
    },
  ]

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Tableau de bord</h1>
        <p className="text-sm text-base-content/60">Vue d'ensemble de votre gestion locative</p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <Link
            key={c.to + c.label}
            to={c.to}
            className="card bg-base-100 border border-base-300 hover:shadow-md transition-shadow"
          >
            <div className="card-body flex-row items-center gap-4 p-4">
              <div className={c.color}>
                <c.icon className="w-8 h-8" />
              </div>
              <div>
                <p className="text-sm text-base-content/60">{c.label}</p>
                <p className="text-2xl font-bold">{c.value}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <ActionAlertsSection
        latePayments={d.latePayments}
        pendingPayments={d.pendingPayments}
        expiringDocuments={d.expiringDocuments}
        upcomingLeaseEnds={d.upcomingLeaseEnds}
        vacantProperties={d.vacantProperties}
        vacancyLostRevenue={d.vacancyLostRevenue}
        complianceExpired={d.complianceExpired}
        complianceExpiring={d.complianceExpiring}
        complianceMissing={d.complianceMissing}
      />

      <EnergyAlertSection />

      <CalendarSection />
      <RecentActivitySection />
    </div>
  )
}

function useCalendarEvents(start: Date, end: Date) {
  return useQuery({
    queryKey: ['calendar', start.toISOString(), end.toISOString()],
    queryFn: () =>
      unwrap(
        api.get<CalendarEvent[]>(
          `/api/v1/dashboard/calendar?start=${start.toISOString()}&end=${end.toISOString()}`,
        ),
      ),
  })
}

function todayStr(): string {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}

function buildEventsByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>()
  for (const e of events) {
    const list = map.get(e.date) ?? []
    list.push(e)
    map.set(e.date, list)
  }
  return map
}

function buildMonthCells(
  year: number,
  month: number,
): Array<{ day: number | null; dateStr: string }> {
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const offset = (firstDay.getDay() + 6) % 7
  const cells: Array<{ day: number | null; dateStr: string }> = []
  for (let i = 0; i < offset; i++) cells.push({ day: null, dateStr: '' })
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({ day: d, dateStr })
  }
  return cells
}

function ActionAlertsSection({
  latePayments,
  pendingPayments,
  expiringDocuments,
  upcomingLeaseEnds,
  vacantProperties,
  vacancyLostRevenue,
  complianceExpired,
  complianceExpiring,
  complianceMissing,
}: {
  latePayments: number
  pendingPayments: number
  expiringDocuments: number
  upcomingLeaseEnds: number
  vacantProperties: number
  vacancyLostRevenue: number
  complianceExpired: number
  complianceExpiring: number
  complianceMissing: number
}): React.ReactElement {
  interface AlertItem {
    key: string
    icon: React.ComponentType<{ className?: string }>
    iconColor: string
    border: string
    message: string
    action: string
    to: string
  }

  const alerts: AlertItem[] = []
  if (complianceExpired > 0 || complianceExpiring > 0 || complianceMissing > 0) {
    const parts: string[] = []
    if (complianceExpired > 0) parts.push(`${complianceExpired} expiré(s)`)
    if (complianceExpiring > 0) parts.push(`${complianceExpiring} expirent sous 90j`)
    if (complianceMissing > 0) parts.push(`${complianceMissing} manquant(s)`)
    alerts.push({
      key: 'compliance',
      icon: ShieldCheck,
      iconColor: 'text-error',
      border: 'border-l-error',
      message: `Conformité : ${parts.join(' — ')} (DPE, gaz, électricité, amiante, plomb, assurance…)`,
      action: 'Voir la conformité',
      to: '/properties',
    })
  }
  if (vacantProperties > 0) {
    const lostInfo =
      vacancyLostRevenue > 0 ? ` — perte estimée ${formatCurrency(vacancyLostRevenue)}` : ''
    alerts.push({
      key: 'vacant',
      icon: Building2,
      iconColor: 'text-error',
      border: 'border-l-error',
      message: `${vacantProperties} bien(s) vacant(s) sans bail actif${lostInfo}`,
      action: 'Voir les biens',
      to: '/properties',
    })
  }
  if (latePayments > 0) {
    alerts.push({
      key: 'late',
      icon: AlertTriangle,
      iconColor: 'text-error',
      border: 'border-l-error',
      message: `${latePayments} loyer(s) en retard nécessitent une relance`,
      action: 'Gérer les impayés',
      to: '/rent',
    })
  }
  if (expiringDocuments > 0) {
    alerts.push({
      key: 'docs',
      icon: Clock,
      iconColor: 'text-warning',
      border: 'border-l-warning',
      message: `${expiringDocuments} document(s) expirent dans les 30 jours (DPE, diagnostics, assurances)`,
      action: 'Voir les documents',
      to: '/documents',
    })
  }
  if (upcomingLeaseEnds > 0) {
    alerts.push({
      key: 'leases',
      icon: FileText,
      iconColor: 'text-info',
      border: 'border-l-info',
      message: `${upcomingLeaseEnds} bail(s) se terminent dans les 30 jours — préparer congé ou renouvellement`,
      action: 'Voir les baux',
      to: '/leases',
    })
  }
  if (pendingPayments > 0) {
    alerts.push({
      key: 'pending',
      icon: Receipt,
      iconColor: 'text-warning',
      border: 'border-l-warning',
      message: `${pendingPayments} paiement(s) en attente de pointage ce mois-ci`,
      action: 'Pointer les loyers',
      to: '/rent',
    })
  }

  if (alerts.length === 0) {
    return (
      <div className="alert alert-success">
        <FileText className="w-5 h-5" />
        <span>Aucune action requise — tous les indicateurs sont au vert.</span>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <h2 className="font-semibold text-lg flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-warning" />
        Actions requises
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {alerts.map((alert) => (
          <div
            key={alert.key}
            className={`card bg-base-100 border border-base-300 border-l-4 ${alert.border}`}
          >
            <div className="card-body p-4 flex-row items-center justify-between gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <alert.icon className={`w-5 h-5 mt-0.5 shrink-0 ${alert.iconColor}`} />
                <p className="text-sm text-base-content/80">{alert.message}</p>
              </div>
              <Link to={alert.to} className="btn btn-sm btn-outline shrink-0">
                {alert.action}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function CalendarSection(): React.ReactElement {
  const now = new Date()
  const [view, setView] = useState<CalView>('month')
  const [viewDate, setViewDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1))

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()

  const yearStart = new Date(year, 0, 1)
  const yearEnd = new Date(year, 11, 31)
  const monthStart = new Date(year, month, 1)
  const monthEnd = new Date(year, month + 1, 0)

  const rangeStart = view === 'year' || view === 'upcoming' ? yearStart : monthStart
  const rangeEnd = view === 'year' || view === 'upcoming' ? yearEnd : monthEnd

  const { data: events = [] } = useCalendarEvents(rangeStart, rangeEnd)

  const prevPeriod = () => {
    if (view === 'year' || view === 'upcoming') setViewDate(new Date(year - 1, 0, 1))
    else setViewDate(new Date(year, month - 1, 1))
  }
  const nextPeriod = () => {
    if (view === 'year' || view === 'upcoming') setViewDate(new Date(year + 1, 0, 1))
    else setViewDate(new Date(year, month + 1, 1))
  }

  const periodLabel =
    view === 'year' || view === 'upcoming' ? String(year) : `${MONTH_NAMES[month]} ${year}`

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="card-title text-base">
            <Calendar className="w-5 h-5" />
            Calendrier
          </h2>

          <div role="tablist" className="tabs tabs-sm tabs-boxed">
            <button
              type="button"
              role="tab"
              className={`tab ${view === 'month' ? 'tab-active' : ''}`}
              onClick={() => setView('month')}
            >
              Mois
            </button>
            <button
              type="button"
              role="tab"
              className={`tab ${view === 'year' ? 'tab-active' : ''}`}
              onClick={() => setView('year')}
            >
              Année
            </button>
            <button
              type="button"
              role="tab"
              className={`tab ${view === 'upcoming' ? 'tab-active' : ''}`}
              onClick={() => setView('upcoming')}
            >
              <List className="w-3.5 h-3.5" />
              Événements
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sm btn-ghost btn-circle" onClick={prevPeriod}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-medium text-sm min-w-[120px] text-center">{periodLabel}</span>
            <button type="button" className="btn btn-sm btn-ghost btn-circle" onClick={nextPeriod}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {view === 'month' && <MonthView year={year} month={month} events={events} />}
        {view === 'year' && <YearView year={year} events={events} />}
        {view === 'upcoming' && <UpcomingView events={events} currentYear={year} />}

        <EventLegend />
      </div>
    </div>
  )
}

function MonthView({
  year,
  month,
  events,
}: {
  year: number
  month: number
  events: CalendarEvent[]
}): React.ReactElement {
  const today = todayStr()
  const byDate = buildEventsByDate(events)
  const cells = buildMonthCells(year, month)

  return (
    <div className="grid grid-cols-7 gap-px bg-base-300 rounded-lg overflow-hidden">
      {DAY_SHORT.map((d) => (
        <div
          key={d}
          className="bg-base-200 text-center text-xs font-medium py-1 text-base-content/60"
        >
          {d}
        </div>
      ))}
      {cells.map((cell, i) => {
        const isToday = cell.dateStr === today
        const dayEvents = cell.day ? (byDate.get(cell.dateStr) ?? []) : []
        return (
          <div
            key={`cell-${cell.dateStr || `empty-${i}`}`}
            className={`bg-base-100 min-h-[80px] p-1 ${cell.day ? '' : 'bg-base-200/50'}`}
          >
            {cell.day && (
              <>
                <span
                  className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${isToday ? 'bg-primary text-primary-content' : ''}`}
                >
                  {cell.day}
                </span>
                <div className="mt-0.5 space-y-0.5">
                  {dayEvents.slice(0, 2).map((e) => (
                    <div
                      key={e.id}
                      className={`text-[10px] leading-tight px-1 py-0.5 rounded truncate ${EVENT_STYLES[e.type].bg}`}
                      title={`${EVENT_STYLES[e.type].label}: ${e.label}`}
                    >
                      {e.label}
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <div className="text-[10px] text-base-content/50 px-1">
                      +{dayEvents.length - 2} autres
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

function YearView({ year, events }: { year: number; events: CalendarEvent[] }): React.ReactElement {
  const today = todayStr()
  const byDate = buildEventsByDate(events)

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {MONTH_NAMES.map((name, m) => {
        const cells = buildMonthCells(year, m)
        const _hasAnyEvents = cells.some((c) => c.day && (byDate.get(c.dateStr)?.length ?? 0) > 0)

        return (
          <div key={m} className="card bg-base-200/50 border border-base-300">
            <div className="card-body p-2">
              <h3 className="text-xs font-semibold text-center mb-1">{name}</h3>
              <div className="grid grid-cols-7 gap-px">
                {DAY_SHORT.map((d) => (
                  <div key={d} className="text-center text-[8px] text-base-content/40">
                    {d[0]}
                  </div>
                ))}
                {cells.map((cell, i) => {
                  if (!cell.day) {
                    return <div key={`e-${m}-${i}`} className="h-4" />
                  }
                  const isToday = cell.dateStr === today
                  const dayEvts = byDate.get(cell.dateStr) ?? []
                  const hasEvents = dayEvts.length > 0
                  let dotColor = 'bg-base-content/30'
                  if (hasEvents) {
                    const priority = [
                      'document_expiry',
                      'lease_end',
                      'rent_due',
                      'lease_start',
                    ] as const
                    for (const t of priority) {
                      if (dayEvts.some((e) => e.type === t)) {
                        const colors: Record<string, string> = {
                          document_expiry: 'bg-error',
                          lease_end: 'bg-warning',
                          rent_due: 'bg-success',
                          lease_start: 'bg-info',
                        }
                        dotColor = colors[t] ?? 'bg-base-content/30'
                        break
                      }
                    }
                  }

                  return (
                    <div
                      key={cell.dateStr}
                      className={`h-4 flex items-center justify-center text-[9px] relative ${isToday ? 'font-bold' : ''}`}
                      title={
                        hasEvents
                          ? dayEvts
                              .map((e) => `${EVENT_STYLES[e.type].label}: ${e.label}`)
                              .join('\n')
                          : undefined
                      }
                    >
                      <span
                        className={
                          isToday
                            ? 'bg-primary text-primary-content rounded-full w-4 h-4 flex items-center justify-center'
                            : 'text-base-content/70'
                        }
                      >
                        {cell.day}
                      </span>
                      {hasEvents && !isToday && (
                        <span
                          className={`absolute bottom-0 w-1 h-1 rounded-full ${dotColor || 'bg-base-content/30'}`}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })}
      {!events.length && (
        <div className="col-span-full text-center text-sm text-base-content/50 py-8">
          Aucun événement pour {year}
        </div>
      )}
    </div>
  )
}

function UpcomingView({
  events,
  currentYear,
}: {
  events: CalendarEvent[]
  currentYear: number
}): React.ReactElement {
  const now = new Date()
  const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const upcoming = events
    .filter((e) => e.date >= todayDateStr)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 50)

  const past = events
    .filter((e) => e.date < todayDateStr)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20)

  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-base-content/50">
        <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
        <p>Aucun événement pour {currentYear}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {upcoming.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3 text-success">À venir ({upcoming.length})</h3>
          <div className="space-y-2">
            {upcoming.map((e) => (
              <UpcomingEventRow key={e.id} event={e} />
            ))}
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3 text-base-content/50">
            Passés ({past.length})
          </h3>
          <div className="space-y-2 opacity-60">
            {past.map((e) => (
              <UpcomingEventRow key={e.id} event={e} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function UpcomingEventRow({ event }: { event: CalendarEvent }): React.ReactElement {
  const style = EVENT_STYLES[event.type]
  const Icon = style.icon
  const linkBase = EVENT_TYPE_LINKS[event.entityType]

  return (
    <Link
      to={linkBase}
      className="flex items-center gap-3 p-2 rounded-lg hover:bg-base-200 transition-colors"
    >
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${style.bg}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{event.label}</p>
        <p className="text-xs text-base-content/50 truncate">{event.detail}</p>
      </div>
      <div className="text-right shrink-0">
        <span className={`badge badge-sm ${style.badge}`}>{style.label}</span>
        <p className="text-xs text-base-content/50 mt-0.5">{formatDate(event.date)}</p>
      </div>
    </Link>
  )
}

function EventLegend(): React.ReactElement {
  return (
    <div className="flex gap-3 mt-2 flex-wrap">
      {Object.entries(EVENT_STYLES).map(([type, style]) => (
        <div key={type} className="flex items-center gap-1">
          <span className={`w-3 h-3 rounded-sm ${style.bg} border border-base-300`} />
          <span className="text-xs text-base-content/60">{style.label}</span>
        </div>
      ))}
    </div>
  )
}

interface AuditEntry {
  id: string
  action: string
  entityType: string
  entityId: string
  actorName: string | null
  details: string | null
  createdAt: string
}

const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  create: 'Création',
  update: 'Modification',
  delete: 'Suppression',
  activate: 'Activation',
  terminate: 'Résiliation',
  renew: 'Renouvellement',
  upload: 'Import',
  send: 'Envoi',
  generate: 'Génération',
}

const ACTIVITY_ENTITY_LABELS: Record<string, string> = {
  property: 'Propriété',
  tenant: 'Locataire',
  owner: 'Propriétaire',
  lease: 'Bail',
  document: 'Document',
  letter: 'Lettre',
  rent_payment: 'Loyer',
}

function RecentActivitySection(): React.ReactElement {
  const { data: entries = [], isLoading } = useQuery<AuditEntry[]>({
    queryKey: ['audit-recent'],
    queryFn: () => unwrap(api.get<AuditEntry[]>('/api/v1/audit/recent?limit=10')),
  })

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Activité récente</h2>
          </div>
          <Link to="/audit" className="btn btn-ghost btn-sm">
            Voir tout
          </Link>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-4">
            <span className="loading loading-spinner loading-sm" />
          </div>
        ) : entries.length === 0 ? (
          <p className="text-sm text-base-content/50 py-4 text-center">Aucune activité récente</p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 text-sm py-1">
                <span className="text-base-content/40 text-xs whitespace-nowrap w-24 shrink-0">
                  {formatDate(entry.createdAt)}
                </span>
                <span className="badge badge-xs badge-ghost">
                  {ACTIVITY_ACTION_LABELS[entry.action] ?? entry.action}
                </span>
                <span className="text-base-content/60">
                  {ACTIVITY_ENTITY_LABELS[entry.entityType] ?? entry.entityType}
                </span>
                <span className="text-base-content/80 truncate">{entry.details ?? ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

interface EnergyData {
  total: number
  compliant: number
  atRisk: number
  critical: number
  unknown: number
  properties: Array<{
    propertyName: string
    dpeClass: string | null
    status: string
    loiClimatDeadline: string | null
    monthsUntilDeadline: number | null
  }>
}

function EnergyAlertSection(): React.ReactElement {
  const { data } = useQuery<EnergyData>({
    queryKey: ['energy-summary'],
    queryFn: () => unwrap(api.get<EnergyData>('/api/v1/dashboard/energy')),
    staleTime: 60_000,
  })

  if (!data || data.critical === 0) return null

  const criticalProps = data.properties.filter((p) => p.status === 'critical')

  return (
    <div className="alert alert-error">
      <AlertTriangle className="w-5 h-5 shrink-0" />
      <div className="flex-1">
        <p className="font-semibold text-sm">
          Performance énergétique — {data.critical} bien(s) critique(s) (DPE F/G)
        </p>
        <p className="text-xs">
          {criticalProps.map((p) => p.propertyName).join(', ')} — interdiction de location à venir (Loi Climat)
        </p>
      </div>
      <Link to="/properties" className="btn btn-sm btn-ghost">
        Voir
      </Link>
    </div>
  )
}
