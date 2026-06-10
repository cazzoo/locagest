import { zodResolver } from '@hookform/resolvers/zod'
import {
  INVENTORY_STATUS_LABELS,
  INVENTORY_STATUSES,
  INVENTORY_TYPE_LABELS,
  INVENTORY_TYPES,
  type Inventory,
  inventoryCreateSchema,
  type Lease,
  type Property,
  ROOM_TEMPLATES,
  type Tenant,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, GitCompare, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type InventoryType = (typeof INVENTORY_TYPES)[number]
type InventoryStatus = (typeof INVENTORY_STATUSES)[number]
type TemplateKey = keyof typeof ROOM_TEMPLATES

const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  studio: 'Studio',
  t2: 'T2',
  t3: 'T3',
  house: 'Maison',
}

interface InventoryFilters {
  leaseId: string
  type: '' | InventoryType
  status: '' | InventoryStatus
}

function buildQueryString(filters: InventoryFilters): string {
  const params = new URLSearchParams()
  if (filters.leaseId) params.set('leaseId', filters.leaseId)
  if (filters.type) params.set('type', filters.type)
  if (filters.status) params.set('status', filters.status)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

function shortenId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id
}

// ─── PAGE ──────────────────────────────────────────────────────

export function InventoryListPage(): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const [filters, setFilters] = useState<InventoryFilters>({
    leaseId: '',
    type: '',
    status: '',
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

  const inventoriesQuery = useQuery({
    queryKey: ['inventories', filters],
    queryFn: () => unwrap(api.get<Inventory[]>(`/api/v1/inventories${buildQueryString(filters)}`)),
  })

  const leases = leasesQuery.data ?? []
  const properties = propertiesQuery.data ?? []
  const tenants = tenantsQuery.data ?? []

  const propertyMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties])
  const tenantMap = useMemo(() => new Map(tenants.map((t) => [t.id, t])), [tenants])
  const leaseMap = useMemo(() => new Map(leases.map((l) => [l.id, l])), [leases])

  const hasLeases = leases.length > 0

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">États des lieux</h1>
          <p className="text-sm text-base-content/60">
            Documentez l'état d'un logement à l'entrée, à la sortie ou en cours de bail
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => modalRef.current?.showModal()}
          disabled={!hasLeases}
          title={!hasLeases ? "Créez d'abord un bail avant un état des lieux" : undefined}
        >
          <Plus className="w-4 h-4" />
          Nouvel état des lieux
        </button>
      </header>

      <InventoryFiltersBar filters={filters} onChange={setFilters} leases={leases} />

      <InventoryListContent
        query={inventoriesQuery}
        leaseMap={leaseMap}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
      />

      <CreateInventoryModal modalRef={modalRef} leases={leases} />
    </div>
  )
}

// ─── FILTERS ───────────────────────────────────────────────────

