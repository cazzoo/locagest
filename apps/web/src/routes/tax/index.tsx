import type { TaxRegime } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Ban,
  BellOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Lightbulb,
  RotateCcw,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface ChargeBreakdown {
  category: string
  amount: number
}

interface PropertyTax {
  propertyId: string
  propertyName: string
  address: string
  grossRent: number
  deductibleCharges: number
  netTaxable: number
  chargeBreakdown: ChargeBreakdown[]
}

interface SciMemberTax {
  memberName: string
  ownershipPct: number
  shareIncome: number
  shareCharges: number
  shareNetTaxable: number
}

interface OwnerTaxSummary {
  ownerId: string
  ownerName: string
  ownerType: string
  regime: TaxRegime
  regimeLabel: string
  grossRentalIncome: number
  deductibleCharges: number
  netTaxableIncome: number
  microFoncierAbattement: number
  microFoncierNetTaxable: number
  optimalRegime: TaxRegime
  optimalRegimeLabel: string
  optimalNetTaxable: number
  savingsVsCurrent: number
  properties: PropertyTax[]
  sciMembers?: SciMemberTax[]
}

interface TaxOptimization {
  year: number
  owners: OwnerTaxSummary[]
  totals: {
    grossRentalIncome: number
    totalDeductibleCharges: number
    totalNetTaxable: number
    totalMicroFoncierNet: number
    totalOptimizedNet: number
    totalSavings: number
  }
  suggestions: Array<{
    type: 'regime_change' | 'missing_deduction' | 'charge_category' | 'sci_optimization'
    priority: 'high' | 'medium' | 'low'
    message: string
    details: string
    potentialSaving: number
  }>
}

interface TaxProposal {
  id: string
  year: number
  ownerId: string | null
  type:
    | 'regime_change'
    | 'missing_deduction'
    | 'charge_category'
    | 'sci_optimization'
    | 'ai_insight'
  priority: 'high' | 'medium' | 'low'
  title: string
  description: string
  potentialSaving: number
  status: 'active' | 'snoozed' | 'ignored' | 'approved'
  snoozedUntilYear: number | null
  actionType: string | null
  actionPayload: string | null
  dismissedAt: string | null
  dismissedBy: string | null
  createdAt: string
  updatedAt: string
}

type ProposalTab = 'active' | 'snoozed' | 'ignored'

const PROPOSAL_TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  regime_change: TrendingDown,
  missing_deduction: Lightbulb,
  charge_category: Lightbulb,
  sci_optimization: Clock,
  ai_insight: Sparkles,
}

const PRIORITY_CONFIG: Record<string, { badge: string; label: string; border: string }> = {
  high: { badge: 'badge-error', label: 'Prioritaire', border: 'border-l-error' },
  medium: { badge: 'badge-warning', label: 'Suggestion', border: 'border-l-warning' },
  low: { badge: 'badge-ghost', label: 'Info', border: 'border-l-info' },
}

