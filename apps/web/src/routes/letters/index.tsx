import { LETTER_TYPE_LABELS, type LetterType } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  FileText,
  Mail,
  PenLine,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type LetterStatus = 'draft' | 'sent' | 'acknowledged' | 'cancelled'

interface LetterRecord {
  id: string
  letterType: LetterType
  subject: string
  content: string
  status: LetterStatus
  tenantId: string | null
  leaseId: string | null
  propertyId: string | null
  ownerId: string | null
  sentAt: string | null
  sentTo: string | null
  acknowledgedAt: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

interface LetterWithDetails {
  letter: LetterRecord
  tenant: { id: string; firstName: string; lastName: string; email: string | null } | null
  lease: { id: string; leaseRef: string | null } | null
  property: { id: string; name: string } | null
  owner: { id: string; name: string } | null
}

const STATUS_LABELS: Record<LetterStatus, string> = {
  draft: 'Brouillon',
  sent: 'Envoyée',
  acknowledged: 'Accusé de réception',
  cancelled: 'Annulée',
}

const STATUS_BADGE: Record<LetterStatus, string> = {
  draft: 'badge-ghost',
  sent: 'badge-info',
  acknowledged: 'badge-success',
  cancelled: 'badge-error',
}

export default function LettersPage(): React.ReactElement {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [showCreate, setShowCreate] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { data: letters, isLoading } = useQuery({
    queryKey: ['letters', statusFilter],
    queryFn: () =>
      unwrap(
        api.get<LetterWithDetails[]>(
          `/api/v1/letters${statusFilter ? `?status=${statusFilter}` : ''}`,
        ),
      ),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.delete(`/api/v1/letters/${id}`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['letters'] }),
  })

