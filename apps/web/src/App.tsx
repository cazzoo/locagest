import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Building2, Clock, FileText, Receipt, Users } from 'lucide-react'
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
    </div>
  )
}