export function TaxAssistantPage(): React.ReactElement {
  const [year, setYear] = useState(new Date().getFullYear() - 1)
  const [proposalTab, setProposalTab] = useState<ProposalTab>('active')
  const [expandedOwner, setExpandedOwner] = useState<string | null>(null)

  const availableYears = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)

  const optimizationQuery = useQuery({
    queryKey: ['tax-optimization', year],
    queryFn: () => unwrap(api.get<TaxOptimization>(`/api/v1/tax/optimization?year=${year}`)),
  })

  const proposalsQuery = useQuery({
    queryKey: ['tax-proposals', year, proposalTab],
    queryFn: () =>
      unwrap(api.get<TaxProposal[]>(`/api/v1/tax/proposals?year=${year}&status=${proposalTab}`)),
  })

  const data = optimizationQuery.data

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Assistant fiscal</h1>
          <p className="text-sm text-base-content/60">
            Optimisation fiscale et régime d'imposition de vos revenus fonciers
          </p>
        </div>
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
      </header>

      {optimizationQuery.isLoading && (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}

      {optimizationQuery.isError && (
        <div className="alert alert-error">
          <span>Erreur lors du chargement des données fiscales</span>
        </div>
      )}

      {data && (
        <>
          <TaxSummaryCards totals={data.totals} />

          <ProposalsSection
            proposals={proposalsQuery.data ?? []}
            tab={proposalTab}
            onTabChange={setProposalTab}
            isLoading={proposalsQuery.isLoading}
          />

          <div>
            <h2 className="font-semibold text-lg mb-3">Détail par propriétaire</h2>
            <div className="space-y-3">
              {data.owners.map((owner) => (
                <OwnerTaxCard
                  key={owner.ownerId}
                  owner={owner}
                  expanded={expandedOwner === owner.ownerId}
                  onToggle={() =>
                    setExpandedOwner(expandedOwner === owner.ownerId ? null : owner.ownerId)
                  }
                />
              ))}
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Link to="/reports" className="btn btn-outline btn-sm">
              Voir les rapports détaillés
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

function TaxSummaryCards({ totals }: { totals: TaxOptimization['totals'] }): React.ReactElement {
  const cards = [
    {
      label: 'Revenus fonciers bruts',
      value: formatCurrency(totals.grossRentalIncome),
      color: 'text-primary',
    },
    {
      label: 'Charges déductibles',
      value: formatCurrency(totals.totalDeductibleCharges),
      color: 'text-warning',
    },
    {
      label: 'Revenu net imposable',
      value: formatCurrency(totals.totalNetTaxable),
      color: 'text-secondary',
    },
    {
      label: 'Économie potentielle',
      value: formatCurrency(totals.totalSavings),
      color: 'text-success',
    },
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

function ProposalsSection({
  proposals,
  tab,
  onTabChange,
  isLoading,
}: {
  proposals: TaxProposal[]
  tab: ProposalTab
  onTabChange: (t: ProposalTab) => void
  isLoading: boolean
}): React.ReactElement {
  return (
    <div>
      <h2 className="font-semibold text-lg mb-3 flex items-center gap-2">
        <Lightbulb className="w-5 h-5 text-warning" />
        Recommandations
      </h2>

      <div role="tablist" className="tabs tabs-sm tabs-boxed mb-3">
        <button
          type="button"
          role="tab"
          className={`tab ${tab === 'active' ? 'tab-active' : ''}`}
          onClick={() => onTabChange('active')}
        >
          <Eye className="w-3.5 h-3.5 inline mr-1" />
          Actives
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${tab === 'snoozed' ? 'tab-active' : ''}`}
          onClick={() => onTabChange('snoozed')}
        >
          <BellOff className="w-3.5 h-3.5 inline mr-1" />
          Reportées
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${tab === 'ignored' ? 'tab-active' : ''}`}
          onClick={() => onTabChange('ignored')}
        >
          <Ban className="w-3.5 h-3.5 inline mr-1" />
          Ignorées
        </button>
      </div>

      {isLoading && (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner loading-sm" />
        </div>
      )}

      {!isLoading && proposals.length === 0 && (
        <div className="text-center py-8 text-base-content/60">
          {tab === 'active' && 'Aucune recommandation active'}
          {tab === 'snoozed' && 'Aucune recommandation reportée'}
          {tab === 'ignored' && 'Aucune recommandation ignorée'}
        </div>
      )}

      {!isLoading && proposals.length > 0 && (
        <div className="space-y-2">
          {proposals.map((p) => (
            <ProposalCard key={p.id} proposal={p} tab={tab} />
          ))}
        </div>
      )}
    </div>
  )
}

function ProposalCard({
  proposal,
  tab,
}: {
  proposal: TaxProposal
  tab: ProposalTab
}): React.ReactElement {
  const queryClient = useQueryClient()
  const Icon = PROPOSAL_TYPE_ICON[proposal.type] ?? Lightbulb
  const priority = PRIORITY_CONFIG[proposal.priority] ?? PRIORITY_CONFIG.medium
  const [snoozeYear, setSnoozeYear] = useState(proposal.year + 1)

  const snoozeMutation = useMutation({
    mutationFn: () =>
      unwrap(api.post(`/api/v1/tax/proposals/${proposal.id}/snooze`, { untilYear: snoozeYear })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tax-proposals'] }),
  })

  const ignoreMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/api/v1/tax/proposals/${proposal.id}/ignore`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tax-proposals'] }),
  })

  const restoreMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/api/v1/tax/proposals/${proposal.id}/restore`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tax-proposals'] }),
  })

  return (
    <div className={`card bg-base-100 border border-base-300 border-l-4 ${priority.border}`}>
      <div className="card-body p-4">
        <div className="flex items-start gap-3">
          <Icon className="w-5 h-5 shrink-0 mt-0.5 text-base-content/60" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{proposal.title}</span>
              <span className={`badge badge-xs ${priority.badge}`}>{priority.label}</span>
              {proposal.snoozedUntilYear && (
                <span className="badge badge-xs badge-ghost">
                  Reportée à {proposal.snoozedUntilYear}
                </span>
              )}
            </div>
            <p className="text-xs text-base-content/70 mt-1">{proposal.description}</p>
            {proposal.potentialSaving > 0 && (
              <p className="text-xs text-success mt-1 font-medium">
                Économie potentielle : {formatCurrency(proposal.potentialSaving)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-base-200">
          {tab === 'active' && (
            <>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => ignoreMutation.mutate()}
                disabled={ignoreMutation.isPending}
              >
                <Ban className="w-3 h-3" />
                Ignorer
              </button>
              <div className="flex items-center gap-1">
                <select
                  className="select select-xs select-bordered w-24"
                  value={snoozeYear}
                  onChange={(e) => setSnoozeYear(Number(e.target.value))}
                >
                  {Array.from({ length: 5 }, (_, i) => proposal.year + i + 1).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={() => snoozeMutation.mutate()}
                  disabled={snoozeMutation.isPending}
                >
                  <BellOff className="w-3 h-3" />
                  Reporter
                </button>
              </div>
            </>
          )}
          {(tab === 'snoozed' || tab === 'ignored') && (
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              onClick={() => restoreMutation.mutate()}
              disabled={restoreMutation.isPending}
            >
              <RotateCcw className="w-3 h-3" />
              Restaurer
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function OwnerTaxCard({
  owner,
  expanded,
  onToggle,
}: {
  owner: OwnerTaxSummary
  expanded: boolean
  onToggle: () => void
}): React.ReactElement {
  const hasOptimization = owner.savingsVsCurrent > 0

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <button
          type="button"
          className="flex items-center justify-between cursor-pointer w-full text-left bg-transparent border-0 p-0"
          onClick={onToggle}
        >
          <div className="flex items-center gap-3">
            <div>
              <h3 className="font-semibold">{owner.ownerName}</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="badge badge-sm badge-outline">{owner.regimeLabel}</span>
                {owner.properties.length > 0 && (
                  <span className="text-xs text-base-content/60">
                    {owner.properties.length} bien{owner.properties.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-base-content/60">Net imposable</p>
              <p className="font-bold">{formatCurrency(owner.netTaxableIncome)}</p>
            </div>
            {hasOptimization && (
              <div className="text-right">
                <p className="text-xs text-success">Optimisé</p>
                <p className="font-bold text-success">{formatCurrency(owner.optimalNetTaxable)}</p>
              </div>
            )}
            {expanded ? (
              <ChevronUp className="w-5 h-5 text-base-content/40" />
            ) : (
              <ChevronDown className="w-5 h-5 text-base-content/40" />
            )}
          </div>
        </button>

        {expanded && (
          <div className="mt-4 space-y-4 border-t border-base-200 pt-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-xs text-base-content/60">Revenus bruts</p>
                <p className="font-semibold">{formatCurrency(owner.grossRentalIncome)}</p>
              </div>
              <div>
                <p className="text-xs text-base-content/60">Charges déductibles</p>
                <p className="font-semibold">{formatCurrency(owner.deductibleCharges)}</p>
              </div>
              <div>
                <p className="text-xs text-base-content/60">Net imposable ({owner.regimeLabel})</p>
                <p className="font-semibold">{formatCurrency(owner.netTaxableIncome)}</p>
              </div>
              {owner.regime === 'micro_foncier' && (
                <div>
                  <p className="text-xs text-base-content/60">Si réel</p>
                  <p className="font-semibold">
                    {formatCurrency(owner.grossRentalIncome - owner.deductibleCharges)}
                  </p>
                </div>
              )}
              {owner.regime === 'reel' && owner.grossRentalIncome < 1500_00 && (
                <div>
                  <p className="text-xs text-base-content/60">Si micro-foncier</p>
                  <p className="font-semibold">{formatCurrency(owner.microFoncierNetTaxable)}</p>
                </div>
              )}
            </div>

            {hasOptimization && (
              <div className="bg-success/10 border border-success/20 rounded-lg p-3 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                <div>
                  <p className="text-sm font-medium text-success">
                    Régime optimal : {owner.optimalRegimeLabel}
                  </p>
                  <p className="text-xs text-base-content/70">
                    Économie : {formatCurrency(owner.savingsVsCurrent)} de revenu net imposable
                  </p>
                </div>
              </div>
            )}

            {owner.properties.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Détail par bien</h4>
                <div className="overflow-x-auto">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Bien</th>
                        <th className="text-right">Loyer brut</th>
                        <th className="text-right">Charges déduct.</th>
                        <th className="text-right">Net imposable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {owner.properties.map((prop) => (
                        <tr key={prop.propertyId}>
                          <td>
                            <div>
                              <span className="font-medium">{prop.propertyName}</span>
                              <br />
                              <span className="text-xs text-base-content/60">{prop.address}</span>
                            </div>
                          </td>
                          <td className="text-right">{formatCurrency(prop.grossRent)}</td>
                          <td className="text-right">{formatCurrency(prop.deductibleCharges)}</td>
                          <td className="text-right font-semibold">
                            {formatCurrency(prop.netTaxable)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {owner.sciMembers && owner.sciMembers.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Répartition SCI</h4>
                <div className="overflow-x-auto">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Membre</th>
                        <th className="text-right">Parts</th>
                        <th className="text-right">Revenus</th>
                        <th className="text-right">Charges</th>
                        <th className="text-right">Net imposable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {owner.sciMembers.map((m) => (
                        <tr key={m.memberName}>
                          <td>{m.memberName}</td>
                          <td className="text-right">{m.ownershipPct}%</td>
                          <td className="text-right">{formatCurrency(m.shareIncome)}</td>
                          <td className="text-right">{formatCurrency(m.shareCharges)}</td>
                          <td className="text-right font-semibold">
                            {formatCurrency(m.shareNetTaxable)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
