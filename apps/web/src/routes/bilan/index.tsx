import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  LayoutDashboard,
  PieChart,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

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

interface OwnerOption {
  id: string
  name: string
  type: string
}

const CHARGE_LABELS: Record<string, string> = {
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

type TabId = 'resultat' | 'bilan' | 'repartition' | 'details'

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> =
  [
    { id: 'resultat', label: 'Compte de résultat', icon: BarChart3 },
    { id: 'bilan', label: 'Bilan', icon: LayoutDashboard },
    { id: 'repartition', label: 'Répartition', icon: Users },
    { id: 'details', label: 'Par bien', icon: PieChart },
  ]

export function BilanPage(): React.ReactElement {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear - 1)
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('resultat')

  const availableYears = Array.from({ length: 5 }, (_, i) => currentYear - i)

  const ownersQuery = useQuery({
    queryKey: ['bilan-owners'],
    queryFn: () => unwrap(api.get<OwnerOption[]>('/api/v1/bilan/owners')),
  })

  const resolvedOwnerId = ownerId ?? ownersQuery.data?.[0]?.id ?? null

  const bilanQuery = useQuery({
    queryKey: ['bilan', year, resolvedOwnerId],
    queryFn: () =>
      unwrap(api.get<BilanData>(`/api/v1/bilan?year=${year}&ownerId=${resolvedOwnerId}`)),
    enabled: resolvedOwnerId !== null,
  })

  const handleDownloadPdf = async () => {
    if (!resolvedOwnerId) return
    // biome-ignore lint/complexity/useLiteralKeys: tsc noPropertyAccessFromIndexSignature requires bracket access
    const baseUrl = import.meta.env['VITE_API_URL'] ?? ''
    const resp = await fetch(
      `${baseUrl}/api/v1/bilan/pdf?year=${year}&ownerId=${resolvedOwnerId}`,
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

  const data = bilanQuery.data

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Bilan comptable</h1>
          <p className="text-sm text-base-content/60">
            Compte de résultat, bilan simplifié et répartition par propriétaire
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="select select-bordered select-sm"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                Exercice {y}
              </option>
            ))}
          </select>
          <select
            className="select select-bordered select-sm"
            value={resolvedOwnerId ?? ''}
            onChange={(e) => setOwnerId(e.target.value)}
          >
            {ownersQuery.data?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleDownloadPdf}
            disabled={!data}
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
        </div>
      </header>

      {bilanQuery.isLoading && (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}

      {bilanQuery.isError && (
        <div className="alert alert-error">
          <span>Erreur lors du chargement du bilan comptable</span>
        </div>
      )}

      {data && (
        <>
          <ResultSummaryCards data={data} />

          <div role="tablist" className="tabs tabs-bordered">
            {TABS.map((tab) => {
              const disabled = tab.id === 'repartition' && data.memberDistribution.length === 0
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  className={`tab ${activeTab === tab.id ? 'tab-active' : ''} ${disabled ? 'tab-disabled' : ''}`}
                  onClick={() => {
                    if (!disabled) setActiveTab(tab.id)
                  }}
                >
                  <tab.icon className="w-4 h-4 mr-1 inline" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          {activeTab === 'resultat' && <CompteDeResultatTab data={data.compteDeResultat} />}
          {activeTab === 'bilan' && <BilanTab data={data.bilan} />}
          {activeTab === 'repartition' && (
            <RepartitionTab distribution={data.memberDistribution} ownerName={data.owner.name} />
          )}
          {activeTab === 'details' && <DetailsTab properties={data.propertyDetails} />}
        </>
      )}
    </div>
  )
}

function ResultSummaryCards({ data }: { data: BilanData }): React.ReactElement {
  const isPositive = data.compteDeResultat.resultatNet >= 0
  const cards = [
    {
      label: 'Total produits',
      value: formatCurrency(data.compteDeResultat.totalProduits),
      color: 'text-primary',
    },
    {
      label: 'Total charges',
      value: formatCurrency(data.compteDeResultat.totalCharges),
      color: 'text-warning',
    },
    {
      label: 'Résultat net',
      value: `${isPositive ? '+' : ''}${formatCurrency(data.compteDeResultat.resultatNet)}`,
      color: isPositive ? 'text-success' : 'text-error',
    },
    { label: 'Biens', value: String(data.propertyDetails.length), color: 'text-secondary' },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => (
        <div key={c.label} className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">{c.label}</p>
            <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function CompteDeResultatTab({ data }: { data: CompteDeResultat }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <h3 className="font-semibold text-success flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Produits
          </h3>
          <table className="table table-sm mt-2">
            <tbody>
              {data.produits.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  <td className="text-right font-medium">{formatCurrency(p.montant)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-base-300">
                <td className="font-bold">Total</td>
                <td className="text-right font-bold text-success">
                  {formatCurrency(data.totalProduits)}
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
              {data.chargesList.map((c) => (
                <tr key={c.label}>
                  <td>{c.label}</td>
                  <td className="text-right font-medium">{formatCurrency(c.montant)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-base-300">
                <td className="font-bold">Total</td>
                <td className="text-right font-bold text-warning">
                  {formatCurrency(data.totalCharges)}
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
              className={`text-2xl font-bold ${data.resultatNet >= 0 ? 'text-success' : 'text-error'}`}
            >
              {data.resultatNet >= 0 ? '+' : ''}
              {formatCurrency(data.resultatNet)}
            </p>
          </div>
          <FileText className="w-8 h-8 text-base-content/20" />
        </div>
      </div>
    </div>
  )
}

function BilanTab({ data }: { data: SimplifiedBilan }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <h3 className="font-semibold text-primary">Actif</h3>
          <table className="table table-sm mt-2">
            <tbody>
              {data.actif.map((a) => (
                <tr key={a.label}>
                  <td>{a.label}</td>
                  <td className="text-right font-medium">{formatCurrency(a.montant)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-base-300">
                <td className="font-bold">Total actif</td>
                <td className="text-right font-bold text-primary">
                  {formatCurrency(data.totalActif)}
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
              {data.passif.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  <td className="text-right font-medium">{formatCurrency(p.montant)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-base-300">
                <td className="font-bold">Total passif</td>
                <td className="text-right font-bold text-secondary">
                  {formatCurrency(data.totalPassif)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function RepartitionTab({
  distribution,
  ownerName,
}: {
  distribution: MemberDistribution[]
  ownerName: string
}): React.ReactElement {
  return (
    <div className="mt-4 space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Users className="w-4 h-4" />
            Répartition du résultat — {ownerName}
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
                {distribution.map((m) => (
                  <tr key={m.memberName}>
                    <td className="font-medium">{m.memberName}</td>
                    <td className="text-right">{m.ownershipPct}%</td>
                    <td className="text-right font-semibold">{formatCurrency(m.shareResult)}</td>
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

function DetailsTab({ properties }: { properties: PropertyDetail[] }): React.ReactElement {
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <div className="mt-4 space-y-3">
      {properties.map((prop) => {
        const isOpen = expanded === prop.propertyName
        return (
          <div key={prop.propertyName} className="card bg-base-100 border border-base-300">
            <div className="card-body p-4">
              <button
                type="button"
                className="flex items-center justify-between cursor-pointer w-full text-left bg-transparent border-0 p-0"
                onClick={() => setExpanded(isOpen ? null : prop.propertyName)}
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
                      <p className="text-xs text-base-content/60 mb-1">Détail des charges</p>
                      <table className="table table-sm">
                        <tbody>
                          {prop.chargeBreakdown.map((cb) => (
                            <tr key={cb.category}>
                              <td>{CHARGE_LABELS[cb.category] ?? cb.category}</td>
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
  )
}
