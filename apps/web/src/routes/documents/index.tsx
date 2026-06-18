/// <reference types="vite/client" />
import { zodResolver } from '@hookform/resolvers/zod'
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  type Document,
  documentCreateSchema,
  type Lease,
  leaseCreateSchema,
  type Owner,
  ownerCreateSchema,
  type Property,
  propertyCreateSchema,
  type Tenant,
  tenantCreateSchema,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  Check,
  Download,
  FileText,
  Plus,
  RefreshCw,
  ScanText,
  Send,
  Trash2,
  Upload,
  User,
  Wand2,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { API_BASE, api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

const ENTITY_TYPES = ['tenant', 'property', 'lease', 'owner'] as const
type EntityType = (typeof ENTITY_TYPES)[number]

const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  tenant: 'Locataire',
  property: 'Propriété',
  lease: 'Bail',
  owner: 'Propriétaire',
}

const DOCUMENT_STATUSES = ['valid', 'expired', 'pending', 'requested'] as const
type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  valid: 'Valide',
  expired: 'Expiré',
  pending: 'En attente',
  requested: 'Demandé',
}

const EXPIRY_SOON_DAYS = 30

interface DocumentFilters {
  entityType: '' | EntityType
  entityId: string
  status: '' | DocumentStatus
  category: string
}

function buildQueryString(filters: DocumentFilters): string {
  const params = new URLSearchParams()
  if (filters.entityType) params.set('entityType', filters.entityType)
  if (filters.entityId) params.set('entityId', filters.entityId)
  if (filters.status) params.set('status', filters.status)
  if (filters.category) params.set('category', filters.category)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

interface EntityMaps {
  ownerMap: Map<string, Owner>
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
  leaseMap: Map<string, Lease>
}

interface EntityOption {
  id: string
  label: string
}

function getEntityOptions(
  type: EntityType | '',
  data: { owners: Owner[]; properties: Property[]; tenants: Tenant[]; leases: Lease[] },
  maps: { propertyMap: Map<string, Property>; tenantMap: Map<string, Tenant> },
): EntityOption[] {
  if (type === 'tenant')
    return data.tenants.map((t) => ({ id: t.id, label: `${t.firstName} ${t.lastName}` }))
  if (type === 'property') return data.properties.map((p) => ({ id: p.id, label: p.name }))
  if (type === 'owner') return data.owners.map((o) => ({ id: o.id, label: o.name }))
  if (type === 'lease')
    return data.leases.map((l) => {
      const ref = l.leaseRef ? `${l.leaseRef} — ` : ''
      const prop = maps.propertyMap.get(l.propertyId)
      const tenant = maps.tenantMap.get(l.tenantId)
      const propLabel = prop?.name ?? 'Propriété ?'
      const tenantLabel = tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Locataire ?'
      return { id: l.id, label: `${ref}${propLabel} — ${tenantLabel}` }
    })
  return []
}

function resolveEntityLabel(
  type: string,
  id: string,
  maps: EntityMaps,
): { label: string; href: string | null; typeLabel: string } {
  if (type === 'owner') {
    const o = maps.ownerMap.get(id)
    return {
      label: o ? o.name : 'Propriétaire supprimé',
      href: o ? `/owners/${o.id}` : null,
      typeLabel: ENTITY_TYPE_LABELS.owner,
    }
  }
  if (type === 'property') {
    const p = maps.propertyMap.get(id)
    return {
      label: p ? p.name : 'Propriété supprimée',
      href: p ? `/properties/${p.id}` : null,
      typeLabel: ENTITY_TYPE_LABELS.property,
    }
  }
  if (type === 'tenant') {
    const t = maps.tenantMap.get(id)
    return {
      label: t ? `${t.firstName} ${t.lastName}` : 'Locataire supprimé',
      href: t ? `/tenants/${t.id}` : null,
      typeLabel: ENTITY_TYPE_LABELS.tenant,
    }
  }
  if (type === 'lease') {
    const l = maps.leaseMap.get(id)
    if (!l) return { label: 'Bail supprimé', href: null, typeLabel: ENTITY_TYPE_LABELS.lease }
    const ref = l.leaseRef ? `${l.leaseRef} — ` : ''
    const prop = maps.propertyMap.get(l.propertyId)
    const tenant = maps.tenantMap.get(l.tenantId)
    const propLabel = prop?.name ?? 'Propriété ?'
    const tenantLabel = tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Locataire ?'
    return {
      label: `${ref}${propLabel} — ${tenantLabel}`,
      href: `/leases/${l.id}`,
      typeLabel: ENTITY_TYPE_LABELS.lease,
    }
  }
  return { label: id, href: null, typeLabel: type }
}

type ExpiryState = 'expired' | 'soon' | 'ok' | 'none'

function getExpiryState(value: Date | string | null | undefined): ExpiryState {
  if (value == null) return 'none'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return 'none'
  const diffDays = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  if (diffDays < 0) return 'expired'
  if (diffDays <= EXPIRY_SOON_DAYS) return 'soon'
  return 'ok'
}

function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

export function DocumentListPage(): React.ReactElement {
  const uploadModalRef = useRef<HTMLDialogElement>(null)
  const requestModalRef = useRef<HTMLDialogElement>(null)
  const importModalRef = useRef<HTMLDialogElement>(null)
  const [searchParams] = useSearchParams()
  const initialCategory = searchParams.get('category') ?? ''
  const [filters, setFilters] = useState<DocumentFilters>({
    entityType: '',
    entityId: '',
    status: '',
    category: initialCategory,
  })

  const ownersQuery = useQuery({
    queryKey: ['owners'],
    queryFn: () => unwrap(api.get<Owner[]>('/api/v1/owners')),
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
    queryKey: ['leases'],
    queryFn: () => unwrap(api.get<Lease[]>('/api/v1/leases')),
  })

  const documentsQuery = useQuery({
    queryKey: ['documents', filters],
    queryFn: () => unwrap(api.get<Document[]>(`/api/v1/documents${buildQueryString(filters)}`)),
  })

  const owners = ownersQuery.data ?? []
  const properties = propertiesQuery.data ?? []
  const tenants = tenantsQuery.data ?? []
  const leases = leasesQuery.data ?? []

  const ownerMap = useMemo(() => new Map(owners.map((o) => [o.id, o])), [owners])
  const propertyMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties])
  const tenantMap = useMemo(() => new Map(tenants.map((t) => [t.id, t])), [tenants])
  const leaseMap = useMemo(() => new Map(leases.map((l) => [l.id, l])), [leases])

  const hasAnyEntity = owners.length + properties.length + tenants.length + leases.length > 0

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Documents</h1>
          <p className="text-sm text-base-content/60">
            Centralisez les documents administratifs, contrats et diagnostics
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline btn-secondary"
            onClick={() => importModalRef.current?.showModal()}
          >
            <Wand2 className="w-4 h-4" />
            Import IA
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => requestModalRef.current?.showModal()}
            disabled={!hasAnyEntity}
            title={
              !hasAnyEntity ? "Créez d'abord une entité avant de demander un document" : undefined
            }
          >
            <Send className="w-4 h-4" />
            Demander un document
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => uploadModalRef.current?.showModal()}
            disabled={!hasAnyEntity}
            title={
              !hasAnyEntity ? "Créez d'abord une entité avant de téléverser un document" : undefined
            }
          >
            <Plus className="w-4 h-4" />
            Téléverser un document
          </button>
        </div>
      </header>

      <DocumentFiltersBar
        filters={filters}
        onChange={setFilters}
        owners={owners}
        properties={properties}
        tenants={tenants}
        leases={leases}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
      />

      <DocumentListContent
        query={documentsQuery}
        maps={{ ownerMap, propertyMap, tenantMap, leaseMap }}
      />

      <UploadDocumentModal
        modalRef={uploadModalRef}
        owners={owners}
        properties={properties}
        tenants={tenants}
        leases={leases}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
      />

      <RequestDocumentModal
        modalRef={requestModalRef}
        owners={owners}
        properties={properties}
        tenants={tenants}
        leases={leases}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
      />

      <ImportDocumentModal
        modalRef={importModalRef}
        owners={owners}
        properties={properties}
        tenants={tenants}
        leases={leases}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
      />
    </div>
  )
}