  const sendMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post(`/api/v1/letters/${id}/send`)),
    onSuccess: () => {
      setErrorMessage(null)
      queryClient.invalidateQueries({ queryKey: ['letters'] })
    },
    onError: (err: Error) => setErrorMessage(err.message),
  })

  const acknowledgeMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post(`/api/v1/letters/${id}/acknowledge`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['letters'] }),
  })

  const items = letters ?? []

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Correspondance</h1>
          <p className="text-base-content/60 text-sm">
            Gestion des lettres et correspondances locatives
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCreate(true)}
        >
          <Plus className="w-4 h-4" />
          Nouvelle lettre
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {['', 'draft', 'sent', 'acknowledged'].map((s) => (
          <button
            key={s}
            type="button"
            className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setStatusFilter(s)}
          >
            {s === '' ? 'Toutes' : STATUS_LABELS[s as LetterStatus]}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div role="alert" className="alert alert-error alert-sm">
          <X className="w-4 h-4" />
          <span>{errorMessage}</span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setErrorMessage(null)}
          >
            Fermer
          </button>
        </div>
      )}

      {showCreate && (
        <CreateLetterCard
          onCreated={() => {
            setShowCreate(false)
            queryClient.invalidateQueries({ queryKey: ['letters'] })
          }}
          onCancel={() => setShowCreate(false)}
        />
      )}

      {isLoading && <span className="loading loading-spinner loading-lg" />}

      {!isLoading && items.length === 0 && (
        <div className="text-center py-12 text-base-content/50">
          <FileText className="w-12 h-12 mx-auto mb-3" />
          <p className="text-lg font-medium">Aucune correspondance</p>
          <p className="text-sm">Créez votre première lettre</p>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.letter.id} className="card bg-base-200">
            <div className="card-body p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold truncate">{item.letter.subject}</span>
                    <span className={`badge badge-sm ${STATUS_BADGE[item.letter.status]}`}>
                      {STATUS_LABELS[item.letter.status]}
                    </span>
                    <span className="badge badge-sm badge-outline">
                      {LETTER_TYPE_LABELS[item.letter.letterType]}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-sm text-base-content/60">
                    {item.tenant && (
                      <span>
                        {item.tenant.firstName} {item.tenant.lastName}
                      </span>
                    )}
                    {item.property && <span>· {item.property.name}</span>}
                    {item.lease?.leaseRef && <span>· {item.lease.leaseRef}</span>}
                    <span>· {formatDate(item.letter.createdAt)}</span>
                  </div>
                  {item.letter.sentAt && (
                    <p className="text-xs text-base-content/40 mt-1">
                      Envoyée le {formatDate(item.letter.sentAt)} à {item.letter.sentTo}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {item.letter.status === 'draft' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => sendMutation.mutate(item.letter.id)}
                        disabled={sendMutation.isPending}
                      >
                        {sendMutation.isPending ? (
                          <span className="loading loading-spinner loading-xs" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        Envoyer
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => deleteMutation.mutate(item.letter.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {item.letter.status === 'sent' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-success btn-outline"
                      onClick={() => acknowledgeMutation.mutate(item.letter.id)}
                      disabled={acknowledgeMutation.isPending}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Accuser réception
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function CreateLetterCard({
  onCreated,
  onCancel,
}: {
  onCreated: () => void
  onCancel: () => void
}) {
  const [mode, setMode] = useState<'manual' | 'ai'>('ai')
  const [letterType, setLetterType] = useState<LetterType>('relance_loyer')
  const [subject, setSubject] = useState('')
  const [content, setContent] = useState('')
  const [details, setDetails] = useState('')
  const [tenantId, setTenantId] = useState('')
  const [leaseId, setLeaseId] = useState('')

  const { data: tenantsList } = useQuery({
    queryKey: ['tenants-for-letters'],
    queryFn: () =>
      unwrap(
        api.get<Array<{ id: string; firstName: string; lastName: string }>>('/api/v1/tenants'),
      ),
  })

  const { data: leasesList } = useQuery({
    queryKey: ['leases-for-letters'],
    queryFn: () =>
      unwrap(
        api.get<Array<{ id: string; leaseRef: string | null; tenantId: string }>>(
          '/api/v1/leases?status=active',
        ),
      ),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post('/api/v1/letters', {
          letterType,
          subject: subject || LETTER_TYPE_LABELS[letterType],
          content,
          tenantId: tenantId || undefined,
          leaseId: leaseId || undefined,
        }),
      ),
    onSuccess: onCreated,
  })

  const generateMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post<LetterWithDetails>('/api/v1/letters/generate', {
          letterType,
          details,
          tenantId: tenantId || undefined,
          leaseId: leaseId || undefined,
        }),
      ),
    onSuccess: onCreated,
  })

  const isPending = createMutation.isPending || generateMutation.isPending

  return (
    <div className="card bg-base-200 border border-primary/20">
      <div className="card-body p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Nouvelle lettre</h3>
          <button type="button" className="btn btn-sm btn-ghost btn-circle" onClick={onCancel}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className={`btn btn-sm ${mode === 'ai' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode('ai')}
          >
            <Sparkles className="w-4 h-4" />
            Générer avec l'IA
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'manual' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode('manual')}
          >
            <PenLine className="w-4 h-4" />
            Rédiger manuellement
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label text-xs">Type de lettre</label>
            <select
              className="select select-bordered select-sm w-full"
              value={letterType}
              onChange={(e) => setLetterType(e.target.value as LetterType)}
            >
              {Object.entries(LETTER_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label text-xs">Locataire</label>
            <select
              className="select select-bordered select-sm w-full"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
            >
              <option value="">— Aucun —</option>
              {tenantsList?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.firstName} {t.lastName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label text-xs">Bail</label>
            <select
              className="select select-bordered select-sm w-full"
              value={leaseId}
              onChange={(e) => setLeaseId(e.target.value)}
            >
              <option value="">— Aucun —</option>
              {leasesList?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.leaseRef ?? l.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        {mode === 'ai' ? (
          <div>
            <label className="label text-xs">Instructions pour l'IA</label>
            <textarea
              className="textarea textarea-bordered w-full text-sm"
              rows={3}
              placeholder="Décrivez le contexte et les détails de la lettre..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="label text-xs">Objet</label>
              <input
                type="text"
                className="input input-bordered input-sm w-full"
                placeholder="Objet de la lettre"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div>
              <label className="label text-xs">Contenu</label>
              <textarea
                className="textarea textarea-bordered w-full text-sm"
                rows={8}
                placeholder="Rédigez votre lettre..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={isPending || (mode === 'ai' ? !details : !content)}
            onClick={() => (mode === 'ai' ? generateMutation.mutate() : createMutation.mutate())}
          >
            {isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : mode === 'ai' ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            {mode === 'ai' ? 'Générer' : 'Créer'}
          </button>
        </div>
      </div>
    </div>
  )
}
