import { zodResolver } from '@hookform/resolvers/zod'
import {
  CONDITION_LABELS,
  CONDITION_LEVELS,
  INVENTORY_STATUS_LABELS,
  type Inventory,
  type InventoryItem,
  type InventoryRoom,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  type Lease,
  type Property,
  ROOM_TYPE_LABELS,
  ROOM_TYPES,
  type Tenant,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Camera, ChevronDown, ChevronRight, Edit2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { InventoryStatusBadge, InventoryTypeBadge } from './index.tsx'

type InventoryAttachment = {
  id: string
  inventoryId: string
  roomId: string | null
  filePath: string
  fileName: string
  fileSize: number
  mimeType: string
  caption: string | null
  takenAt: Date | null
}

type InventoryRoomWithItems = InventoryRoom & { items: InventoryItem[] }
type InventoryWithDetails = Inventory & {
  rooms: InventoryRoomWithItems[]
  attachments: InventoryAttachment[]
}

// ─── PAGE ──────────────────────────────────────────────────────

export function InventoryDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>()

  const inventoryQuery = useQuery({
    queryKey: ['inventories', id],
    queryFn: () => unwrap(api.get<InventoryWithDetails>(`/api/v1/inventories/${id}`)),
    enabled: typeof id === 'string' && id.length > 0,
  })

  const leaseQuery = useQuery({
    queryKey: ['leases', inventoryQuery.data?.leaseId],
    queryFn: () => unwrap(api.get<Lease>(`/api/v1/leases/${inventoryQuery.data?.leaseId}`)),
    enabled: Boolean(inventoryQuery.data?.leaseId),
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

  if (inventoryQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (inventoryQuery.isError || !inventoryQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/inventories" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {inventoryQuery.error instanceof Error
              ? inventoryQuery.error.message
              : 'État des lieux introuvable'}
          </span>
        </div>
      </div>
    )
  }

  const inventory = inventoryQuery.data
  const lease = leaseQuery.data
  const property = propertyQuery.data
  const tenant = tenantQuery.data

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/inventories" className="btn btn-ghost btn-sm btn-square">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex flex-wrap items-center gap-3">
              <InventoryTypeBadge type={inventory.type} />
              <InventoryStatusBadge status={inventory.status} />
            </h1>
            <p className="text-sm text-base-content/60">
              {lease ? (
                <Link to={`/leases/${lease.id}`} className="link link-hover">
                  {property?.name ?? 'Propriété ?'}
                  {tenant && ` — ${tenant.firstName} ${tenant.lastName}`}
                </Link>
              ) : (
                'Bail introuvable'
              )}
              {inventory.date && ` · ${formatDate(inventory.date)}`}
            </p>
          </div>
        </div>
        <DeleteInventoryButton inventoryId={inventory.id} />
      </div>

      <StatusProgression inventory={inventory} />

      <InventoryHeaderForm inventory={inventory} />

      <RoomsSection inventory={inventory} />

      {inventory.status === 'completed' && <SignatureSection inventory={inventory} />}

      {inventory.status === 'signed' && <SignedSummary inventory={inventory} />}
    </div>
  )
}

// ─── STATUS PROGRESSION ────────────────────────────────────────

