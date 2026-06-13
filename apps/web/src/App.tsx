import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AuthGuard } from './components/layout/auth-guard.tsx'
import { Shell } from './components/layout/shell.tsx'
import { AuthProvider } from './hooks/use-auth.tsx'
import { AiAssistantPage } from './routes/ai/index.tsx'
import { AuditPage } from './routes/audit/index.tsx'
import { BilanPage } from './routes/bilan/index.tsx'
import { ChargeListPage } from './routes/charges/index.tsx'
import { DocumentListPage } from './routes/documents/index.tsx'
import { HomePage } from './routes/home/index.tsx'
import { InventoryDetailPage } from './routes/inventories/$id.tsx'
import { InventoryComparePage } from './routes/inventories/compare.tsx'
import { InventoryListPage } from './routes/inventories/index.tsx'
import { IrlPage } from './routes/irl/index.tsx'
import LatePaymentsPage from './routes/late-payments/index.tsx'
import { LeaseDetailPage } from './routes/leases/$id.tsx'
import { LeaseListPage } from './routes/leases/index.tsx'
import { LegalUpdatesPage } from './routes/legal/index.tsx'
import LettersPage from './routes/letters/index.tsx'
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
                <Route path="late-payments" element={<LatePaymentsPage />} />
                <Route path="letters" element={<LettersPage />} />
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
                <Route path="audit" element={<AuditPage />} />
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
