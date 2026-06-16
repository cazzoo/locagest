import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type LegalCategory =
  | 'rent'
  | 'deposit'
  | 'eviction'
  | 'maintenance'
  | 'insurance'
  | 'tax'
  | 'dpe'
  | 'lease_type'
  | 'other'
type LegalImpact = 'info' | 'minor' | 'major' | 'critical'
type LegalStatus = 'detected' | 'reviewed' | 'approved' | 'dismissed' | 'applied'
type LegalSource = 'service-public.fr' | 'legifrance' | 'anil' | 'manual'

const CATEGORY_LABELS: Record<LegalCategory, string> = {
  rent: 'Loyer',
  deposit: 'Dépôt de garantie',
  eviction: 'Expulsion',
  maintenance: 'Entretien',
  insurance: 'Assurance',
  tax: 'Fiscalité',
  dpe: 'DPE',
  lease_type: 'Type de bail',
  other: 'Autre',
}

const CATEGORY_TO_DOC_CATEGORY: Partial<Record<LegalCategory, string>> = {
  insurance: 'insurance',
  tax: 'tax_notice',
  dpe: 'dpe',
  lease_type: 'contract',
}

const CATEGORY_TO_DOC_LABEL: Partial<Record<LegalCategory, string>> = {
  insurance: 'Attestations et polices d assurance',
  tax: 'Avis d imposition et justificatifs fiscaux',
  dpe: 'DPE et diagnostics immobiliers (gaz, électricité, amiante, plomb)',
  lease_type: 'Contrats de location et avenants',
}

const IMPACT_LABELS: Record<LegalImpact, string> = {
  info: 'Information',
  minor: 'Mineur',
  major: 'Majeur',
  critical: 'Critique',
}

const IMPACT_BADGE: Record<LegalImpact, string> = {
  info: 'badge-info',
  minor: 'badge-warning',
  major: 'badge-error',
  critical: 'badge-error',
}

const STATUS_LABELS: Record<LegalStatus, string> = {
  detected: 'Détecté',
  reviewed: 'Examiné',
  approved: 'Approuvé',
  dismissed: 'Rejeté',
  applied: 'Appliqué',
}

const STATUS_BADGE: Record<LegalStatus, string> = {
  detected: 'badge-ghost',
  reviewed: 'badge-warning',
  approved: 'badge-success',
  dismissed: 'badge-error',
  applied: 'badge-info',
}

const SOURCE_LABELS: Record<LegalSource, string> = {
  'service-public.fr': 'Service-Public.fr',
  legifrance: 'Legifrance',
  anil: 'ANIL',
  manual: 'Manuel',
}

interface LegalUpdate {
  id: string
  source: LegalSource
  sourceUrl: string | null
  title: string
  summary: string
  fullContent: string | null
  category: LegalCategory
  effectiveDate: string | null
  impactLevel: LegalImpact
  affectedAreas: string[] | null
  aiAnalysis: string | null
  aiRecommendation: string | null
  status: LegalStatus
  reviewedBy: string | null
  reviewedAt: string | null
  detectedAt: string
  updatedAt: string
}

interface LegalStats {
  total: number
  byStatus: Record<string, number>
  byImpact: Record<string, number>
}

interface MonitoringResult {
  checked: number
  newItems: number
  errors: string[]
}

interface SourceInfo {
  source: string
  label: string
  url: string
}

const createSchema = z.object({
  title: z.string().min(1, 'Titre requis').max(500),
  summary: z.string().min(1, 'Résumé requis').max(2000),
  fullContent: z.string().max(50000).optional(),
  sourceUrl: z.string().optional(),
  category: z.enum([
    'rent',
    'deposit',
    'eviction',
    'maintenance',
    'insurance',
    'tax',
    'dpe',
    'lease_type',
    'other',
  ]),
  impactLevel: z.enum(['info', 'minor', 'major', 'critical']),
  affectedAreas: z.string().optional(),
  effectiveDate: z.string().optional(),
})

