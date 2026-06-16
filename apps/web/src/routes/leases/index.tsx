import { zodResolver } from '@hookform/resolvers/zod'
import {
  DEPOSIT_STATUS_LABELS,
  LEASE_STATUS_LABELS,
  LEASE_STATUSES,
  LEASE_TYPE_LABELS,
  LEASE_TYPES,
  type Lease,
  leaseCreateSchema,
  type Property,
  type Tenant,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CreditCard, FileText, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type LeaseCreateFormInput = z.input<typeof leaseCreateSchema>
type LeaseCreateFormOutput = z.output<typeof leaseCreateSchema>

interface LeaseFilters {
  propertyId: string
  tenantId: string
  status: string
}

function buildQueryString(filters: LeaseFilters): string {
  const params = new URLSearchParams()
  if (filters.propertyId) params.set('propertyId', filters.propertyId)
  if (filters.tenantId) params.set('tenantId', filters.tenantId)
  if (filters.status) params.set('status', filters.status)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export function LeaseListPage(): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const [filters, setFilters] = useState<LeaseFilters>({
    propertyId: '',
    tenantId: '',
    status: '',
  })

  const propertiesQuery = useQuery({
    queryKey: ['properties'],
    queryFn: () => unwrap(api.get<Property[]>('/api/v1/properties')),
  })

  const tenantsQuery = useQuery({
    queryKey: ['tenants'],
    queryFn: () => unwrap(api.get<Tenant[]>('/api/v1/tenants')),
  })

  const leasesQuery = useQuery({
    queryKey: ['leases', filters],
    queryFn: () => unwrap(api.get<Lease[]>(`/api/v1/leases${buildQueryString(filters)}`)),
  })

  const propertyMap = useMemo(
    () => new Map((propertiesQuery.data ?? []).map((p) => [p.id, p])),
    [propertiesQuery.data],
  )
  const tenantMap = useMemo(
    () => new Map((tenantsQuery.data ?? []).map((t) => [t.id, t])),
    [tenantsQuery.data],
  )

  const hasReferenceData =
    (propertiesQuery.data ?? []).length > 0 && (tenantsQuery.data ?? []).length > 0

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Baux</h1>
          <p className="text-sm text-base-content/60">
            Gérez les contrats de location et leur cycle de vie
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => modalRef.current?.showModal()}
          disabled={!hasReferenceData}
          title={
            !hasReferenceData
              ? 'Créez au moins une propriété et un locataire avant de créer un bail'
              : undefined
          }
        >
          <Plus className="w-4 h-4" />
          Nouveau bail
        </button>
      </header>

      <LeaseFiltersBar
        filters={filters}
        onChange={setFilters}
        properties={propertiesQuery.data ?? []}
        tenants={tenantsQuery.data ?? []}
      />

      <LeaseListContent query={leasesQuery} propertyMap={propertyMap} tenantMap={tenantMap} />

      <CreateLeaseModal
        modalRef={modalRef}
        properties={propertiesQuery.data ?? []}
        tenants={tenantsQuery.data ?? []}
      />
    </div>
  )
}

function LeaseFiltersBar({
  filters,
  onChange,
  properties,
  tenants,
}: {
  filters: LeaseFilters
  onChange: (filters: LeaseFilters) => void
  properties: Property[]
  tenants: Tenant[]
}): React.ReactElement {
  const hasFilters = Boolean(filters.propertyId || filters.tenantId || filters.status)

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="form-control">
            <label className="label" htmlFor="filter-property">
              <span className="label-text">Propriété</span>
            </label>
            <select
              id="filter-property"
              className="select select-bordered w-full"
              value={filters.propertyId}
              onChange={(e) => onChange({ ...filters, propertyId: e.target.value })}
            >
              <option value="">Toutes</option>
              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="filter-tenant">
              <span className="label-text">Locataire</span>
            </label>
            <select
              id="filter-tenant"
              className="select select-bordered w-full"
              value={filters.tenantId}
              onChange={(e) => onChange({ ...filters, tenantId: e.target.value })}
            >
              <option value="">Tous</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.firstName} {tenant.lastName}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="filter-status">
              <span className="label-text">Statut</span>
            </label>
            <select
              id="filter-status"
              className="select select-bordered w-full"
              value={filters.status}
              onChange={(e) => onChange({ ...filters, status: e.target.value })}
            >
              <option value="">Tous</option>
              {LEASE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {LEASE_STATUS_LABELS[status] ?? status}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="form-control">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onChange({ propertyId: '', tenantId: '', status: '' })}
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

