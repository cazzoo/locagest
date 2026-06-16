import { zodResolver } from '@hookform/resolvers/zod'
import {
  type Lease,
  leaseUpdateSchema,
  type Property,
  type RentPayment,
  type Tenant,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileText,
  PiggyBank,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { DepositStatusBadge, LeaseStatusBadge, LeaseTypeBadge } from './index.tsx'

type LeaseUpdateFormInput = z.input<typeof leaseUpdateSchema>
type LeaseUpdateFormOutput = z.output<typeof leaseUpdateSchema>

const terminateFormSchema = z.object({
  reason: z.string().min(1, 'La raison est requise'),
  terminationDate: z.coerce.date({ required_error: 'La date est requise' }),
})

type TerminateFormInput = z.input<typeof terminateFormSchema>
type TerminateFormOutput = z.output<typeof terminateFormSchema>

const renewFormSchema = z.object({
  newStartDate: z.coerce.date({ required_error: 'La date de début est requise' }),
  newEndDate: z.coerce.date().optional(),
  newRentAmount: z.number().int().min(0).optional(),
})

type RenewFormInput = z.input<typeof renewFormSchema>
type RenewFormOutput = z.output<typeof renewFormSchema>

const returnDepositFormSchema = z.object({
  returnDate: z.coerce.date({ required_error: 'La date est requise' }),
})

type ReturnDepositFormInput = z.input<typeof returnDepositFormSchema>
type ReturnDepositFormOutput = z.output<typeof returnDepositFormSchema>

type TabKey = 'info' | 'deposit' | 'actions' | 'payments' | 'inventories'

function _toDateInputValue(value: Date | string | null | undefined): string {
  if (value == null) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function todayDate(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export function LeaseDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<TabKey>('info')

  const leaseQuery = useQuery({
    queryKey: ['leases', id],
    queryFn: () => unwrap(api.get<Lease>(`/api/v1/leases/${id}`)),
    enabled: typeof id === 'string' && id.length > 0,
  })

  const propertyQuery = useQuery({
    queryKey: ['properties', leaseQuery.data?.propertyId],
    queryFn: () => unwrap(api.get<Property>(`/api/v1/properties/${leaseQuery.data?.propertyId}`)),
    enabled: Boolean(leaseQuery.data?.propertyId),
  })

  const tenantQuery = useQuery({
    queryKey: ['tenants', leaseQuery.data?.tenantId],
    queryFn: () => unwrap(api.get<Tenant>(`/api/v1/tenants/${leaseQuery.data?.tenantId}`)),
    enabled: Boolean(leaseQuery.data?.tenantId),
  })

  if (leaseQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (leaseQuery.isError || !leaseQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/leases" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {leaseQuery.error instanceof Error ? leaseQuery.error.message : 'Bail introuvable'}
          </span>
        </div>
      </div>
    )
  }

  const lease = leaseQuery.data
  const property = propertyQuery.data
  const tenant = tenantQuery.data

  return (
    <div className="space-y-6">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <Link to="/leases" className="link link-hover">
              Baux
            </Link>
          </li>
          {property && (
            <li>
              <Link to={`/properties/${property.id}`} className="link link-hover">
                {property.name}
              </Link>
            </li>
          )}
          <li className="text-base-content/60">
            Bail {tenant ? `· ${tenant.firstName} ${tenant.lastName}` : ''}
          </li>
        </ul>
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex flex-wrap items-center gap-3">
            Bail
            <LeaseTypeBadge type={lease.type} />
            <LeaseStatusBadge status={lease.status} />
          </h1>
          <p className="text-sm text-base-content/60">
            {property ? (
              <Link to={`/properties/${property.id}`} className="link link-hover">
                {property.name}
              </Link>
            ) : (
              'Propriété —'
            )}
            {' · '}
            {tenant ? (
              <Link to={`/tenants/${tenant.id}`} className="link link-hover">
                {tenant.firstName} {tenant.lastName}
              </Link>
            ) : (
              'Locataire —'
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm gap-2"
            onClick={() => {
              window.open(`/api/v1/leases/${lease.id}/contract/pdf`, '_blank')
            }}
          >
            <FileText className="w-4 h-4" />
            Contrat PDF
          </button>
          <DeleteLeaseButton leaseId={lease.id} />
        </div>
      </div>

      <LeaseStats lease={lease} />

      <RentControlAlert leaseId={lease.id} />

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'info' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          Informations
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'actions' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('actions')}
        >
          Cycle de vie
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'deposit' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('deposit')}
        >
          Dépôt de garantie
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'payments' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          <CreditCard className="w-4 h-4 inline mr-1" />
          Paiements
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'inventories' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('inventories')}
        >
          <ClipboardList className="w-4 h-4 inline mr-1" />
          États des lieux
        </button>
      </div>

      {activeTab === 'info' && <LeaseInfoTab lease={lease} />}
      {activeTab === 'actions' && <LeaseActionsTab lease={lease} />}
      {activeTab === 'deposit' && <DepositTab lease={lease} />}
      {activeTab === 'payments' && <LeasePaymentsTab lease={lease} />}
      {activeTab === 'inventories' && <LeaseInventoriesTab lease={lease} />}
    </div>
  )
}

function LeaseStats({ lease }: { lease: Lease }): React.ReactElement {
  return (
    <div className="stats shadow w-full">
      <div className="stat">
        <div className="stat-title">Loyer mensuel</div>
        <div className="stat-value text-primary text-2xl">{formatCurrency(lease.rentAmount)}</div>
        <div className="stat-desc">+ {formatCurrency(lease.chargesAmount)} de charges</div>
      </div>
      <div className="stat">
        <div className="stat-title">Dépôt de garantie</div>
        <div className="stat-value text-secondary text-2xl">
          {formatCurrency(lease.depositAmount)}
        </div>
        <div className="stat-desc">
          <DepositStatusBadge status={lease.depositStatus} />
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">Période</div>
        <div className="stat-value text-base">{formatDate(lease.startDate)}</div>
        <div className="stat-desc">au {formatDate(lease.endDate)}</div>
      </div>
      <div className="stat">
        <div className="stat-title">Jour de paiement</div>
        <div className="stat-value text-base">Le {lease.paymentDay}</div>
        <div className="stat-desc">de chaque mois</div>
      </div>
    </div>
  )
}

interface RentControlResult {
  applicable: boolean
  city: string | null
  status: 'compliant' | 'at_limit' | 'over_limit' | 'not_applicable'
  reference: number
  majoré: number
  minoré: number
  rentPerM2: number
  surfaceM2: number | null
  message: string
}

function RentControlAlert({ leaseId }: { leaseId: string }): React.ReactElement | null {
  const { data } = useQuery({
    queryKey: ['lease-rent-control', leaseId],
    queryFn: () => unwrap(api.get<RentControlResult>(`/api/v1/leases/${leaseId}/rent-control`)),
    staleTime: 60_000,
  })

  if (!data?.applicable) return null

  const alertClass =
    data.status === 'over_limit'
      ? 'alert-error'
      : data.status === 'at_limit'
        ? 'alert-warning'
        : data.status === 'compliant'
          ? 'alert-success'
          : 'alert-info'

  return (
    <div className={`alert ${alertClass}`}>
      <AlertTriangle className="w-5 h-5 shrink-0" />
      <div className="flex-1">
        <p className="font-semibold text-sm">Encadrement des loyers — {data.city}</p>
        <p className="text-sm">{data.message}</p>
        {data.status !== 'not_applicable' && data.surfaceM2 && (
          <div className="text-xs mt-1 grid grid-cols-3 gap-2">
            <span>Loyer de référence : {data.reference.toFixed(2)} €/m²</span>
            <span>Loyer majoré : {data.majoré.toFixed(2)} €/m²</span>
            <span>Loyer minoré : {data.minoré.toFixed(2)} €/m²</span>
          </div>
        )}
      </div>
    </div>
  )
}

function LeaseInfoTab({ lease }: { lease: Lease }): React.ReactElement {
  const queryClient = useQueryClient()

  const leaseDefaults: LeaseUpdateFormInput = {
    type: lease.type,
    startDate: lease.startDate,
    endDate: lease.endDate,
    rentAmount: lease.rentAmount / 100,
    chargesAmount: lease.chargesAmount / 100,
    depositAmount: lease.depositAmount != null ? lease.depositAmount / 100 : undefined,
    paymentDay: lease.paymentDay,
    indexationType: lease.indexationType ?? undefined,
    managedByThirdParty: lease.managedByThirdParty,
    thirdPartyManagerName: lease.thirdPartyManagerName ?? '',
    thirdPartyManagerFeesPct: lease.thirdPartyManagerFeesPct ?? undefined,
    notes: lease.notes ?? '',
  }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<LeaseUpdateFormInput, unknown, LeaseUpdateFormOutput>({
    resolver: zodResolver(leaseUpdateSchema),
    defaultValues: leaseDefaults,
  })

  const updateMutation = useMutation({
    mutationFn: async (input: LeaseUpdateFormOutput) =>
      unwrap(api.put<Lease>(`/api/v1/leases/${lease.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      queryClient.invalidateQueries({ queryKey: ['leases', lease.id] })
      reset({
        type: updated.type,
        startDate: updated.startDate,
        endDate: updated.endDate,
        rentAmount: updated.rentAmount / 100,
        chargesAmount: updated.chargesAmount / 100,
        depositAmount: updated.depositAmount != null ? updated.depositAmount / 100 : undefined,
        paymentDay: updated.paymentDay,
        indexationType: updated.indexationType ?? undefined,
        managedByThirdParty: updated.managedByThirdParty,
        thirdPartyManagerName: updated.thirdPartyManagerName ?? '',
        thirdPartyManagerFeesPct: updated.thirdPartyManagerFeesPct ?? undefined,
        notes: updated.notes ?? '',
      })
    },
  })

  const onSubmit: SubmitHandler<LeaseUpdateFormOutput> = (values) => {
    updateMutation.mutate(values)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body space-y-4">
          {updateMutation.isError && (
            <div className="alert alert-error">
              <span>
                {updateMutation.error instanceof Error
                  ? updateMutation.error.message
                  : 'Erreur lors de la mise à jour'}
              </span>
            </div>
          )}
          {updateMutation.isSuccess && !isDirty && (
            <div className="alert alert-success">
              <span>Bail mis à jour</span>
            </div>
          )}

          <h2 className="font-semibold">Caractéristiques</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="l-type">
                <span className="label-text">Type de bail</span>
              </label>
              <select id="l-type" className="select select-bordered w-full" {...register('type')}>
                <option value="residential">Résidentiel (nu)</option>
                <option value="commercial">Commercial</option>
                <option value="seasonal">Saisonnière</option>
                <option value="mobility">Mobilité</option>
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-paymentDay">
                <span className="label-text">Jour de paiement (1-31)</span>
              </label>
              <input
                id="l-paymentDay"
                type="number"
                min={1}
                max={31}
                className="input input-bordered w-full"
                {...register('paymentDay', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-startDate">
                <span className="label-text">Date de début</span>
              </label>
              <input
                id="l-startDate"
                type="date"
                className="input input-bordered w-full"
                {...register('startDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
              {errors.startDate && (
                <span className="label-text-alt text-error mt-1">{errors.startDate.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-endDate">
                <span className="label-text">Date de fin</span>
              </label>
              <input
                id="l-endDate"
                type="date"
                className="input input-bordered w-full"
                {...register('endDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Loyer et charges</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="l-rentAmount">
                <span className="label-text">Loyer (€)</span>
              </label>
              <input
                id="l-rentAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('rentAmount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              <span className="label-text-alt text-base-content/60 mt-1">
                Actuellement : {formatCurrency(lease.rentAmount)}
              </span>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-chargesAmount">
                <span className="label-text">Charges (€)</span>
              </label>
              <input
                id="l-chargesAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('chargesAmount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              <span className="label-text-alt text-base-content/60 mt-1">
                Actuellement : {formatCurrency(lease.chargesAmount)}
              </span>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-depositAmount">
                <span className="label-text">Dépôt (€)</span>
              </label>
              <input
                id="l-depositAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('depositAmount', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100),
                })}
              />
              {lease.depositAmount != null && (
                <span className="label-text-alt text-base-content/60 mt-1">
                  Actuellement : {formatCurrency(lease.depositAmount)}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-indexationType">
                <span className="label-text">Indexation</span>
              </label>
              <select
                id="l-indexationType"
                className="select select-bordered w-full"
                {...register('indexationType', {
                  setValueAs: (v: string) => (v === '' ? undefined : (v as 'irl' | 'none')),
                })}
              >
                <option value="">—</option>
                <option value="irl">IRL</option>
                <option value="none">Aucune</option>
              </select>
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Gestion mandataire</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control md:col-span-2">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('managedByThirdParty')}
                />
                <span className="label-text">Géré par un mandataire</span>
              </label>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-thirdPartyManagerName">
                <span className="label-text">Nom du mandataire</span>
              </label>
              <input
                id="l-thirdPartyManagerName"
                type="text"
                className="input input-bordered w-full"
                {...register('thirdPartyManagerName')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="l-thirdPartyManagerFeesPct">
                <span className="label-text">Honoraires (%)</span>
              </label>
              <input
                id="l-thirdPartyManagerFeesPct"
                type="number"
                step="0.01"
                min={0}
                max={100}
                className="input input-bordered w-full"
                {...register('thirdPartyManagerFeesPct', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Number(v),
                })}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="l-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="l-notes"
                className="textarea textarea-bordered w-full"
                rows={4}
                {...register('notes')}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={!isDirty || isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}

type DepositDeduction = {
  id: string
  category: 'repair' | 'cleaning' | 'unpaid_rent' | 'unpaid_charges' | 'damage' | 'other'
  description: string
  amount: number
  inventoryItemId: string | null
  createdAt: string
}

type DepositTimelineData = {
  events: { type: string; date: string; label: string; details?: string }[]
  depositAmount: number
  depositStatus: string
  collectedAt: string | null
  returnDate: string | null
  deductionsTotal: number
  netReturn: number
  returnDeadline: string | null
  daysRemaining: number | null
}

type SuggestedDeduction = {
  itemId: string
  itemName: string
  roomName: string
  condition: string
  repairEstimate: number | null
  description: string
}

const CATEGORY_OPTIONS = [
  { value: 'repair', label: 'Réparation' },
  { value: 'cleaning', label: 'Nettoyage' },
  { value: 'unpaid_rent', label: 'Loyer impayé' },
  { value: 'unpaid_charges', label: 'Charges impayées' },
  { value: 'damage', label: 'Dommage' },
  { value: 'other', label: 'Autre' },
] as const

function DepositTab({ lease }: { lease: Lease }): React.ReactElement {
  const queryClient = useQueryClient()
  const [showAddForm, setShowAddForm] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [newCategory, setNewCategory] = useState<string>('damage')
  const [newDescription, setNewDescription] = useState('')
  const [newAmount, setNewAmount] = useState('')

  const timelineQuery = useQuery({
    queryKey: ['deposit-timeline', lease.id],
    queryFn: () => unwrap(api.get<DepositTimelineData>(`/api/v1/deposits/${lease.id}/timeline`)),
  })

  const deductionsQuery = useQuery({
    queryKey: ['deposit-deductions', lease.id],
    queryFn: () => unwrap(api.get<DepositDeduction[]>(`/api/v1/deposits/${lease.id}/deductions`)),
  })

  const suggestionsQuery = useQuery({
    queryKey: ['deposit-suggestions', lease.id],
    queryFn: () =>
      unwrap(api.get<SuggestedDeduction[]>(`/api/v1/deposits/${lease.id}/suggest-deductions`)),
    enabled: showSuggestions,
  })

  const addDeductionMutation = useMutation({
    mutationFn: (input: {
      category: string
      description: string
      amount: number
      inventoryItemId?: string
    }) => unwrap(api.post<DepositDeduction>(`/api/v1/deposits/${lease.id}/deductions`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposit-timeline', lease.id] })
      queryClient.invalidateQueries({ queryKey: ['deposit-deductions', lease.id] })
      setShowAddForm(false)
      setNewDescription('')
      setNewAmount('')
    },
  })

  const deleteDeductionMutation = useMutation({
    mutationFn: (deductionId: string) =>
      unwrap(api.delete<{ ok: true }>(`/api/v1/deposits/${lease.id}/deductions/${deductionId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposit-timeline', lease.id] })
      queryClient.invalidateQueries({ queryKey: ['deposit-deductions', lease.id] })
    },
  })

  const collectMutation = useMutation({
    mutationFn: () => unwrap(api.post<{ collected: true }>(`/api/v1/deposits/${lease.id}/collect`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposit-timeline', lease.id] })
      queryClient.invalidateQueries({ queryKey: ['lease', lease.id] })
    },
  })

  const returnMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post<{ returned: true }>(`/api/v1/deposits/${lease.id}/return`, {
          returnDate: new Date().toISOString(),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposit-timeline', lease.id] })
      queryClient.invalidateQueries({ queryKey: ['lease', lease.id] })
    },
  })

  const pdfMutation = useMutation({
    mutationFn: () =>
      unwrap(api.get<{ fileName: string }>(`/api/v1/deposits/${lease.id}/return-letter-pdf`)),
    onSuccess: (data) => {
      window.open(`/api/v1/documents/download/${data.fileName}`, '_blank')
    },
  })

  const timeline = timelineQuery.data
  const deductions = deductionsQuery.data ?? []

  if (timelineQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (!timeline) return <div className="text-center py-8 text-base-content/60">Aucune donnée</div>

  const canCollect =
    lease.depositStatus === 'pending' && lease.depositAmount != null && lease.depositAmount > 0
  const canReturn =
    lease.depositStatus === 'collected' || lease.depositStatus === 'partially_returned'
  const isReturned =
    lease.depositStatus === 'returned' || lease.depositStatus === 'partially_returned'

  return (
    <div className="space-y-6">
      <div className="stats shadow w-full">
        <div className="stat">
          <div className="stat-title">Dépôt de garantie</div>
          <div className="stat-value text-2xl">{formatCurrency(timeline.depositAmount)}</div>
          <div className="stat-desc">
            <DepositStatusBadge
              status={
                timeline.depositStatus as
                  | 'pending'
                  | 'collected'
                  | 'returned'
                  | 'partially_returned'
              }
            />
          </div>
        </div>
        <div className="stat">
          <div className="stat-title">Retenues</div>
          <div className="stat-value text-2xl text-error">
            {formatCurrency(timeline.deductionsTotal)}
          </div>
          <div className="stat-desc">
            {deductions.length} retenue{deductions.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div className="stat">
          <div className="stat-title">Restitution nette</div>
          <div className="stat-value text-2xl text-success">
            {formatCurrency(timeline.netReturn)}
          </div>
        </div>
        <div className="stat">
          <div className="stat-title">Délai légal</div>
          <div className="stat-value text-2xl">
            {timeline.daysRemaining != null
              ? timeline.daysRemaining > 0
                ? `${timeline.daysRemaining}j`
                : timeline.daysRemaining === 0
                  ? "Aujourd'hui"
                  : `${Math.abs(timeline.daysRemaining)}j de retard`
              : '—'}
          </div>
          {timeline.returnDeadline && (
            <div className="stat-desc">
              <CalendarClock className="w-3 h-3 inline" />
              Limite : {formatDate(timeline.returnDeadline)}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {canCollect && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={collectMutation.isPending}
            onClick={() => collectMutation.mutate()}
          >
            {collectMutation.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <PiggyBank className="w-4 h-4" />
            )}
            Encaisser le dépôt
          </button>
        )}
        {canReturn && (
          <button
            type="button"
            className="btn btn-success btn-sm"
            disabled={returnMutation.isPending}
            onClick={() => returnMutation.mutate()}
          >
            {returnMutation.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Restituer
          </button>
        )}
        {isReturned && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pdfMutation.isPending}
            onClick={() => pdfMutation.mutate()}
          >
            {pdfMutation.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            Télécharger l'accusé de restitution
          </button>
        )}
        {canReturn && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAddForm(!showAddForm)}
            >
              <Plus className="w-4 h-4" /> Ajouter une retenue
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowSuggestions(!showSuggestions)}
            >
              <RefreshCw className="w-4 h-4" /> Suggérer depuis l'état des lieux
            </button>
          </>
        )}
      </div>

      {showAddForm && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <h3 className="font-semibold mb-2">Ajouter une retenue</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                className="select select-bordered select-sm"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              >
                {CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                className="input input-bordered input-sm"
                placeholder="Description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  className="input input-bordered input-sm flex-1"
                  placeholder="Montant (€)"
                  step="0.01"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={addDeductionMutation.isPending || !newDescription || !newAmount}
                  onClick={() => {
                    const euros = parseFloat(newAmount)
                    if (Number.isNaN(euros) || euros <= 0) return
                    addDeductionMutation.mutate({
                      category: newCategory,
                      description: newDescription,
                      amount: Math.round(euros * 100),
                    })
                  }}
                >
                  Ajouter
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSuggestions && suggestionsQuery.data && suggestionsQuery.data.length > 0 && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <h3 className="font-semibold mb-2">Suggestions depuis l'état des lieux de sortie</h3>
            <div className="space-y-2">
              {suggestionsQuery.data.map((s) => (
                <div
                  key={s.itemId}
                  className="flex items-center justify-between p-2 bg-base-200 rounded-lg"
                >
                  <div>
                    <span className="font-medium">{s.itemName}</span>
                    <span className="text-xs text-base-content/60 ml-2">({s.roomName})</span>
                    <p className="text-xs text-base-content/50">{s.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.repairEstimate != null && (
                      <span className="text-sm text-error">{formatCurrency(s.repairEstimate)}</span>
                    )}
                    <button
                      type="button"
                      className="btn btn-xs btn-primary"
                      onClick={() => {
                        addDeductionMutation.mutate({
                          category: 'damage',
                          description: `${s.itemName} (${s.roomName}) — ${s.description}`,
                          amount: s.repairEstimate ?? 0,
                          inventoryItemId: s.itemId,
                        })
                      }}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showSuggestions && suggestionsQuery.data?.length === 0 && (
        <div className="text-center py-4 text-base-content/60 text-sm">
          Aucun dommage trouvé dans l'état des lieux de sortie
        </div>
      )}

      {deductions.length > 0 && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <h3 className="font-semibold mb-2">Retenues</h3>
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th>Description</th>
                  <th>Montant</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {deductions.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <span className="badge badge-sm badge-outline">
                        {CATEGORY_OPTIONS.find((o) => o.value === d.category)?.label ?? d.category}
                      </span>
                    </td>
                    <td className="text-sm">{d.description}</td>
                    <td className="text-sm text-error">{formatCurrency(d.amount)}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-error"
                        onClick={() => deleteDeductionMutation.mutate(d.id)}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="font-semibold">
                    Total
                  </td>
                  <td className="font-semibold text-error">
                    {formatCurrency(timeline.deductionsTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <h3 className="font-semibold mb-3">Chronologie</h3>
          {timeline.events.length === 0 ? (
            <p className="text-sm text-base-content/60 text-center py-4">Aucun événement</p>
          ) : (
            <ul className="timeline timeline-vertical timeline-compact">
              {timeline.events.map((event, i) => (
                <li key={i}>
                  {i > 0 && <hr />}
                  <div
                    className={`timeline-middle ${event.type === 'returned' ? 'text-success' : event.type === 'deduction_added' ? 'text-error' : 'text-primary'}`}
                  >
                    {event.type === 'collected' && <PiggyBank className="w-4 h-4" />}
                    {event.type === 'return_deadline' && <Clock className="w-4 h-4" />}
                    {event.type === 'deduction_added' && <XCircle className="w-4 h-4" />}
                    {event.type === 'returned' && <CheckCircle2 className="w-4 h-4" />}
                  </div>
                  <div className="timeline-end timeline-box border-base-300">
                    <div className="text-sm font-semibold">{event.label}</div>
                    <div className="text-xs text-base-content/60">{formatDate(event.date)}</div>
                    {event.details && (
                      <div className="text-xs text-base-content/50 mt-1">{event.details}</div>
                    )}
                  </div>
                  {i < timeline.events.length - 1 && <hr />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function LeasePaymentsTab({ lease }: { lease: Lease }): React.ReactElement {
  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['lease-payments', lease.id],
    queryFn: () => unwrap(api.get<RentPayment[]>(`/api/v1/rent?leaseId=${lease.id}`)),
  })

  const totalExpected = payments.reduce((s, p) => s + p.totalExpected, 0)
  const totalPaid = payments.reduce((s, p) => s + p.amountPaid, 0)
  const pending = payments.filter((p) => p.status === 'pending' || p.status === 'late').length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Total attendu</p>
            <p className="text-xl font-bold text-primary">{formatCurrency(totalExpected)}</p>
          </div>
        </div>
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">Total encaissé</p>
            <p className="text-xl font-bold text-success">{formatCurrency(totalPaid)}</p>
          </div>
        </div>
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4">
            <p className="text-xs text-base-content/60">En attente / retard</p>
            <p className="text-xl font-bold text-warning">{pending}</p>
          </div>
        </div>
      </div>

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">Historique des paiements</h3>
            <Link to={`/rent?leaseId=${lease.id}`} className="btn btn-ghost btn-sm">
              Voir dans Loyers
            </Link>
          </div>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner" />
            </div>
          ) : payments.length === 0 ? (
            <p className="text-center text-base-content/60 py-8">
              Aucun paiement enregistré pour ce bail.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Période</th>
                    <th className="text-right">Attendu</th>
                    <th className="text-right">Payé</th>
                    <th>Date</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const monthLabel = new Date(
                      p.periodYear,
                      p.periodMonth - 1,
                      1,
                    ).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
                    return (
                      <tr key={p.id}>
                        <td className="font-medium">{monthLabel}</td>
                        <td className="text-right font-mono">{formatCurrency(p.totalExpected)}</td>
                        <td className="text-right font-mono">{formatCurrency(p.amountPaid)}</td>
                        <td>{p.paidDate ? formatDate(p.paidDate) : '—'}</td>
                        <td>
                          <span
                            className={`badge badge-sm ${p.status === 'paid' ? 'badge-success' : p.status === 'late' ? 'badge-error' : p.status === 'pending' ? 'badge-ghost' : 'badge-warning'}`}
                          >
                            {p.status === 'paid'
                              ? 'Payé'
                              : p.status === 'late'
                                ? 'En retard'
                                : p.status === 'pending'
                                  ? 'En attente'
                                  : p.status === 'partial'
                                    ? 'Partiel'
                                    : 'Annulé'}
                          </span>
                        </td>
                        <td>
                          {p.status === 'paid' && (
                            <a
                              className="btn btn-ghost btn-xs"
                              href={`/api/v1/quittances/${p.id}/pdf`}
                              download
                              title="Quittance"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function LeaseInventoriesTab({ lease }: { lease: Lease }): React.ReactElement {
  interface InventorySummary {
    id: string
    type: 'entry' | 'exit'
    status: string
    completedAt: string | null
    property: { id: string; name: string }
    tenant: { id: string; firstName: string; lastName: string }
  }

  const { data: inventories = [], isLoading } = useQuery({
    queryKey: ['lease-inventories', lease.id],
    queryFn: () => unwrap(api.get<InventorySummary[]>(`/api/v1/inventories?leaseId=${lease.id}`)),
  })

  const entryInventory = inventories.find((i) => i.type === 'entry')
  const exitInventory = inventories.find((i) => i.type === 'exit')

  return (
    <div className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              États des lieux du bail
            </h3>
            <Link to="/inventories" className="btn btn-ghost btn-sm">
              Voir tout
            </Link>
          </div>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner" />
            </div>
          ) : inventories.length === 0 ? (
            <p className="text-center text-base-content/60 py-8">
              Aucun état des lieux pour ce bail.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`card border-l-4 ${entryInventory ? 'border-l-success' : 'border-l-base-300'} bg-base-200/40`}
              >
                <div className="card-body p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-base-content/60">Entrée</p>
                      {entryInventory ? (
                        <>
                          <p className="font-semibold">
                            {entryInventory.status === 'completed' ? 'Terminé' : 'Brouillon'}
                          </p>
                          <p className="text-xs text-base-content/60">
                            {entryInventory.completedAt
                              ? formatDate(entryInventory.completedAt)
                              : 'Non daté'}
                          </p>
                        </>
                      ) : (
                        <p className="text-base-content/50 text-sm">Non réalisé</p>
                      )}
                    </div>
                    {entryInventory && (
                      <Link
                        to={`/inventories/${entryInventory.id}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Ouvrir
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <div
                className={`card border-l-4 ${exitInventory ? 'border-l-warning' : 'border-l-base-300'} bg-base-200/40`}
              >
                <div className="card-body p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-base-content/60">Sortie</p>
                      {exitInventory ? (
                        <>
                          <p className="font-semibold">
                            {exitInventory.status === 'completed' ? 'Terminé' : 'Brouillon'}
                          </p>
                          <p className="text-xs text-base-content/60">
                            {exitInventory.completedAt
                              ? formatDate(exitInventory.completedAt)
                              : 'Non daté'}
                          </p>
                        </>
                      ) : (
                        <p className="text-base-content/50 text-sm">Non réalisé</p>
                      )}
                    </div>
                    {exitInventory && (
                      <Link
                        to={`/inventories/${exitInventory.id}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Ouvrir
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          {entryInventory && exitInventory && (
            <div className="mt-3">
              <Link
                to={`/inventories/compare?leaseId=${lease.id}`}
                className="btn btn-outline btn-sm"
              >
                Comparer entrée/sortie
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function LeaseActionsTab({ lease }: { lease: Lease }): React.ReactElement {
  const terminateModalRef = useRef<HTMLDialogElement>(null)
  const renewModalRef = useRef<HTMLDialogElement>(null)
  const returnDepositModalRef = useRef<HTMLDialogElement>(null)
  const queryClient = useQueryClient()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['leases'] })
    queryClient.invalidateQueries({ queryKey: ['leases', lease.id] })
  }

  const activateMutation = useMutation({
    mutationFn: async () => unwrap(api.post<Lease>(`/api/v1/leases/${lease.id}/activate`)),
    onSuccess: invalidate,
  })

  const collectDepositMutation = useMutation({
    mutationFn: async () => unwrap(api.post<Lease>(`/api/v1/leases/${lease.id}/collect-deposit`)),
    onSuccess: invalidate,
  })

  const canActivate = lease.status === 'draft'
  const canTerminate = lease.status === 'active'
  const canRenew = lease.status === 'active' || lease.status === 'terminated'
  const canCollectDeposit = lease.status === 'active' && lease.depositStatus === 'pending'
  const canReturnDeposit =
    lease.depositStatus === 'collected' || lease.depositStatus === 'partially_returned'

  const lastError = activateMutation.error ?? collectDepositMutation.error ?? null

  return (
    <div className="space-y-6">
      <LifecycleTimeline lease={lease} />

      {lastError && (
        <div className="alert alert-error">
          <span>{lastError instanceof Error ? lastError.message : 'Erreur'}</span>
        </div>
      )}

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h2 className="card-title">Actions sur le bail</h2>
          <p className="text-sm text-base-content/60">
            Les actions disponibles dépendent du statut actuel du bail.
          </p>

          <div className="flex flex-wrap gap-3 mt-2">
            {canActivate && (
              <button
                type="button"
                className="btn btn-success"
                onClick={() => {
                  if (window.confirm('Activer ce bail ?')) {
                    activateMutation.mutate()
                  }
                }}
                disabled={activateMutation.isPending}
              >
                {activateMutation.isPending ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Activer le bail
              </button>
            )}

            {canTerminate && (
              <button
                type="button"
                className="btn btn-error"
                onClick={() => terminateModalRef.current?.showModal()}
              >
                <XCircle className="w-4 h-4" />
                Résilier
              </button>
            )}

            {canRenew && (
              <button
                type="button"
                className="btn btn-info"
                onClick={() => renewModalRef.current?.showModal()}
              >
                <RefreshCw className="w-4 h-4" />
                Renouveler
              </button>
            )}

            <button
              type="button"
              className="btn btn-outline gap-2"
              onClick={() => {
                window.open(`/api/v1/leases/${lease.id}/contract/pdf`, '_blank')
              }}
            >
              <FileText className="w-4 h-4" />
              Générer le contrat
            </button>
          </div>
        </div>
      </div>

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h2 className="card-title flex items-center gap-2">
            <PiggyBank className="w-5 h-5" />
            Dépôt de garantie
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-base-content/60">Montant :</span>
            <span className="font-bold">{formatCurrency(lease.depositAmount)}</span>
            <DepositStatusBadge status={lease.depositStatus} />
          </div>
          {lease.depositReturnDate && (
            <p className="text-sm text-base-content/60">
              Restitué le {formatDate(lease.depositReturnDate)}
            </p>
          )}

          <div className="flex flex-wrap gap-3 mt-2">
            {canCollectDeposit && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (window.confirm('Confirmer l’encaissement du dépôt de garantie ?')) {
                    collectDepositMutation.mutate()
                  }
                }}
                disabled={collectDepositMutation.isPending}
              >
                {collectDepositMutation.isPending ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <Banknote className="w-4 h-4" />
                )}
                Encaisser le dépôt
              </button>
            )}

            {canReturnDeposit && (
              <button
                type="button"
                className="btn btn-info"
                onClick={() => returnDepositModalRef.current?.showModal()}
              >
                <Banknote className="w-4 h-4" />
                Restituer le dépôt
              </button>
            )}

            {!canCollectDeposit && !canReturnDeposit && (
              <p className="text-sm text-base-content/60">Aucune action disponible sur le dépôt.</p>
            )}
          </div>
        </div>
      </div>

      <TerminateLeaseModal modalRef={terminateModalRef} leaseId={lease.id} />
      <RenewLeaseModal modalRef={renewModalRef} leaseId={lease.id} />
      <ReturnDepositModal modalRef={returnDepositModalRef} leaseId={lease.id} />
    </div>
  )
}

function LifecycleTimeline({ lease }: { lease: Lease }): React.ReactElement {
  return (
    <ul className="steps w-full">
      <li className="step step-primary">Brouillon</li>
      <li
        className={`step ${
          lease.status === 'active' || lease.status === 'terminated' || lease.status === 'renewed'
            ? 'step-primary'
            : ''
        }`}
      >
        Actif
      </li>
      <li
        className={`step ${
          lease.status === 'terminated' || lease.status === 'renewed' ? 'step-primary' : ''
        }`}
      >
        Résilié ou renouvelé
      </li>
    </ul>
  )
}

function TerminateLeaseModal({
  modalRef,
  leaseId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  leaseId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TerminateFormInput, unknown, TerminateFormOutput>({
    resolver: zodResolver(terminateFormSchema),
    defaultValues: {
      terminationDate: todayDate(),
      reason: '',
    } as TerminateFormInput,
  })

  const terminateMutation = useMutation({
    mutationFn: async (input: TerminateFormOutput) =>
      unwrap(api.post<Lease>(`/api/v1/leases/${leaseId}/terminate`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      queryClient.invalidateQueries({ queryKey: ['leases', leaseId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<TerminateFormOutput> = (values) => {
    terminateMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Résilier le bail</h3>

        {terminateMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {terminateMutation.error instanceof Error
                ? terminateMutation.error.message
                : 'Erreur lors de la résiliation'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="term-date">
              <span className="label-text">Date de résiliation</span>
            </label>
            <input
              id="term-date"
              type="date"
              className="input input-bordered w-full"
              {...register('terminationDate', {
                setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
              })}
            />
            {errors.terminationDate && (
              <span className="label-text-alt text-error mt-1">
                {errors.terminationDate.message}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="term-reason">
              <span className="label-text">Motif</span>
            </label>
            <textarea
              id="term-reason"
              className="textarea textarea-bordered w-full"
              rows={3}
              placeholder="Ex. Préavis donné par le locataire"
              {...register('reason')}
            />
            {errors.reason && (
              <span className="label-text-alt text-error mt-1">{errors.reason.message}</span>
            )}
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset()
                modalRef.current?.close()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-error" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Confirmer la résiliation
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

function RenewLeaseModal({
  modalRef,
  leaseId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  leaseId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RenewFormInput, unknown, RenewFormOutput>({
    resolver: zodResolver(renewFormSchema),
    defaultValues: {
      newStartDate: todayDate(),
    } as RenewFormInput,
  })

  const renewMutation = useMutation({
    mutationFn: async (input: RenewFormOutput) =>
      unwrap(api.post<Lease>(`/api/v1/leases/${leaseId}/renew`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      queryClient.invalidateQueries({ queryKey: ['leases', leaseId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<RenewFormOutput> = (values) => {
    renewMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Renouveler le bail</h3>

        <div className="alert alert-info mb-4">
          <span>
            Un nouveau bail sera créé avec les mêmes caractéristiques. L'ancien bail sera marqué
            comme renouvelé.
          </span>
        </div>

        {renewMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {renewMutation.error instanceof Error
                ? renewMutation.error.message
                : 'Erreur lors du renouvellement'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="renew-startDate">
              <span className="label-text">Nouvelle date de début</span>
            </label>
            <input
              id="renew-startDate"
              type="date"
              className="input input-bordered w-full"
              {...register('newStartDate', {
                setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
              })}
            />
            {errors.newStartDate && (
              <span className="label-text-alt text-error mt-1">{errors.newStartDate.message}</span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="renew-endDate">
              <span className="label-text">Nouvelle date de fin (optionnel)</span>
            </label>
            <input
              id="renew-endDate"
              type="date"
              className="input input-bordered w-full"
              {...register('newEndDate', {
                setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
              })}
            />
          </div>

          <div className="form-control">
            <label className="label" htmlFor="renew-rent">
              <span className="label-text">Nouveau loyer (€, optionnel)</span>
            </label>
            <input
              id="renew-rent"
              type="number"
              min={0}
              step={0.01}
              className="input input-bordered w-full"
              {...register('newRentAmount', {
                setValueAs: (v: string) =>
                  v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100),
              })}
            />
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset()
                modalRef.current?.close()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-info" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Renouveler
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

function ReturnDepositModal({
  modalRef,
  leaseId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  leaseId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReturnDepositFormInput, unknown, ReturnDepositFormOutput>({
    resolver: zodResolver(returnDepositFormSchema),
    defaultValues: {
      returnDate: todayDate(),
    } as ReturnDepositFormInput,
  })

  const returnMutation = useMutation({
    mutationFn: async (input: ReturnDepositFormOutput) =>
      unwrap(api.post<Lease>(`/api/v1/leases/${leaseId}/return-deposit`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      queryClient.invalidateQueries({ queryKey: ['leases', leaseId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<ReturnDepositFormOutput> = (values) => {
    returnMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Restituer le dépôt de garantie</h3>

        {returnMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {returnMutation.error instanceof Error
                ? returnMutation.error.message
                : 'Erreur lors de la restitution'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="return-date">
              <span className="label-text">Date de restitution</span>
            </label>
            <input
              id="return-date"
              type="date"
              className="input input-bordered w-full"
              {...register('returnDate', {
                setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
              })}
            />
            {errors.returnDate && (
              <span className="label-text-alt text-error mt-1">{errors.returnDate.message}</span>
            )}
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset()
                modalRef.current?.close()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-info" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Confirmer la restitution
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

function DeleteLeaseButton({ leaseId }: { leaseId: string }): React.ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () => unwrap(api.delete<{ deleted: true }>(`/api/v1/leases/${leaseId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      navigate('/leases')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-error btn-outline btn-sm"
      onClick={() => {
        if (window.confirm('Supprimer définitivement ce bail ?')) {
          deleteMutation.mutate()
        }
      }}
      disabled={deleteMutation.isPending}
    >
      <Trash2 className="w-4 h-4" />
      Supprimer
    </button>
  )
}
