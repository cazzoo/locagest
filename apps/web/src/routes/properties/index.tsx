import { zodResolver } from '@hookform/resolvers/zod'
import {
  type Lease,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
  type Property,
  propertyCreateSchema,
  type RentPayment,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, MapPin, Maximize2, Plus, Users } from 'lucide-react'
import { useRef } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatNumber } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type PropertyCreateFormInput = z.input<typeof propertyCreateSchema>
type PropertyCreateFormOutput = z.output<typeof propertyCreateSchema>

interface PropertyOwnerLink {
  propertyId: string
  ownerId: string
  ownershipPct: number
  isPrimary: boolean
  owner: { id: string; name: string; type: string }
}

interface PropertyWithOwners extends Property {
  owners: PropertyOwnerLink[]
}

export function PropertyListPage(): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const propertiesQuery = useQuery({
    queryKey: ['properties'],
    queryFn: () => unwrap(api.get<PropertyWithOwners[]>('/api/v1/properties')),
  })
  const leasesQuery = useQuery({
    queryKey: ['properties-leases-summary'],
    queryFn: () => unwrap(api.get<Lease[]>(`/api/v1/leases`)),
  })
  const paymentsQuery = useQuery({
    queryKey: ['properties-rent-status', new Date().getFullYear(), new Date().getMonth() + 1],
    queryFn: () =>
      unwrap(
        api.get<RentPayment[]>(
          `/api/v1/rent?periodYear=${new Date().getFullYear()}&periodMonth=${new Date().getMonth() + 1}`,
        ),
      ),
  })

  const activeLeaseByProperty = new Map<string, string>()
  for (const lease of leasesQuery.data ?? []) {
    if (lease.status === 'active') activeLeaseByProperty.set(lease.propertyId, lease.id)
  }
  const rentStatusByLease = new Map<string, RentPayment['status']>()
  for (const payment of paymentsQuery.data ?? []) {
    rentStatusByLease.set(payment.leaseId, payment.status)
  }
  const rentStatusByProperty = new Map<string, RentPayment['status'] | undefined>()
  for (const [propertyId, leaseId] of activeLeaseByProperty) {
    rentStatusByProperty.set(propertyId, rentStatusByLease.get(leaseId))
  }

  const occupiedPropertyIds = new Set(activeLeaseByProperty.keys())

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Propriétés</h1>
          <p className="text-sm text-base-content/60">
            Vos biens immobiliers (appartements, maisons, locaux)
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => modalRef.current?.showModal()}
        >
          <Plus className="w-4 h-4" />
          Nouvelle propriété
        </button>
      </header>

      <PropertyListContent
        query={propertiesQuery}
        occupiedPropertyIds={occupiedPropertyIds}
        rentStatusByProperty={rentStatusByProperty}
      />

      <CreatePropertyModal modalRef={modalRef} />
    </div>
  )
}

function PropertyListContent({
  query,
  occupiedPropertyIds,
  rentStatusByProperty,
}: {
  query: ReturnType<typeof useQuery<PropertyWithOwners[]>>
  occupiedPropertyIds: Set<string>
  rentStatusByProperty: Map<string, RentPayment['status'] | undefined>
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
          Erreur lors du chargement des propriétés :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const properties = query.data ?? []

  if (properties.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <Building2 className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucune propriété</h2>
          <p className="text-base-content/60">
            Commencez par ajouter votre premier bien immobilier.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {properties.map((property) => (
        <PropertyCard
          key={property.id}
          property={property}
          isVacant={!occupiedPropertyIds.has(property.id)}
          rentStatus={rentStatusByProperty.get(property.id)}
        />
      ))}
    </div>
  )
}

const RENT_STATUS_BADGE: Record<string, string> = {
  pending: 'badge-warning',
  partial: 'badge-warning',
  late: 'badge-error',
  paid: 'badge-success',
  cancelled: 'badge-ghost',
}

const RENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Loyer en attente',
  partial: 'Loyer partiel',
  late: 'Loyer en retard',
  paid: 'Loyer payé',
  cancelled: 'Annulé',
}