function InventoryFiltersBar({
  filters,
  onChange,
  leases,
}: {
  filters: InventoryFilters
  onChange: (filters: InventoryFilters) => void
  leases: Lease[]
}): React.ReactElement {
  const hasFilters = Boolean(filters.leaseId || filters.type || filters.status)

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="form-control">
            <label className="label" htmlFor="filter-lease">
              <span className="label-text">Bail</span>
            </label>
            <select
              id="filter-lease"
              className="select select-bordered w-full"
              value={filters.leaseId}
              onChange={(e) => onChange({ ...filters, leaseId: e.target.value })}
            >
              <option value="">Tous</option>
              {leases.map((lease) => (
                <option key={lease.id} value={lease.id}>
                  {shortenId(lease.id)} — {formatDate(lease.startDate)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="filter-type">
              <span className="label-text">Type</span>
            </label>
            <select
              id="filter-type"
              className="select select-bordered w-full"
              value={filters.type}
              onChange={(e) =>
                onChange({ ...filters, type: e.target.value as InventoryFilters['type'] })
              }
            >
              <option value="">Tous</option>
              {INVENTORY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {INVENTORY_TYPE_LABELS[t] ?? t}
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
              onChange={(e) =>
                onChange({ ...filters, status: e.target.value as InventoryFilters['status'] })
              }
            >
              <option value="">Tous</option>
              {INVENTORY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {INVENTORY_STATUS_LABELS[s] ?? s}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="form-control">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onChange({ leaseId: '', type: '', status: '' })}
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

// ─── LIST CONTENT ──────────────────────────────────────────────

function InventoryListContent({
  query,
  leaseMap,
  propertyMap,
  tenantMap,
}: {
  query: ReturnType<typeof useQuery<Inventory[]>>
  leaseMap: Map<string, Lease>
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
          Erreur lors du chargement des états des lieux :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const inventories = query.data ?? []

  if (inventories.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <ClipboardList className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun état des lieux</h2>
          <p className="text-base-content/60">
            Aucun état des lieux ne correspond aux critères sélectionnés.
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
              <th>Type</th>
              <th>Bail</th>
              <th>Date</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {inventories.map((inventory) => {
              const lease = leaseMap.get(inventory.leaseId)
              const property = lease ? propertyMap.get(lease.propertyId) : undefined
              const tenant = lease ? tenantMap.get(lease.tenantId) : undefined
              return (
                <tr key={inventory.id} className="hover">
                  <td>
                    <InventoryTypeBadge type={inventory.type} />
                  </td>
                  <td>
                    {lease ? (
                      <Link to={`/leases/${lease.id}`} className="link link-hover">
                        <div className="flex flex-col">
                          <span className="font-medium">{property?.name ?? 'Propriété ?'}</span>
                          <span className="text-xs text-base-content/60">
                            {tenant
                              ? `${tenant.firstName} ${tenant.lastName}`
                              : shortenId(inventory.leaseId)}
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <span className="text-base-content/50">{shortenId(inventory.leaseId)}</span>
                    )}
                  </td>
                  <td>{formatDate(inventory.date)}</td>
                  <td>
                    <InventoryStatusBadge status={inventory.status} />
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-2">
                      {lease && (
                        <Link
                          to={`/inventories/compare?leaseId=${lease.id}`}
                          className="btn btn-ghost btn-sm"
                          title="Comparer entrée/sortie"
                        >
                          <GitCompare className="w-4 h-4" />
                        </Link>
                      )}
                      <Link to={`/inventories/${inventory.id}`} className="btn btn-ghost btn-sm">
                        Détails
                      </Link>
                      <DeleteInventoryButton inventoryId={inventory.id} />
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

// ─── BADGES ────────────────────────────────────────────────────

export function InventoryTypeBadge({ type }: { type: Inventory['type'] }): React.ReactElement {
  const label = INVENTORY_TYPE_LABELS[type] ?? type
  const cls =
    type === 'entry' ? 'badge-primary' : type === 'exit' ? 'badge-error' : 'badge-secondary'
  return <span className={`badge ${cls}`}>{label}</span>
}

export function InventoryStatusBadge({
  status,
}: {
  status: Inventory['status']
}): React.ReactElement {
  const label = INVENTORY_STATUS_LABELS[status] ?? status
  const cls =
    status === 'signed'
      ? 'badge-success'
      : status === 'completed'
        ? 'badge-info'
        : status === 'in_progress'
          ? 'badge-warning'
          : 'badge-ghost'
  return <span className={`badge ${cls}`}>{label}</span>
}

// ─── DELETE BUTTON ─────────────────────────────────────────────

function DeleteInventoryButton({ inventoryId }: { inventoryId: string }): React.ReactElement {
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/inventories/${inventoryId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories'] })
    },
  })

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-square text-error"
      onClick={() => {
        if (window.confirm('Supprimer définitivement cet état des lieux ?')) {
          deleteMutation.mutate()
        }
      }}
      disabled={deleteMutation.isPending}
      aria-label="Supprimer"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  )
}

// ─── CREATE MODAL ──────────────────────────────────────────────

const inventoryCreateFormSchema = inventoryCreateSchema.extend({
  template: z.string().optional(),
})

type InventoryCreateFormInput = z.input<typeof inventoryCreateFormSchema>
type InventoryCreateFormOutput = z.output<typeof inventoryCreateFormSchema>

function CreateInventoryModal({
  modalRef,
  leases,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  leases: Lease[]
}): React.ReactElement {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InventoryCreateFormInput, unknown, InventoryCreateFormOutput>({
    resolver: zodResolver(inventoryCreateFormSchema),
    defaultValues: {
      leaseId: '',
      type: 'entry',
      conductedBy: '',
      template: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: async (input: InventoryCreateFormOutput) => {
      const template = input.template
      const rooms =
        template && template in ROOM_TEMPLATES
          ? ROOM_TEMPLATES[template as TemplateKey].map((room) => ({
              roomName: room.roomName,
              roomType: room.roomType,
              items: room.items.map((itemName) => ({
                itemName,
                itemType: 'other' as const,
                condition: 'good' as const,
              })),
            }))
          : undefined

      return unwrap(
        api.post<Inventory>('/api/v1/inventories', {
          leaseId: input.leaseId,
          type: input.type,
          date: input.date,
          conductedBy: input.conductedBy,
          rooms,
        }),
      )
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['inventories'] })
      reset()
      modalRef.current?.close()
      navigate(`/inventories/${created.id}`)
    },
  })

  const handleClose = (): void => {
    reset()
    modalRef.current?.close()
  }

  const onSubmit: SubmitHandler<InventoryCreateFormOutput> = (values) => {
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Nouvel état des lieux</h3>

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
              <label className="label" htmlFor="inv-lease">
                <span className="label-text">Bail</span>
              </label>
              <select
                id="inv-lease"
                className="select select-bordered w-full"
                {...register('leaseId')}
              >
                <option value="">— Sélectionnez —</option>
                {leases.map((lease) => (
                  <option key={lease.id} value={lease.id}>
                    {shortenId(lease.id)} — {formatDate(lease.startDate)}
                  </option>
                ))}
              </select>
              {errors.leaseId && (
                <span className="label-text-alt text-error mt-1">{errors.leaseId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="inv-type">
                <span className="label-text">Type</span>
              </label>
              <select id="inv-type" className="select select-bordered w-full" {...register('type')}>
                {INVENTORY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {INVENTORY_TYPE_LABELS[t] ?? t}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="inv-date">
                <span className="label-text">Date (optionnel)</span>
              </label>
              <input
                id="inv-date"
                type="date"
                className="input input-bordered w-full"
                {...register('date', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="inv-conductedBy">
                <span className="label-text">Réalisé par (optionnel)</span>
              </label>
              <input
                id="inv-conductedBy"
                type="text"
                className="input input-bordered w-full"
                placeholder="Ex. : Agence Dupont"
                {...register('conductedBy')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="inv-template">
                <span className="label-text">Modèle (pré-remplit les pièces)</span>
              </label>
              <select
                id="inv-template"
                className="select select-bordered w-full"
                {...register('template')}
              >
                <option value="">Aucun</option>
                {(Object.keys(ROOM_TEMPLATES) as TemplateKey[]).map((key) => (
                  <option key={key} value={key}>
                    {TEMPLATE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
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
