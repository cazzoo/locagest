import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Gavel,
  Mail,
  RefreshCw,
  Send,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type EscalationStep = 'reminder' | 'formal_notice' | 'huissier_referral'

interface EscalationRecord {
  id: string
  paymentId: string
  leaseId: string
  currentStep: EscalationStep
  daysOverdue: number
  amountOwed: number
  lateFeeAccrued: number
  reminderSentAt: string | null
  formalNoticeSentAt: string | null
  huissierReferredAt: string | null
  resolvedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

interface EscalationWithDetails {
  escalation: EscalationRecord
  payment: {
    id: string
    periodYear: number
    periodMonth: number
    totalExpected: number
    amountPaid: number
    leaseRef: string | null
  }
  lease: { id: string; leaseRef: string | null }
  tenant: { id: string; firstName: string; lastName: string; email: string | null }
  property: { id: string; name: string; address: string | null }
}

interface EscalationStats {
  totalOwed: number
  totalFees: number
  byStep: Record<EscalationStep, number>
  count: number
}

const STEP_LABELS: Record<EscalationStep, string> = {
  reminder: 'Relance',
  formal_notice: 'Mise en demeure',
  huissier_referral: 'Référé huissier',
}

const STEP_ICONS: Record<EscalationStep, typeof Mail> = {
  reminder: Mail,
  formal_notice: Send,
  huissier_referral: Gavel,
}

const STEP_COLORS: Record<EscalationStep, string> = {
  reminder: 'border-l-warning',
  formal_notice: 'border-l-error',
  huissier_referral: 'border-l-error',
}

const STEP_BADGE: Record<EscalationStep, string> = {
  reminder: 'badge-warning',
  formal_notice: 'badge-error',
  huissier_referral: 'badge-error badge-outline',
}

const STEP_ORDER: EscalationStep[] = ['reminder', 'formal_notice', 'huissier_referral']

function nextStep(current: EscalationStep): EscalationStep | null {
  const idx = STEP_ORDER.indexOf(current)
  return idx < STEP_ORDER.length - 1 ? STEP_ORDER[idx + 1] : null
}

function periodLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1),
  )
}

