import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  Building2,
  Download,
  Receipt,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface YearReport {
  year: number
  totalExpectedRent: number
  totalPaidRent: number
  totalLateFees: number
  totalCharges: number
  totalDeductibleCharges: number
  netIncome: number
  collectionRate: number
}

interface PropertyReport {
  propertyId: string
  propertyName: string
  propertyType: string
  address: string
  expectedRent: number
  paidRent: number
  totalCharges: number
  deductibleCharges: number
  netIncome: number
  paymentsCount: number
  chargesCount: number
}

interface OwnerReport {
  ownerId: string
  ownerName: string
  ownershipPct: number
  propertiesCount: number
  shareIncome: number
  shareCharges: number
  shareNet: number
}

interface CategoryBreakdown {
  category: string
  total: number
  deductible: number
  count: number
}

const CHARGE_LABELS: Record<string, string> = {
  electricity: 'Électricité',
  gas: 'Gaz',
  water: 'Eau',
  internet: 'Internet',
  insurance: 'Assurance',
  property_tax: 'Taxe foncière',
  housing_tax: "Taxe d'habitation",
  copropriety_fees: 'Charges copropriété',
  maintenance: 'Entretien',
  repair: 'Réparation',
  management_fees: 'Frais de gestion',
  dpe: 'DPE',
  other: 'Autre',
}

type Tab = 'overview' | 'properties' | 'owners' | 'tax'