export function PropertyCard({
  property,
  isVacant,
  rentStatus,
}: {
  property: PropertyWithOwners
  isVacant?: boolean
  rentStatus?: RentPayment['status']
}): React.ReactElement {
  return (
    <Link
      to={`/properties/${property.id}`}
      className="card bg-base-100 border border-base-300 hover:shadow-lg transition-shadow"
    >
      <div className="card-body">
        <div className="flex items-start justify-between gap-2">
          <h2 className="card-title text-base">{property.name}</h2>
          <div className="flex items-center gap-1 flex-wrap justify-end">
            {isVacant && <span className="badge badge-error badge-sm">Vacant</span>}
            {rentStatus && !isVacant && (
              <span className={`badge badge-sm ${RENT_STATUS_BADGE[rentStatus] ?? 'badge-ghost'}`}>
                {RENT_STATUS_LABEL[rentStatus] ?? rentStatus}
              </span>
            )}
            <span className="badge badge-outline">
              {PROPERTY_TYPE_LABELS[property.type] ?? property.type}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 text-sm text-base-content/70">
          <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            {property.address}
            <br />
            {property.postalCode} {property.city}
          </span>
        </div>

        {property.owners.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-base-content/70">
            <Users className="w-4 h-4 shrink-0" />
            <span>
              {property.owners.map((o) => o.owner.name).join(', ')}
              {property.owners.length > 1 && (
                <span className="text-base-content/50 ml-1">
                  ({property.owners.map((o) => `${o.ownershipPct}%`).join(' / ')})
                </span>
              )}
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-3 mt-2 text-sm">
          {property.surfaceM2 != null && (
            <div className="flex items-center gap-1 text-base-content/70">
              <Maximize2 className="w-3.5 h-3.5" />
              {formatNumber(property.surfaceM2)} m²
            </div>
          )}
          {property.rooms != null && (
            <div className="badge badge-ghost badge-sm">
              {property.rooms} pièce{property.rooms > 1 ? 's' : ''}
            </div>
          )}
          {property.bedrooms != null && (
            <div className="badge badge-ghost badge-sm">
              {property.bedrooms} chambre{property.bedrooms > 1 ? 's' : ''}
            </div>
          )}
          {property.dpeClass && <DpeBadge value={property.dpeClass} />}
        </div>
      </div>
    </Link>
  )
}

const DPE_COLOR: Record<string, string> = {
  A: 'bg-green-600 text-white',
  B: 'bg-green-500 text-white',
  C: 'bg-lime-500 text-white',
  D: 'bg-yellow-400 text-black',
  E: 'bg-orange-400 text-white',
  F: 'bg-orange-600 text-white',
  G: 'bg-red-600 text-white',
}

export function DpeBadge({ value }: { value: string }): React.ReactElement {
  const cls = DPE_COLOR[value] ?? 'bg-base-300 text-base-content'
  return <span className={`badge badge-sm font-bold ${cls}`}>DPE {value}</span>
}

function CreatePropertyModal({
  modalRef,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PropertyCreateFormInput, unknown, PropertyCreateFormOutput>({
    resolver: zodResolver(propertyCreateSchema),
    defaultValues: {
      name: '',
      address: '',
      city: '',
      postalCode: '',
      country: 'FR',
      type: 'apartment',
      managedByThirdParty: false,
    },
  })

  const createMutation = useMutation({
    mutationFn: async (input: PropertyCreateFormOutput) =>
      unwrap(api.post<Property>('/api/v1/properties', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<PropertyCreateFormOutput> = (values) => {
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Nouvelle propriété</h3>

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
            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="prop-name">
                <span className="label-text">Nom du bien</span>
              </label>
              <input
                id="prop-name"
                type="text"
                placeholder="Ex. Appartement Rue de la Paix"
                className="input input-bordered w-full"
                {...register('name')}
              />
              {errors.name && (
                <span className="label-text-alt text-error mt-1">{errors.name.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-type">
                <span className="label-text">Type</span>
              </label>
              <select
                id="prop-type"
                className="select select-bordered w-full"
                {...register('type')}
              >
                {PROPERTY_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {PROPERTY_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-surface">
                <span className="label-text">Surface (m²)</span>
              </label>
              <input
                id="prop-surface"
                type="number"
                step="0.01"
                min={0}
                className="input input-bordered w-full"
                {...register('surfaceM2', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="prop-address">
                <span className="label-text">Adresse</span>
              </label>
              <input
                id="prop-address"
                type="text"
                className="input input-bordered w-full"
                {...register('address')}
              />
              {errors.address && (
                <span className="label-text-alt text-error mt-1">{errors.address.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-postalCode">
                <span className="label-text">Code postal</span>
              </label>
              <input
                id="prop-postalCode"
                type="text"
                inputMode="numeric"
                pattern="\d{5}"
                className="input input-bordered w-full"
                {...register('postalCode')}
              />
              {errors.postalCode && (
                <span className="label-text-alt text-error mt-1">{errors.postalCode.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-city">
                <span className="label-text">Ville</span>
              </label>
              <input
                id="prop-city"
                type="text"
                className="input input-bordered w-full"
                {...register('city')}
              />
              {errors.city && (
                <span className="label-text-alt text-error mt-1">{errors.city.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-rooms">
                <span className="label-text">Pièces</span>
              </label>
              <input
                id="prop-rooms"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('rooms', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="prop-bedrooms">
                <span className="label-text">Chambres</span>
              </label>
              <input
                id="prop-bedrooms"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('bedrooms', { valueAsNumber: true })}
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
