import { zodResolver } from '@hookform/resolvers/zod'
import {
  DPE_CLASSES,
  OWNER_TYPE_LABELS,
  type Owner,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
  type Property,
  propertyUpdateSchema,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FileText, Star, Trash2, UserPlus, Wallet } from 'lucide-react'
import { useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate, formatNumber } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { DpeBadge } from './index.tsx'

type PropertyUpdateFormInput = z.input<typeof propertyUpdateSchema>
type PropertyUpdateFormOutput = z.output<typeof propertyUpdateSchema>

interface SciMember {
  id: string
  sciId: string
  memberName: string
  memberType: string
  partsSociales: number | null
  ownershipPct: number | null
}

interface PropertyOwnerLink {
  propertyId: string
  ownerId: string
  ownershipPct: number
  acquisitionDate: string | null
  purchasePrice: number | null
  isPrimary: boolean
  owner: Owner
  members: SciMember[]
}

interface PropertyWithOwners extends Property {
  owners: PropertyOwnerLink[]
}

const addOwnerSchema = z.object({
  ownerId: z.string().min(1, 'Sélectionnez un propriétaire'),
  ownershipPct: z.number().int().min(1).max(100),
  isPrimary: z.boolean().default(false),
})

type AddOwnerFormInput = z.input<typeof addOwnerSchema>
type AddOwnerFormOutput = z.output<typeof addOwnerSchema>

type TabKey = 'info' | 'owners' | 'documents' | 'finances'