function DocumentFiltersBar({
  filters,
  onChange,
  owners,
  properties,
  tenants,
  leases,
  propertyMap,
  tenantMap,
}: {
  filters: DocumentFilters
  onChange: (filters: DocumentFilters) => void
  owners: Owner[]
  properties: Property[]
  tenants: Tenant[]
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
}): React.ReactElement {
  const entityOptions = useMemo(
    () =>
      getEntityOptions(
        filters.entityType,
        { owners, properties, tenants, leases },
        { propertyMap, tenantMap },
      ),
    [filters.entityType, owners, properties, tenants, leases, propertyMap, tenantMap],
  )

  const hasFilters = Boolean(
    filters.entityType || filters.entityId || filters.status || filters.category,
  )

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <div className="form-control">
            <label className="label" htmlFor="filter-entity-type">
              <span className="label-text">Type d'entité</span>
            </label>
            <select
              id="filter-entity-type"
              className="select select-bordered w-full"
              value={filters.entityType}
              onChange={(e) =>
                onChange({
                  ...filters,
                  entityType: e.target.value as DocumentFilters['entityType'],
                  entityId: '',
                })
              }
            >
              <option value="">Tous</option>
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ENTITY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="filter-entity">
              <span className="label-text">Entité</span>
            </label>
            <select
              id="filter-entity"
              className="select select-bordered w-full"
              value={filters.entityId}
              onChange={(e) => onChange({ ...filters, entityId: e.target.value })}
              disabled={!filters.entityType}
            >
              <option value="">Toutes</option>
              {entityOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="filter-category">
              <span className="label-text">Catégorie</span>
            </label>
            <select
              id="filter-category"
              className="select select-bordered w-full"
              value={filters.category}
              onChange={(e) => onChange({ ...filters, category: e.target.value })}
            >
              <option value="">Toutes</option>
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {DOCUMENT_CATEGORY_LABELS[cat] ?? cat}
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
                onChange({
                  ...filters,
                  status: e.target.value as DocumentFilters['status'],
                })
              }
            >
              <option value="">Tous</option>
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {DOCUMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <div className="form-control">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onChange({ entityType: '', entityId: '', status: '', category: '' })}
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

function DocumentListContent({
  query,
  maps,
}: {
  query: ReturnType<typeof useQuery<Document[]>>
  maps: EntityMaps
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
          Erreur lors du chargement des documents :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const documents = query.data ?? []

  if (documents.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <FileText className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun document</h2>
          <p className="text-base-content/60">
            Aucun document ne correspond aux critères sélectionnés.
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
              <th>Libellé</th>
              <th>Catégorie</th>
              <th>Entité</th>
              <th>Fichier</th>
              <th>Statut</th>
              <th>Expiration</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const entity = resolveEntityLabel(doc.entityType, doc.entityId, maps)
              return (
                <tr key={doc.id} className="hover">
                  <td className="font-medium">{doc.label}</td>
                  <td>
                    <span className="badge badge-outline">
                      {DOCUMENT_CATEGORY_LABELS[doc.category] ?? doc.category}
                    </span>
                  </td>
                  <td>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-base-content/60">{entity.typeLabel}</span>
                      {entity.href ? (
                        <Link to={entity.href} className="link link-hover">
                          {entity.label}
                        </Link>
                      ) : (
                        <span className="text-base-content/50">{entity.label}</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <DocumentFileCell doc={doc} />
                  </td>
                  <td>
                    <DocumentStatusBadge status={doc.status} />
                  </td>
                  <td>
                    <DocumentExpiryCell value={doc.expiryDate} />
                  </td>
                  <td className="text-right">
                    <div className="flex gap-1 justify-end">
                      <OcrButton documentId={doc.id} />
                      <DeleteDocumentButton documentId={doc.id} />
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

function DocumentFileCell({ doc }: { doc: Document }): React.ReactElement {
  if (doc.status === 'requested' || !doc.fileName) {
    return <span className="text-base-content/50">Aucun fichier</span>
  }
  const href = `${API_BASE}/api/v1/documents/${doc.id}/file`
  const size = formatFileSize(doc.fileSize)
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="link link-hover flex items-center gap-2"
    >
      <Download className="w-4 h-4" />
      <span>
        {doc.fileName}
        {size && <span className="text-xs text-base-content/60 ml-1">({size})</span>}
      </span>
    </a>
  )
}

function DocumentStatusBadge({ status }: { status: Document['status'] }): React.ReactElement {
  const label = DOCUMENT_STATUS_LABELS[status as DocumentStatus] ?? status
  const cls =
    status === 'valid'
      ? 'badge-success'
      : status === 'expired'
        ? 'badge-error'
        : status === 'pending'
          ? 'badge-warning'
          : 'badge-ghost'
  return <span className={`badge ${cls}`}>{label}</span>
}

function DocumentExpiryCell({
  value,
}: {
  value: Date | string | null | undefined
}): React.ReactElement {
  const state = getExpiryState(value)
  if (state === 'none') {
    return <span className="text-base-content/50">—</span>
  }
  return (
    <div className="flex flex-col gap-1">
      <span>{formatDate(value)}</span>
      {state === 'expired' && <span className="badge badge-error badge-sm">Expiré</span>}
      {state === 'soon' && <span className="badge badge-warning badge-sm">Expire bientôt</span>}
    </div>
  )
}

function DeleteDocumentButton({ documentId }: { documentId: string }): React.ReactElement {
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/documents/${documentId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-square text-error"
      onClick={() => {
        if (window.confirm('Supprimer définitivement ce document ?')) {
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

const documentUploadFormSchema = documentCreateSchema.extend({
  file: z
    .instanceof(FileList, { message: 'Fichier requis' })
    .refine((files) => files.length > 0, 'Le fichier est requis'),
})

type DocumentUploadFormInput = z.input<typeof documentUploadFormSchema>
type DocumentUploadFormOutput = z.output<typeof documentUploadFormSchema>

function UploadDocumentModal({
  modalRef,
  owners,
  properties,
  tenants,
  leases,
  propertyMap,
  tenantMap,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  owners: Owner[]
  properties: Property[]
  tenants: Tenant[]
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
}): React.ReactElement {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DocumentUploadFormInput, unknown, DocumentUploadFormOutput>({
    resolver: zodResolver(documentUploadFormSchema),
    defaultValues: {
      entityType: 'lease',
      entityId: '',
      category: 'contract',
      label: '',
      notes: '',
    },
  })

  const watchedType = watch('entityType')
  const entityOptions = useMemo(
    () =>
      getEntityOptions(
        watchedType ?? '',
        { owners, properties, tenants, leases },
        { propertyMap, tenantMap },
      ),
    [watchedType, owners, properties, tenants, leases, propertyMap, tenantMap],
  )

  const uploadMutation = useMutation({
    mutationFn: async (input: DocumentUploadFormOutput) => {
      const formData = new FormData()
      const file = input.file.item(0)
      if (!file) throw new Error('Fichier requis')
      formData.append('file', file)
      formData.append('entityType', input.entityType)
      formData.append('entityId', input.entityId)
      formData.append('category', input.category)
      formData.append('label', input.label)
      if (input.expiryDate) formData.append('expiryDate', input.expiryDate.toISOString())
      if (input.notes) formData.append('notes', input.notes)
      return unwrap(api.upload<Document>('/api/v1/documents/upload', formData))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      handleClose()
    },
  })

  const handleClose = (): void => {
    reset()
    if (fileInputRef.current) fileInputRef.current.value = ''
    modalRef.current?.close()
  }

  const onSubmit: SubmitHandler<DocumentUploadFormOutput> = (values) => {
    uploadMutation.mutate(values)
  }

  const fileRegister = register('file')

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Téléverser un document</h3>

        {uploadMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {uploadMutation.error instanceof Error
                ? uploadMutation.error.message
                : 'Erreur lors du téléversement'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="up-entityType">
                <span className="label-text">Type d'entité</span>
              </label>
              <select
                id="up-entityType"
                className="select select-bordered w-full"
                {...register('entityType', {
                  onChange: () => setValue('entityId', ''),
                })}
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ENTITY_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="up-entityId">
                <span className="label-text">Entité</span>
              </label>
              <select
                id="up-entityId"
                className="select select-bordered w-full"
                {...register('entityId')}
              >
                <option value="">— Sélectionnez —</option>
                {entityOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errors.entityId && (
                <span className="label-text-alt text-error mt-1">{errors.entityId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="up-category">
                <span className="label-text">Catégorie</span>
              </label>
              <select
                id="up-category"
                className="select select-bordered w-full"
                {...register('category')}
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {DOCUMENT_CATEGORY_LABELS[cat] ?? cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <span className="label-text-alt text-error mt-1">{errors.category.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="up-label">
                <span className="label-text">Libellé</span>
              </label>
              <input
                id="up-label"
                type="text"
                className="input input-bordered w-full"
                placeholder="Ex. : DPE 2024"
                {...register('label')}
              />
              {errors.label && (
                <span className="label-text-alt text-error mt-1">{errors.label.message}</span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="up-file">
                <span className="label-text">Fichier</span>
              </label>
              <input
                id="up-file"
                type="file"
                className="file-input file-input-bordered w-full"
                {...fileRegister}
                ref={(el) => {
                  fileRegister.ref(el)
                  fileInputRef.current = el
                }}
              />
              {errors.file && (
                <span className="label-text-alt text-error mt-1">
                  {errors.file.message as string}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="up-expiry">
                <span className="label-text">Date d'expiration (optionnel)</span>
              </label>
              <input
                id="up-expiry"
                type="date"
                className="input input-bordered w-full"
                {...register('expiryDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="up-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="up-notes"
                className="textarea textarea-bordered w-full"
                rows={3}
                {...register('notes')}
              />
            </div>
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Téléverser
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

type DocumentRequestFormInput = z.input<typeof documentCreateSchema>
type DocumentRequestFormOutput = z.output<typeof documentCreateSchema>

function RequestDocumentModal({
  modalRef,
  owners,
  properties,
  tenants,
  leases,
  propertyMap,
  tenantMap,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  owners: Owner[]
  properties: Property[]
  tenants: Tenant[]
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DocumentRequestFormInput, unknown, DocumentRequestFormOutput>({
    resolver: zodResolver(documentCreateSchema),
    defaultValues: {
      entityType: 'lease',
      entityId: '',
      category: 'contract',
      label: '',
      notes: '',
    },
  })

  const watchedType = watch('entityType')
  const entityOptions = useMemo(
    () =>
      getEntityOptions(
        watchedType ?? '',
        { owners, properties, tenants, leases },
        { propertyMap, tenantMap },
      ),
    [watchedType, owners, properties, tenants, leases, propertyMap, tenantMap],
  )

  const requestMutation = useMutation({
    mutationFn: async (input: DocumentRequestFormOutput) =>
      unwrap(
        api.post<Document>('/api/v1/documents/request', {
          entityType: input.entityType,
          entityId: input.entityId,
          category: input.category,
          label: input.label,
          notes: input.notes,
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      handleClose()
    },
  })

  const handleClose = (): void => {
    reset()
    modalRef.current?.close()
  }

  const onSubmit: SubmitHandler<DocumentRequestFormOutput> = (values) => {
    requestMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Demander un document</h3>

        <div className="alert alert-info mb-4">
          <span>
            Créez une entrée « Demandé » pour suivre les documents à recevoir. Le fichier pourra
            être téléversé ultérieurement.
          </span>
        </div>

        {requestMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {requestMutation.error instanceof Error
                ? requestMutation.error.message
                : 'Erreur lors de la demande'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="rq-entityType">
                <span className="label-text">Type d'entité</span>
              </label>
              <select
                id="rq-entityType"
                className="select select-bordered w-full"
                {...register('entityType', {
                  onChange: () => setValue('entityId', ''),
                })}
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ENTITY_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="rq-entityId">
                <span className="label-text">Entité</span>
              </label>
              <select
                id="rq-entityId"
                className="select select-bordered w-full"
                {...register('entityId')}
              >
                <option value="">— Sélectionnez —</option>
                {entityOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errors.entityId && (
                <span className="label-text-alt text-error mt-1">{errors.entityId.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="rq-category">
                <span className="label-text">Catégorie</span>
              </label>
              <select
                id="rq-category"
                className="select select-bordered w-full"
                {...register('category')}
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {DOCUMENT_CATEGORY_LABELS[cat] ?? cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <span className="label-text-alt text-error mt-1">{errors.category.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="rq-label">
                <span className="label-text">Libellé</span>
              </label>
              <input
                id="rq-label"
                type="text"
                className="input input-bordered w-full"
                placeholder="Ex. : Avis d'imposition 2023"
                {...register('label')}
              />
              {errors.label && (
                <span className="label-text-alt text-error mt-1">{errors.label.message}</span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="rq-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="rq-notes"
                className="textarea textarea-bordered w-full"
                rows={3}
                placeholder="Précisions à transmettre au destinataire"
                {...register('notes')}
              />
            </div>
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Créer la demande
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

interface ImportJob {
  id: string
  status: string
  fileName: string
  detectedType: string | null
  detectedCategory: string | null
  aiAnalysis: string | null
  extractedData: string | null
  suggestedEntityType: string | null
  suggestedEntityId: string | null
  suggestedLabel: string | null
  suggestedExpiryDate: string | null
  errorMessage: string | null
  createdAt: string
}

const IMPORT_STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  analyzing: 'Analyse en cours',
  review: 'À valider',
  confirmed: 'Confirmé',
  failed: 'Échoué',
}

function ImportDocumentModal({
  modalRef,
  owners,
  properties,
  tenants,
  leases,
  propertyMap,
  tenantMap,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  owners: Owner[]
  properties: Property[]
  tenants: Tenant[]
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
}): React.ReactElement {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedJob, setSelectedJob] = useState<ImportJob | null>(null)

  const jobsQuery = useQuery({
    queryKey: ['document-imports'],
    queryFn: () => unwrap(api.get<ImportJob[]>('/api/v1/document-imports')),
    refetchInterval: (query) => {
      const data = query.state.data
      if (data?.some((j: ImportJob) => j.status === 'pending' || j.status === 'analyzing')) {
        return 2000
      }
      return false
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return unwrap(api.upload<ImportJob>('/api/v1/document-imports/upload', formData))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-imports'] })
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
  })

  const confirmMutation = useMutation({
    mutationFn: async (input: {
      entityType: string
      entityId: string
      category: string
      label: string
      expiryDate?: Date | null
    }) =>
      unwrap(
        api.post<{ job: ImportJob; documentId: string }>(
          `/api/v1/document-imports/${selectedJob?.id}/confirm`,
          input,
        ),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-imports'] })
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      setSelectedJob(null)
    },
  })

  const retryMutation = useMutation({
    mutationFn: async (jobId: string) =>
      unwrap(api.post<ImportJob>(`/api/v1/document-imports/${jobId}/retry`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-imports'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (jobId: string) => unwrap(api.delete(`/api/v1/document-imports/${jobId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-imports'] })
      if (selectedJob?.id) setSelectedJob(null)
    },
  })

  const jobs = jobsQuery.data ?? []
  const handleClose = (): void => {
    setSelectedJob(null)
    modalRef.current?.close()
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0]
    if (file) uploadMutation.mutate(file)
  }

  if (selectedJob && selectedJob.status === 'review') {
    return (
      <ImportConfirmPanel
        job={selectedJob}
        owners={owners}
        properties={properties}
        tenants={tenants}
        leases={leases}
        propertyMap={propertyMap}
        tenantMap={tenantMap}
        onConfirm={(input) => confirmMutation.mutate(input)}
        onBack={() => setSelectedJob(null)}
        isConfirming={confirmMutation.isPending}
        confirmError={confirmMutation.error instanceof Error ? confirmMutation.error.message : null}
        onEntitiesChanged={() => {
          queryClient.invalidateQueries({ queryKey: ['owners'] })
          queryClient.invalidateQueries({ queryKey: ['properties'] })
          queryClient.invalidateQueries({ queryKey: ['tenants'] })
          queryClient.invalidateQueries({ queryKey: ['leases'] })
        }}
      />
    )
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-4xl">
        <h3 className="font-bold text-lg mb-4">
          <Wand2 className="w-5 h-5 inline mr-2" />
          Import de documents avec IA
        </h3>

        <div className="alert alert-info mb-4">
          <span>
            Téléversez un document (PDF, image, texte). L'IA l'analysera pour identifier son type,
            extraire les données clés et le rattacher automatiquement à la bonne entité.
          </span>
        </div>

        <div className="form-control mb-6">
          <input
            type="file"
            className="file-input file-input-bordered w-full"
            accept=".pdf,.png,.jpg,.jpeg,.txt,.doc,.docx"
            ref={fileInputRef}
            onChange={handleFileSelect}
            disabled={uploadMutation.isPending}
          />
          {uploadMutation.isPending && (
            <div className="flex items-center gap-2 mt-2 text-sm">
              <span className="loading loading-spinner loading-sm" />
              Téléversement et analyse en cours...
            </div>
          )}
          {uploadMutation.isError && (
            <div className="alert alert-error mt-2">
              <span>
                {uploadMutation.error instanceof Error
                  ? uploadMutation.error.message
                  : "Erreur lors de l'import"}
              </span>
            </div>
          )}
        </div>

        {jobs.length > 0 && (
          <div>
            <h4 className="font-semibold mb-2">Imports récents</h4>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fichier</th>
                    <th>Statut</th>
                    <th>Type détecté</th>
                    <th>Associé à</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover">
                      <td>
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-base-content/50" />
                          <span className="truncate max-w-[200px]">{job.fileName}</span>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge badge-sm ${
                            job.status === 'confirmed'
                              ? 'badge-success'
                              : job.status === 'failed'
                                ? 'badge-error'
                                : job.status === 'review'
                                  ? 'badge-warning'
                                  : job.status === 'analyzing'
                                    ? 'badge-info'
                                    : 'badge-ghost'
                          }`}
                        >
                          {IMPORT_STATUS_LABELS[job.status] ?? job.status}
                          {(job.status === 'pending' || job.status === 'analyzing') && (
                            <span className="loading loading-spinner loading-xs ml-1" />
                          )}
                        </span>
                      </td>
                      <td>{job.detectedType ?? '—'}</td>
                      <td>{job.suggestedLabel ?? '—'}</td>
                      <td className="text-right">
                        <div className="flex gap-1 justify-end">
                          {job.status === 'review' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => setSelectedJob(job)}
                            >
                              Valider
                            </button>
                          )}
                          {job.status === 'failed' && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => retryMutation.mutate(job.id)}
                              disabled={retryMutation.isPending}
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          )}
                          {job.status !== 'confirmed' && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={() => {
                                if (window.confirm('Supprimer cet import ?')) {
                                  deleteMutation.mutate(job.id)
                                }
                              }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Fermer
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

interface ExtractedResource {
  type: 'document' | 'property' | 'owner' | 'tenant' | 'lease' | 'amount' | 'date'
  label: string
  value: string
  matchedId: string | null
  matchedLabel: string | null
  icon: React.ReactElement
}

function buildExtractedResources(
  parsed: Record<string, unknown>,
  job: ImportJob,
  owners: Owner[],
  properties: Property[],
  tenants: Tenant[],
  leases: Lease[],
  propertyMap: Map<string, Property>,
  tenantMap: Map<string, Tenant>,
): ExtractedResource[] {
  const resources: ExtractedResource[] = []
  const data = parsed.extracted_data as Record<string, unknown> | undefined

  resources.push({
    type: 'document',
    label: 'Document',
    value: [
      job.detectedType && `Type : ${job.detectedType}`,
      job.detectedCategory &&
        `Catégorie : ${DOCUMENT_CATEGORY_LABELS[job.detectedCategory] ?? job.detectedCategory}`,
      job.suggestedLabel && `Libellé : ${job.suggestedLabel}`,
      job.suggestedExpiryDate && `Expiration : ${formatDate(new Date(job.suggestedExpiryDate))}`,
    ]
      .filter(Boolean)
      .join(' · '),
    matchedId: null,
    matchedLabel: null,
    icon: <FileText className="w-5 h-5" />,
  })

  const address = data?.address as string | undefined
  const propHint = data?.property_name_hint as string | undefined
  const propMatch = matchProperty(propHint, address, properties)
  resources.push({
    type: 'property',
    label: 'Propriété',
    value: [propHint, address].filter(Boolean).join(' — ') || 'Non identifiée',
    matchedId: propMatch?.id ?? null,
    matchedLabel: propMatch ? propMatch.name : null,
    icon: <Building2 className="w-5 h-5" />,
  })

  const ownerHint = data?.owner_name_hint as string | undefined
  const ownerMatch = matchOwner(ownerHint, owners)
  resources.push({
    type: 'owner',
    label: 'Propriétaire',
    value: ownerHint ?? 'Non identifié',
    matchedId: ownerMatch?.id ?? null,
    matchedLabel: ownerMatch ? ownerMatch.name : null,
    icon: <User className="w-5 h-5" />,
  })

  const tenantHint = data?.tenant_name_hint as string | undefined
  const tenantMatch = matchTenant(tenantHint, tenants)
  resources.push({
    type: 'tenant',
    label: 'Locataire',
    value: tenantHint ?? 'Non identifié',
    matchedId: tenantMatch?.id ?? null,
    matchedLabel: tenantMatch ? `${tenantMatch.firstName} ${tenantMatch.lastName}` : null,
    icon: <User className="w-5 h-5" />,
  })

  const leaseMatch = matchLease(
    job.suggestedEntityId,
    job.suggestedEntityType,
    tenantMatch?.id ?? null,
    leases,
    propertyMap,
    tenantMap,
  )
  resources.push({
    type: 'lease',
    label: 'Bail',
    value: leaseMatch
      ? formatLeaseLabel(leaseMatch, propertyMap, tenantMap)
      : 'Aucun bail correspondant',
    matchedId: leaseMatch?.id ?? null,
    matchedLabel: leaseMatch ? formatLeaseLabel(leaseMatch, propertyMap, tenantMap) : null,
    icon: <FileText className="w-5 h-5" />,
  })

  const amounts = data?.amounts as Array<{ description: string; value_cents: number }> | undefined
  if (amounts && amounts.length > 0) {
    const amountStr = amounts
      .map((a) => `${a.description} : ${(a.value_cents / 100).toFixed(2)} €`)
      .join(' · ')
    resources.push({
      type: 'amount',
      label: 'Montants',
      value: amountStr,
      matchedId: null,
      matchedLabel: null,
      icon: <span className="text-lg font-bold">€</span>,
    })
  }

  const dates = data?.dates as string[] | undefined
  if (dates && dates.length > 0) {
    resources.push({
      type: 'date',
      label: 'Dates clés',
      value: dates.join(' · '),
      matchedId: null,
      matchedLabel: null,
      icon: <span className="text-lg">📅</span>,
    })
  }

  return resources
}

function matchProperty(
  hint: string | undefined,
  address: string | undefined,
  properties: Property[],
): Property | null {
  const search = [hint, address].filter((v): v is string => v != null)
  for (const s of search) {
    const lower = s.toLowerCase()
    const match = properties.find(
      (p) => p.name.toLowerCase().includes(lower) || p.address.toLowerCase().includes(lower),
    )
    if (match) return match
  }
  return null
}

function matchOwner(hint: string | undefined, owners: Owner[]): Owner | null {
  if (!hint) return null
  const lower = hint.toLowerCase()
  return owners.find((o) => o.name.toLowerCase().includes(lower)) ?? null
}

function matchTenant(hint: string | undefined, tenants: Tenant[]): Tenant | null {
  if (!hint) return null
  const lower = hint.toLowerCase()
  return tenants.find((t) => `${t.firstName} ${t.lastName}`.toLowerCase().includes(lower)) ?? null
}

function matchLease(
  suggestedId: string | null,
  suggestedType: string | null,
  tenantId: string | null,
  leases: Lease[],
  _propertyMap: Map<string, Property>,
  _tenantMap: Map<string, Tenant>,
): Lease | null {
  // If AI directly matched a lease
  if (suggestedType === 'lease' && suggestedId) {
    const found = leases.find((l) => l.id === suggestedId)
    if (found) return found
  }
  // Match via tenant
  if (tenantId) {
    const found = leases.find((l) => l.tenantId === tenantId)
    if (found) return found
  }
  return null
}

function formatLeaseLabel(
  lease: Lease,
  propertyMap: Map<string, Property>,
  tenantMap: Map<string, Tenant>,
): string {
  const ref = lease.leaseRef ? `${lease.leaseRef} — ` : ''
  const prop = propertyMap.get(lease.propertyId)
  const tenant = tenantMap.get(lease.tenantId)
  const propLabel = prop?.name ?? 'Propriété ?'
  const tenantLabel = tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Locataire ?'
  return `${ref}${propLabel} — ${tenantLabel}`
}

type ResourceMode = 'existing' | 'create'

function parseFrenchAddress(raw: string | undefined): {
  street: string
  postalCode: string
  city: string
} {
  if (!raw) return { street: '', postalCode: '', city: '' }
  const match = raw.match(/^(.*?)\s+(\d{5})\s+(.+)$/s)
  if (match && match[1] != null && match[2] != null && match[3] != null) {
    return { street: match[1].trim(), postalCode: match[2], city: match[3].trim() }
  }
  return { street: raw, postalCode: '', city: '' }
}

function splitNameHint(hint: string | undefined): { firstName: string; lastName: string } {
  if (!hint) return { firstName: '', lastName: '' }
  const parts = hint.trim().split(/\s+/)
  const first = parts[0]
  if (parts.length === 1 || first == null) return { firstName: '', lastName: first ?? '' }
  return { firstName: first, lastName: parts.slice(1).join(' ') }
}

function CreateOwnerForm({
  parsed,
  onCreated,
}: {
  parsed: Record<string, unknown>
  onCreated: (id: string) => void
}): React.ReactElement {
  const data = parsed.extracted_data as Record<string, unknown> | undefined
  const nameHint = data?.owner_name_hint as string | undefined

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(ownerCreateSchema),
    defaultValues: {
      type: 'individual' as const,
      name: nameHint ?? '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      unwrap(api.post<Owner>('/api/v1/owners', values)),
    onSuccess: (owner) => onCreated(owner.id),
  })

  return (
    <form className="mt-2 space-y-2" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <div className="flex gap-2 items-start">
        <select className="select select-bordered select-xs" {...register('type')}>
          <option value="individual">Particulier</option>
          <option value="sci">SCI</option>
          <option value="indivision">Indivision</option>
          <option value="company">Société</option>
        </select>
        <div className="flex-1">
          <input
            type="text"
            placeholder="Nom *"
            className="input input-bordered input-xs w-full"
            {...register('name')}
          />
          {errors.name && (
            <span className="text-error text-xs">{errors.name.message as string}</span>
          )}
        </div>
      </div>
      {mutation.isError && (
        <p className="text-error text-xs">
          {mutation.error instanceof Error ? mutation.error.message : 'Erreur de création'}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-xs" disabled={mutation.isPending}>
        {mutation.isPending && <span className="loading loading-spinner loading-xs" />}
        <Plus className="w-3 h-3" />
        Créer
      </button>
    </form>
  )
}

function CreatePropertyForm({
  parsed,
  onCreated,
}: {
  parsed: Record<string, unknown>
  onCreated: (id: string) => void
}): React.ReactElement {
  const data = parsed.extracted_data as Record<string, unknown> | undefined
  const propHint = data?.property_name_hint as string | undefined
  const rawAddress = data?.address as string | undefined
  const { street, postalCode, city } = parseFrenchAddress(rawAddress)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(propertyCreateSchema),
    defaultValues: {
      name: propHint ?? '',
      address: (street || rawAddress) ?? '',
      city,
      postalCode,
      type: 'apartment' as const,
      country: 'FR',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      unwrap(api.post<Property>('/api/v1/properties', values)),
    onSuccess: (property) => onCreated(property.id),
  })

  return (
    <form className="mt-2 space-y-2" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <input
            type="text"
            placeholder="Nom *"
            className="input input-bordered input-xs w-full"
            {...register('name')}
          />
          {errors.name && (
            <span className="text-error text-xs">{errors.name.message as string}</span>
          )}
        </div>
        <div>
          <select className="select select-bordered select-xs w-full" {...register('type')}>
            <option value="apartment">Appartement</option>
            <option value="house">Maison</option>
            <option value="garage">Garage</option>
            <option value="parking">Parking</option>
            <option value="commercial">Commercial</option>
          </select>
        </div>
      </div>
      <input
        type="text"
        placeholder="Adresse *"
        className="input input-bordered input-xs w-full"
        {...register('address')}
      />
      {errors.address && (
        <span className="text-error text-xs">{errors.address.message as string}</span>
      )}
      <div className="grid grid-cols-3 gap-2">
        <input
          type="text"
          placeholder="Code postal *"
          className="input input-bordered input-xs"
          {...register('postalCode')}
        />
        <input
          type="text"
          placeholder="Ville *"
          className="input input-bordered input-xs col-span-2"
          {...register('city')}
        />
      </div>
      {(errors.postalCode || errors.city) && (
        <span className="text-error text-xs">
          {[errors.postalCode?.message, errors.city?.message].filter(Boolean).join(' · ')}
        </span>
      )}
      {mutation.isError && (
        <p className="text-error text-xs">
          {mutation.error instanceof Error ? mutation.error.message : 'Erreur de création'}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-xs" disabled={mutation.isPending}>
        {mutation.isPending && <span className="loading loading-spinner loading-xs" />}
        <Plus className="w-3 h-3" />
        Créer
      </button>
    </form>
  )
}

function CreateTenantForm({
  parsed,
  onCreated,
}: {
  parsed: Record<string, unknown>
  onCreated: (id: string) => void
}): React.ReactElement {
  const data = parsed.extracted_data as Record<string, unknown> | undefined
  const tenantHint = data?.tenant_name_hint as string | undefined
  const { firstName, lastName } = splitNameHint(tenantHint)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(tenantCreateSchema),
    defaultValues: {
      firstName,
      lastName,
      email: '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      unwrap(api.post<Tenant>('/api/v1/tenants', values)),
    onSuccess: (tenant) => onCreated(tenant.id),
  })

  return (
    <form className="mt-2 space-y-2" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <input
            type="text"
            placeholder="Prénom *"
            className="input input-bordered input-xs w-full"
            {...register('firstName')}
          />
          {errors.firstName && (
            <span className="text-error text-xs">{errors.firstName.message as string}</span>
          )}
        </div>
        <div>
          <input
            type="text"
            placeholder="Nom *"
            className="input input-bordered input-xs w-full"
            {...register('lastName')}
          />
          {errors.lastName && (
            <span className="text-error text-xs">{errors.lastName.message as string}</span>
          )}
        </div>
      </div>
      <input
        type="email"
        placeholder="Email *"
        className="input input-bordered input-xs w-full"
        {...register('email')}
      />
      {errors.email && <span className="text-error text-xs">{errors.email.message as string}</span>}
      {mutation.isError && (
        <p className="text-error text-xs">
          {mutation.error instanceof Error ? mutation.error.message : 'Erreur de création'}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-xs" disabled={mutation.isPending}>
        {mutation.isPending && <span className="loading loading-spinner loading-xs" />}
        <Plus className="w-3 h-3" />
        Créer
      </button>
    </form>
  )
}

function CreateLeaseForm({
  parsed,
  propertyId,
  tenantId,
  onCreated,
}: {
  parsed: Record<string, unknown>
  propertyId: string
  tenantId: string
  onCreated: (id: string) => void
}): React.ReactElement {
  const data = parsed.extracted_data as Record<string, unknown> | undefined
  const amounts = data?.amounts as Array<{ description: string; value_cents: number }> | undefined
  const rentAmount = amounts?.find(
    (a) =>
      a.description.toLowerCase().includes('loyer') || a.description.toLowerCase().includes('rent'),
  )
  const dates = data?.dates as string[] | undefined
  const startDateHint = dates?.[0]

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(leaseCreateSchema),
    defaultValues: {
      propertyId,
      tenantId,
      type: 'residential' as const,
      startDate: startDateHint ? new Date(`${startDateHint}T00:00:00`) : new Date(),
      rentAmount: rentAmount?.value_cents != null ? rentAmount.value_cents / 100 : 0,
      chargesAmount: 0,
      paymentDay: 1,
    },
  })

  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      unwrap(api.post<Lease>('/api/v1/leases', values)),
    onSuccess: (lease) => onCreated(lease.id),
  })

  return (
    <form className="mt-2 space-y-2" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-base-content/60">Début</label>
          <input
            type="date"
            className="input input-bordered input-xs w-full"
            {...register('startDate', {
              setValueAs: (v: string) => (v ? new Date(`${v}T00:00:00`) : new Date()),
            })}
          />
          {errors.startDate && (
            <span className="text-error text-xs">{errors.startDate.message as string}</span>
          )}
        </div>
        <div>
          <label className="text-xs text-base-content/60">Loyer (€)</label>
          <input
            type="number"
            className="input input-bordered input-xs w-full"
            step={0.01}
            {...register('rentAmount', {
              setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
            })}
          />
          {errors.rentAmount && (
            <span className="text-error text-xs">{errors.rentAmount.message as string}</span>
          )}
        </div>
      </div>
      {mutation.isError && (
        <p className="text-error text-xs">
          {mutation.error instanceof Error ? mutation.error.message : 'Erreur de création'}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-xs" disabled={mutation.isPending}>
        {mutation.isPending && <span className="loading loading-spinner loading-xs" />}
        <Plus className="w-3 h-3" />
        Créer
      </button>
    </form>
  )
}

function ImportConfirmPanel({
  job,
  owners,
  properties,
  tenants,
  leases,
  propertyMap,
  tenantMap,
  onConfirm,
  onBack,
  isConfirming,
  confirmError,
  onEntitiesChanged,
}: {
  job: ImportJob
  owners: Owner[]
  properties: Property[]
  tenants: Tenant[]
  leases: Lease[]
  propertyMap: Map<string, Property>
  tenantMap: Map<string, Tenant>
  onConfirm: (input: {
    entityType: string
    entityId: string
    category: string
    label: string
    expiryDate?: Date | null
  }) => void
  onBack: () => void
  isConfirming: boolean
  confirmError: string | null
  onEntitiesChanged: () => void
}): React.ReactElement {
  const parsed = useMemo(() => {
    try {
      return JSON.parse(job.extractedData ?? '{}') as Record<string, unknown>
    } catch {
      return {} as Record<string, unknown>
    }
  }, [job.extractedData])

  const resources = useMemo(
    () =>
      buildExtractedResources(
        parsed,
        job,
        owners,
        properties,
        tenants,
        leases,
        propertyMap,
        tenantMap,
      ),
    [parsed, job, owners, properties, tenants, leases, propertyMap, tenantMap],
  )

  const [approved, setApproved] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = { document: true }
    for (const r of resources) {
      if (r.matchedId) init[r.type] = true
    }
    return init
  })

  const [mode, setMode] = useState<Record<string, ResourceMode>>(() => {
    const init: Record<string, ResourceMode> = {}
    for (const r of resources) {
      init[r.type] = 'existing'
    }
    return init
  })

  const [entityOverrides, setEntityOverrides] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    for (const r of resources) {
      if (r.matchedId) init[r.type] = r.matchedId
    }
    return init
  })

  const [newEntityIds, setNewEntityIds] = useState<Record<string, string>>({})

  const toggleApproved = (type: string): void => {
    setApproved((prev) => ({ ...prev, [type]: !prev[type] }))
  }

  const handleModeChange = (type: string, newMode: ResourceMode): void => {
    setMode((prev) => ({ ...prev, [type]: newMode }))
    if (newMode === 'create') {
      setEntityOverrides((prev) => {
        const next = { ...prev }
        delete next[type]
        return next
      })
    }
  }

  const handleEntityCreated = (type: string, id: string): void => {
    setNewEntityIds((prev) => ({ ...prev, [type]: id }))
    setApproved((prev) => ({ ...prev, [type]: true }))
    onEntitiesChanged()
  }

  const resolveEntityId = (type: string): string | null => {
    if (mode[type] === 'create') return newEntityIds[type] ?? null
    return entityOverrides[type] ?? null
  }

  const confidence = parsed.confidence as number | undefined
  const keyObservations = parsed.key_observations as string[] | undefined

  const getOptions = (type: string): EntityOption[] =>
    getEntityOptions(
      type as EntityType,
      { owners, properties, tenants, leases },
      { propertyMap, tenantMap },
    )

  const primaryEntity = useMemo(() => {
    const linkable = ['lease', 'tenant', 'property', 'owner'] as const
    for (const type of linkable) {
      if (approved[type]) {
        const id = resolveEntityId(type)
        if (id) return { type, id }
      }
    }
    for (const type of linkable) {
      const res = resources.find((r) => r.type === type)
      if (res?.matchedId) return { type, id: res.matchedId }
    }
    if (job.suggestedEntityType && job.suggestedEntityId) {
      return { type: job.suggestedEntityType, id: job.suggestedEntityId }
    }
    return null
  }, [approved, resources, job.suggestedEntityType, job.suggestedEntityId, resolveEntityId])

  const resolvedPropertyId = resolveEntityId('property')
  const resolvedTenantId = resolveEntityId('tenant')

  const canConfirm = primaryEntity != null

  const handleConfirm = (): void => {
    if (!primaryEntity) return
    onConfirm({
      entityType: primaryEntity.type,
      entityId: primaryEntity.id,
      category: job.detectedCategory ?? 'other',
      label: job.suggestedLabel ?? job.fileName,
      expiryDate: job.suggestedExpiryDate ? new Date(job.suggestedExpiryDate) : null,
    })
  }

  const allMaps: EntityMaps = {
    ownerMap: new Map(owners.map((o) => [o.id, o])),
    propertyMap,
    tenantMap,
    leaseMap: new Map(leases.map((l) => [l.id, l])),
  }

  return (
    <dialog className="modal modal-open">
      <div className="modal-box max-w-4xl">
        <h3 className="font-bold text-lg mb-4">
          <Wand2 className="w-5 h-5 inline mr-2" />
          Valider l'import — {job.fileName}
        </h3>

        <div className="bg-base-200 rounded-lg p-3 mb-4 space-y-2">
          {job.aiAnalysis && (
            <p className="text-sm">
              <span className="font-medium">Résumé IA :</span> {job.aiAnalysis}
            </p>
          )}
          {confidence != null && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Confiance :</span>
              <progress
                className={`progress ${confidence > 0.7 ? 'progress-success' : confidence > 0.4 ? 'progress-warning' : 'progress-error'}`}
                value={confidence * 100}
                max="100"
              />
              <span className="text-sm">{Math.round(confidence * 100)}%</span>
            </div>
          )}
          {keyObservations && keyObservations.length > 0 && (
            <div>
              <span className="text-sm font-medium">Observations :</span>
              <ul className="list-disc list-inside text-sm text-base-content/70 mt-1">
                {keyObservations.map((obs) => (
                  <li key={String(obs).slice(0, 40)}>{obs}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-3 mb-4">
          {resources.map((res) => (
            <ExtractedResourceCard
              key={res.type}
              resource={res}
              approved={approved[res.type] ?? false}
              mode={mode[res.type] ?? 'existing'}
              entityOverride={entityOverrides[res.type] ?? null}
              newEntityId={newEntityIds[res.type] ?? null}
              entityOptions={getOptions(res.type)}
              parsed={parsed}
              resolvedPropertyId={resolvedPropertyId}
              resolvedTenantId={resolvedTenantId}
              onToggle={() => toggleApproved(res.type)}
              onModeChange={(m) => handleModeChange(res.type, m)}
              onEntityChange={(id) => setEntityOverrides((prev) => ({ ...prev, [res.type]: id }))}
              onEntityCreated={(id) => handleEntityCreated(res.type, id)}
              allMaps={allMaps}
            />
          ))}
        </div>

        <div className="bg-base-200 rounded-lg p-3 mb-4">
          <span className="text-sm font-medium">Document rattaché à : </span>
          {primaryEntity ? (
            <span className="text-sm badge badge-primary badge-sm">
              {ENTITY_TYPE_LABELS[primaryEntity.type as EntityType] ?? primaryEntity.type} —{' '}
              {resolveEntityLabel(primaryEntity.type, primaryEntity.id, allMaps).label}
            </span>
          ) : (
            <span className="text-sm text-error">
              Aucune entité sélectionnée — sélectionnez au moins une ressource
            </span>
          )}
        </div>

        {confirmError && (
          <div className="alert alert-error mb-4">
            <span>{confirmError}</span>
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            Retour
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isConfirming || !canConfirm}
            onClick={handleConfirm}
          >
            {isConfirming && <span className="loading loading-spinner loading-xs" />}
            <Upload className="w-4 h-4" />
            Confirmer l'import
          </button>
        </div>
      </div>
    </dialog>
  )
}

function ExtractedResourceCard({
  resource,
  approved,
  mode,
  entityOverride,
  newEntityId,
  entityOptions,
  parsed,
  resolvedPropertyId,
  resolvedTenantId,
  onToggle,
  onModeChange,
  onEntityChange,
  onEntityCreated,
  allMaps,
}: {
  resource: ExtractedResource
  approved: boolean
  mode: ResourceMode
  entityOverride: string | null
  newEntityId: string | null
  entityOptions: EntityOption[]
  parsed: Record<string, unknown>
  resolvedPropertyId: string | null
  resolvedTenantId: string | null
  onToggle: () => void
  onModeChange: (mode: ResourceMode) => void
  onEntityChange: (id: string) => void
  onEntityCreated: (id: string) => void
  allMaps: EntityMaps
}): React.ReactElement {
  const isLinkable = ['property', 'owner', 'tenant', 'lease'].includes(resource.type)
  const hasMatch = resource.matchedId != null
  const isCreated = newEntityId != null

  const createdLabel = useMemo(() => {
    if (!newEntityId || !isLinkable) return null
    return resolveEntityLabel(resource.type, newEntityId, allMaps).label
  }, [newEntityId, resource.type, isLinkable, allMaps])

  const canCreateLease =
    resource.type === 'lease' && resolvedPropertyId != null && resolvedTenantId != null

  const showModeTabs = isLinkable && approved && !isCreated

  return (
    <div
      className={`border rounded-lg p-3 transition-colors ${
        approved ? 'border-success/40 bg-success/5' : 'border-base-300 bg-base-100'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 ${approved ? 'text-success' : 'text-base-content/40'}`}>
          {resource.icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">{resource.label}</span>
              {isCreated && <span className="badge badge-info badge-xs">Nouveau</span>}
              {hasMatch && !isCreated && mode === 'existing' && (
                <span className="badge badge-success badge-xs">Correspondance trouvée</span>
              )}
            </div>
            <button
              type="button"
              className={`btn btn-xs ${approved ? 'btn-success' : 'btn-ghost'}`}
              onClick={onToggle}
            >
              {approved ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
              {approved ? 'Validé' : 'Ignorer'}
            </button>
          </div>

          <p className="text-sm text-base-content/70 mt-1">{resource.value || '—'}</p>

          {isCreated && createdLabel && <p className="text-sm text-info mt-1">✓ {createdLabel}</p>}

          {showModeTabs && (
            <div role="tablist" className="tabs tabs-xs mt-2">
              <button
                type="button"
                role="tab"
                className={`tab ${mode === 'existing' ? 'tab-active' : ''}`}
                onClick={() => onModeChange('existing')}
              >
                Existant
              </button>
              <button
                type="button"
                role="tab"
                className={`tab ${mode === 'create' ? 'tab-active' : ''}`}
                onClick={() => onModeChange('create')}
                disabled={resource.type === 'lease' && !canCreateLease}
              >
                Créer
                {resource.type === 'lease' && !canCreateLease && (
                  <span className="tooltip tooltip-top" data-tip="Propriété et locataire requis">
                    <span className="text-base-content/30 ml-1">⚠</span>
                  </span>
                )}
              </button>
            </div>
          )}

          {isLinkable && approved && mode === 'existing' && !isCreated && (
            <div className="mt-2">
              <select
                className="select select-bordered select-xs w-full max-w-xs"
                value={entityOverride ?? resource.matchedId ?? ''}
                onChange={(e) => onEntityChange(e.target.value)}
              >
                <option value="">— Sélectionnez une entité —</option>
                {entityOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isLinkable && approved && mode === 'create' && !isCreated && (
            <>
              {resource.type === 'owner' && (
                <CreateOwnerForm parsed={parsed} onCreated={onEntityCreated} />
              )}
              {resource.type === 'property' && (
                <CreatePropertyForm parsed={parsed} onCreated={onEntityCreated} />
              )}
              {resource.type === 'tenant' && (
                <CreateTenantForm parsed={parsed} onCreated={onEntityCreated} />
              )}
              {resource.type === 'lease' &&
                canCreateLease &&
                resolvedPropertyId &&
                resolvedTenantId && (
                  <CreateLeaseForm
                    parsed={parsed}
                    propertyId={resolvedPropertyId}
                    tenantId={resolvedTenantId}
                    onCreated={onEntityCreated}
                  />
                )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function OcrButton({ documentId }: { documentId: string }): React.ReactElement {
  const queryClient = useQueryClient()
  const [done, setDone] = useState(false)

  const ocrMutation = useMutation({
    mutationFn: () =>
      unwrap(api.post<{ text: string; error: string | null }>(`/api/v1/documents/${documentId}/ocr`)),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      if (result.error) {
        window.alert(`OCR : ${result.error}`)
      } else {
        setDone(true)
        setTimeout(() => setDone(false), 3000)
      }
    },
    onError: (err: unknown) => {
      window.alert(err instanceof Error ? err.message : 'Erreur OCR')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-square"
      title="Extraire le texte (OCR)"
      onClick={() => ocrMutation.mutate()}
      disabled={ocrMutation.isPending}
    >
      {ocrMutation.isPending ? (
        <span className="loading loading-spinner loading-xs" />
      ) : done ? (
        <Check className="w-4 h-4 text-success" />
      ) : (
        <ScanText className="w-4 h-4" />
      )}
    </button>
  )
}