function StatusProgression({ inventory }: { inventory: Inventory }): React.ReactElement {
  const queryClient = useQueryClient()
  const order: Inventory['status'][] = ['draft', 'in_progress', 'completed', 'signed']
  const currentIdx = order.indexOf(inventory.status)
  const nextStatus = currentIdx >= 0 && currentIdx < order.length - 1 ? order[currentIdx + 1] : null

  const updateStatusMutation = useMutation({
    mutationFn: async (status: Inventory['status']) =>
      unwrap(api.patch<Inventory>(`/api/v1/inventories/${inventory.id}`, { status })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories'] })
      queryClient.invalidateQueries({ queryKey: ['inventories', inventory.id] })
    },
  })

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4 flex-row items-center justify-between flex-wrap gap-4">
        <ul className="steps flex-1">
          {order.map((status, idx) => (
            <li key={status} className={`step ${idx <= currentIdx ? 'step-primary' : ''}`}>
              {INVENTORY_STATUS_LABELS[status] ?? status}
            </li>
          ))}
        </ul>
        {nextStatus && nextStatus !== 'signed' && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => updateStatusMutation.mutate(nextStatus)}
            disabled={updateStatusMutation.isPending}
          >
            {updateStatusMutation.isPending && (
              <span className="loading loading-spinner loading-sm" />
            )}
            Passer à : {INVENTORY_STATUS_LABELS[nextStatus] ?? nextStatus}
          </button>
        )}
        {updateStatusMutation.isError && (
          <div className="alert alert-error w-full">
            <span>
              {updateStatusMutation.error instanceof Error
                ? updateStatusMutation.error.message
                : 'Erreur de mise à jour du statut'}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── HEADER FORM (general fields) ──────────────────────────────

const inventoryHeaderSchema = z.object({
  conductedBy: z.string().nullable().optional(),
  propertyCondition: z.enum(['good', 'fair', 'poor']).nullable().optional(),
  generalNotes: z.string().nullable().optional(),
  date: z.coerce.date().nullable().optional(),
})

type InventoryHeaderInput = z.input<typeof inventoryHeaderSchema>
type InventoryHeaderOutput = z.output<typeof inventoryHeaderSchema>

function InventoryHeaderForm({ inventory }: { inventory: Inventory }): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<InventoryHeaderInput, unknown, InventoryHeaderOutput>({
    resolver: zodResolver(inventoryHeaderSchema),
    defaultValues: {
      conductedBy: inventory.conductedBy ?? '',
      propertyCondition: inventory.propertyCondition ?? undefined,
      generalNotes: inventory.generalNotes ?? '',
      date: inventory.date ?? undefined,
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: InventoryHeaderOutput) =>
      unwrap(api.patch<Inventory>(`/api/v1/inventories/${inventory.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['inventories'] })
      queryClient.invalidateQueries({ queryKey: ['inventories', inventory.id] })
      reset({
        conductedBy: updated.conductedBy ?? '',
        propertyCondition: updated.propertyCondition ?? undefined,
        generalNotes: updated.generalNotes ?? '',
        date: updated.date ?? undefined,
      })
    },
  })

  const onSubmit: SubmitHandler<InventoryHeaderOutput> = (values) => {
    updateMutation.mutate(values)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card bg-base-100 border border-base-300">
      <div className="card-body space-y-4">
        <h2 className="card-title">Informations générales</h2>

        {updateMutation.isError && (
          <div className="alert alert-error">
            <span>
              {updateMutation.error instanceof Error
                ? updateMutation.error.message
                : 'Erreur lors de la mise à jour'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="form-control">
            <label className="label" htmlFor="hdr-date">
              <span className="label-text">Date</span>
            </label>
            <input
              id="hdr-date"
              type="date"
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
            <label className="label" htmlFor="hdr-conductedBy">
              <span className="label-text">Réalisé par</span>
            </label>
            <input
              id="hdr-conductedBy"
              type="text"
              className="input input-bordered w-full"
              {...register('conductedBy')}
            />
          </div>

          <div className="form-control">
            <label className="label" htmlFor="hdr-propertyCondition">
              <span className="label-text">État général du logement</span>
            </label>
            <select
              id="hdr-propertyCondition"
              className="select select-bordered w-full"
              {...register('propertyCondition', {
                setValueAs: (v: string) => (v === '' ? undefined : (v as 'good' | 'fair' | 'poor')),
              })}
            >
              <option value="">—</option>
              <option value="good">Bon état</option>
              <option value="fair">État correct</option>
              <option value="poor">Mauvais état</option>
            </select>
          </div>

          <div className="form-control md:col-span-3">
            <label className="label" htmlFor="hdr-generalNotes">
              <span className="label-text">Notes générales</span>
            </label>
            <textarea
              id="hdr-generalNotes"
              className="textarea textarea-bordered w-full"
              rows={3}
              {...register('generalNotes')}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting && <span className="loading loading-spinner loading-sm" />}
            Enregistrer
          </button>
        </div>
      </div>
    </form>
  )
}

// ─── ROOMS SECTION ─────────────────────────────────────────────

function RoomsSection({ inventory }: { inventory: InventoryWithDetails }): React.ReactElement {
  const addRoomModalRef = useRef<HTMLDialogElement>(null)

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Pièces et éléments</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => addRoomModalRef.current?.showModal()}
        >
          <Plus className="w-4 h-4" />
          Ajouter une pièce
        </button>
      </div>

      {inventory.rooms.length === 0 ? (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body items-center text-center py-12">
            <p className="text-base-content/60">
              Aucune pièce. Ajoutez-en une pour commencer l'état des lieux.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {inventory.rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              inventoryId={inventory.id}
              attachments={inventory.attachments.filter((a) => a.roomId === room.id)}
            />
          ))}
        </div>
      )}

      <AddRoomModal modalRef={addRoomModalRef} inventoryId={inventory.id} />
    </section>
  )
}

// ─── ROOM CARD ─────────────────────────────────────────────────

function RoomCard({
  room,
  inventoryId,
  attachments,
}: {
  room: InventoryRoomWithItems
  inventoryId: string
  attachments: InventoryAttachment[]
}): React.ReactElement {
  const [expanded, setExpanded] = useState(true)
  const addItemModalRef = useRef<HTMLDialogElement>(null)
  const queryClient = useQueryClient()

  const deleteRoomMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/inventories/rooms/${room.id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
    },
  })

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <button
            type="button"
            className="flex items-center gap-3 flex-1 text-left"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            <div>
              <h3 className="font-bold">{room.roomName}</h3>
              <p className="text-xs text-base-content/60">
                {ROOM_TYPE_LABELS[room.roomType] ?? room.roomType}
                {room.overallCondition &&
                  ` · ${CONDITION_LABELS[room.overallCondition] ?? room.overallCondition}`}
              </p>
            </div>
          </button>
          <div className="flex items-center gap-2">
            <span className="badge badge-ghost">{room.items.length} élément(s)</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square text-error"
              onClick={() => {
                if (window.confirm(`Supprimer la pièce « ${room.roomName} » ?`)) {
                  deleteRoomMutation.mutate()
                }
              }}
              disabled={deleteRoomMutation.isPending}
              aria-label="Supprimer la pièce"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => addItemModalRef.current?.showModal()}
              >
                <Plus className="w-4 h-4" />
                Ajouter un élément
              </button>
            </div>

            {room.items.length === 0 ? (
              <p className="text-sm text-base-content/60 text-center py-4">
                Aucun élément pour cette pièce.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Nom</th>
                      <th>Type</th>
                      <th>État</th>
                      <th>Réparation</th>
                      <th>Estimation</th>
                      <th>Notes</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {room.items.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        roomId={room.id}
                        inventoryId={inventoryId}
                        photoCount={attachments.filter((a) => a.fileName.includes(item.id)).length}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <AddItemModal modalRef={addItemModalRef} roomId={room.id} inventoryId={inventoryId} />
      </div>
    </div>
  )
}

// ─── ITEM ROW ──────────────────────────────────────────────────

function ItemRow({
  item,
  roomId,
  inventoryId,
  photoCount,
}: {
  item: InventoryItem
  roomId: string
  inventoryId: string
  photoCount: number
}): React.ReactElement {
  const editModalRef = useRef<HTMLDialogElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('roomId', roomId)
      formData.append('itemId', item.id)
      return unwrap(
        api.upload<InventoryAttachment>(`/api/v1/inventories/${inventoryId}/attachments`, formData),
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/inventories/items/${item.id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
    },
  })

  return (
    <tr className="hover">
      <td className="font-medium">{item.itemName}</td>
      <td>
        <span className="badge badge-outline badge-sm">
          {ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}
        </span>
      </td>
      <td>
        <ConditionBadge condition={item.condition} />
      </td>
      <td>{item.requiresRepair ? <span className="text-success">✓</span> : '—'}</td>
      <td className="font-mono">{formatCurrency(item.repairEstimate)}</td>
      <td className="max-w-xs truncate text-sm text-base-content/70">{item.notes ?? '—'}</td>
      <td>
        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) uploadMutation.mutate(file)
            }}
          />
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            title="Ajouter une photo"
          >
            <Camera className="w-4 h-4" />
            {photoCount > 0 && <span className="ml-1">{photoCount}</span>}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => editModalRef.current?.showModal()}
            title="Modifier"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs text-error"
            onClick={() => {
              if (window.confirm(`Supprimer « ${item.itemName} » ?`)) {
                deleteMutation.mutate()
              }
            }}
            disabled={deleteMutation.isPending}
            title="Supprimer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <EditItemModal modalRef={editModalRef} item={item} inventoryId={inventoryId} />
      </td>
    </tr>
  )
}

// ─── CONDITION BADGE ───────────────────────────────────────────

export function ConditionBadge({
  condition,
}: {
  condition: InventoryItem['condition']
}): React.ReactElement {
  const label = CONDITION_LABELS[condition] ?? condition
  const cls =
    condition === 'new'
      ? 'badge-success'
      : condition === 'good'
        ? 'badge-primary'
        : condition === 'fair'
          ? 'badge-warning'
          : condition === 'poor'
            ? 'badge-error'
            : 'badge-error'
  return <span className={`badge badge-sm ${cls}`}>{label}</span>
}

// ─── ADD ROOM MODAL ────────────────────────────────────────────

const addRoomSchema = z.object({
  roomName: z.string().min(1, 'Le nom est requis'),
  roomType: z.enum([
    'living_room',
    'kitchen',
    'bedroom',
    'bathroom',
    'toilet',
    'entrance',
    'balcony',
    'garage',
    'other',
  ]),
})

type AddRoomInput = z.input<typeof addRoomSchema>
type AddRoomOutput = z.output<typeof addRoomSchema>

function AddRoomModal({
  modalRef,
  inventoryId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  inventoryId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddRoomInput, unknown, AddRoomOutput>({
    resolver: zodResolver(addRoomSchema),
    defaultValues: { roomName: '', roomType: 'living_room' },
  })

  const addMutation = useMutation({
    mutationFn: async (input: AddRoomOutput) =>
      unwrap(api.post<InventoryRoom>(`/api/v1/inventories/${inventoryId}/rooms`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<AddRoomOutput> = (values) => {
    addMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Ajouter une pièce</h3>

        {addMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {addMutation.error instanceof Error
                ? addMutation.error.message
                : "Erreur lors de l'ajout"}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="ar-name">
              <span className="label-text">Nom de la pièce</span>
            </label>
            <input
              id="ar-name"
              type="text"
              className="input input-bordered w-full"
              {...register('roomName')}
            />
            {errors.roomName && (
              <span className="label-text-alt text-error mt-1">{errors.roomName.message}</span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="ar-type">
              <span className="label-text">Type</span>
            </label>
            <select
              id="ar-type"
              className="select select-bordered w-full"
              {...register('roomType')}
            >
              {ROOM_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {ROOM_TYPE_LABELS[rt] ?? rt}
                </option>
              ))}
            </select>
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
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

// ─── ADD ITEM MODAL ────────────────────────────────────────────

const addItemSchema = z.object({
  itemName: z.string().min(1, 'Le nom est requis'),
  itemType: z.enum([
    'wall',
    'floor',
    'ceiling',
    'window',
    'door',
    'fixture',
    'appliance',
    'furniture',
    'other',
  ]),
  condition: z.enum(['good', 'fair', 'poor', 'new', 'damaged']),
  description: z.string().optional(),
  requiresRepair: z.boolean().optional(),
  repairEstimate: z.number().optional(),
  notes: z.string().optional(),
})

type AddItemInput = z.input<typeof addItemSchema>
type AddItemOutput = z.output<typeof addItemSchema>

function AddItemModal({
  modalRef,
  roomId,
  inventoryId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  roomId: string
  inventoryId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddItemInput, unknown, AddItemOutput>({
    resolver: zodResolver(addItemSchema),
    defaultValues: {
      itemName: '',
      itemType: 'other',
      condition: 'good',
      description: '',
      requiresRepair: false,
      notes: '',
    },
  })

  const addMutation = useMutation({
    mutationFn: async (input: AddItemOutput) =>
      unwrap(api.post<InventoryItem>(`/api/v1/inventories/rooms/${roomId}/items`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<AddItemOutput> = (values) => {
    addMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-xl">
        <h3 className="font-bold text-lg mb-4">Ajouter un élément</h3>

        {addMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {addMutation.error instanceof Error
                ? addMutation.error.message
                : "Erreur lors de l'ajout"}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="ai-name">
                <span className="label-text">Nom</span>
              </label>
              <input
                id="ai-name"
                type="text"
                className="input input-bordered w-full"
                {...register('itemName')}
              />
              {errors.itemName && (
                <span className="label-text-alt text-error mt-1">{errors.itemName.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="ai-type">
                <span className="label-text">Type</span>
              </label>
              <select
                id="ai-type"
                className="select select-bordered w-full"
                {...register('itemType')}
              >
                {ITEM_TYPES.map((it) => (
                  <option key={it} value={it}>
                    {ITEM_TYPE_LABELS[it] ?? it}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="ai-condition">
                <span className="label-text">État</span>
              </label>
              <select
                id="ai-condition"
                className="select select-bordered w-full"
                {...register('condition')}
              >
                {CONDITION_LEVELS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c] ?? c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="ai-estimate">
                <span className="label-text">Estimation réparation (centimes)</span>
              </label>
              <input
                id="ai-estimate"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('repairEstimate', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Number(v),
                })}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  {...register('requiresRepair')}
                />
                <span className="label-text">Nécessite une réparation</span>
              </label>
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="ai-description">
                <span className="label-text">Description</span>
              </label>
              <textarea
                id="ai-description"
                className="textarea textarea-bordered w-full"
                rows={2}
                {...register('description')}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="ai-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="ai-notes"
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
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

// ─── EDIT ITEM MODAL ───────────────────────────────────────────

const editItemSchema = z.object({
  condition: z.enum(['good', 'fair', 'poor', 'new', 'damaged']),
  requiresRepair: z.boolean().optional(),
  repairEstimate: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
})

type EditItemInput = z.input<typeof editItemSchema>
type EditItemOutput = z.output<typeof editItemSchema>

function EditItemModal({
  modalRef,
  item,
  inventoryId,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  item: InventoryItem
  inventoryId: string
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditItemInput, unknown, EditItemOutput>({
    resolver: zodResolver(editItemSchema),
    defaultValues: {
      condition: item.condition,
      requiresRepair: item.requiresRepair,
      repairEstimate: item.repairEstimate ?? undefined,
      notes: item.notes ?? '',
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: EditItemOutput) =>
      unwrap(api.patch<InventoryItem>(`/api/v1/inventories/items/${item.id}`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventoryId] })
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<EditItemOutput> = (values) => {
    updateMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Modifier : {item.itemName}</h3>

        {updateMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {updateMutation.error instanceof Error
                ? updateMutation.error.message
                : 'Erreur lors de la modification'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="ei-condition">
              <span className="label-text">État</span>
            </label>
            <select
              id="ei-condition"
              className="select select-bordered w-full"
              {...register('condition')}
            >
              {CONDITION_LEVELS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c] ?? c}
                </option>
              ))}
            </select>
            {errors.condition && (
              <span className="label-text-alt text-error mt-1">{errors.condition.message}</span>
            )}
          </div>

          <div className="form-control">
            <label className="label cursor-pointer justify-start gap-3">
              <input
                type="checkbox"
                className="checkbox checkbox-primary"
                {...register('requiresRepair')}
              />
              <span className="label-text">Nécessite une réparation</span>
            </label>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="ei-estimate">
              <span className="label-text">Estimation réparation (centimes)</span>
            </label>
            <input
              id="ei-estimate"
              type="number"
              min={0}
              className="input input-bordered w-full"
              {...register('repairEstimate', {
                setValueAs: (v: string) =>
                  v === '' || Number.isNaN(Number(v)) ? undefined : Number(v),
              })}
            />
          </div>

          <div className="form-control">
            <label className="label" htmlFor="ei-notes">
              <span className="label-text">Notes</span>
            </label>
            <textarea
              id="ei-notes"
              className="textarea textarea-bordered w-full"
              rows={3}
              {...register('notes')}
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

// ─── SIGNATURE SECTION ─────────────────────────────────────────

function SignatureSection({ inventory }: { inventory: Inventory }): React.ReactElement {
  const queryClient = useQueryClient()
  const landlordRef = useRef<HTMLCanvasElement>(null)
  const tenantRef = useRef<HTMLCanvasElement>(null)

  useCanvasDrawing(landlordRef)
  useCanvasDrawing(tenantRef)

  const signMutation = useMutation({
    mutationFn: async (input: { landlordSignature?: string; tenantSignature?: string }) =>
      unwrap(api.post<Inventory>(`/api/v1/inventories/${inventory.id}/sign`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories', inventory.id] })
    },
  })

  const handleSign = (): void => {
    const landlord = landlordRef.current?.toDataURL('image/png')
    const tenant = tenantRef.current?.toDataURL('image/png')
    signMutation.mutate({
      landlordSignature: landlord,
      tenantSignature: tenant,
    })
  }

  const clear = (ref: React.RefObject<HTMLCanvasElement | null>): void => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  return (
    <section className="card bg-base-100 border border-base-300">
      <div className="card-body space-y-4">
        <h2 className="card-title">Signatures</h2>

        {signMutation.isError && (
          <div className="alert alert-error">
            <span>
              {signMutation.error instanceof Error
                ? signMutation.error.message
                : 'Erreur lors de la signature'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SignaturePad
            label="Signature du bailleur"
            canvasRef={landlordRef}
            existing={inventory.landlordSignature}
            onClear={() => clear(landlordRef)}
          />
          <SignaturePad
            label="Signature du locataire"
            canvasRef={tenantRef}
            existing={inventory.tenantSignature}
            onClear={() => clear(tenantRef)}
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSign}
            disabled={signMutation.isPending}
          >
            {signMutation.isPending && <span className="loading loading-spinner loading-sm" />}
            Signer
          </button>
        </div>
      </div>
    </section>
  )
}

function SignaturePad({
  label,
  canvasRef,
  existing,
  onClear,
}: {
  label: string
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  existing: string | null
  onClear: () => void
}): React.ReactElement {
  return (
    <div className="form-control">
      <label className="label">
        <span className="label-text">{label}</span>
        <button type="button" className="link link-hover text-xs" onClick={onClear}>
          Effacer
        </button>
      </label>
      {existing && (
        <div className="mb-2">
          <p className="text-xs text-base-content/60 mb-1">Signature existante :</p>
          <img
            src={existing}
            alt={`${label} existante`}
            className="border border-base-300 rounded max-h-32 bg-base-200"
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={400}
        height={150}
        className="border border-base-300 rounded bg-base-100 cursor-crosshair touch-none"
      />
    </div>
  )
}

function useCanvasDrawing(canvasRef: React.RefObject<HTMLCanvasElement | null>): void {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'

    let isDrawing = false

    const start = (e: MouseEvent): void => {
      isDrawing = true
      ctx.beginPath()
      ctx.moveTo(e.offsetX, e.offsetY)
    }
    const draw = (e: MouseEvent): void => {
      if (!isDrawing) return
      ctx.lineTo(e.offsetX, e.offsetY)
      ctx.stroke()
    }
    const stop = (): void => {
      isDrawing = false
    }

    canvas.addEventListener('mousedown', start)
    canvas.addEventListener('mousemove', draw)
    canvas.addEventListener('mouseup', stop)
    canvas.addEventListener('mouseleave', stop)

    return () => {
      canvas.removeEventListener('mousedown', start)
      canvas.removeEventListener('mousemove', draw)
      canvas.removeEventListener('mouseup', stop)
      canvas.removeEventListener('mouseleave', stop)
    }
  }, [canvasRef])
}

// ─── SIGNED SUMMARY ────────────────────────────────────────────

function SignedSummary({ inventory }: { inventory: Inventory }): React.ReactElement {
  return (
    <section className="card bg-base-100 border border-base-300">
      <div className="card-body space-y-4">
        <h2 className="card-title">Signatures</h2>
        <p className="text-sm text-base-content/60">
          État des lieux signé {inventory.signedAt && `le ${formatDate(inventory.signedAt)}`}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {inventory.landlordSignature && (
            <div>
              <p className="text-sm font-medium mb-2">Bailleur</p>
              <img
                src={inventory.landlordSignature}
                alt="Signature bailleur"
                className="border border-base-300 rounded bg-base-200 max-h-40"
              />
            </div>
          )}
          {inventory.tenantSignature && (
            <div>
              <p className="text-sm font-medium mb-2">Locataire</p>
              <img
                src={inventory.tenantSignature}
                alt="Signature locataire"
                className="border border-base-300 rounded bg-base-200 max-h-40"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

// ─── DELETE BUTTON ─────────────────────────────────────────────

function DeleteInventoryButton({ inventoryId }: { inventoryId: string }): React.ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/inventories/${inventoryId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventories'] })
      navigate('/inventories')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-error btn-outline btn-sm"
      onClick={() => {
        if (window.confirm('Supprimer définitivement cet état des lieux ?')) {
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