export function PropertyDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<TabKey>('info')

  const propertyQuery = useQuery({
    queryKey: ['properties', id],
    queryFn: () => unwrap(api.get<PropertyWithOwners>(`/api/v1/properties/${id}`)),
    enabled: typeof id === 'string' && id.length > 0,
  })

  if (propertyQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (propertyQuery.isError || !propertyQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/properties" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {propertyQuery.error instanceof Error
              ? propertyQuery.error.message
              : 'Propriété introuvable'}
          </span>
        </div>
      </div>
    )
  }

  const property = propertyQuery.data

  return (
    <div className="space-y-6">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <Link to="/properties" className="link link-hover">
              Propriétés
            </Link>
          </li>
          <li className="text-base-content/60">{property.name}</li>
        </ul>
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            {property.name}
            <span className="badge badge-outline">
              {PROPERTY_TYPE_LABELS[property.type] ?? property.type}
            </span>
          </h1>
          <p className="text-sm text-base-content/60">
            {property.address}, {property.postalCode} {property.city}
          </p>
        </div>
        <DeletePropertyButton propertyId={property.id} />
      </div>

      <PropertyStats property={property} />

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
          className={`tab ${activeTab === 'owners' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('owners')}
        >
          Propriétaires ({property.owners.length})
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'documents' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('documents')}
        >
          <FileText className="w-4 h-4 inline mr-1" />
          Documents
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'finances' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('finances')}
        >
          <Wallet className="w-4 h-4 inline mr-1" />
          Finances
        </button>
      </div>

      {activeTab === 'info' && <PropertyInfoTab property={property} />}
      {activeTab === 'owners' && <PropertyOwnersTab property={property} />}
      {activeTab === 'documents' && <PropertyDocumentsTab propertyId={property.id} />}
      {activeTab === 'finances' && <PropertyFinancesTab propertyId={property.id} />}
    </div>
  )
}

function PropertyStats({ property }: { property: PropertyWithOwners }): React.ReactElement {
  return (
    <div className="stats shadow w-full">
      <div className="stat">
        <div className="stat-title">Surface</div>
        <div className="stat-value text-primary">
          {property.surfaceM2 != null ? `${formatNumber(property.surfaceM2)} m²` : '—'}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">Pièces</div>
        <div className="stat-value">{property.rooms ?? '—'}</div>
        <div className="stat-desc">
          dont {property.bedrooms ?? '—'} chambre{(property.bedrooms ?? 0) > 1 ? 's' : ''}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">DPE</div>
        <div className="stat-value">
          {property.dpeClass ? <DpeBadge value={property.dpeClass} /> : '—'}
        </div>
        <div className="stat-desc">{formatDate(property.dpeDate)}</div>
      </div>
      <div className="stat">
        <div className="stat-title">Occupation</div>
        <OccupationStatus propertyId={property.id} />
      </div>
      <div className="stat">
        <div className="stat-title">Propriétaires</div>
        <div className="stat-value text-secondary">{property.owners.length}</div>
        <div className="stat-desc">{property.owners.map((o) => o.owner.name).join(', ')}</div>
      </div>
    </div>
  )
}

function OccupationStatus({ propertyId }: { propertyId: string }): React.ReactElement {
  interface LeaseSummary {
    id: string
    status: string
    tenantId: string
    startDate: string | null
    endDate: string | null
  }
  interface TenantSummary {
    id: string
    firstName: string
    lastName: string
  }
  interface PaymentSummary {
    id: string
    leaseId: string
    status: 'pending' | 'partial' | 'paid' | 'late' | 'cancelled'
    periodYear: number
    periodMonth: number
  }

  const { data: leases = [] } = useQuery({
    queryKey: ['property-occupation', propertyId],
    queryFn: () => unwrap(api.get<LeaseSummary[]>(`/api/v1/leases?propertyId=${propertyId}`)),
  })
  const { data: tenants = [] } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => unwrap(api.get<TenantSummary[]>('/api/v1/tenants')),
  })
  const now = new Date()
  const { data: currentPayments = [] } = useQuery({
    queryKey: ['property-current-rent', propertyId, now.getFullYear(), now.getMonth() + 1],
    queryFn: () =>
      unwrap(
        api.get<PaymentSummary[]>(
          `/api/v1/rent?periodYear=${now.getFullYear()}&periodMonth=${now.getMonth() + 1}`,
        ),
      ),
  })

  const activeLease = leases.find((l) => l.status === 'active')
  if (!activeLease) {
    const lastTerminated = [...leases]
      .filter((l) => l.status === 'terminated' || l.status === 'renewed')
      .sort((a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''))[0]
    const vacantSince = lastTerminated?.endDate
    return (
      <>
        <div className="stat-value text-error">Vacant</div>
        <div className="stat-desc">
          {vacantSince ? `Depuis ${formatDate(vacantSince)}` : 'Aucun bail enregistré'}
        </div>
      </>
    )
  }

  const tenant = tenants.find((t) => t.id === activeLease.tenantId)
  const currentPayment = currentPayments.find((p) => p.leaseId === activeLease.id)
  const rentStatus = currentPayment?.status
  const rentLabel = rentStatus
    ? rentStatus === 'paid'
      ? 'Loyer payé'
      : rentStatus === 'late'
        ? 'Loyer en retard'
        : rentStatus === 'pending'
          ? 'Loyer en attente'
          : rentStatus === 'partial'
            ? 'Loyer partiel'
            : null
    : null
  const rentColor =
    rentStatus === 'paid'
      ? 'text-success'
      : rentStatus === 'late'
        ? 'text-error'
        : rentStatus === 'pending' || rentStatus === 'partial'
          ? 'text-warning'
          : ''

  return (
    <>
      <div className="stat-value text-success">Loué</div>
      <div className="stat-desc">
        {tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Locataire inconnu'}
        {rentLabel && <span className={`ml-1 ${rentColor}`}>· {rentLabel}</span>}
      </div>
    </>
  )
}

function PropertyInfoTab({ property }: { property: PropertyWithOwners }): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<PropertyUpdateFormInput, unknown, PropertyUpdateFormOutput>({
    resolver: zodResolver(propertyUpdateSchema),
    defaultValues: {
      name: property.name,
      address: property.address,
      addressComplement: property.addressComplement ?? '',
      city: property.city,
      postalCode: property.postalCode,
      country: property.country,
      type: property.type,
      surfaceM2: property.surfaceM2 ?? undefined,
      rooms: property.rooms ?? undefined,
      bedrooms: property.bedrooms ?? undefined,
      floor: property.floor ?? undefined,
      buildingYear: property.buildingYear ?? undefined,
      dpeClass: property.dpeClass ?? undefined,
      gasEmissionClass: property.gasEmissionClass ?? undefined,
      cadastralReference: property.cadastralReference ?? '',
      lotCopropriete: property.lotCopropriete ?? '',
      managedByThirdParty: property.managedByThirdParty,
      notes: property.notes ?? '',
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: PropertyUpdateFormOutput) =>
      unwrap(api.put<Property>(`/api/v1/properties/${property.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] })
      queryClient.invalidateQueries({ queryKey: ['properties', property.id] })
      reset({
        name: updated.name,
        address: updated.address,
        addressComplement: updated.addressComplement ?? '',
        city: updated.city,
        postalCode: updated.postalCode,
        country: updated.country,
        type: updated.type,
        surfaceM2: updated.surfaceM2 ?? undefined,
        rooms: updated.rooms ?? undefined,
        bedrooms: updated.bedrooms ?? undefined,
        floor: updated.floor ?? undefined,
        buildingYear: updated.buildingYear ?? undefined,
        dpeClass: updated.dpeClass ?? undefined,
        gasEmissionClass: updated.gasEmissionClass ?? undefined,
        cadastralReference: updated.cadastralReference ?? '',
        lotCopropriete: updated.lotCopropriete ?? '',
        managedByThirdParty: updated.managedByThirdParty,
        notes: updated.notes ?? '',
      })
    },
  })

  const onSubmit: SubmitHandler<PropertyUpdateFormOutput> = (values) => {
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
              <span>Propriété mise à jour</span>
            </div>
          )}

          <h2 className="font-semibold">Identification</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="p-name">
                <span className="label-text">Nom</span>
              </label>
              <input
                id="p-name"
                type="text"
                className="input input-bordered w-full"
                {...register('name')}
              />
              {errors.name && (
                <span className="label-text-alt text-error mt-1">{errors.name.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-type">
                <span className="label-text">Type</span>
              </label>
              <select id="p-type" className="select select-bordered w-full" {...register('type')}>
                {PROPERTY_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {PROPERTY_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-surface">
                <span className="label-text">Surface (m²)</span>
              </label>
              <input
                id="p-surface"
                type="number"
                step="0.01"
                min={0}
                className="input input-bordered w-full"
                {...register('surfaceM2', { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Adresse</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="p-address">
                <span className="label-text">Adresse</span>
              </label>
              <input
                id="p-address"
                type="text"
                className="input input-bordered w-full"
                {...register('address')}
              />
              {errors.address && (
                <span className="label-text-alt text-error mt-1">{errors.address.message}</span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="p-complement">
                <span className="label-text">Complément d'adresse</span>
              </label>
              <input
                id="p-complement"
                type="text"
                className="input input-bordered w-full"
                {...register('addressComplement')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-postalCode">
                <span className="label-text">Code postal</span>
              </label>
              <input
                id="p-postalCode"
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
              <label className="label" htmlFor="p-city">
                <span className="label-text">Ville</span>
              </label>
              <input
                id="p-city"
                type="text"
                className="input input-bordered w-full"
                {...register('city')}
              />
              {errors.city && (
                <span className="label-text-alt text-error mt-1">{errors.city.message}</span>
              )}
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Composition & diagnostic</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="p-rooms">
                <span className="label-text">Pièces</span>
              </label>
              <input
                id="p-rooms"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('rooms', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-bedrooms">
                <span className="label-text">Chambres</span>
              </label>
              <input
                id="p-bedrooms"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('bedrooms', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-floor">
                <span className="label-text">Étage</span>
              </label>
              <input
                id="p-floor"
                type="number"
                className="input input-bordered w-full"
                {...register('floor', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-buildingYear">
                <span className="label-text">Année de construction</span>
              </label>
              <input
                id="p-buildingYear"
                type="number"
                min={1800}
                max={2100}
                className="input input-bordered w-full"
                {...register('buildingYear', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-dpe">
                <span className="label-text">Classe DPE</span>
              </label>
              <select
                id="p-dpe"
                className="select select-bordered w-full"
                {...register('dpeClass')}
              >
                <option value="">—</option>
                {DPE_CLASSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-ges">
                <span className="label-text">Classe GES</span>
              </label>
              <select
                id="p-ges"
                className="select select-bordered w-full"
                {...register('gasEmissionClass')}
              >
                <option value="">—</option>
                {DPE_CLASSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Références</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="p-cadastre">
                <span className="label-text">Référence cadastrale</span>
              </label>
              <input
                id="p-cadastre"
                type="text"
                className="input input-bordered w-full"
                {...register('cadastralReference')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="p-lot">
                <span className="label-text">Lot de copropriété</span>
              </label>
              <input
                id="p-lot"
                type="text"
                className="input input-bordered w-full"
                {...register('lotCopropriete')}
              />
            </div>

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

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="p-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="p-notes"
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

function PropertyOwnersTab({ property }: { property: PropertyWithOwners }): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const queryClient = useQueryClient()

  const removeMutation = useMutation({
    mutationFn: async (ownerId: string) =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/properties/${property.id}/owners/${ownerId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties', property.id] })
    },
  })

  const totalPct = property.owners.reduce((sum, link) => sum + link.ownershipPct, 0)

  const OWNER_COLORS = [
    'bg-primary',
    'bg-secondary',
    'bg-accent',
    'bg-info',
    'bg-success',
    'bg-warning',
    'bg-error',
    'bg-purple-500',
    'bg-pink-500',
    'bg-teal-500',
  ]

  interface BarSegment {
    key: string
    label: string
    pct: number
    colorIdx: number
    isMember: boolean
    parentLabel: string
  }

  const segments: BarSegment[] = []
  for (const link of property.owners) {
    const hasMembers =
      (link.owner.type === 'sci' || link.owner.type === 'indivision') && link.members.length > 0
    if (hasMembers) {
      for (const member of link.members) {
        const memberPct = ((member.ownershipPct ?? 0) * link.ownershipPct) / 100
        segments.push({
          key: `${link.ownerId}-${member.id}`,
          label: member.memberName,
          pct: Math.round(memberPct * 10) / 10,
          colorIdx: segments.length,
          isMember: true,
          parentLabel: link.owner.name,
        })
      }
    } else {
      segments.push({
        key: link.ownerId,
        label: link.owner.name,
        pct: link.ownershipPct,
        colorIdx: segments.length,
        isMember: false,
        parentLabel: '',
      })
    }
  }

  const hasAnySegments = segments.length > 0

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-base-content/60">
          Détention totale : <span className="font-bold">{totalPct} %</span>
          {totalPct !== 100 && <span className="ml-2 text-warning">(devrait être 100 %)</span>}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => modalRef.current?.showModal()}
        >
          <UserPlus className="w-4 h-4" />
          Ajouter un propriétaire
        </button>
      </div>

      {hasAnySegments && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4 gap-3">
            <h3 className="font-semibold text-sm">Répartition de la détention</h3>
            <div className="flex rounded-full overflow-hidden h-6 bg-base-200">
              {segments.map((seg) => (
                <div
                  key={seg.key}
                  className={`${OWNER_COLORS[seg.colorIdx % OWNER_COLORS.length]} flex items-center justify-center text-xs font-bold text-white transition-all`}
                  style={{ width: `${seg.pct}%` }}
                  title={`${seg.isMember ? `${seg.parentLabel} — ` : ''}${seg.label} — ${seg.pct}%`}
                >
                  {seg.pct >= 8 ? `${Math.round(seg.pct)}%` : ''}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {segments.map((seg) => (
                <div key={seg.key} className="flex items-center gap-1.5 text-sm">
                  <span
                    className={`w-3 h-3 rounded-full shrink-0 ${OWNER_COLORS[seg.colorIdx % OWNER_COLORS.length]}`}
                  />
                  <span className="font-medium">{seg.label}</span>
                  {seg.isMember && (
                    <span className="text-base-content/40 text-xs">({seg.parentLabel})</span>
                  )}
                  <span className="text-base-content/50">{seg.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card bg-base-100 border border-base-300">
        {property.owners.length === 0 ? (
          <div className="card-body items-center text-center py-12">
            <p className="text-base-content/60">Aucun propriétaire associé à ce bien.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Type</th>
                  <th>Détention</th>
                  <th>Principal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {property.owners.map((link) => (
                  <OwnerRow key={link.ownerId} link={link} removeMutation={removeMutation} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddOwnerToPropertyModal
        propertyId={property.id}
        existingOwnerIds={property.owners.map((link) => link.owner.id)}
        modalRef={modalRef}
      />
    </div>
  )
}

function OwnerRow({
  link,
  removeMutation,
}: {
  link: PropertyOwnerLink
  removeMutation: ReturnType<typeof useMutation<unknown, Error, string>>
}): React.ReactElement {
  const isGroup =
    (link.owner.type === 'sci' || link.owner.type === 'indivision') && link.members.length > 0

  return (
    <>
      <tr className="hover">
        <td>
          <Link to={`/owners/${link.owner.id}`} className="link link-hover font-medium">
            {link.owner.name}
          </Link>
        </td>
        <td>{OWNER_TYPE_LABELS[link.owner.type] ?? link.owner.type}</td>
        <td className="font-mono">{link.ownershipPct} %</td>
        <td>{link.isPrimary && <Star className="w-4 h-4 fill-warning text-warning" />}</td>
        <td className="text-right">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            onClick={() => {
              if (window.confirm(`Retirer ${link.owner.name} de ce bien ?`)) {
                removeMutation.mutate(link.owner.id)
              }
            }}
          >
            <Trash2 className="w-4 h-4 text-error" />
          </button>
        </td>
      </tr>
      {isGroup &&
        link.members.map((member) => (
          <tr key={member.id} className="bg-base-200/40">
            <td className="pl-8 text-sm text-base-content/70">
              ↳ {member.memberName}
              <span className="ml-1 text-xs text-base-content/40">({member.memberType})</span>
            </td>
            <td />
            <td className="font-mono text-sm text-base-content/70">
              {member.ownershipPct ?? '—'} %
            </td>
            <td />
            <td />
          </tr>
        ))}
    </>
  )
}

function AddOwnerToPropertyModal({
  propertyId,
  existingOwnerIds,
  modalRef,
}: {
  propertyId: string
  existingOwnerIds: string[]
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const ownersQuery = useQuery({
    queryKey: ['owners'],
    queryFn: () => unwrap(api.get<Owner[]>('/api/v1/owners')),
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddOwnerFormInput, unknown, AddOwnerFormOutput>({
    resolver: zodResolver(addOwnerSchema),
    defaultValues: { ownershipPct: 100, isPrimary: false },
  })

  const addMutation = useMutation({
    mutationFn: async (input: AddOwnerFormOutput) =>
      unwrap(api.post<PropertyOwnerLink>(`/api/v1/properties/${propertyId}/owners`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties', propertyId] })
      reset()
      modalRef.current?.close()
    },
  })

  const availableOwners = (ownersQuery.data ?? []).filter(
    (owner) => !existingOwnerIds.includes(owner.id),
  )

  const onSubmit: SubmitHandler<AddOwnerFormOutput> = (values) => {
    addMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Ajouter un propriétaire</h3>

        {addMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {addMutation.error instanceof Error
                ? addMutation.error.message
                : "Erreur lors de l'ajout"}
            </span>
          </div>
        )}

        {ownersQuery.isLoading ? (
          <div className="flex justify-center py-8">
            <span className="loading loading-spinner loading-md" />
          </div>
        ) : availableOwners.length === 0 ? (
          <div className="alert alert-info">
            <span>Tous les propriétaires existants sont déjà associés à ce bien.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="form-control">
              <label className="label" htmlFor="link-ownerId">
                <span className="label-text">Propriétaire</span>
              </label>
              <select
                id="link-ownerId"
                className="select select-bordered w-full"
                {...register('ownerId')}
              >
                <option value="">— Sélectionnez —</option>
                {availableOwners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name} ({OWNER_TYPE_LABELS[owner.type] ?? owner.type})
                  </option>
                ))}
              </select>
              {errors.ownerId && (
                <span className="label-text-alt text-error mt-1">{errors.ownerId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="link-pct">
                <span className="label-text">Détention (%)</span>
              </label>
              <input
                id="link-pct"
                type="number"
                min={1}
                max={100}
                className="input input-bordered w-full"
                {...register('ownershipPct', { valueAsNumber: true })}
              />
              {errors.ownershipPct && (
                <span className="label-text-alt text-error mt-1">
                  {errors.ownershipPct.message}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('isPrimary')}
                />
                <span className="label-text">Propriétaire principal</span>
              </label>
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
                Ajouter
              </button>
            </div>
          </form>
        )}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

function PropertyDocumentsTab({ propertyId }: { propertyId: string }): React.ReactElement {
  interface DocumentItem {
    id: string
    fileName: string
    category: string
    label: string
    status: string
    entityType: string
    entityId: string
    expiresAt: string | null
    createdAt: string
  }

  const CATEGORY_LABELS: Record<string, string> = {
    dpe: 'DPE',
    gas_certificate: 'Diagnostic gaz',
    electricity_certificate: 'Diagnostic électricité',
    asbestos: 'Diagnostic amiante',
    lead: 'Diagnostic plomb (ERNT)',
    energy: 'Performance énergétique',
    insurance: 'Assurance PNO',
    inventory_entry: 'État des lieux entrée',
    inventory_exit: 'État des lieux sortie',
    lease_contract: 'Contrat de bail',
    quittance: 'Quittance',
    other: 'Autre',
  }

  const STATUS_LABELS: Record<string, string> = {
    pending: 'En attente',
    valid: 'Valide',
    expiring: 'Expire bientôt',
    expired: 'Expiré',
    rejected: 'Rejeté',
  }

  const STATUS_BADGES: Record<string, string> = {
    pending: 'badge-ghost',
    valid: 'badge-success',
    expiring: 'badge-warning',
    expired: 'badge-error',
    rejected: 'badge-error',
  }

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['property-documents', propertyId],
    queryFn: () =>
      unwrap(
        api.get<DocumentItem[]>(`/api/v1/documents?entityType=property&entityId=${propertyId}`),
      ),
  })

  const expiringSoon = documents.filter(
    (d) => d.status === 'expiring' || d.status === 'expired',
  ).length

  return (
    <div className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Documents liés ({documents.length})
              {expiringSoon > 0 && (
                <span className="badge badge-warning badge-sm">{expiringSoon} à renouveler</span>
              )}
            </h3>
            <Link
              to={`/documents?entityType=property&entityId=${propertyId}`}
              className="btn btn-ghost btn-sm"
            >
              Voir dans Documents
            </Link>
          </div>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner" />
            </div>
          ) : documents.length === 0 ? (
            <p className="text-center text-base-content/60 py-8">
              Aucun document lié à cette propriété.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Catégorie</th>
                    <th>Libellé</th>
                    <th>Date</th>
                    <th>Expiration</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id}>
                      <td>
                        <span className="badge badge-ghost badge-sm">
                          {CATEGORY_LABELS[doc.category] ?? doc.category}
                        </span>
                      </td>
                      <td>{doc.label}</td>
                      <td className="text-xs text-base-content/60">{formatDate(doc.createdAt)}</td>
                      <td className="text-xs">{doc.expiresAt ? formatDate(doc.expiresAt) : '—'}</td>
                      <td>
                        <span
                          className={`badge badge-sm ${STATUS_BADGES[doc.status] ?? 'badge-ghost'}`}
                        >
                          {STATUS_LABELS[doc.status] ?? doc.status}
                        </span>
                      </td>
                      <td>
                        <a
                          className="btn btn-ghost btn-xs"
                          href={`/api/v1/documents/${doc.id}/download`}
                          target="_blank"
                          rel="noreferrer"
                          title="Télécharger"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function PropertyFinancesTab({ propertyId }: { propertyId: string }): React.ReactElement {
  interface PropertyReport {
    propertyId: string
    propertyName: string
    expectedRent: number
    paidRent: number
    totalCharges: number
    deductibleCharges: number
    netIncome: number
    paymentsCount: number
    chargesCount: number
  }

  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const availableYears = [currentYear - 1, currentYear, currentYear + 1]

  const { data: report, isLoading } = useQuery({
    queryKey: ['property-finances', propertyId, year],
    queryFn: async () => {
      const all = await unwrap(api.get<PropertyReport[]>(`/api/v1/reports/properties?year=${year}`))
      return all.find((p) => p.propertyId === propertyId) ?? null
    },
  })

  const collectionRate =
    report && report.expectedRent > 0
      ? Math.round((report.paidRent / report.expectedRent) * 100)
      : 0

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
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
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : !report || report.expectedRent === 0 ? (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body items-center text-center py-12">
            <Wallet className="w-12 h-12 text-base-content/30" />
            <p className="text-base-content/60">Aucune donnée financière pour {year}.</p>
            <p className="text-xs text-base-content/50">
              Les revenus apparaîtront ici dès qu'un bail actif génère des loyers.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body p-4">
                <p className="text-xs text-base-content/60">Loyer annuel attendu</p>
                <p className="text-xl font-bold text-primary">
                  {formatCurrency(report.expectedRent)}
                </p>
                <p className="text-xs text-base-content/50">{report.paymentsCount} paiement(s)</p>
              </div>
            </div>
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body p-4">
                <p className="text-xs text-base-content/60">Loyer encaissé</p>
                <p className="text-xl font-bold text-success">{formatCurrency(report.paidRent)}</p>
                <p className="text-xs text-base-content/50">Taux : {collectionRate}%</p>
              </div>
            </div>
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body p-4">
                <p className="text-xs text-base-content/60">Charges</p>
                <p className="text-xl font-bold text-warning">
                  {formatCurrency(report.totalCharges)}
                </p>
                <p className="text-xs text-base-content/50">
                  Dont {formatCurrency(report.deductibleCharges)} déductibles
                </p>
              </div>
            </div>
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body p-4">
                <p className="text-xs text-base-content/60">Cashflow net</p>
                <p
                  className={`text-xl font-bold ${report.netIncome >= 0 ? 'text-success' : 'text-error'}`}
                >
                  {formatCurrency(report.netIncome)}
                </p>
                <p className="text-xs text-base-content/50">Encaissé − Charges</p>
              </div>
            </div>
          </div>

          <div className="card bg-base-100 border border-base-300">
            <div className="card-body p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Détail</h3>
                  <p className="text-xs text-base-content/60 mt-1">
                    Pour une vue complète (par propriétaire, catégorie de charges, bilan comptable),
                    consultez les rapports détaillés.
                  </p>
                </div>
                <Link to={`/reports`} className="btn btn-outline btn-sm">
                  Voir les rapports
                </Link>
              </div>
              <div className="overflow-x-auto mt-3">
                <table className="table table-sm">
                  <tbody>
                    <tr>
                      <td>Loyers attendus ({year})</td>
                      <td className="text-right font-mono">
                        {formatCurrency(report.expectedRent)}
                      </td>
                    </tr>
                    <tr>
                      <td>Loyers encaissés</td>
                      <td className="text-right font-mono text-success">
                        {formatCurrency(report.paidRent)}
                      </td>
                    </tr>
                    <tr>
                      <td>Charges totales ({report.chargesCount} ligne(s))</td>
                      <td className="text-right font-mono text-warning">
                        {formatCurrency(report.totalCharges)}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-base-content/70">Dont déductibles fiscalement</td>
                      <td className="text-right font-mono text-base-content/70">
                        {formatCurrency(report.deductibleCharges)}
                      </td>
                    </tr>
                    <tr className="border-t-2 border-base-300">
                      <td className="font-bold">Cashflow net</td>
                      <td
                        className={`text-right font-mono font-bold ${report.netIncome >= 0 ? 'text-success' : 'text-error'}`}
                      >
                        {formatCurrency(report.netIncome)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function DeletePropertyButton({ propertyId }: { propertyId: string }): React.ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/properties/${propertyId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] })
      navigate('/properties')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-error btn-outline btn-sm"
      onClick={() => {
        if (window.confirm('Supprimer définitivement cette propriété ?')) {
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