function LeaseListContent({
  query,
  propertyMap,
  tenantMap,
}: {
  query: ReturnType<typeof useQuery<Lease[]>>
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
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
          Erreur lors du chargement des baux :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const leases = query.data ?? []

  if (leases.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <FileText className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun bail</h2>
          <p className="text-base-content/60">
            Aucun bail ne correspond aux critères sélectionnés.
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
              <th>Propriété</th>
              <th>Locataire</th>
              <th>Type</th>
              <th>Statut</th>
              <th>Début</th>
              <th>Fin</th>
              <th>Loyer</th>
              <th>Dépôt</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {leases.map((lease) => {
              const property = propertyMap.get(lease.propertyId)
              const tenant = tenantMap.get(lease.tenantId)
              return (
                <tr key={lease.id} className="hover">
                  <td className="font-medium">
                    {property ? (
                      <Link to={`/properties/${property.id}`} className="link link-hover">
                        {property.name}
                      </Link>
                    ) : (
                      <span className="text-base-content/50">Propriété supprimée</span>
                    )}
                  </td>
                  <td>
                    {tenant ? (
                      <Link to={`/tenants/${tenant.id}`} className="link link-hover">
                        {tenant.firstName} {tenant.lastName}
                      </Link>
                    ) : (
                      <span className="text-base-content/50">Locataire supprimé</span>
                    )}
                  </td>
                  <td>
                    <LeaseTypeBadge type={lease.type} />
                  </td>
                  <td>
                    <LeaseStatusBadge status={lease.status} />
                  </td>
                  <td>{formatDate(lease.startDate)}</td>
                  <td>{formatDate(lease.endDate)}</td>
                  <td className="font-mono">{formatCurrency(lease.rentAmount)}</td>
                  <td>
                    <DepositStatusBadge status={lease.depositStatus} />
                  </td>
                  <td className="text-right">
                    <div className="flex gap-1 justify-end">
                      <Link
                        to={`/rent?leaseId=${lease.id}`}
                        className="btn btn-ghost btn-sm btn-square"
                        title="Pointer le loyer"
                      >
                        <CreditCard className="w-4 h-4" />
                      </Link>
                      <a
                        href={`/api/v1/leases/${lease.id}/contract/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-ghost btn-sm btn-square"
                        title="Contrat PDF"
                      >
                        <FileText className="w-4 h-4" />
                      </a>
                      <Link to={`/leases/${lease.id}`} className="btn btn-ghost btn-sm">
                        Détails
                      </Link>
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

export function LeaseStatusBadge({ status }: { status: Lease['status'] }): React.ReactElement {
  const label = LEASE_STATUS_LABELS[status] ?? status
  const cls =
    status === 'active'
      ? 'badge-success'
      : status === 'terminated'
        ? 'badge-error'
        : status === 'renewed'
          ? 'badge-info'
          : 'badge-ghost'
  return <span className={`badge ${cls}`}>{label}</span>
}

export function LeaseTypeBadge({ type }: { type: Lease['type'] }): React.ReactElement {
  const label = LEASE_TYPE_LABELS[type] ?? type
  return <span className="badge badge-outline">{label}</span>
}

export function DepositStatusBadge({
  status,
}: {
  status: Lease['depositStatus']
}): React.ReactElement {
  const label = DEPOSIT_STATUS_LABELS[status] ?? status
  const cls =
    status === 'collected'
      ? 'badge-success'
      : status === 'returned'
        ? 'badge-info'
        : status === 'partially_returned'
          ? 'badge-warning'
          : 'badge-ghost'
  return <span className={`badge badge-sm ${cls}`}>{label}</span>
}

function CreateLeaseModal({
  modalRef,
  properties,
  tenants,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  properties: Property[]
  tenants: Tenant[]
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LeaseCreateFormInput, unknown, LeaseCreateFormOutput>({
    resolver: zodResolver(leaseCreateSchema),
    defaultValues: {
      type: 'residential',
      chargesAmount: 0,
      paymentDay: 1,
      managedByThirdParty: false,
    },
  })

  const createMutation = useMutation({
    mutationFn: async (input: LeaseCreateFormOutput) =>
      unwrap(api.post<Lease>('/api/v1/leases', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<LeaseCreateFormOutput> = (values) => {
    createMutation.mutate(values)
  }

  const watchedPropertyId = watch('propertyId')
  const watchedRentAmount = watch('rentAmount')
  const rentControlCheck = useRentControlCheck(watchedPropertyId, watchedRentAmount, properties)

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Nouveau bail</h3>

        {createMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : 'Erreur lors de la création'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="lease-propertyId">
                <span className="label-text">Propriété</span>
              </label>
              <select
                id="lease-propertyId"
                className="select select-bordered w-full"
                {...register('propertyId')}
              >
                <option value="">— Sélectionnez —</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.name}
                  </option>
                ))}
              </select>
              {errors.propertyId && (
                <span className="label-text-alt text-error mt-1">{errors.propertyId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-tenantId">
                <span className="label-text">Locataire</span>
              </label>
              <select
                id="lease-tenantId"
                className="select select-bordered w-full"
                {...register('tenantId')}
              >
                <option value="">— Sélectionnez —</option>
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.firstName} {tenant.lastName}
                  </option>
                ))}
              </select>
              {errors.tenantId && (
                <span className="label-text-alt text-error mt-1">{errors.tenantId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-type">
                <span className="label-text">Type de bail</span>
              </label>
              <select
                id="lease-type"
                className="select select-bordered w-full"
                {...register('type')}
              >
                {LEASE_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {LEASE_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-paymentDay">
                <span className="label-text">Jour de paiement (1-31)</span>
              </label>
              <input
                id="lease-paymentDay"
                type="number"
                min={1}
                max={31}
                className="input input-bordered w-full"
                {...register('paymentDay', { valueAsNumber: true })}
              />
              {errors.paymentDay && (
                <span className="label-text-alt text-error mt-1">{errors.paymentDay.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-startDate">
                <span className="label-text">Date de début</span>
              </label>
              <input
                id="lease-startDate"
                type="date"
                className="input input-bordered w-full"
                {...register('startDate')}
              />
              {errors.startDate && (
                <span className="label-text-alt text-error mt-1">{errors.startDate.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-endDate">
                <span className="label-text">Date de fin (optionnel)</span>
              </label>
              <input
                id="lease-endDate"
                type="date"
                className="input input-bordered w-full"
                {...register('endDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : v),
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-rentAmount">
                <span className="label-text">Loyer (€)</span>
              </label>
              <input
                id="lease-rentAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('rentAmount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              {errors.rentAmount && (
                <span className="label-text-alt text-error mt-1">{errors.rentAmount.message}</span>
              )}
              {rentControlCheck && (
                <div
                  className={`text-xs mt-1 p-2 rounded ${
                    rentControlCheck.status === 'over_limit'
                      ? 'bg-error/10 text-error'
                      : rentControlCheck.status === 'at_limit'
                        ? 'bg-warning/10 text-warning'
                        : rentControlCheck.status === 'compliant'
                          ? 'bg-success/10 text-success'
                          : 'bg-info/10 text-info'
                  }`}
                >
                  {rentControlCheck.message}
                </div>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-chargesAmount">
                <span className="label-text">Charges (€)</span>
              </label>
              <input
                id="lease-chargesAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('chargesAmount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-depositAmount">
                <span className="label-text">Dépôt de garantie (€)</span>
              </label>
              <input
                id="lease-depositAmount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('depositAmount', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100),
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="lease-indexationType">
                <span className="label-text">Indexation</span>
              </label>
              <select
                id="lease-indexationType"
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

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="lease-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="lease-notes"
                className="textarea textarea-bordered w-full"
                rows={3}
                {...register('notes')}
              />
            </div>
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
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Créer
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

function useRentControlCheck(
  propertyId: string | undefined,
  rentAmountCents: number | undefined,
  properties: Property[],
): RentControlResult | null {
  const property = properties.find((p) => p.id === propertyId)
  const rent = rentAmountCents ?? 0

  const { data } = useQuery({
    queryKey: ['rent-control-check', propertyId, rent],
    queryFn: () =>
      unwrap(
        api.post<RentControlResult>('/api/v1/leases/rent-control/check', {
          postalCode: property?.postalCode ?? '',
          propertyType: property?.type ?? 'apartment',
          rooms: property?.rooms ?? null,
          surfaceM2: property?.surfaceM2 ?? null,
          rentAmountCents: rent,
        }),
      ),
    enabled: Boolean(property && rent > 0),
    staleTime: 30_000,
  })

  return data?.applicable ? data : null
}
