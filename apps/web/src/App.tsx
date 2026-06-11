import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Building2, Calendar, Clock, FileText, Receipt, Users } from 'lucide-react'
import { useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { AuthGuard } from './components/layout/auth-guard.tsx'
import { Shell } from './components/layout/shell.tsx'
import { AuthProvider } from './hooks/use-auth.tsx'
import { api } from './lib/api-client.ts'
import { unwrap } from './lib/unwrap.ts'
import { AiAssistantPage } from './routes/ai/index.tsx'
import { BilanPage } from './routes/bilan/index.tsx'
import { ChargeListPage } from './routes/charges/index.tsx'
import { DocumentListPage } from './routes/documents/index.tsx'
import { InventoryDetailPage } from './routes/inventories/$id.tsx'
import { InventoryComparePage } from './routes/inventories/compare.tsx'
import { InventoryListPage } from './routes/inventories/index.tsx'
import { IrlPage } from './routes/irl/index.tsx'
import { LeaseDetailPage } from './routes/leases/$id.tsx'
import { LeaseListPage } from './routes/leases/index.tsx'
import { LegalUpdatesPage } from './routes/legal/index.tsx'
import { NotificationPage } from './routes/notifications/index.tsx'
import { OwnerDetailPage } from './routes/owners/$id.tsx'
import { OwnerListPage } from './routes/owners/index.tsx'
import { PropertyDetailPage } from './routes/properties/$id.tsx'
import { PropertyListPage } from './routes/properties/index.tsx'
import { RegularisationPage } from './routes/regularisation/index.tsx'
import { RentDashboardPage } from './routes/rent/index.tsx'
import { ReportsPage } from './routes/reports/index.tsx'
import { SettingsPage } from './routes/settings/index.tsx'
import { TaxAssistantPage } from './routes/tax/index.tsx'
import { TenantDetailPage } from './routes/tenants/$id.tsx'
import { TenantListPage } from './routes/tenants/index.tsx'
import { UsersPage } from './routes/users/index.tsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

export function App(): React.ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AuthGuard />}>
              <Route element={<Shell />}>
                <Route index element={<HomePage />} />
                <Route path="owners" element={<OwnerListPage />} />
                <Route path="owners/:id" element={<OwnerDetailPage />} />
                <Route path="properties" element={<PropertyListPage />} />
                <Route path="properties/:id" element={<PropertyDetailPage />} />
                <Route path="tenants" element={<TenantListPage />} />
                <Route path="tenants/:id" element={<TenantDetailPage />} />
                <Route path="leases" element={<LeaseListPage />} />
                <Route path="leases/:id" element={<LeaseDetailPage />} />
                <Route path="rent" element={<RentDashboardPage />} />
                <Route path="irl" element={<IrlPage />} />
                <Route path="charges" element={<ChargeListPage />} />
                <Route path="regularisation" element={<RegularisationPage />} />
                <Route path="documents" element={<DocumentListPage />} />
                <Route path="inventories" element={<InventoryListPage />} />
                <Route path="inventories/compare" element={<InventoryComparePage />} />
                <Route path="inventories/:id" element={<InventoryDetailPage />} />
                <Route path="legal" element={<LegalUpdatesPage />} />
                <Route path="notifications" element={<NotificationPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="ai" element={<AiAssistantPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="tax" element={<TaxAssistantPage />} />
                <Route path="bilan" element={<BilanPage />} />
                <Route path="users" element={<UsersPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

interface DashboardData {
  propertiesCount: number
  activeLeases: number
  tenantsCount: number
  monthlyIncome: number
  pendingPayments: number
  latePayments: number
  expiringDocuments: number
}

function HomePage(): React.ReactElement {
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
  }

  const fmt = (v: number) =>
    (v / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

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
              <div className={`${c.color}`}>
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

      {d.expiringDocuments > 0 && (
        <div className="alert alert-warning">
          <Clock className="w-5 h-5" />
          <span>{d.expiringDocuments} document(s) expirent dans les 30 prochains jours</span>
          <Link to="/documents" className="btn btn-sm btn-ghost">
            Voir
          </Link>
        </div>
      )}

      <DashboardCalendar />
    </div>
  )
}

type CalendarEvent = {
  id: string
  date: string
  type: 'lease_start' | 'lease_end' | 'rent_due' | 'document_expiry'
  label: string
  detail: string
  entityId: string
  entityType: 'lease' | 'payment' | 'document'
}

const EVENT_STYLES: Record<CalendarEvent['type'], { bg: string; badge: string; label: string }> = {
  lease_start: { bg: 'bg-info/10', badge: 'badge-info', label: 'Début bail' },
  lease_end: { bg: 'bg-warning/10', badge: 'badge-warning', label: 'Fin bail' },
  rent_due: { bg: 'bg-success/10', badge: 'badge-success', label: 'Loyer' },
  document_expiry: { bg: 'bg-error/10', badge: 'badge-error', label: 'Expiration' },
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

function DashboardCalendar(): React.ReactElement {
  const now = new Date()
  const [viewDate, setViewDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1))

  const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
  const monthEnd = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0)

  const { data: events = [] } = useQuery({
    queryKey: ['calendar', monthStart.toISOString(), monthEnd.toISOString()],
    queryFn: () =>
      unwrap(
        api.get<CalendarEvent[]>(
          `/api/v1/dashboard/calendar?start=${monthStart.toISOString()}&end=${monthEnd.toISOString()}`,
        ),
      ),
  })

  const eventsByDate = new Map<string, CalendarEvent[]>()
  for (const e of events) {
    const existing = eventsByDate.get(e.date) ?? []
    existing.push(e)
    eventsByDate.set(e.date, existing)
  }

  const firstDayOfWeek = (monthStart.getDay() + 6) % 7
  const daysInMonth = monthEnd.getDate()

  const cells: Array<{ day: number | null; dateStr: string }> = []
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: null, dateStr: '' })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({ day: d, dateStr })
  }

  const prevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
  const nextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex items-center justify-between">
          <h2 className="card-title text-base">
            <Calendar className="w-5 h-5" />
            Calendrier
          </h2>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={prevMonth}>
              ‹
            </button>
            <span className="font-medium text-sm min-w-[140px] text-center">
              {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
            </span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={nextMonth}>
              ›
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-px bg-base-300 rounded-lg overflow-hidden">
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
            <div
              key={d}
              className="bg-base-200 text-center text-xs font-medium py-1 text-base-content/60"
            >
              {d}
            </div>
          ))}
          {cells.map((cell, i) => {
            const isToday = cell.dateStr === todayStr
            const dayEvents = cell.day ? (eventsByDate.get(cell.dateStr) ?? []) : []
            return (
              <div
                key={`cell-${cell.dateStr || `empty-${i}`}`}
                className={`bg-base-100 min-h-[80px] p-1 ${cell.day ? '' : 'bg-base-200/50'}`}
              >
                {cell.day && (
                  <>
                    <span
                      className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        isToday ? 'bg-primary text-primary-content' : ''
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="mt-0.5 space-y-0.5">
                      {dayEvents.slice(0, 2).map((e) => (
                        <div
                          key={e.id}
                          className={`text-[10px] leading-tight px-1 py-0.5 rounded truncate ${
                            EVENT_STYLES[e.type].bg
                          }`}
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

        <div className="flex gap-3 mt-2 flex-wrap">
          {Object.entries(EVENT_STYLES).map(([type, style]) => (
            <div key={type} className="flex items-center gap-1">
              <span className={`w-3 h-3 rounded-sm ${style.bg} border border-base-300`} />
              <span className="text-xs text-base-content/60">{style.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
