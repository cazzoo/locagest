import type { CHARGE_CATEGORIES } from '@locagest/shared'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type RegularisableLease = {
  leaseId: string
  leaseRef: string | null
  propertyName: string
  tenantName: string
  chargesProvision: number
  hasCharges: boolean
}

type RegularisationLine = {
  category: (typeof CHARGE_CATEGORIES)[number]
  description: string
  amount: number
  date: string
}

type RegularisationDetail = {
  leaseId: string
  leaseRef: string | null
  property: { id: string; name: string; address: string }
  tenant: { id: string; name: string }
  year: number
  provisionTotal: number
  actualCharges: RegularisationLine[]
  actualTotal: number
  difference: number
  tenantOwes: number
  landlordOwes: number
}

const CATEGORY_LABELS: Record<string, string> = {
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

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - 1 - i)

export function RegularisationPage(): React.ReactElement {
  const [selectedYear, setSelectedYear] = useState(currentYear - 1)
  const [selectedLeaseId, setSelectedLeaseId] = useState<string | null>(null)

  const leasesQuery = useQuery({
    queryKey: ['regularisation', 'leases', selectedYear],
    queryFn: () =>
      unwrap(api.get<RegularisableLease[]>(`/api/v1/regularisation/leases?year=${selectedYear}`)),
  })

  const detailQuery = useQuery({
    queryKey: ['regularisation', 'detail', selectedLeaseId, selectedYear],
    queryFn: () =>
      unwrap(
        api.get<RegularisationDetail>(
          `/api/v1/regularisation/${selectedLeaseId}?year=${selectedYear}`,
        ),
      ),
    enabled: selectedLeaseId !== null,
  })

  const downloadPdf = (leaseId: string) => {
    window.open(`/api/v1/regularisation/${leaseId}/pdf?year=${selectedYear}`, '_blank')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Régularisation des charges</h1>
        <select
          className="select select-bordered select-sm"
          value={selectedYear}
          onChange={(e) => {
            setSelectedYear(Number(e.target.value))
            setSelectedLeaseId(null)
          }}
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Lease list ─── */}
        <div className="lg:col-span-1">
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body">
              <h2 className="card-title text-base">Baux éligibles</h2>

              {leasesQuery.isLoading && (
                <div className="flex justify-center py-8">
                  <span className="loading loading-spinner" />
                </div>
              )}

              {leasesQuery.data?.length === 0 && (
                <p className="text-base-content/60 text-sm py-4">
                  Aucun bail avec provision de charges pour {selectedYear}.
                </p>
              )}

              <ul className="menu menu-md">
                {leasesQuery.data?.map((lease) => (
                  <li key={lease.leaseId}>
                    <button
                      type="button"
                      className={`${selectedLeaseId === lease.leaseId ? 'active' : ''}`}
                      onClick={() => setSelectedLeaseId(lease.leaseId)}
                    >
                      <div className="flex flex-col items-start gap-0.5">
                        <span className="font-medium text-sm">
                          {lease.leaseRef ?? lease.leaseId.slice(0, 8)}
                        </span>
                        <span className="text-xs text-base-content/60">
                          {lease.propertyName} — {lease.tenantName}
                        </span>
                        <span className="text-xs text-base-content/50">
                          Provision : {formatCurrency(lease.chargesProvision)}/mois
                        </span>
                      </div>
                      {!lease.hasCharges && (
                        <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
                      )}
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* ─── Detail ─── */}
        <div className="lg:col-span-2">
          {!selectedLeaseId && (
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body items-center py-16 text-center">
                <FileText className="w-12 h-12 text-base-content/30" />
                <p className="text-base-content/60 mt-2">
                  Sélectionnez un bail pour voir la régularisation
                </p>
              </div>
            </div>
          )}

          {detailQuery.isLoading && selectedLeaseId && (
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body flex justify-center py-16">
                <span className="loading loading-spinner mx-auto" />
              </div>
            </div>
          )}

          {detailQuery.data && (
            <RegularisationDetailCard
              detail={detailQuery.data}
              onDownload={() => downloadPdf(detailQuery.data.leaseId)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function RegularisationDetailCard({
  detail,
  onDownload,
}: {
  detail: RegularisationDetail
  onDownload: () => void
}): React.ReactElement {
  const isBalanced = detail.difference === 0
  const tenantOwes = detail.tenantOwes > 0
  const landlordOwes = detail.landlordOwes > 0

  return (
    <div className="space-y-4">
      {/* ─── Summary stats ─── */}
      <div className="stats shadow w-full">
        <div className="stat">
          <div className="stat-title">Provisions perçues</div>
          <div className="stat-value text-lg">{formatCurrency(detail.provisionTotal)}</div>
          <div className="stat-desc">{detail.property.name}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Charges réelles</div>
          <div className="stat-value text-lg">{formatCurrency(detail.actualTotal)}</div>
          <div className="stat-desc">{detail.actualCharges.length} ligne(s)</div>
        </div>
        <div className="stat">
          <div className="stat-title">Différence</div>
          <div
            className={`stat-value text-lg ${tenantOwes ? 'text-error' : landlordOwes ? 'text-success' : ''}`}
          >
            {tenantOwes && <TrendingUp className="w-5 h-5 inline mr-1" />}
            {landlordOwes && <TrendingDown className="w-5 h-5 inline mr-1" />}
            {isBalanced && <CheckCircle2 className="w-5 h-5 inline mr-1" />}
            {formatCurrency(Math.abs(detail.difference))}
          </div>
          <div className="stat-desc">
            {tenantOwes && 'Le locataire doit'}
            {landlordOwes && 'Le bailleur doit'}
            {isBalanced && 'Soldé'}
          </div>
        </div>
      </div>

      {/* ─── Result card ─── */}
      {(tenantOwes || landlordOwes) && (
        <div className={`alert ${tenantOwes ? 'alert-warning' : 'alert-success'}`}>
          {tenantOwes ? (
            <>
              <AlertTriangle className="w-5 h-5" />
              <span>
                Le locataire <strong>{detail.tenant.name}</strong> doit{' '}
                <strong>{formatCurrency(detail.tenantOwes)}</strong> au bailleur.
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              <span>
                Le bailleur doit <strong>{formatCurrency(detail.landlordOwes)}</strong> au locataire{' '}
                <strong>{detail.tenant.name}</strong>.
              </span>
            </>
          )}
        </div>
      )}

      {/* ─── Charge detail table ─── */}
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <div className="flex items-center justify-between">
            <h2 className="card-title text-base">Détail des charges — {detail.year}</h2>
            <button type="button" className="btn btn-sm btn-outline gap-2" onClick={onDownload}>
              <Download className="w-4 h-4" />
              PDF
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th className="text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {detail.actualCharges.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-base-content/50 py-8">
                      Aucune charge enregistrée pour {detail.year}
                    </td>
                  </tr>
                )}
                {detail.actualCharges.map((charge) => (
                  <tr key={`${charge.category}-${charge.amount}-${charge.date}`}>
                    <td>
                      <span className="badge badge-ghost badge-sm">
                        {CATEGORY_LABELS[charge.category] ?? charge.category}
                      </span>
                    </td>
                    <td>{charge.description}</td>
                    <td className="text-base-content/60 text-sm">
                      {new Date(charge.date).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="text-right font-mono">{formatCurrency(charge.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td colSpan={3}>Total charges réelles</td>
                  <td className="text-right font-mono">{formatCurrency(detail.actualTotal)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="text-base-content/60">
                    Total provisions
                  </td>
                  <td className="text-right font-mono text-base-content/60">
                    {formatCurrency(detail.provisionTotal)}
                  </td>
                </tr>
                <tr
                  className={`font-bold ${tenantOwes ? 'text-error' : landlordOwes ? 'text-success' : ''}`}
                >
                  <td colSpan={3}>Solde</td>
                  <td className="text-right font-mono">
                    {detail.difference > 0 ? '+' : ''}
                    {formatCurrency(detail.difference)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
