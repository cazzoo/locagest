import { zodResolver } from '@hookform/resolvers/zod'
import {
  type Lease,
  type Property,
  type RentPayment,
  rentPaymentUpdateSchema,
  type Tenant,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileUp,
  Gavel,
  Mail,
  Receipt,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

const PAYMENT_STATUSES = ['pending', 'partial', 'paid', 'late', 'cancelled'] as const
const PAYMENT_STATUS_LABELS: Record<(typeof PAYMENT_STATUSES)[number], string> = {
  pending: 'En attente',
  partial: 'Partiel',
  paid: 'Payé',
  late: 'En retard',
  cancelled: 'Annulé',
}
const PAYMENT_STATUS_BADGE: Record<(typeof PAYMENT_STATUSES)[number], string> = {
  pending: 'badge-ghost',
  partial: 'badge-warning',
  paid: 'badge-success',
  late: 'badge-error',
  cancelled: 'badge-info',
}

const PAYMENT_METHODS = ['virement', 'cheque', 'cb', 'cash', 'prelevement'] as const
const PAYMENT_METHOD_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = {
  virement: 'Virement',
  cheque: 'Chèque',
  cb: 'Carte bancaire',
  cash: 'Espèces',
  prelevement: 'Prélèvement',
}

const MONTHS = [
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
] as const

type RentSummary = {
  totalExpected: number
  totalPaid: number
  totalLateFees: number
  pendingCount: number
  paidCount: number
  lateCount: number
}

interface RentFilters {
  leaseId: string
  periodYear: string
  periodMonth: string
  status: string
}

function buildQueryString(filters: RentFilters): string {
  const params = new URLSearchParams()
  if (filters.leaseId) params.set('leaseId', filters.leaseId)
  if (filters.periodYear) params.set('periodYear', filters.periodYear)
  if (filters.periodMonth) params.set('periodMonth', filters.periodMonth)
  if (filters.status) params.set('status', filters.status)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

function toDateInputValue(value: Date | string | null | undefined): string {
  if (value == null) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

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

type RentTab = 'payments' | 'late'

export function RentDashboardPage(): React.ReactElement {
  const now = new Date()
  const [activeTab, setActiveTab] = useState<RentTab>('payments')
  const [filters, setFilters] = useState<RentFilters>({
    leaseId: '',
    periodYear: String(now.getFullYear()),
    periodMonth: '',
    status: '',
  })
  const [selectedPayment, setSelectedPayment] = useState<RentPayment | null>(null)
  const recordModalRef = useRef<HTMLDialogElement>(null)
  const generateModalRef = useRef<HTMLDialogElement>(null)

  const summaryQuery = useQuery({
    queryKey: ['rent', 'summary'],
    queryFn: () => unwrap(api.get<RentSummary>('/api/v1/rent/summary')),
  })

  const leasesQuery = useQuery({
    queryKey: ['leases'],
    queryFn: () => unwrap(api.get<Lease[]>('/api/v1/leases')),
  })

  const propertiesQuery = useQuery({
    queryKey: ['properties'],
    queryFn: () => unwrap(api.get<Property[]>('/api/v1/properties')),
  })

  const tenantsQuery = useQuery({
    queryKey: ['tenants'],
    queryFn: () => unwrap(api.get<Tenant[]>('/api/v1/tenants')),
  })

  const paymentsQuery = useQuery({
    queryKey: ['rent', filters],
    queryFn: () => unwrap(api.get<RentPayment[]>(`/api/v1/rent${buildQueryString(filters)}`)),
  })

  const leaseMap = useMemo(
    () => new Map((leasesQuery.data ?? []).map((l) => [l.id, l])),
    [leasesQuery.data],
  )
  const propertyMap = useMemo(
    () => new Map((propertiesQuery.data ?? []).map((p) => [p.id, p])),
    [propertiesQuery.data],
  )
  const tenantMap = useMemo(
    () => new Map((tenantsQuery.data ?? []).map((t) => [t.id, t])),
    [tenantsQuery.data],
  )

  const openRecordModal = (payment: RentPayment): void => {
    setSelectedPayment(payment)
    recordModalRef.current?.showModal()
  }

  const closeRecordModal = (): void => {
    setSelectedPayment(null)
    recordModalRef.current?.close()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Loyers</h1>
          <p className="text-sm text-base-content/60">
            Suivez les paiements de loyers et générez les échéances mensuelles
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => generateModalRef.current?.showModal()}
        >
          <Sparkles className="w-4 h-4" />
          Générer les loyers mensuels
        </button>
      </header>

      <FinancialStatsCards query={summaryQuery} />

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'payments' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          Paiements
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'late' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('late')}
        >
          <AlertTriangle className="w-4 h-4 inline mr-1" />
          Contentieux
        </button>
      </div>

      {activeTab === 'payments' && (
        <>
          <RentFiltersBar
            filters={filters}
            onChange={setFilters}
            leases={leasesQuery.data ?? []}
            propertyMap={propertyMap}
            tenantMap={tenantMap}
          />

          <RentPaymentsTable
            query={paymentsQuery}
            leaseMap={leaseMap}
            propertyMap={propertyMap}
            tenantMap={tenantMap}
            onRecord={openRecordModal}
          />
        </>
      )}

      {activeTab === 'late' && <LatePaymentsTab />}

      <GenerateMonthlyModal modalRef={generateModalRef} />

      <RecordPaymentModal
        key={selectedPayment?.id ?? 'none'}
        modalRef={recordModalRef}
        payment={selectedPayment}
        onClose={closeRecordModal}
      />
    </div>
  )
}

function FinancialStatsCards({
  query,
}: {
  query: ReturnType<typeof useQuery<RentSummary>>
}): React.ReactElement {
  if (query.isLoading) {
    return (
      <div className="flex justify-center py-8">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="alert alert-error">
        <span>
          Erreur lors du chargement des statistiques :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const summary = query.data ?? {
    totalExpected: 0,
    totalPaid: 0,
    totalLateFees: 0,
    pendingCount: 0,
    paidCount: 0,
    lateCount: 0,
  }

  return (
    <div className="stats stats-vertical lg:stats-horizontal shadow w-full bg-base-100">
      <div className="stat">
        <div className="stat-figure text-primary">
          <Receipt className="w-8 h-8" />
        </div>
        <div className="stat-title">Total attendu</div>
        <div className="stat-value text-primary">{formatCurrency(summary.totalExpected)}</div>
        <div className="stat-desc">Sur l'ensemble des paiements</div>
      </div>

      <div className="stat">
        <div className="stat-figure text-success">
          <CreditCard className="w-8 h-8" />
        </div>
        <div className="stat-title">Total encaissé</div>
        <div className="stat-value text-success">{formatCurrency(summary.totalPaid)}</div>
        <div className="stat-desc">{summary.paidCount} paiement(s) reçu(s)</div>
      </div>

      <div className="stat">
        <div className="stat-title">En attente</div>
        <div className="stat-value text-warning">{summary.pendingCount}</div>
        <div className="stat-desc">Paiement(s) à venir</div>
      </div>

      <div className="stat">
        <div className="stat-title">En retard</div>
        <div className="stat-value text-error">{summary.lateCount}</div>
        <div className="stat-desc">Pénalités : {formatCurrency(summary.totalLateFees)}</div>
      </div>
    </div>
  )
}

function RentFiltersBar({
  filters,
  onChange,
  leases,
  propertyMap,
  tenantMap,
}: {
  filters: RentFilters
  onChange: (filters: RentFilters) => void
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
}): React.ReactElement {
  const hasFilters = Boolean(
    filters.leaseId || filters.periodYear || filters.periodMonth || filters.status,
  )

  const currentYear = new Date().getFullYear()
  const years = useMemo(() => [currentYear - 1, currentYear, currentYear + 1], [currentYear])

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <div className="form-control">
            <label className="label" htmlFor="rent-filter-lease">
              <span className="label-text">Bail</span>
            </label>
            <select
              id="rent-filter-lease"
              className="select select-bordered w-full"
              value={filters.leaseId}
              onChange={(e) => onChange({ ...filters, leaseId: e.target.value })}
            >
              <option value="">Tous</option>
              {leases.map((lease) => {
                const property = propertyMap.get(lease.propertyId)
                const tenant = tenantMap.get(lease.tenantId)
                const label = `${property?.name ?? 'Propriété ?'} — ${
                  tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Locataire ?'
                }`
                return (
                  <option key={lease.id} value={lease.id}>
                    {label}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="rent-filter-year">
              <span className="label-text">Année</span>
            </label>
            <select
              id="rent-filter-year"
              className="select select-bordered w-full"
              value={filters.periodYear}
              onChange={(e) => onChange({ ...filters, periodYear: e.target.value })}
            >
              <option value="">Toutes</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="rent-filter-month">
              <span className="label-text">Mois</span>
            </label>
            <select
              id="rent-filter-month"
              className="select select-bordered w-full"
              value={filters.periodMonth}
              onChange={(e) => onChange({ ...filters, periodMonth: e.target.value })}
            >
              <option value="">Tous</option>
              {MONTHS.map((label, idx) => (
                <option key={label} value={idx + 1}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="rent-filter-status">
              <span className="label-text">Statut</span>
            </label>
            <select
              id="rent-filter-status"
              className="select select-bordered w-full"
              value={filters.status}
              onChange={(e) => onChange({ ...filters, status: e.target.value })}
            >
              <option value="">Tous</option>
              {PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PAYMENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="form-control">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  onChange({ leaseId: '', periodYear: '', periodMonth: '', status: '' })
                }
              >
                Réinitialiser
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function RentPaymentsTable({
  query,
  leaseMap,
  propertyMap,
  tenantMap,
  onRecord,
}: {
  query: ReturnType<typeof useQuery<RentPayment[]>>
  leaseMap: Map<string, Lease>
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
  onRecord: (payment: RentPayment) => void
}): React.ReactElement {
  if (query.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="alert alert-error">
        <span>
          Erreur lors du chargement des paiements :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const payments = query.data ?? []

  if (payments.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <Receipt className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun paiement</h2>
          <p className="text-base-content/60">
            Aucun paiement ne correspond aux critères sélectionnés.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="overflow-x-auto">
        <table className="table table-zebra">
          <thead>
            <tr>
              <th>Période</th>
              <th>Propriété</th>
              <th>Locataire</th>
              <th>Attendu</th>
              <th>Payé</th>
              <th>Date paiement</th>
              <th>Méthode</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => {
              const lease = leaseMap.get(payment.leaseId)
              const property = lease ? propertyMap.get(lease.propertyId) : undefined
              const tenant = lease ? tenantMap.get(lease.tenantId) : undefined
              const monthLabel = MONTHS[payment.periodMonth - 1] ?? `Mois ${payment.periodMonth}`
              return (
                <tr key={payment.id} className="hover">
                  <td className="font-medium">
                    {monthLabel} {payment.periodYear}
                  </td>
                  <td>
                    {property ? (
                      <Link to={`/properties/${property.id}`} className="link link-hover">
                        {property.name}
                      </Link>
                    ) : (
                      <span className="text-base-content/50">—</span>
                    )}
                  </td>
                  <td>
                    {tenant ? (
                      <Link to={`/tenants/${tenant.id}`} className="link link-hover">
                        {tenant.firstName} {tenant.lastName}
                      </Link>
                    ) : (
                      <span className="text-base-content/50">—</span>
                    )}
                  </td>
                  <td className="font-mono">{formatCurrency(payment.totalExpected)}</td>
                  <td className="font-mono">{formatCurrency(payment.amountPaid)}</td>
                  <td>{formatDate(payment.paidDate)}</td>
                  <td>
                    {payment.paymentMethod ? PAYMENT_METHOD_LABELS[payment.paymentMethod] : '—'}
                  </td>
                  <td>
                    <PaymentStatusBadge status={payment.status} />
                  </td>
                  <td className="text-right">
                    <div className="flex gap-1 justify-end">
                      {payment.status === 'paid' && (
                        <a
                          className="btn btn-ghost btn-sm"
                          href={`/api/v1/quittances/${payment.id}/pdf`}
                          download
                          title="Télécharger la quittance"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onRecord(payment)}
                      >
                        <CreditCard className="w-4 h-4" />
                        Pointer
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function PaymentStatusBadge({
  status,
}: {
  status: RentPayment['status']
}): React.ReactElement {
  const label = PAYMENT_STATUS_LABELS[status] ?? status
  const cls = PAYMENT_STATUS_BADGE[status] ?? 'badge-ghost'
  return <span className={`badge ${cls}`}>{label}</span>
}

const generateMonthlySchema = z.object({
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
})

type GenerateMonthlyInput = z.input<typeof generateMonthlySchema>
type GenerateMonthlyOutput = z.output<typeof generateMonthlySchema>

function GenerateMonthlyModal({
  modalRef,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()
  const now = new Date()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GenerateMonthlyInput, unknown, GenerateMonthlyOutput>({
    resolver: zodResolver(generateMonthlySchema),
    defaultValues: {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
    },
  })

  const generateMutation = useMutation({
    mutationFn: async (input: GenerateMonthlyOutput) =>
      unwrap(api.post<RentPayment[]>('/api/v1/rent/generate-monthly', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rent'] })
      reset({
        year: now.getFullYear(),
        month: now.getMonth() + 1,
      })
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<GenerateMonthlyOutput> = (values) => {
    generateMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
          <CalendarPlus className="w-5 h-5" />
          Générer les loyers mensuels
        </h3>

        <p className="text-sm text-base-content/70 mb-4">
          Crée automatiquement les échéances de loyer pour tous les baux actifs sur la période
          sélectionnée.
        </p>

        {generateMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {generateMutation.error instanceof Error
                ? generateMutation.error.message
                : 'Erreur lors de la génération'}
            </span>
          </div>
        )}

        {generateMutation.isSuccess && (
          <div className="alert alert-success mb-4">
            <span>{(generateMutation.data ?? []).length} échéance(s) créée(s).</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="generate-year">
                <span className="label-text">Année</span>
              </label>
              <input
                id="generate-year"
                type="number"
                min={2020}
                max={2100}
                className="input input-bordered w-full"
                {...register('year', { valueAsNumber: true })}
              />
              {errors.year && (
                <span className="label-text-alt text-error mt-1">{errors.year.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="generate-month">
                <span className="label-text">Mois</span>
              </label>
              <select
                id="generate-month"
                className="select select-bordered w-full"
                {...register('month', { valueAsNumber: true })}
              >
                {MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
              {errors.month && (
                <span className="label-text-alt text-error mt-1">{errors.month.message}</span>
              )}
            </div>
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                generateMutation.reset()
                modalRef.current?.close()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Générer
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

type RentPaymentUpdateInput = z.input<typeof rentPaymentUpdateSchema>
type RentPaymentUpdateOutput = z.output<typeof rentPaymentUpdateSchema>

function RecordPaymentModal({
  modalRef,
  payment,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  payment: RentPayment | null
  onClose: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [amountEuros, setAmountEuros] = useState<string>('0')

  const defaultPaidDate = payment?.paidDate ?? new Date()
  const defaultStatus = payment?.status === 'cancelled' ? 'paid' : (payment?.status ?? 'paid')

  const remainingEuros = payment ? (payment.totalExpected - (payment.amountPaid || 0)) / 100 : 0

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RentPaymentUpdateInput, unknown, RentPaymentUpdateOutput>({
    resolver: zodResolver(rentPaymentUpdateSchema),
    defaultValues: {
      amountPaid: payment?.amountPaid || payment?.totalExpected || 0,
      paidDate: defaultPaidDate,
      paymentMethod: payment?.paymentMethod ?? 'virement',
      status: defaultStatus,
      notes: payment?.notes ?? '',
    },
  })

  useEffect(() => {
    if (payment) {
      const centsToPay = payment.amountPaid || payment.totalExpected
      setAmountEuros((centsToPay / 100).toFixed(2))
      reset({
        amountPaid: centsToPay,
        paidDate: payment.paidDate ?? new Date(),
        paymentMethod: payment.paymentMethod ?? 'virement',
        status: payment.status === 'cancelled' ? 'paid' : payment.status,
        notes: payment.notes ?? '',
      })
    }
  }, [payment, reset])

  const updateMutation = useMutation({
    mutationFn: async (input: RentPaymentUpdateOutput) => {
      if (!payment) throw new Error('Aucun paiement sélectionné')
      return unwrap(api.put<RentPayment>(`/api/v1/rent/${payment.id}`, input))
    },
    onSuccess: async () => {
      if (proofFile && payment) {
        const formData = new FormData()
        formData.append('file', proofFile)
        formData.append('entityType', 'lease')
        formData.append('entityId', payment.leaseId)
        formData.append('category', 'payment_proof')
        formData.append(
          'label',
          `Justificatif — ${MONTHS[payment.periodMonth - 1]} ${payment.periodYear}`,
        )
        await api.upload('/api/v1/documents/upload', formData)
      }
      queryClient.invalidateQueries({ queryKey: ['rent'] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      setProofFile(null)
      onClose()
    },
  })

  const onSubmit: SubmitHandler<RentPaymentUpdateOutput> = (values) => {
    updateMutation.mutate(values)
  }

  if (!payment) {
    return (
      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <p>Aucun paiement sélectionné.</p>
          <div className="modal-action">
            <button type="button" className="btn" onClick={onClose}>
              Fermer
            </button>
          </div>
        </div>
      </dialog>
    )
  }

  const monthLabel = MONTHS[payment.periodMonth - 1] ?? `Mois ${payment.periodMonth}`

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const euros = e.target.value
    setAmountEuros(euros)
    const cents = Math.round(Number.parseFloat(euros || '0') * 100)
    const hiddenInput = document.querySelector<HTMLInputElement>('input[name="amountPaid_hidden"]')
    if (hiddenInput) hiddenInput.value = String(cents)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-1">Enregistrer le paiement</h3>
        <p className="text-sm text-base-content/60 mb-4">
          Échéance de {monthLabel} {payment.periodYear} — Attendu :{' '}
          <span className="font-mono font-bold">{formatCurrency(payment.totalExpected)}</span>
          {remainingEuros > 0 && payment.status !== 'paid' && (
            <span className="text-warning ml-2">
              (Reste {formatCurrency(Math.round(remainingEuros * 100))})
            </span>
          )}
        </p>

        {updateMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {updateMutation.error instanceof Error
                ? updateMutation.error.message
                : 'Erreur lors de la mise à jour'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="record-amount">
                <span className="label-text">Montant payé (€)</span>
              </label>
              <div className="join w-full">
                <input
                  id="record-amount-euros"
                  type="number"
                  step="0.01"
                  min={0}
                  className="input input-bordered join-item flex-1"
                  value={amountEuros}
                  onChange={handleAmountChange}
                />
                <span className="btn btn-disabled join-item">€</span>
              </div>
              <input
                type="hidden"
                {...register('amountPaid', { valueAsNumber: true })}
                name="amountPaid_hidden"
              />
              {payment.totalExpected > 0 && (
                <div className="flex gap-2 mt-1">
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => {
                      setAmountEuros((payment.totalExpected / 100).toFixed(2))
                      const hiddenInput = document.querySelector<HTMLInputElement>(
                        'input[name="amountPaid_hidden"]',
                      )
                      if (hiddenInput) hiddenInput.value = String(payment.totalExpected)
                    }}
                  >
                    Total ({formatCurrency(payment.totalExpected)})
                  </button>
                  {payment.amountPaid > 0 && (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => {
                        setAmountEuros((payment.amountPaid / 100).toFixed(2))
                        const hiddenInput = document.querySelector<HTMLInputElement>(
                          'input[name="amountPaid_hidden"]',
                        )
                        if (hiddenInput) hiddenInput.value = String(payment.amountPaid)
                      }}
                    >
                      Déjà payé ({formatCurrency(payment.amountPaid)})
                    </button>
                  )}
                </div>
              )}
              {errors.amountPaid && (
                <span className="label-text-alt text-error mt-1">{errors.amountPaid.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="record-date">
                <span className="label-text">Date de paiement</span>
              </label>
              <input
                id="record-date"
                type="date"
                defaultValue={toDateInputValue(defaultPaidDate)}
                className="input input-bordered w-full"
                {...register('paidDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
              {errors.paidDate && (
                <span className="label-text-alt text-error mt-1">{errors.paidDate.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="record-method">
                <span className="label-text">Méthode de paiement</span>
              </label>
              <select
                id="record-method"
                className="select select-bordered w-full"
                {...register('paymentMethod')}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
              {errors.paymentMethod && (
                <span className="label-text-alt text-error mt-1">
                  {errors.paymentMethod.message}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="record-status">
                <span className="label-text">Statut</span>
              </label>
              <select
                id="record-status"
                className="select select-bordered w-full"
                {...register('status')}
              >
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PAYMENT_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
              {errors.status && (
                <span className="label-text-alt text-error mt-1">{errors.status.message}</span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="record-proof">
                <span className="label-text flex items-center gap-2">
                  <FileUp className="w-4 h-4" />
                  Justificatif (optionnel)
                </span>
              </label>
              <input
                id="record-proof"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="file-input file-input-bordered w-full"
                onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              />
              {proofFile && (
                <p className="text-xs text-base-content/60 mt-1">
                  {proofFile.name} ({(proofFile.size / 1024).toFixed(1)} Ko)
                </p>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="record-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="record-notes"
                className="textarea textarea-bordered w-full"
                rows={2}
                {...register('notes')}
              />
            </div>
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                updateMutation.reset()
                setProofFile(null)
                onClose()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Enregistrer le paiement
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

function nextStep(current: EscalationStep): EscalationStep | null {
  const idx = STEP_ORDER.indexOf(current)
  return idx < STEP_ORDER.length - 1 ? STEP_ORDER[idx + 1] : null
}

function periodLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1),
  )
}

function LatePaymentsTab(): React.ReactElement {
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
    <div className="space-y-4">
      <div className="flex items-center justify-end">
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

      {stats && stats.count > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <EscalationStatCard
            label="Impayés"
            value={formatCurrency(stats.totalOwed)}
            icon={AlertTriangle}
            color="text-error"
          />
          <EscalationStatCard
            label="Pénalités"
            value={formatCurrency(stats.totalFees)}
            icon={Clock}
            color="text-warning"
          />
          <EscalationStatCard
            label="Relances"
            value={String(stats.byStep.reminder)}
            icon={Mail}
            color="text-warning"
          />
          <EscalationStatCard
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

function EscalationStatCard({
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
  const StepIcon =
    esc.currentStep === 'reminder' ? Mail : esc.currentStep === 'formal_notice' ? Send : Gavel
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
