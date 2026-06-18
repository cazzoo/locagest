import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  LayoutDashboard,
  PieChart,
  Receipt,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { API_BASE, api } from '../../lib/api-client.ts'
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

type Tab = 'overview' | 'properties' | 'owners' | 'tax' | 'bilan' | 'projections'

interface BilanOwnerOption {
  id: string
  name: string
  type: string
}

interface CompteDeResultat {
  produits: Array<{ label: string; montant: number }>
  chargesList: Array<{ label: string; montant: number }>
  totalProduits: number
  totalCharges: number
  resultatNet: number
}

interface SimplifiedBilan {
  actif: Array<{ label: string; montant: number }>
  passif: Array<{ label: string; montant: number }>
  totalActif: number
  totalPassif: number
}

interface MemberDistribution {
  memberName: string
  ownershipPct: number
  shareResult: number
}

interface PropertyDetail {
  propertyName: string
  address: string
  grossRent: number
  totalCharges: number
  netResult: number
  chargeBreakdown: Array<{ category: string; amount: number }>
}

interface BilanData {
  year: number
  owner: { id: string; name: string; type: string; capitalSocial: number | null }
  compteDeResultat: CompteDeResultat
  bilan: SimplifiedBilan
  memberDistribution: MemberDistribution[]
  propertyDetails: PropertyDetail[]
}

type BilanTabId = 'resultat' | 'bilan_simplified' | 'repartition' | 'details'

const BILAN_CHARGE_LABELS: Record<string, string> = {
  electricity: 'Électricité',
  gas: 'Gaz',
  water: 'Eau',
  internet: 'Internet',
  insurance: 'Assurance PNO / LMR',
  property_tax: 'Taxe foncière',
  housing_tax: "Taxe d'habitation / CFE",
  copropriety_fees: 'Charges de copropriété',
  maintenance: 'Entretien / Maintenance',
  repair: 'Réparations',
  management_fees: 'Honoraires de gestion',
  dpe: 'Diagnostics immobiliers',
  other: 'Autres charges',
}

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

  const [bilanOwnerId, setBilanOwnerId] = useState<string | null>(null)
  const [bilanTab, setBilanTab] = useState<BilanTabId>('resultat')
  const [expandedProperty, setExpandedProperty] = useState<string | null>(null)

  const { data: bilanOwners } = useQuery({
    queryKey: ['bilan-owners'],
    queryFn: () => unwrap(api.get<BilanOwnerOption[]>('/api/v1/bilan/owners')),
  })

  const resolvedBilanOwnerId = bilanOwnerId ?? bilanOwners?.[0]?.id ?? null

  const { data: bilanData, isLoading: loadingBilan } = useQuery({
    queryKey: ['bilan', year, resolvedBilanOwnerId],
    queryFn: () =>
      unwrap(api.get<BilanData>(`/api/v1/bilan?year=${year}&ownerId=${resolvedBilanOwnerId}`)),
    enabled: tab === 'bilan' && resolvedBilanOwnerId !== null,
  })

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
        {(['overview', 'properties', 'owners', 'tax', 'bilan', 'projections'] as const).map((t) => (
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
            {t === 'bilan' && 'Bilan comptable'}
{t === 'projections' && 'Projections'}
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

          {tab === 'bilan' && (
            <BilanComptableTab
              year={year}
              owners={bilanOwners ?? []}
              selectedOwnerId={resolvedBilanOwnerId}
              onOwnerChange={setBilanOwnerId}
              bilanData={bilanData ?? null}
              isLoading={loadingBilan}
              bilanTab={bilanTab}
              onBilanTabChange={setBilanTab}
              expandedProperty={expandedProperty}
              onExpandProperty={setExpandedProperty}
            />
          )}

          {tab === 'projections' && <ProjectionsTab />}
        </>
      )}
    </div>
  )
}