export default function LatePaymentsPage(): React.ReactElement {
  const queryClient = useQueryClient()
  const [showResolved, setShowResolved] = useState(false)

  const { data: activeData, isLoading } = useQuery({
    queryKey: ['late-payments'],
    queryFn: () =>
      unwrap(
        api.get<{ escalations: EscalationWithDetails[]; stats: EscalationStats }>(
          '/api/v1/late-payments',
        ),
      ),
  })

  const { data: resolved } = useQuery({
    queryKey: ['late-payments-resolved'],
    queryFn: () => unwrap(api.get<EscalationWithDetails[]>('/api/v1/late-payments/resolved')),
    enabled: showResolved,
  })

  const refreshMutation = useMutation({
    mutationFn: () => unwrap(api.post('/api/v1/late-payments/refresh')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['late-payments'] })
      queryClient.invalidateQueries({ queryKey: ['late-payments-resolved'] })
    },
  })

  const advanceMutation = useMutation({
    mutationFn: ({ id, step }: { id: string; step: EscalationStep }) =>
      unwrap(api.post(`/api/v1/late-payments/${id}/advance`, { step })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['late-payments'] })
      queryClient.invalidateQueries({ queryKey: ['late-payments-resolved'] })
    },
  })

  const resolveMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post(`/api/v1/late-payments/${id}/resolve`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['late-payments'] })
      queryClient.invalidateQueries({ queryKey: ['late-payments-resolved'] })
    },
  })

  const escalations = activeData?.escalations ?? []
  const stats = activeData?.stats

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Impayés & Relances</h1>
          <p className="text-base-content/60 text-sm">
            Suivi des loyers impayés et procédure d'escalade
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
          >
            {refreshMutation.isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Actualiser
          </button>
        </div>
      </div>

      {stats && stats.count > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Impayés"
            value={formatCurrency(stats.totalOwed)}
            icon={AlertTriangle}
            color="text-error"
          />
          <StatCard
            label="Pénalités"
            value={formatCurrency(stats.totalFees)}
            icon={Clock}
            color="text-warning"
          />
          <StatCard
            label="Relances"
            value={String(stats.byStep.reminder)}
            icon={Mail}
            color="text-warning"
          />
          <StatCard
            label="Mises en demeure"
            value={String(stats.byStep.formal_notice + stats.byStep.huissier_referral)}
            icon={Gavel}
            color="text-error"
          />
        </div>
      )}

      <div className="flex items-center gap-4 border-b border-base-content/10 pb-2">
        <button
          type="button"
          className={`btn btn-sm ${!showResolved ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setShowResolved(false)}
        >
          En cours ({stats?.count ?? 0})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${showResolved ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setShowResolved(true)}
        >
          Résolus
        </button>
      </div>

      {isLoading && <span className="loading loading-spinner loading-lg" />}

      {!isLoading && !showResolved && (
        <div className="space-y-4">
          {escalations.length === 0 && (
            <div className="text-center py-12 text-base-content/50">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-success" />
              <p className="text-lg font-medium">Aucun impayé en cours</p>
              <p className="text-sm">Tous les loyers sont à jour</p>
            </div>
          )}
          {escalations.map((item) => (
            <EscalationCard
              key={item.escalation.id}
              item={item}
              onAdvance={(step) => advanceMutation.mutate({ id: item.escalation.id, step })}
              onResolve={() => resolveMutation.mutate(item.escalation.id)}
              isAdvancing={advanceMutation.isPending}
              isResolving={resolveMutation.isPending}
            />
          ))}
        </div>
      )}

      {!isLoading && showResolved && (
        <div className="space-y-4">
          {(resolved ?? []).length === 0 && (
            <div className="text-center py-12 text-base-content/50">
              <p className="text-lg font-medium">Aucun impayé résolu</p>
            </div>
          )}
          {(resolved ?? []).map((item) => (
            <ResolvedCard key={item.escalation.id} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: string
  icon: typeof AlertTriangle
  color: string
}) {
  return (
    <div className="card bg-base-200 p-4">
      <div className="flex items-center gap-3">
        <Icon className={`w-5 h-5 ${color}`} />
        <div>
          <p className="text-xs text-base-content/60">{label}</p>
          <p className="text-lg font-bold">{value}</p>
        </div>
      </div>
    </div>
  )
}

function EscalationCard({
  item,
  onAdvance,
  onResolve,
  isAdvancing,
  isResolving,
}: {
  item: EscalationWithDetails
  onAdvance: (step: EscalationStep) => void
  onResolve: () => void
  isAdvancing: boolean
  isResolving: boolean
}) {
  const esc = item.escalation
  const StepIcon = STEP_ICONS[esc.currentStep]
  const next = nextStep(esc.currentStep)

  return (
    <div className={`card bg-base-200 border-l-4 ${STEP_COLORS[esc.currentStep]}`}>
      <div className="card-body p-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <StepIcon className="w-5 h-5 mt-1 text-base-content/60" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{item.property.name}</span>
                <span className={`badge badge-sm ${STEP_BADGE[esc.currentStep]}`}>
                  {STEP_LABELS[esc.currentStep]}
                </span>
                <span className="badge badge-sm badge-ghost">{esc.daysOverdue}j de retard</span>
              </div>
              <p className="text-sm text-base-content/70 mt-1">
                {item.tenant.firstName} {item.tenant.lastName}
                {' — '}
                Loyer {periodLabel(item.payment.periodYear, item.payment.periodMonth)}
              </p>
              <div className="flex items-center gap-4 mt-2 text-sm">
                <span>
                  <span className="text-base-content/50">Dû :</span>{' '}
                  <span className="font-semibold text-error">{formatCurrency(esc.amountOwed)}</span>
                </span>
                {esc.lateFeeAccrued > 0 && (
                  <span>
                    <span className="text-base-content/50">Pénalités :</span>{' '}
                    <span className="font-semibold text-warning">
                      {formatCurrency(esc.lateFeeAccrued)}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 mt-3">
                {STEP_ORDER.map((step) => {
                  const isActive = step === esc.currentStep
                  const isDone =
                    (step === 'reminder' && esc.reminderSentAt) ||
                    (step === 'formal_notice' && esc.formalNoticeSentAt) ||
                    (step === 'huissier_referral' && esc.huissierReferredAt)

                  return (
                    <div key={step} className="flex items-center gap-1">
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                      ) : isActive ? (
                        <ArrowRight className="w-3.5 h-3.5 text-warning" />
                      ) : (
                        <div className="w-3.5 h-3.5 rounded-full bg-base-300" />
                      )}
                      <span
                        className={`text-xs ${isActive ? 'font-semibold' : 'text-base-content/40'}`}
                      >
                        {STEP_LABELS[step]}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {next && (
              <button
                type="button"
                className="btn btn-sm btn-error btn-outline"
                onClick={() => onAdvance(next)}
                disabled={isAdvancing}
              >
                {isAdvancing ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                Passer à « {STEP_LABELS[next]} »
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-success btn-outline"
              onClick={onResolve}
              disabled={isResolving}
            >
              <CheckCircle2 className="w-4 h-4" />
              Résolu
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ResolvedCard({ item }: { item: EscalationWithDetails }) {
  const esc = item.escalation
  return (
    <div className="card bg-base-200 border-l-4 border-l-success opacity-70">
      <div className="card-body p-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-success" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{item.property.name}</span>
              <span className="badge badge-sm badge-success">Résolu</span>
            </div>
            <p className="text-sm text-base-content/70">
              {item.tenant.firstName} {item.tenant.lastName}
              {' — '}
              Loyer {periodLabel(item.payment.periodYear, item.payment.periodMonth)}
              {' — '}
              Résolu le {formatDate(esc.resolvedAt)}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
