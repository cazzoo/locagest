import { zodResolver } from '@hookform/resolvers/zod'
import {
  CHARGE_CATEGORIES,
  CHARGE_CATEGORY_LABELS,
  type Charge,
  chargeCreateSchema,
  chargeUpdateSchema,
  type Lease,
  type Property,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileSpreadsheet, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

const PAID_BY_OPTIONS = ['owner', 'tenant', 'manager'] as const
const PAID_BY_LABELS: Record<(typeof PAID_BY_OPTIONS)[number], string> = {
  owner: 'Propriétaire',
  tenant: 'Locataire',
  manager: 'Gestionnaire',
}

const RECURRENCE_OPTIONS = ['monthly', 'quarterly', 'annual'] as const
const RECURRENCE_LABELS: Record<(typeof RECURRENCE_OPTIONS)[number], string> = {
  monthly: 'Mensuelle',
  quarterly: 'Trimestrielle',
  annual: 'Annuelle',
}

interface ChargeFilters {
  propertyId: string
  category: string
}

function buildQueryString(filters: ChargeFilters): string {
  const params = new URLSearchParams()
  if (filters.propertyId) params.set('propertyId', filters.propertyId)
  if (filters.category) params.set('category', filters.category)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

function toDateInputValue(value: Date | string | null | undefined): string {
  if (value == null) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

export function ChargeListPage(): React.ReactElement {
  const createModalRef = useRef<HTMLDialogElement>(null)
  const editModalRef = useRef<HTMLDialogElement>(null)
  const [filters, setFilters] = useState<ChargeFilters>({ propertyId: '', category: '' })
  const [selectedCharge, setSelectedCharge] = useState<Charge | null>(null)

  const propertiesQuery = useQuery({
    queryKey: ['properties'],
    queryFn: () => unwrap(api.get<Property[]>('/api/v1/properties')),
  })

  const leasesQuery = useQuery({
    queryKey: ['leases'],
    queryFn: () => unwrap(api.get<Lease[]>('/api/v1/leases')),
  })

  const chargesQuery = useQuery({
    queryKey: ['charges', filters],
    queryFn: () => unwrap(api.get<Charge[]>(`/api/v1/charges${buildQueryString(filters)}`)),
  })

  const propertyMap = useMemo(
    () => new Map((propertiesQuery.data ?? []).map((p) => [p.id, p])),
    [propertiesQuery.data],
  )

  const properties = propertiesQuery.data ?? []

  const openEditModal = (charge: Charge): void => {
    setSelectedCharge(charge)
    editModalRef.current?.showModal()
  }

  const closeEditModal = (): void => {
    setSelectedCharge(null)
    editModalRef.current?.close()
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Charges</h1>
          <p className="text-sm text-base-content/60">
            Gérez les dépenses liées à vos biens immobiliers
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => createModalRef.current?.showModal()}
          disabled={properties.length === 0}
          title={
            properties.length === 0
              ? 'Créez au moins une propriété avant d’ajouter une charge'
              : undefined
          }
        >
          <Plus className="w-4 h-4" />
          Nouvelle charge
        </button>
      </header>

      <ChargeFiltersBar filters={filters} onChange={setFilters} properties={properties} />

      <ChargeListContent query={chargesQuery} propertyMap={propertyMap} onEdit={openEditModal} />

      <CreateChargeModal
        modalRef={createModalRef}
        properties={properties}
        leases={leasesQuery.data ?? []}
      />

      <EditChargeModal
        key={selectedCharge?.id ?? 'none'}
        modalRef={editModalRef}
        charge={selectedCharge}
        properties={properties}
        leases={leasesQuery.data ?? []}
        onClose={closeEditModal}
      />
    </div>
  )
}

function ChargeFiltersBar({
  filters,
  onChange,
  properties,
}: {
  filters: ChargeFilters
  onChange: (filters: ChargeFilters) => void
  properties: Property[]
}): React.ReactElement {
  const hasFilters = Boolean(filters.propertyId || filters.category)

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="form-control">
            <label className="label" htmlFor="charge-filter-property">
              <span className="label-text">Propriété</span>
            </label>
            <select
              id="charge-filter-property"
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
            <label className="label" htmlFor="charge-filter-category">
              <span className="label-text">Catégorie</span>
            </label>
            <select
              id="charge-filter-category"
              className="select select-bordered w-full"
              value={filters.category}
              onChange={(e) => onChange({ ...filters, category: e.target.value })}
            >
              <option value="">Toutes</option>
              {CHARGE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CHARGE_CATEGORY_LABELS[category] ?? category}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="form-control">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onChange({ propertyId: '', category: '' })}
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

function ChargeListContent({
  query,
  propertyMap,
  onEdit,
}: {
  query: ReturnType<typeof useQuery<Charge[]>>
  propertyMap: Map<string, Property>
  onEdit: (charge: Charge) => void
}): React.ReactElement {
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(api.delete<null>(`/api/v1/charges/${id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charges'] })
    },
  })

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
          Erreur lors du chargement des charges :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const charges = query.data ?? []

  if (charges.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <FileSpreadsheet className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucune charge</h2>
          <p className="text-base-content/60">
            Aucune charge ne correspond aux critères sélectionnés.
          </p>
        </div>
      </div>
    )
  }

  const handleDelete = (charge: Charge): void => {
    if (
      window.confirm(
        `Supprimer la charge « ${charge.description} » d'un montant de ${formatCurrency(
          charge.amount,
        )} ?`,
      )
    ) {
      deleteMutation.mutate(charge.id)
    }
  }

  return (
    <div className="card bg-base-100 border border-base-300">
      {deleteMutation.isError && (
        <div className="alert alert-error m-4">
          <span>
            {deleteMutation.error instanceof Error
              ? deleteMutation.error.message
              : 'Erreur lors de la suppression'}
          </span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="table table-zebra">
          <thead>
            <tr>
              <th>Date</th>
              <th>Propriété</th>
              <th>Catégorie</th>
              <th>Description</th>
              <th>Montant</th>
              <th>Payée par</th>
              <th>Déductible</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {charges.map((charge) => {
              const property = propertyMap.get(charge.propertyId)
              return (
                <tr key={charge.id} className="hover">
                  <td>{formatDate(charge.date)}</td>
                  <td>
                    {property ? (
                      <Link to={`/properties/${property.id}`} className="link link-hover">
                        {property.name}
                      </Link>
                    ) : (
                      <span className="text-base-content/50">Propriété supprimée</span>
                    )}
                  </td>
                  <td>
                    <ChargeCategoryBadge category={charge.category} />
                  </td>
                  <td className="font-medium">{charge.description}</td>
                  <td className="font-mono">{formatCurrency(charge.amount)}</td>
                  <td>{charge.paidBy ? PAID_BY_LABELS[charge.paidBy] : '—'}</td>
                  <td>
                    {charge.isDeductible ? (
                      <span className="badge badge-success badge-sm">Oui</span>
                    ) : (
                      <span className="badge badge-ghost badge-sm">Non</span>
                    )}
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onEdit(charge)}
                        aria-label="Modifier"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-error"
                        onClick={() => handleDelete(charge)}
                        disabled={deleteMutation.isPending}
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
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

export function ChargeCategoryBadge({
  category,
}: {
  category: Charge['category']
}): React.ReactElement {
  const label = CHARGE_CATEGORY_LABELS[category] ?? category
  return <span className="badge badge-outline">{label}</span>
}

type ChargeCreateInput = z.input<typeof chargeCreateSchema>
type ChargeCreateOutput = z.output<typeof chargeCreateSchema>

function CreateChargeModal({
  modalRef,
  properties,
  leases,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  properties: Property[]
  leases: Lease[]
}): React.ReactElement {
  const queryClient = useQueryClient()
  const today = new Date()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ChargeCreateInput, unknown, ChargeCreateOutput>({
    resolver: zodResolver(chargeCreateSchema),
    defaultValues: {
      propertyId: '',
      category: 'electricity',
      description: '',
      amount: 0,
      date: today,
      isDeductible: false,
      isRecurring: false,
      paidBy: 'owner',
    },
  })

  const isRecurring = watch('isRecurring')
  const selectedPropertyId = watch('propertyId')

  const filteredLeases = useMemo(
    () => leases.filter((l) => !selectedPropertyId || l.propertyId === selectedPropertyId),
    [leases, selectedPropertyId],
  )

  const createMutation = useMutation({
    mutationFn: async (input: ChargeCreateOutput) =>
      unwrap(api.post<Charge>('/api/v1/charges', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charges'] })
      reset({
        propertyId: '',
        category: 'electricity',
        description: '',
        amount: 0,
        date: new Date(),
        isDeductible: false,
        isRecurring: false,
        paidBy: 'owner',
      })
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<ChargeCreateOutput> = (values) => {
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Nouvelle charge</h3>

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
              <label className="label" htmlFor="charge-propertyId">
                <span className="label-text">Propriété</span>
              </label>
              <select
                id="charge-propertyId"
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
              <label className="label" htmlFor="charge-leaseId">
                <span className="label-text">Bail (optionnel)</span>
              </label>
              <select
                id="charge-leaseId"
                className="select select-bordered w-full"
                {...register('leaseId', {
                  setValueAs: (v: string) => (v === '' ? undefined : v),
                })}
              >
                <option value="">Aucun</option>
                {filteredLeases.map((lease) => (
                  <option key={lease.id} value={lease.id}>
                    Bail #{lease.id.slice(0, 8)} — {formatDate(lease.startDate)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="charge-category">
                <span className="label-text">Catégorie</span>
              </label>
              <select
                id="charge-category"
                className="select select-bordered w-full"
                {...register('category')}
              >
                {CHARGE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CHARGE_CATEGORY_LABELS[category] ?? category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <span className="label-text-alt text-error mt-1">{errors.category.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="charge-amount">
                <span className="label-text">Montant (€)</span>
              </label>
              <input
                id="charge-amount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('amount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              {errors.amount && (
                <span className="label-text-alt text-error mt-1">{errors.amount.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="charge-date">
                <span className="label-text">Date</span>
              </label>
              <input
                id="charge-date"
                type="date"
                defaultValue={toDateInputValue(today)}
                className="input input-bordered w-full"
                {...register('date', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
              {errors.date && (
                <span className="label-text-alt text-error mt-1">{errors.date.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="charge-paidBy">
                <span className="label-text">Payée par</span>
              </label>
              <select
                id="charge-paidBy"
                className="select select-bordered w-full"
                {...register('paidBy')}
              >
                {PAID_BY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {PAID_BY_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="charge-description">
                <span className="label-text">Description</span>
              </label>
              <input
                id="charge-description"
                type="text"
                className="input input-bordered w-full"
                {...register('description')}
              />
              {errors.description && (
                <span className="label-text-alt text-error mt-1">{errors.description.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('isDeductible')}
                />
                <span className="label-text">Déductible des impôts</span>
              </label>
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('isRecurring')}
                />
                <span className="label-text">Charge récurrente</span>
              </label>
            </div>

            {isRecurring && (
              <div className="form-control md:col-span-2">
                <label className="label" htmlFor="charge-recurrence">
                  <span className="label-text">Périodicité</span>
                </label>
                <select
                  id="charge-recurrence"
                  className="select select-bordered w-full"
                  {...register('recurrencePeriod', {
                    setValueAs: (v: string) =>
                      v === '' ? undefined : (v as (typeof RECURRENCE_OPTIONS)[number]),
                  })}
                >
                  <option value="">— Sélectionnez —</option>
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {RECURRENCE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="charge-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="charge-notes"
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
                createMutation.reset()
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

type ChargeUpdateInput = z.input<typeof chargeUpdateSchema>
type ChargeUpdateOutput = z.output<typeof chargeUpdateSchema>

function EditChargeModal({
  modalRef,
  charge,
  properties,
  leases,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  charge: Charge | null
  properties: Property[]
  leases: Lease[]
  onClose: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ChargeUpdateInput, unknown, ChargeUpdateOutput>({
    resolver: zodResolver(chargeUpdateSchema),
    defaultValues: {
      propertyId: charge?.propertyId,
      leaseId: charge?.leaseId ?? undefined,
      category: charge?.category,
      description: charge?.description,
      amount: charge?.amount != null ? charge.amount / 100 : 0,
      date: charge?.date,
      isDeductible: charge?.isDeductible,
      isRecurring: charge?.isRecurring,
      recurrencePeriod: charge?.recurrencePeriod ?? undefined,
      paidBy: charge?.paidBy ?? 'owner',
      notes: charge?.notes ?? '',
    },
  })

  const isRecurring = watch('isRecurring')
  const selectedPropertyId = watch('propertyId')

  const filteredLeases = useMemo(
    () => leases.filter((l) => !selectedPropertyId || l.propertyId === selectedPropertyId),
    [leases, selectedPropertyId],
  )

  useEffect(() => {
    if (charge) {
      reset({
        propertyId: charge.propertyId,
        leaseId: charge.leaseId ?? undefined,
        category: charge.category,
        description: charge.description,
        amount: charge.amount,
        date: charge.date,
        isDeductible: charge.isDeductible,
        isRecurring: charge.isRecurring,
        recurrencePeriod: charge.recurrencePeriod ?? undefined,
        paidBy: charge.paidBy ?? 'owner',
        notes: charge.notes ?? '',
      })
    }
  }, [charge, reset])

  const updateMutation = useMutation({
    mutationFn: async (input: ChargeUpdateOutput) => {
      if (!charge) throw new Error('Aucune charge sélectionnée')
      return unwrap(api.put<Charge>(`/api/v1/charges/${charge.id}`, input))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charges'] })
      onClose()
    },
  })

  const onSubmit: SubmitHandler<ChargeUpdateOutput> = (values) => {
    updateMutation.mutate(values)
  }

  if (!charge) {
    return (
      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <p>Aucune charge sélectionnée.</p>
          <div className="modal-action">
            <button type="button" className="btn" onClick={onClose}>
              Fermer
            </button>
          </div>
        </div>
      </dialog>
    )
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Modifier la charge</h3>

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
              <label className="label" htmlFor="edit-charge-propertyId">
                <span className="label-text">Propriété</span>
              </label>
              <select
                id="edit-charge-propertyId"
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
              <label className="label" htmlFor="edit-charge-leaseId">
                <span className="label-text">Bail (optionnel)</span>
              </label>
              <select
                id="edit-charge-leaseId"
                className="select select-bordered w-full"
                {...register('leaseId', {
                  setValueAs: (v: string) => (v === '' ? undefined : v),
                })}
              >
                <option value="">Aucun</option>
                {filteredLeases.map((lease) => (
                  <option key={lease.id} value={lease.id}>
                    Bail #{lease.id.slice(0, 8)} — {formatDate(lease.startDate)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="edit-charge-category">
                <span className="label-text">Catégorie</span>
              </label>
              <select
                id="edit-charge-category"
                className="select select-bordered w-full"
                {...register('category')}
              >
                {CHARGE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CHARGE_CATEGORY_LABELS[category] ?? category}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="edit-charge-amount">
                <span className="label-text">Montant (€)</span>
              </label>
              <input
                id="edit-charge-amount"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('amount', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              {errors.amount && (
                <span className="label-text-alt text-error mt-1">{errors.amount.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="edit-charge-date">
                <span className="label-text">Date</span>
              </label>
              <input
                id="edit-charge-date"
                type="date"
                defaultValue={toDateInputValue(charge.date)}
                className="input input-bordered w-full"
                {...register('date', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
              {errors.date && (
                <span className="label-text-alt text-error mt-1">{errors.date.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="edit-charge-paidBy">
                <span className="label-text">Payée par</span>
              </label>
              <select
                id="edit-charge-paidBy"
                className="select select-bordered w-full"
                {...register('paidBy')}
              >
                {PAID_BY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {PAID_BY_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="edit-charge-description">
                <span className="label-text">Description</span>
              </label>
              <input
                id="edit-charge-description"
                type="text"
                className="input input-bordered w-full"
                {...register('description')}
              />
              {errors.description && (
                <span className="label-text-alt text-error mt-1">{errors.description.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('isDeductible')}
                />
                <span className="label-text">Déductible des impôts</span>
              </label>
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('isRecurring')}
                />
                <span className="label-text">Charge récurrente</span>
              </label>
            </div>

            {isRecurring && (
              <div className="form-control md:col-span-2">
                <label className="label" htmlFor="edit-charge-recurrence">
                  <span className="label-text">Périodicité</span>
                </label>
                <select
                  id="edit-charge-recurrence"
                  className="select select-bordered w-full"
                  {...register('recurrencePeriod', {
                    setValueAs: (v: string) =>
                      v === '' ? undefined : (v as (typeof RECURRENCE_OPTIONS)[number]),
                  })}
                >
                  <option value="">— Sélectionnez —</option>
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {RECURRENCE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="edit-charge-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="edit-charge-notes"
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
                updateMutation.reset()
                onClose()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Enregistrer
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