function BilanComptableTab({
  year,
  owners,
  selectedOwnerId,
  onOwnerChange,
  bilanData,
  isLoading,
  bilanTab,
  onBilanTabChange,
  expandedProperty,
  onExpandProperty,
}: {
  year: number
  owners: BilanOwnerOption[]
  selectedOwnerId: string | null
  onOwnerChange: (id: string | null) => void
  bilanData: BilanData | null
  isLoading: boolean
  bilanTab: BilanTabId
  onBilanTabChange: (t: BilanTabId) => void
  expandedProperty: string | null
  onExpandProperty: (name: string | null) => void
}): React.ReactElement {
  const handleDownloadPdf = async () => {
    if (!selectedOwnerId) return
    const baseUrl = API_BASE
    const resp = await fetch(
      `${baseUrl}/api/v1/bilan/pdf?year=${year}&ownerId=${selectedOwnerId}`,
      { credentials: 'include' },
    )
    if (!resp.ok) return
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bilan-comptable-${year}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  const BILAN_TABS: Array<{
    id: BilanTabId
    label: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { id: 'resultat', label: 'Compte de résultat', icon: BarChart3 },
    { id: 'bilan_simplified', label: 'Bilan', icon: LayoutDashboard },
    { id: 'repartition', label: 'Répartition', icon: Users },
    { id: 'details', label: 'Par bien', icon: PieChart },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <select
          className="select select-bordered select-sm"
          value={selectedOwnerId ?? ''}
          onChange={(e) => onOwnerChange(e.target.value)}
        >
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={handleDownloadPdf}
          disabled={!bilanData}
        >
          <Download className="w-4 h-4" />
          PDF
        </button>
      </div>

      {isLoading && (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}

      {!isLoading && bilanData && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Total produits',
                value: formatCurrency(bilanData.compteDeResultat.totalProduits),
                color: 'text-primary',
              },
              {
                label: 'Total charges',
                value: formatCurrency(bilanData.compteDeResultat.totalCharges),
                color: 'text-warning',
              },
              {
                label: 'Résultat net',
                value: `${bilanData.compteDeResultat.resultatNet >= 0 ? '+' : ''}${formatCurrency(bilanData.compteDeResultat.resultatNet)}`,
                color: bilanData.compteDeResultat.resultatNet >= 0 ? 'text-success' : 'text-error',
              },
              {
                label: 'Biens',
                value: String(bilanData.propertyDetails.length),
                color: 'text-secondary',
              },
            ].map((c) => (
              <div key={c.label} className="card bg-base-100 border border-base-300">
                <div className="card-body p-4">
                  <p className="text-xs text-base-content/60">{c.label}</p>
                  <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
                </div>
              </div>
            ))}
          </div>

          <div role="tablist" className="tabs tabs-bordered">
            {BILAN_TABS.map((t) => {
              const disabled = t.id === 'repartition' && bilanData.memberDistribution.length === 0
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  className={`tab ${bilanTab === t.id ? 'tab-active' : ''} ${disabled ? 'tab-disabled' : ''}`}
                  onClick={() => {
                    if (!disabled) onBilanTabChange(t.id)
                  }}
                >
                  <t.icon className="w-4 h-4 mr-1 inline" />
                  {t.label}
                </button>
              )
            })}
          </div>

          {bilanTab === 'resultat' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
              <div className="card bg-base-100 border border-base-300">
                <div className="card-body p-4">
                  <h3 className="font-semibold text-success flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Produits
                  </h3>
                  <table className="table table-sm mt-2">
                    <tbody>
                      {bilanData.compteDeResultat.produits.map((p) => (
                        <tr key={p.label}>
                          <td>{p.label}</td>
                          <td className="text-right font-medium">{formatCurrency(p.montant)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-base-300">
                        <td className="font-bold">Total</td>
                        <td className="text-right font-bold text-success">
                          {formatCurrency(bilanData.compteDeResultat.totalProduits)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card bg-base-100 border border-base-300">
                <div className="card-body p-4">
                  <h3 className="font-semibold text-warning flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Charges déductibles
                  </h3>
                  <table className="table table-sm mt-2">
                    <tbody>
                      {bilanData.compteDeResultat.chargesList.map((c) => (
                        <tr key={c.label}>
                          <td>{c.label}</td>
                          <td className="text-right font-medium">{formatCurrency(c.montant)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-base-300">
                        <td className="font-bold">Total</td>
                        <td className="text-right font-bold text-warning">
                          {formatCurrency(bilanData.compteDeResultat.totalCharges)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card bg-base-100 border border-base-300 lg:col-span-2">
                <div className="card-body p-4 flex-row items-center justify-between">
                  <div>
                    <p className="text-sm text-base-content/60">Résultat net de l'exercice</p>
                    <p
                      className={`text-2xl font-bold ${bilanData.compteDeResultat.resultatNet >= 0 ? 'text-success' : 'text-error'}`}
                    >
                      {bilanData.compteDeResultat.resultatNet >= 0 ? '+' : ''}
                      {formatCurrency(bilanData.compteDeResultat.resultatNet)}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-base-content/20" />
                </div>
              </div>
            </div>
          )}

          {bilanTab === 'bilan_simplified' && bilanData.bilan && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
              <div className="card bg-base-100 border border-base-300">
                <div className="card-body p-4">
                  <h3 className="font-semibold text-primary">Actif</h3>
                  <table className="table table-sm mt-2">
                    <tbody>
                      {bilanData.bilan.actif.map((a) => (
                        <tr key={a.label}>
                          <td>{a.label}</td>
                          <td className="text-right font-medium">{formatCurrency(a.montant)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-base-300">
                        <td className="font-bold">Total actif</td>
                        <td className="text-right font-bold text-primary">
                          {formatCurrency(bilanData.bilan.totalActif)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card bg-base-100 border border-base-300">
                <div className="card-body p-4">
                  <h3 className="font-semibold text-secondary">Passif</h3>
                  <table className="table table-sm mt-2">
                    <tbody>
                      {bilanData.bilan.passif.map((p) => (
                        <tr key={p.label}>
                          <td>{p.label}</td>
                          <td className="text-right font-medium">{formatCurrency(p.montant)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-base-300">
                        <td className="font-bold">Total passif</td>
                        <td className="text-right font-bold text-secondary">
                          {formatCurrency(bilanData.bilan.totalPassif)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {bilanTab === 'repartition' && bilanData.memberDistribution.length > 0 && (
            <div className="card bg-base-100 border border-base-300 mt-4">
              <div className="card-body p-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Répartition du résultat — {bilanData.owner.name}
                </h3>
                <div className="overflow-x-auto mt-2">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Membre</th>
                        <th className="text-right">Parts (%)</th>
                        <th className="text-right">Quote-part résultat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bilanData.memberDistribution.map((m) => (
                        <tr key={m.memberName}>
                          <td className="font-medium">{m.memberName}</td>
                          <td className="text-right">{m.ownershipPct}%</td>
                          <td className="text-right font-semibold">
                            {formatCurrency(m.shareResult)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {bilanTab === 'details' && (
            <div className="mt-4 space-y-3">
              {bilanData.propertyDetails.map((prop) => {
                const isOpen = expandedProperty === prop.propertyName
                return (
                  <div key={prop.propertyName} className="card bg-base-100 border border-base-300">
                    <div className="card-body p-4">
                      <button
                        type="button"
                        className="flex items-center justify-between cursor-pointer w-full text-left bg-transparent border-0 p-0"
                        onClick={() => onExpandProperty(isOpen ? null : prop.propertyName)}
                      >
                        <div>
                          <h3 className="font-semibold">{prop.propertyName}</h3>
                          <p className="text-xs text-base-content/60">{prop.address}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-xs text-base-content/60">Résultat net</p>
                            <p
                              className={`font-bold ${prop.netResult >= 0 ? 'text-success' : 'text-error'}`}
                            >
                              {prop.netResult >= 0 ? '+' : ''}
                              {formatCurrency(prop.netResult)}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="w-5 h-5 text-base-content/40" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-base-content/40" />
                          )}
                        </div>
                      </button>
                      {isOpen && (
                        <div className="mt-3 border-t border-base-200 pt-3 space-y-2">
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <p className="text-xs text-base-content/60">Loyers encaissés</p>
                              <p className="font-semibold">{formatCurrency(prop.grossRent)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-base-content/60">Charges déductibles</p>
                              <p className="font-semibold">{formatCurrency(prop.totalCharges)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-base-content/60">Résultat net</p>
                              <p
                                className={`font-semibold ${prop.netResult >= 0 ? 'text-success' : 'text-error'}`}
                              >
                                {prop.netResult >= 0 ? '+' : ''}
                                {formatCurrency(prop.netResult)}
                              </p>
                            </div>
                          </div>
                          {prop.chargeBreakdown.length > 0 && (
                            <div>
                              <p className="text-xs text-base-content/60 mb-1">
                                Détail des charges
                              </p>
                              <table className="table table-sm">
                                <tbody>
                                  {prop.chargeBreakdown.map((cb) => (
                                    <tr key={cb.category}>
                                      <td>{BILAN_CHARGE_LABELS[cb.category] ?? cb.category}</td>
                                      <td className="text-right">{formatCurrency(cb.amount)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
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

interface ProjectionData {
  properties: Array<{
    propertyId: string
    propertyName: string
    propertyType: string
    dpeClass: string | null
    currentRent: number
    netIncome: number
    grossYield: number | null
    projectedRentYear3: number
    projectedNetYear3: number
    scenarioOptimistic: number
    scenarioPessimistic: number
  }>
  portfolioTotals: {
    currentAnnualRent: number
    currentAnnualNet: number
    projectedAnnualNet3Y: number
    averageGrossYield: number | null
    totalVacancyRisk: number
  }
  irlAssumption: number
}

function ProjectionsTab(): React.ReactElement {
  const { data, isLoading } = useQuery({
    queryKey: ['projections'],
    queryFn: () => unwrap(api.get<ProjectionData>('/api/v1/reports/projections')),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (!data) {
    return <div className="alert alert-error">Erreur lors du chargement des projections.</div>
  }

  const d = data.portfolioTotals
  const irlPct = (data.irlAssumption * 100).toFixed(2)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Revenu annuel actuel</p>
            <p className="text-xl font-bold text-primary">{formatCurrency(d.currentAnnualRent)}</p>
            <p className="text-xs text-base-content/50">Net : {formatCurrency(d.currentAnnualNet)}</p>
          </div>
        </div>
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Projection net à 3 ans</p>
            <p className="text-xl font-bold text-success">{formatCurrency(d.projectedAnnualNet3Y)}</p>
            <p className="text-xs text-base-content/50">IRL estimé : +{irlPct}%/an</p>
          </div>
        </div>
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Rendement brut moyen</p>
            <p className="text-xl font-bold text-secondary">
              {d.averageGrossYield !== null ? `${d.averageGrossYield.toFixed(2)}%` : '—'}
            </p>
          </div>
        </div>
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Risque vacance</p>
            <p className="text-xl font-bold text-warning">{d.totalVacancyRisk} mois</p>
          </div>
        </div>
      </div>

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h2 className="card-title text-base">Projections par propriété</h2>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Propriété</th>
                  <th className="text-right">Loyer annuel</th>
                  <th className="text-right">Net actuel</th>
                  <th className="text-right">Rendement</th>
                  <th className="text-right">Projection 3 ans</th>
                  <th className="text-right">Scénario opt.</th>
                  <th className="text-right">Scénario pess.</th>
                </tr>
              </thead>
              <tbody>
                {data.properties.map((p) => (
                  <tr key={p.propertyId}>
                    <td>
                      <Link to={`/properties/${p.propertyId}`} className="link link-hover font-medium">
                        {p.propertyName}
                      </Link>
                    </td>
                    <td className="text-right font-mono">{formatCurrency(p.currentRent)}</td>
                    <td className="text-right font-mono">{formatCurrency(p.netIncome)}</td>
                    <td className="text-right font-mono">
                      {p.grossYield !== null ? `${p.grossYield.toFixed(1)}%` : '—'}
                    </td>
                    <td className="text-right font-mono text-success">
                      {formatCurrency(p.projectedNetYear3)}
                    </td>
                    <td className="text-right font-mono text-success">
                      {formatCurrency(p.scenarioOptimistic)}
                    </td>
                    <td className="text-right font-mono text-error">
                      {formatCurrency(p.scenarioPessimistic)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