type CreateForm = z.infer<typeof createSchema>

export function LegalUpdatesPage(): React.ReactElement {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showCreate, setShowCreate] = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterImpact, setFilterImpact] = useState<string>('')

  const queryParams = [
    filterStatus && `status=${filterStatus}`,
    filterCategory && `category=${filterCategory}`,
    filterImpact && `impact=${filterImpact}`,
  ]
    .filter(Boolean)
    .join('&')

  const { data: updates = [], isLoading } = useQuery({
    queryKey: ['legal', filterStatus, filterCategory, filterImpact],
    queryFn: () =>
      unwrap<LegalUpdate[]>(api.get(`/api/v1/legal${queryParams ? `?${queryParams}` : ''}`)),
  })

  const { data: stats } = useQuery({
    queryKey: ['legal-stats'],
    queryFn: () => unwrap<LegalStats>(api.get('/api/v1/legal/stats')),
  })

  const { data: sources = [] } = useQuery({
    queryKey: ['legal-sources'],
    queryFn: () => unwrap<SourceInfo[]>(api.get('/api/v1/legal/sources')),
  })

  const { data: detail, isLoading: loadingDetail } = useQuery({
    queryKey: ['legal', selectedId],
    queryFn: () => unwrap<LegalUpdate>(api.get(`/api/v1/legal/${selectedId}`)),
    enabled: selectedId !== null,
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: LegalStatus }) =>
      unwrap(api.patch(`/api/v1/legal/${id}/status`, { status })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['legal'] })
      void queryClient.invalidateQueries({ queryKey: ['legal-stats'] })
    },
  })

  const bulkMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: LegalStatus }) =>
      unwrap(api.post('/api/v1/legal/bulk-status', { ids, status })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['legal'] })
      void queryClient.invalidateQueries({ queryKey: ['legal-stats'] })
      setSelectedIds(new Set())
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.delete(`/api/v1/legal/${id}`)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['legal'] })
      void queryClient.invalidateQueries({ queryKey: ['legal-stats'] })
      setSelectedId(null)
    },
  })

  const monitorMutation = useMutation({
    mutationFn: () => unwrap<MonitoringResult>(api.post('/api/v1/legal/check')),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['legal'] })
      void queryClient.invalidateQueries({ queryKey: ['legal-stats'] })
    },
  })

  const createMutation = useMutation({
    mutationFn: (data: {
      title: string
      summary: string
      fullContent?: string
      sourceUrl?: string
      category: LegalCategory
      impactLevel: LegalImpact
      affectedAreas?: string[]
      effectiveDate?: string
    }) => unwrap(api.post('/api/v1/legal', data)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['legal'] })
      void queryClient.invalidateQueries({ queryKey: ['legal-stats'] })
      setShowCreate(false)
    },
  })

  function toggleSelect(id: string): void {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Scale className="w-6 h-6 text-primary" />
          Mises à jour juridiques
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void monitorMutation.mutate()}
            disabled={monitorMutation.isPending}
          >
            {monitorMutation.isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Vérifier les sources
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="w-4 h-4" />
            Ajouter manuellement
          </button>
        </div>
      </div>

      {monitorMutation.isSuccess && (
        <div className="alert alert-info">
          <RefreshCw className="w-4 h-4" />
          <span>
            {monitorMutation.data.checked} source(s) vérifiée(s), {monitorMutation.data.newItems}{' '}
            nouveau(x) élément(s)
            {monitorMutation.data.errors.length > 0 &&
              ` — Erreurs : ${monitorMutation.data.errors.join(', ')}`}
          </span>
        </div>
      )}
      {monitorMutation.isError && (
        <div className="alert alert-error">
          <AlertTriangle className="w-4 h-4" />
          <span>{monitorMutation.error.message}</span>
        </div>
      )}

      {stats && (
        <div className="stats shadow w-full">
          <div className="stat">
            <div className="stat-title">Total</div>
            <div className="stat-value text-primary">{stats.total}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Détectés</div>
            {/* biome-ignore lint/complexity/useLiteralKeys: tsconfig noPropertyAccessFromIndexSignature */}
            <div className="stat-value text-warning">{stats.byStatus['detected'] ?? 0}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Approuvés</div>
            {/* biome-ignore lint/complexity/useLiteralKeys: tsconfig noPropertyAccessFromIndexSignature */}
            <div className="stat-value text-success">{stats.byStatus['approved'] ?? 0}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Critiques</div>
            {/* biome-ignore lint/complexity/useLiteralKeys: tsconfig noPropertyAccessFromIndexSignature */}
            <div className="stat-value text-error">{stats.byImpact['critical'] ?? 0}</div>
          </div>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        <select
          className="select select-bordered select-sm"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          className="select select-bordered select-sm"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">Toutes catégories</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          className="select select-bordered select-sm"
          value={filterImpact}
          onChange={(e) => setFilterImpact(e.target.value)}
        >
          <option value="">Tous impacts</option>
          {Object.entries(IMPACT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {selectedIds.size > 0 && (
          <>
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() =>
                void bulkMutation.mutate({ ids: [...selectedIds], status: 'approved' })
              }
            >
              <CheckCircle className="w-4 h-4" />
              Approuver ({selectedIds.size})
            </button>
            <button
              type="button"
              className="btn btn-error btn-sm"
              onClick={() =>
                void bulkMutation.mutate({ ids: [...selectedIds], status: 'dismissed' })
              }
            >
              <XCircle className="w-4 h-4" />
              Rejeter ({selectedIds.size})
            </button>
          </>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg" />
        </div>
      ) : updates.length === 0 ? (
        <div className="text-center py-12 text-base-content/50">
          <Scale className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>Aucune mise à jour juridique</p>
          <p className="text-sm">
            Cliquez sur "Vérifier les sources" ou ajoutez une entrée manuellement
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th className="w-8">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={selectedIds.size === updates.length && updates.length > 0}
                    onChange={() => {
                      if (selectedIds.size === updates.length) setSelectedIds(new Set())
                      else setSelectedIds(new Set(updates.map((u) => u.id)))
                    }}
                  />
                </th>
                <th>Titre</th>
                <th>Source</th>
                <th>Catégorie</th>
                <th>Impact</th>
                <th>Statut</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {updates.map((u) => (
                <tr key={u.id} className="hover">
                  <td>
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      checked={selectedIds.has(u.id)}
                      onChange={() => toggleSelect(u.id)}
                    />
                  </td>
                  <td className="max-w-[200px] truncate font-medium">{u.title}</td>
                  <td>
                    <span className="badge badge-sm badge-outline">
                      {SOURCE_LABELS[u.source] ?? u.source}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-sm">{CATEGORY_LABELS[u.category]}</span>
                  </td>
                  <td>
                    <span className={`badge badge-sm ${IMPACT_BADGE[u.impactLevel]}`}>
                      {IMPACT_LABELS[u.impactLevel]}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-sm ${STATUS_BADGE[u.status]}`}>
                      {STATUS_LABELS[u.status]}
                    </span>
                  </td>
                  <td className="text-sm text-base-content/60">
                    {formatDate(new Date(u.detectedAt))}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setSelectedId(u.id)}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sources.length > 0 && (
        <div className="card bg-base-200">
          <div className="card-body">
            <h3 className="card-title text-sm">Sources surveillées</h3>
            <div className="flex gap-4 flex-wrap">
              {sources.map((s) => (
                <a
                  key={s.source}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link link-hover text-sm flex items-center gap-1"
                >
                  {s.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedId && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-3xl">
            {loadingDetail ? (
              <div className="flex justify-center py-8">
                <span className="loading loading-spinner loading-lg" />
              </div>
            ) : detail ? (
              <>
                <div className="flex items-start justify-between mb-4">
                  <h3 className="font-bold text-lg flex-1 pr-4">{detail.title}</h3>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedId(null)}
                  >
                    ✕
                  </button>
                </div>

                <div className="flex gap-2 flex-wrap mb-3">
                  <span className={`badge ${STATUS_BADGE[detail.status]}`}>
                    {STATUS_LABELS[detail.status]}
                  </span>
                  <span className={`badge ${IMPACT_BADGE[detail.impactLevel]}`}>
                    {IMPACT_LABELS[detail.impactLevel]}
                  </span>
                  <span className="badge">{CATEGORY_LABELS[detail.category]}</span>
                  <span className="badge badge-outline">{SOURCE_LABELS[detail.source]}</span>
                </div>

                {detail.sourceUrl && (
                  <a
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 mb-4 p-3 bg-base-200 rounded-lg hover:bg-base-300 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 text-primary shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs text-base-content/60">Source</span>
                      <span className="block text-sm font-medium truncate">{detail.sourceUrl}</span>
                    </span>
                  </a>
                )}

                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-sm mb-1">Résumé</h4>
                    <p className="text-sm whitespace-pre-wrap">{detail.summary}</p>
                  </div>

                  {detail.fullContent && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-sm">Contenu complet</h4>
                        <span className="text-xs text-base-content/50">
                          {detail.fullContent.length.toLocaleString('fr-FR')} caractères
                        </span>
                      </div>
                      <div className="bg-base-200 rounded-lg p-4 text-sm max-h-[60vh] overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {detail.fullContent}
                      </div>
                    </div>
                  )}

                  {detail.aiAnalysis && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-sm">Analyse IA</h4>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() =>
                            void navigator.clipboard.writeText(detail.aiAnalysis ?? '')
                          }
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="bg-base-200 rounded-lg p-4 text-sm max-h-96 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {detail.aiAnalysis}
                      </div>
                    </div>
                  )}

                  {detail.aiRecommendation && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-sm">Recommandation IA</h4>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() =>
                            void navigator.clipboard.writeText(detail.aiRecommendation ?? '')
                          }
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="bg-base-200 rounded-lg p-4 text-sm max-h-96 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {detail.aiRecommendation}
                      </div>
                    </div>
                  )}

                  {detail.affectedAreas && detail.affectedAreas.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm mb-1">Domaines affectés</h4>
                      <div className="flex gap-1 flex-wrap">
                        {detail.affectedAreas.map((a) => (
                          <span key={a} className="badge badge-sm badge-ghost">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {CATEGORY_TO_DOC_CATEGORY[detail.category] && (
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                      <h4 className="font-semibold text-sm mb-1 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-primary" />
                        Documents liés
                      </h4>
                      <p className="text-xs text-base-content/70 mb-2">
                        {CATEGORY_TO_DOC_LABEL[detail.category]}
                      </p>
                      <Link
                        to={`/documents?category=${CATEGORY_TO_DOC_CATEGORY[detail.category]}`}
                        className="btn btn-outline btn-sm"
                      >
                        Voir les documents concernés
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  <div className="text-xs text-base-content/50 grid grid-cols-2 gap-2">
                    <span>Détecté : {formatDate(new Date(detail.detectedAt))}</span>
                    <span>
                      Échéance :{' '}
                      {detail.effectiveDate ? formatDate(new Date(detail.effectiveDate)) : '—'}
                    </span>
                    {detail.reviewedAt && (
                      <span>Examiné : {formatDate(new Date(detail.reviewedAt))}</span>
                    )}
                  </div>
                </div>

                <div className="modal-action">
                  {detail.status === 'detected' && (
                    <button
                      type="button"
                      className="btn btn-warning btn-sm"
                      onClick={() =>
                        void statusMutation.mutate({ id: detail.id, status: 'reviewed' })
                      }
                    >
                      <Eye className="w-4 h-4" />
                      Marquer examiné
                    </button>
                  )}
                  {(detail.status === 'detected' || detail.status === 'reviewed') && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() =>
                        void statusMutation.mutate({ id: detail.id, status: 'approved' })
                      }
                    >
                      <CheckCircle className="w-4 h-4" />
                      Approuver
                    </button>
                  )}
                  {detail.status !== 'dismissed' && detail.status !== 'applied' && (
                    <button
                      type="button"
                      className="btn btn-error btn-sm"
                      onClick={() =>
                        void statusMutation.mutate({ id: detail.id, status: 'dismissed' })
                      }
                    >
                      <XCircle className="w-4 h-4" />
                      Rejeter
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void deleteMutation.mutate(detail.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedId(null)}
                  >
                    Fermer
                  </button>
                </div>
              </>
            ) : null}
          </div>
          <button type="button" className="modal-backdrop" onClick={() => setSelectedId(null)} />
        </dialog>
      )}

      {showCreate && (
        <CreateModal
          onSubmit={(data) => {
            const areas = data.affectedAreas
              ? data.affectedAreas
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : undefined
            void createMutation.mutate({ ...data, affectedAreas: areas })
          }}
          onClose={() => setShowCreate(false)}
          loading={createMutation.isPending}
          error={createMutation.isError ? createMutation.error.message : null}
        />
      )}
    </div>
  )
}

function CreateModal({
  onSubmit,
  onClose,
  loading,
  error,
}: {
  onSubmit: SubmitHandler<CreateForm>
  onClose: () => void
  loading: boolean
  error: string | null
}): React.ReactElement {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { category: 'other', impactLevel: 'info' },
  })

  return (
    <dialog className="modal modal-open">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Ajouter une mise à jour juridique</h3>

        {error && (
          <div className="alert alert-error mb-4">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="form-control">
            <label className="label" htmlFor="legal-title">
              <span className="label-text">Titre</span>
            </label>
            <input
              id="legal-title"
              className="input input-bordered w-full"
              {...register('title')}
            />
            {errors.title && <p className="text-error text-xs mt-1">{errors.title.message}</p>}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="legal-summary">
              <span className="label-text">Résumé</span>
            </label>
            <textarea
              id="legal-summary"
              className="textarea textarea-bordered w-full"
              rows={3}
              {...register('summary')}
            />
            {errors.summary && <p className="text-error text-xs mt-1">{errors.summary.message}</p>}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="legal-content">
              <span className="label-text">Contenu complet (optionnel)</span>
            </label>
            <textarea
              id="legal-content"
              className="textarea textarea-bordered w-full"
              rows={4}
              {...register('fullContent')}
            />
          </div>

          <div className="form-control">
            <label className="label" htmlFor="legal-url">
              <span className="label-text">URL source (optionnel)</span>
            </label>
            <input
              id="legal-url"
              className="input input-bordered w-full"
              {...register('sourceUrl')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label" htmlFor="legal-category">
                <span className="label-text">Catégorie</span>
              </label>
              <select
                id="legal-category"
                className="select select-bordered w-full"
                {...register('category')}
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="legal-impact">
                <span className="label-text">Impact</span>
              </label>
              <select
                id="legal-impact"
                className="select select-bordered w-full"
                {...register('impactLevel')}
              >
                {Object.entries(IMPACT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="legal-areas">
              <span className="label-text">Domaines affectés (séparés par virgule)</span>
            </label>
            <input
              id="legal-areas"
              className="input input-bordered w-full"
              {...register('affectedAreas')}
            />
          </div>

          <div className="form-control">
            <label className="label" htmlFor="legal-date">
              <span className="label-text">Date d'effet (optionnel)</span>
            </label>
            <input
              id="legal-date"
              type="date"
              className="input input-bordered w-full"
              {...register('effectiveDate')}
            />
          </div>

          <div className="modal-action">
            <button
              type="submit"
              className={`btn btn-primary btn-sm ${loading ? 'btn-disabled' : ''}`}
            >
              {loading ? <span className="loading loading-spinner loading-xs" /> : null}
              Créer
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Annuler
            </button>
          </div>
        </form>
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} />
    </dialog>
  )
}