export function ReportsPage(): React.ReactElement {
  const [year, setYear] = useState(new Date().getFullYear())
  const [tab, setTab] = useState<Tab>('overview')

  const { data: years = [] } = useQuery({
    queryKey: ['report-years'],
    queryFn: () => unwrap<number[]>(api.get('/api/v1/reports/years')),
  })

  const { data: yearReport, isLoading: loadingYear } = useQuery({
    queryKey: ['report-year', year],
    queryFn: () => unwrap<YearReport>(api.get(`/api/v1/reports/year?year=${year}`)),
  })

  const { data: properties = [], isLoading: loadingProps } = useQuery({
    queryKey: ['report-properties', year],
    queryFn: () => unwrap<PropertyReport[]>(api.get(`/api/v1/reports/properties?year=${year}`)),
  })

  const { data: owners = [], isLoading: loadingOwners } = useQuery({
    queryKey: ['report-owners', year],
    queryFn: () => unwrap<OwnerReport[]>(api.get(`/api/v1/reports/owners?year=${year}`)),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['report-categories', year],
    queryFn: () => unwrap<CategoryBreakdown[]>(api.get(`/api/v1/reports/categories?year=${year}`)),
  })

  const isLoading = loadingYear || loadingProps || loadingOwners

  function exportCsv(): void {
    window.open(`/api/v1/reports/export-csv?year=${year}`, '_blank')
  }

  const r = yearReport ?? {
    totalExpectedRent: 0,
    totalPaidRent: 0,
    totalLateFees: 0,
    totalCharges: 0,
    totalDeductibleCharges: 0,
    netIncome: 0,
    collectionRate: 0,
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6" />
            Rapports financiers
          </h1>
          <p className="text-sm text-base-content/60">Vue d'ensemble des revenus et dépenses</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="select select-bordered select-sm"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv}>
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      <div role="tablist" className="tabs tabs-bordered">
        {(['overview', 'properties', 'owners', 'tax'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            className={`tab ${tab === t ? 'tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'overview' && "Vue d'ensemble"}
            {t === 'properties' && 'Par propriété'}
            {t === 'owners' && 'Par propriétaire'}
            {t === 'tax' && 'Fiscalité'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Loyers attendus"
                  value={formatCurrency(r.totalExpectedRent)}
                  description={`Taux : ${r.collectionRate}%`}
                  icon={<Receipt className="w-8 h-8" />}
                  color="primary"
                />
                <StatCard
                  title="Loyers encaissés"
                  value={formatCurrency(r.totalPaidRent)}
                  icon={<TrendingUp className="w-8 h-8" />}
                  color="success"
                />
                <StatCard
                  title="Charges totales"
                  value={formatCurrency(r.totalCharges)}
                  description={`Dont ${formatCurrency(r.totalDeductibleCharges)} déductible(s)`}
                  icon={<TrendingDown className="w-8 h-8" />}
                  color="warning"
                />
                <StatCard
                  title="Cashflow net"
                  value={formatCurrency(r.netIncome)}
                  description="Loyers encaissés – Charges"
                  icon={<Wallet className="w-8 h-8" />}
                  color={r.netIncome >= 0 ? 'success' : 'error'}
                />
              </div>

              {categories.length > 0 && (
                <div className="card bg-base-100 border border-base-300">
                  <div className="card-body">
                    <h2 className="card-title text-sm">Charges par catégorie</h2>
                    <div className="overflow-x-auto">
                      <table className="table table-sm">
                        <thead>
                          <tr>
                            <th>Catégorie</th>
                            <th className="text-right">Total</th>
                            <th className="text-right">Déductible</th>
                            <th className="text-right">Nb</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categories.map((c) => (
                            <tr key={c.category}>
                              <td>{CHARGE_LABELS[c.category] ?? c.category}</td>
                              <td className="text-right font-mono">{formatCurrency(c.total)}</td>
                              <td className="text-right font-mono">
                                {formatCurrency(c.deductible)}
                              </td>
                              <td className="text-right">{c.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'properties' && (
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body">
                <h2 className="card-title flex items-center gap-2">
                  <Building2 className="w-5 h-5" />
                  Détail par propriété — {year}
                </h2>
                {properties.length === 0 ? (
                  <p className="text-base-content/60 py-6 text-center">
                    Aucune donnée pour cette année.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table table-zebra">
                      <thead>
                        <tr>
                          <th>Propriété</th>
                          <th className="text-right">Attendu</th>
                          <th className="text-right">Encaissé</th>
                          <th className="text-right">Charges</th>
                          <th className="text-right">Déductibles</th>
                          <th className="text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {properties.map((row) => (
                          <tr key={row.propertyId} className="hover">
                            <td>
                              <Link
                                to={`/properties/${row.propertyId}`}
                                className="link link-hover font-medium"
                              >
                                {row.propertyName}
                              </Link>
                              <div className="text-xs text-base-content/50">
                                {row.paymentsCount} paiement(s) · {row.chargesCount} charge(s)
                              </div>
                            </td>
                            <td className="text-right font-mono">
                              {formatCurrency(row.expectedRent)}
                            </td>
                            <td className="text-right font-mono text-success">
                              {formatCurrency(row.paidRent)}
                            </td>
                            <td className="text-right font-mono text-warning">
                              {formatCurrency(row.totalCharges)}
                            </td>
                            <td className="text-right font-mono">
                              {formatCurrency(row.deductibleCharges)}
                            </td>
                            <td
                              className={`text-right font-mono font-semibold ${row.netIncome >= 0 ? 'text-success' : 'text-error'}`}
                            >
                              {formatCurrency(row.netIncome)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-semibold bg-base-200">
                          <td>Total</td>
                          <td className="text-right font-mono">
                            {formatCurrency(r.totalExpectedRent)}
                          </td>
                          <td className="text-right font-mono text-success">
                            {formatCurrency(r.totalPaidRent)}
                          </td>
                          <td className="text-right font-mono text-warning">
                            {formatCurrency(r.totalCharges)}
                          </td>
                          <td className="text-right font-mono">
                            {formatCurrency(r.totalDeductibleCharges)}
                          </td>
                          <td
                            className={`text-right font-mono ${r.netIncome >= 0 ? 'text-success' : 'text-error'}`}
                          >
                            {formatCurrency(r.netIncome)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'owners' && (
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body">
                <h2 className="card-title flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Répartition par propriétaire — {year}
                </h2>
                {owners.length === 0 ? (
                  <p className="text-base-content/60 py-6 text-center">
                    Aucun propriétaire avec des données.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table table-zebra">
                      <thead>
                        <tr>
                          <th>Propriétaire</th>
                          <th className="text-right">Parts (%)</th>
                          <th className="text-right">Biens</th>
                          <th className="text-right">Quote-part revenus</th>
                          <th className="text-right">Quote-part charges</th>
                          <th className="text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {owners.map((o) => (
                          <tr key={o.ownerId} className="hover">
                            <td className="font-medium">{o.ownerName}</td>
                            <td className="text-right">{o.ownershipPct}%</td>
                            <td className="text-right">{o.propertiesCount}</td>
                            <td className="text-right font-mono text-success">
                              {formatCurrency(o.shareIncome)}
                            </td>
                            <td className="text-right font-mono text-warning">
                              {formatCurrency(o.shareCharges)}
                            </td>
                            <td
                              className={`text-right font-mono font-semibold ${o.shareNet >= 0 ? 'text-success' : 'text-error'}`}
                            >
                              {formatCurrency(o.shareNet)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'tax' && (
            <div className="space-y-4">
              <div className="alert alert-info">
                <span>
                  Données indicatives pour la préparation de votre déclaration de revenus fonciers
                  (formulaire 2044). Consultez un professionnel pour confirmation.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="card bg-base-100 border border-base-300">
                  <div className="card-body p-4">
                    <div className="text-sm text-base-content/60">Revenu brut foncier</div>
                    <div className="text-2xl font-bold text-primary">
                      {formatCurrency(r.totalPaidRent)}
                    </div>
                  </div>
                </div>
                <div className="card bg-base-100 border border-base-300">
                  <div className="card-body p-4">
                    <div className="text-sm text-base-content/60">Charges déductibles</div>
                    <div className="text-2xl font-bold text-warning">
                      {formatCurrency(r.totalDeductibleCharges)}
                    </div>
                  </div>
                </div>
                <div className="card bg-base-100 border border-base-300">
                  <div className="card-body p-4">
                    <div className="text-sm text-base-content/60">Revenu net imposable</div>
                    <div
                      className={`text-2xl font-bold ${r.netIncome >= 0 ? 'text-success' : 'text-error'}`}
                    >
                      {formatCurrency(r.totalPaidRent - r.totalDeductibleCharges)}
                    </div>
                  </div>
                </div>
              </div>

              {categories.filter((c) => c.deductible > 0).length > 0 && (
                <div className="card bg-base-100 border border-base-300">
                  <div className="card-body">
                    <h2 className="card-title text-sm">Détail des charges déductibles</h2>
                    <div className="overflow-x-auto">
                      <table className="table table-sm">
                        <thead>
                          <tr>
                            <th>Catégorie</th>
                            <th className="text-right">Montant déductible</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categories
                            .filter((c) => c.deductible > 0)
                            .map((c) => (
                              <tr key={c.category}>
                                <td>{CHARGE_LABELS[c.category] ?? c.category}</td>
                                <td className="text-right font-mono">
                                  {formatCurrency(c.deductible)}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                        <tfoot>
                          <tr className="font-semibold bg-base-200">
                            <td>Total déductible</td>
                            <td className="text-right font-mono">
                              {formatCurrency(r.totalDeductibleCharges)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  description,
  icon,
  color,
}: {
  title: string
  value: string
  description?: string
  icon: React.ReactNode
  color: 'primary' | 'success' | 'warning' | 'error' | 'info'
}): React.ReactElement {
  const colorClass = {
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    error: 'text-error',
    info: 'text-info',
  }[color]

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm text-base-content/60">{title}</div>
            <div className={`text-2xl font-bold mt-1 ${colorClass}`}>{value}</div>
            {description && <div className="text-xs text-base-content/50 mt-1">{description}</div>}
          </div>
          <div className={colorClass}>{icon}</div>
        </div>
      </div>
    </div>
  )
}
