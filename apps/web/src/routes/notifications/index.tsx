import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCircle, Edit2, Plus, Send, Settings, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type SubmitHandler, type UseFormRegister, useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

const NOTIFICATION_CHANNELS = ['email', 'ntfy', 'gotify', 'webhook'] as const
type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number]

const NOTIFICATION_TYPES = [
  'reminder',
  'legal_update',
  'document_expiry',
  'rent_late',
  'rent_revision',
  'lease_event',
  'task',
  'system',
] as const
type NotificationType = (typeof NOTIFICATION_TYPES)[number]

type NotificationStatus = 'sent' | 'failed' | 'pending'

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  email: 'Email',
  ntfy: 'ntfy',
  gotify: 'Gotify',
  webhook: 'Webhook',
}

const TYPE_LABELS: Record<NotificationType, string> = {
  reminder: 'Rappel',
  legal_update: 'Mise à jour légale',
  document_expiry: 'Expiration document',
  rent_late: 'Loyer en retard',
  rent_revision: 'Révision de loyer',
  lease_event: 'Événement bail',
  task: 'Tâche',
  system: 'Système',
}

const STATUS_LABELS: Record<NotificationStatus, string> = {
  sent: 'Envoyé',
  failed: 'Échec',
  pending: 'En attente',
}

interface NotificationConfig {
  id: string
  channel: NotificationChannel
  enabled: boolean
  config: Record<string, unknown>
}

interface NotificationLog {
  id: string
  channel: string
  type: NotificationType
  title: string
  message: string
  recipient: string
  entityType: string | null
  entityId: string | null
  status: NotificationStatus
  sentAt: string
}

interface CheckResult {
  rentLate: number
  documentExpiry: number
  leaseEvents: number
}

function readCfg(c: Record<string, unknown>, key: string): unknown {
  return c[key]
}

function readStr(c: Record<string, unknown>, key: string, fallback: string): string {
  const v = readCfg(c, key)
  return v == null ? fallback : String(v)
}

function readNum(c: Record<string, unknown>, key: string, fallback: number): number {
  const v = readCfg(c, key)
  if (v == null) return fallback
  const n = Number(v)
  return Number.isNaN(n) ? fallback : n
}

type Tab = 'channels' | 'logs'

export function NotificationPage(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<Tab>('channels')

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-sm text-base-content/60">
          Configurez les canaux de notification et consultez l'historique des envois
        </p>
      </header>

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'channels' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('channels')}
        >
          <Settings className="w-4 h-4" />
          Canaux de notification
        </button>
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'logs' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('logs')}
        >
          <Bell className="w-4 h-4" />
          Historique des notifications
        </button>
      </div>

      {activeTab === 'channels' && <ChannelsTab />}
      {activeTab === 'logs' && <LogsTab />}
    </div>
  )
}

function ChannelsTab(): React.ReactElement {
  const queryClient = useQueryClient()
  const modalRef = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<NotificationConfig | null>(null)
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null)
  const [checkError, setCheckError] = useState<string | null>(null)

  const configsQuery = useQuery({
    queryKey: ['notification-configs'],
    queryFn: () => unwrap(api.get<NotificationConfig[]>('/api/v1/notifications/config')),
  })

  const checkMutation = useMutation({
    mutationFn: () => unwrap(api.post<CheckResult>('/api/v1/notifications/check')),
    onSuccess: (data) => {
      setCheckResult(data)
      setCheckError(null)
      queryClient.invalidateQueries({ queryKey: ['notification-logs'] })
    },
    onError: (err) => {
      setCheckError(err instanceof Error ? err.message : 'Erreur inconnue')
      setCheckResult(null)
    },
  })

  const openCreate = (): void => {
    setEditing(null)
    modalRef.current?.showModal()
  }

  const openEdit = (config: NotificationConfig): void => {
    setEditing(config)
    modalRef.current?.showModal()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Canaux configurés</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => checkMutation.mutate()}
            disabled={checkMutation.isPending}
          >
            {checkMutation.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <CheckCircle className="w-4 h-4" />
            )}
            Vérifier maintenant
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Ajouter un canal
          </button>
        </div>
      </div>

      {checkResult && (
        <div className="alert alert-success">
          <CheckCircle className="w-5 h-5" />
          <span>
            Vérification terminée : {checkResult.rentLate} loyer(s) en retard,{' '}
            {checkResult.documentExpiry} document(s) expirant, {checkResult.leaseEvents} bail/baux à
            surveiller.
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCheckResult(null)}
          >
            Fermer
          </button>
        </div>
      )}

      {checkError && (
        <div className="alert alert-error">
          <span>Erreur lors de la vérification : {checkError}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCheckError(null)}
          >
            Fermer
          </button>
        </div>
      )}

      <ChannelsList query={configsQuery} onEdit={openEdit} />

      <ChannelConfigModal modalRef={modalRef} editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function ChannelsList({
  query,
  onEdit,
}: {
  query: ReturnType<typeof useQuery<NotificationConfig[]>>
  onEdit: (config: NotificationConfig) => void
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
          Erreur lors du chargement des canaux :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const configs = query.data ?? []
  if (configs.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <Bell className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun canal configuré</h2>
          <p className="text-base-content/60">
            Ajoutez un canal pour commencer à recevoir des notifications.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {configs.map((config) => (
        <ChannelCard key={config.id} config={config} onEdit={onEdit} />
      ))}
    </div>
  )
}

function ChannelCard({
  config,
  onEdit,
}: {
  config: NotificationConfig
  onEdit: (config: NotificationConfig) => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const deleteMutation = useMutation({
    mutationFn: () => unwrap(api.delete<null>(`/api/v1/notifications/config/${config.id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
    },
  })

  const testMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post<{ sent: boolean }>('/api/v1/notifications/test', { channel: config.channel }),
      ),
    onSuccess: () => {
      setTestFeedback({ type: 'success', message: 'Notification de test envoyée.' })
      queryClient.invalidateQueries({ queryKey: ['notification-logs'] })
    },
    onError: (err) => {
      setTestFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Échec du test',
      })
    },
  })

  const onDelete = (): void => {
    if (window.confirm(`Supprimer la configuration ${CHANNEL_LABELS[config.channel]} ?`)) {
      deleteMutation.mutate()
    }
  }

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="card-title">{CHANNEL_LABELS[config.channel]}</h3>
            <span
              className={`badge ${config.enabled ? 'badge-success' : 'badge-ghost'} badge-sm mt-1`}
            >
              {config.enabled ? 'Activé' : 'Désactivé'}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square"
              onClick={() => onEdit(config)}
              aria-label="Modifier"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square text-error"
              onClick={onDelete}
              disabled={deleteMutation.isPending}
              aria-label="Supprimer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <ConfigPreview channel={config.channel} config={config.config} />

        {testFeedback && (
          <div
            className={`alert ${
              testFeedback.type === 'success' ? 'alert-success' : 'alert-error'
            } mt-2 py-2`}
          >
            <span className="text-sm">{testFeedback.message}</span>
          </div>
        )}

        <div className="card-actions justify-end mt-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setTestFeedback(null)
              testMutation.mutate()
            }}
            disabled={!config.enabled || testMutation.isPending}
            title={
              !config.enabled
                ? 'Activez le canal avant de tester'
                : 'Envoyer une notification de test'
            }
          >
            {testMutation.isPending && <span className="loading loading-spinner loading-sm" />}
            <Send className="w-4 h-4" />
            Tester
          </button>
        </div>
      </div>
    </div>
  )
}

function ConfigPreview({
  channel,
  config,
}: {
  channel: NotificationChannel
  config: Record<string, unknown>
}): React.ReactElement {
  const MASK = '••••••••'
  const entries: Array<[string, string]> = []

  if (channel === 'ntfy') {
    entries.push(['URL', readStr(config, 'url', '—')])
    entries.push(['Topic', readStr(config, 'topic', '—')])
    if (readCfg(config, 'token')) entries.push(['Token', MASK])
    entries.push(['Priorité', readStr(config, 'priority', 'default')])
  } else if (channel === 'gotify') {
    entries.push(['URL', readStr(config, 'url', '—')])
    if (readCfg(config, 'token')) entries.push(['Token', MASK])
    entries.push(['Priorité', String(readNum(config, 'priority', 5))])
  } else if (channel === 'email') {
    entries.push(['Hôte', readStr(config, 'host', '—')])
    entries.push(['Port', String(readNum(config, 'port', 587))])
    entries.push(['TLS', readCfg(config, 'secure') ? 'Oui' : 'Non'])
    entries.push(['Utilisateur', readStr(config, 'user', '—')])
    if (readCfg(config, 'pass')) entries.push(['Mot de passe', MASK])
    entries.push(['Expéditeur', readStr(config, 'from', '—')])
  } else {
    entries.push(['URL', readStr(config, 'url', '—')])
    if (readCfg(config, 'secret')) entries.push(['Secret', MASK])
  }

  return (
    <dl className="text-sm space-y-1">
      {entries.map(([key, value]) => (
        <div key={key} className="flex justify-between gap-2">
          <dt className="text-base-content/60">{key}</dt>
          <dd className="font-mono truncate max-w-[60%] text-right" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const ntfyConfigSchema = z.object({
  url: z.string().url('URL invalide'),
  topic: z.string().min(1, 'Topic requis'),
  token: z.string().optional(),
  priority: z.enum(['default', 'high', 'low']),
})

const gotifyConfigSchema = z.object({
  url: z.string().url('URL invalide'),
  token: z.string().min(1, 'Token requis'),
  priority: z.number().int().min(1, 'Min 1').max(10, 'Max 10'),
})

const emailConfigSchema = z.object({
  host: z.string().min(1, 'Hôte requis'),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().min(1, 'Utilisateur requis'),
  pass: z.string().min(1, 'Mot de passe requis'),
  from: z.string().email('Email invalide'),
})

const webhookConfigSchema = z.object({
  url: z.string().url('URL invalide'),
  secret: z.string().optional(),
})

const channelConfigFormSchema = z.object({
  channel: z.enum(NOTIFICATION_CHANNELS),
  enabled: z.boolean(),
  ntfyUrl: z.string().default('https://ntfy.sh'),
  ntfyTopic: z.string().default(''),
  ntfyToken: z.string().default(''),
  ntfyPriority: z.enum(['default', 'high', 'low']).default('default'),
  gotifyUrl: z.string().default(''),
  gotifyToken: z.string().default(''),
  gotifyPriority: z.number().default(5),
  emailHost: z.string().default(''),
  emailPort: z.number().default(587),
  emailSecure: z.boolean().default(false),
  emailUser: z.string().default(''),
  emailPass: z.string().default(''),
  emailFrom: z.string().default(''),
  webhookUrl: z.string().default(''),
  webhookSecret: z.string().default(''),
})

type ChannelConfigFormInput = z.input<typeof channelConfigFormSchema>
type ChannelConfigFormOutput = z.output<typeof channelConfigFormSchema>
type FormRegister = UseFormRegister<ChannelConfigFormInput>

function getDefaults(editing: NotificationConfig | null): ChannelConfigFormInput {
  const base: ChannelConfigFormInput = {
    channel: 'ntfy',
    enabled: true,
    ntfyUrl: 'https://ntfy.sh',
    ntfyTopic: '',
    ntfyToken: '',
    ntfyPriority: 'default',
    gotifyUrl: '',
    gotifyToken: '',
    gotifyPriority: 5,
    emailHost: '',
    emailPort: 587,
    emailSecure: false,
    emailUser: '',
    emailPass: '',
    emailFrom: '',
    webhookUrl: '',
    webhookSecret: '',
  }
  if (!editing) return base

  base.channel = editing.channel
  base.enabled = editing.enabled
  const c = editing.config

  if (editing.channel === 'ntfy') {
    base.ntfyUrl = readStr(c, 'url', 'https://ntfy.sh')
    base.ntfyTopic = readStr(c, 'topic', '')
    base.ntfyToken = readStr(c, 'token', '')
    const prio = readCfg(c, 'priority')
    if (prio === 'default' || prio === 'high' || prio === 'low') base.ntfyPriority = prio
  } else if (editing.channel === 'gotify') {
    base.gotifyUrl = readStr(c, 'url', '')
    base.gotifyToken = readStr(c, 'token', '')
    base.gotifyPriority = readNum(c, 'priority', 5)
  } else if (editing.channel === 'email') {
    base.emailHost = readStr(c, 'host', '')
    base.emailPort = readNum(c, 'port', 587)
    base.emailSecure = Boolean(readCfg(c, 'secure'))
    base.emailUser = readStr(c, 'user', '')
    base.emailPass = readStr(c, 'pass', '')
    base.emailFrom = readStr(c, 'from', '')
  } else if (editing.channel === 'webhook') {
    base.webhookUrl = readStr(c, 'url', '')
    base.webhookSecret = readStr(c, 'secret', '')
  }

  return base
}

function buildChannelConfig(
  channel: NotificationChannel,
  values: ChannelConfigFormOutput,
): { ok: true; config: Record<string, unknown> } | { ok: false; error: string } {
  if (channel === 'ntfy') {
    const parsed = ntfyConfigSchema.safeParse({
      url: values.ntfyUrl,
      topic: values.ntfyTopic,
      token: values.ntfyToken || undefined,
      priority: values.ntfyPriority,
    })
    return parsed.success
      ? { ok: true, config: parsed.data }
      : { ok: false, error: parsed.error.issues[0]?.message ?? 'Erreur de validation' }
  }
  if (channel === 'gotify') {
    const parsed = gotifyConfigSchema.safeParse({
      url: values.gotifyUrl,
      token: values.gotifyToken,
      priority: values.gotifyPriority,
    })
    return parsed.success
      ? { ok: true, config: parsed.data }
      : { ok: false, error: parsed.error.issues[0]?.message ?? 'Erreur de validation' }
  }
  if (channel === 'email') {
    const parsed = emailConfigSchema.safeParse({
      host: values.emailHost,
      port: values.emailPort,
      secure: values.emailSecure,
      user: values.emailUser,
      pass: values.emailPass,
      from: values.emailFrom,
    })
    return parsed.success
      ? { ok: true, config: parsed.data }
      : { ok: false, error: parsed.error.issues[0]?.message ?? 'Erreur de validation' }
  }
  const parsed = webhookConfigSchema.safeParse({
    url: values.webhookUrl,
    secret: values.webhookSecret || undefined,
  })
  return parsed.success
    ? { ok: true, config: parsed.data }
    : { ok: false, error: parsed.error.issues[0]?.message ?? 'Erreur de validation' }
}

function ChannelConfigModal({
  modalRef,
  editing,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  editing: NotificationConfig | null
  onClose: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting },
  } = useForm<ChannelConfigFormInput, unknown, ChannelConfigFormOutput>({
    resolver: zodResolver(channelConfigFormSchema),
    defaultValues: getDefaults(editing),
  })

  useEffect(() => {
    reset(getDefaults(editing))
    setSubmitError(null)
  }, [editing, reset])

  const watchedChannel = watch('channel')

  const upsertMutation = useMutation({
    mutationFn: async (values: ChannelConfigFormOutput) => {
      const built = buildChannelConfig(values.channel, values)
      if (!built.ok) throw new Error(built.error)

      if (editing) {
        return unwrap(
          api.patch<NotificationConfig>(`/api/v1/notifications/config/${editing.id}`, {
            enabled: values.enabled,
            config: built.config,
          }),
        )
      }
      return unwrap(
        api.post<NotificationConfig>('/api/v1/notifications/config', {
          channel: values.channel,
          enabled: values.enabled,
          config: built.config,
        }),
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
      handleClose()
    },
    onError: (err) => {
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde')
    },
  })

  const handleClose = (): void => {
    reset(getDefaults(null))
    setSubmitError(null)
    onClose()
    modalRef.current?.close()
  }

  const onSubmit: SubmitHandler<ChannelConfigFormOutput> = (values) => {
    setSubmitError(null)
    upsertMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">
          {editing ? 'Modifier le canal' : 'Ajouter un canal'}
        </h3>

        {submitError && (
          <div className="alert alert-error mb-4">
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="config-channel">
                <span className="label-text">Canal</span>
              </label>
              <select
                id="config-channel"
                className="select select-bordered w-full"
                disabled={editing !== null}
                {...register('channel')}
              >
                {NOTIFICATION_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {CHANNEL_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label cursor-pointer justify-start gap-3 mt-7">
                <input type="checkbox" className="toggle toggle-success" {...register('enabled')} />
                <span className="label-text">Activer ce canal</span>
              </label>
            </div>
          </div>

          {watchedChannel === 'ntfy' && <NtfyFields register={register} />}
          {watchedChannel === 'gotify' && <GotifyFields register={register} />}
          {watchedChannel === 'email' && <EmailFields register={register} />}
          {watchedChannel === 'webhook' && <WebhookFields register={register} />}

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              {editing ? 'Enregistrer' : 'Créer'}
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

function NtfyFields({ register }: { register: FormRegister }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="form-control">
        <label className="label" htmlFor="ntfy-url">
          <span className="label-text">URL du serveur</span>
        </label>
        <input
          id="ntfy-url"
          type="url"
          className="input input-bordered w-full"
          placeholder="https://ntfy.sh"
          {...register('ntfyUrl')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="ntfy-topic">
          <span className="label-text">Topic</span>
        </label>
        <input
          id="ntfy-topic"
          type="text"
          className="input input-bordered w-full"
          placeholder="locagest-notifications"
          {...register('ntfyTopic')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="ntfy-token">
          <span className="label-text">Token (optionnel)</span>
        </label>
        <input
          id="ntfy-token"
          type="password"
          className="input input-bordered w-full"
          {...register('ntfyToken')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="ntfy-priority">
          <span className="label-text">Priorité</span>
        </label>
        <select
          id="ntfy-priority"
          className="select select-bordered w-full"
          {...register('ntfyPriority')}
        >
          <option value="default">Normale</option>
          <option value="high">Haute</option>
          <option value="low">Basse</option>
        </select>
      </div>
    </div>
  )
}

function GotifyFields({ register }: { register: FormRegister }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="form-control">
        <label className="label" htmlFor="gotify-url">
          <span className="label-text">URL du serveur</span>
        </label>
        <input
          id="gotify-url"
          type="url"
          className="input input-bordered w-full"
          placeholder="https://gotify.example.com"
          {...register('gotifyUrl')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="gotify-token">
          <span className="label-text">Token</span>
        </label>
        <input
          id="gotify-token"
          type="password"
          className="input input-bordered w-full"
          {...register('gotifyToken')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="gotify-priority">
          <span className="label-text">Priorité (1-10)</span>
        </label>
        <input
          id="gotify-priority"
          type="number"
          min={1}
          max={10}
          className="input input-bordered w-full"
          {...register('gotifyPriority', { valueAsNumber: true })}
        />
      </div>
    </div>
  )
}

function EmailFields({ register }: { register: FormRegister }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="form-control">
        <label className="label" htmlFor="email-host">
          <span className="label-text">Hôte SMTP</span>
        </label>
        <input
          id="email-host"
          type="text"
          className="input input-bordered w-full"
          placeholder="smtp.example.com"
          {...register('emailHost')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="email-port">
          <span className="label-text">Port</span>
        </label>
        <input
          id="email-port"
          type="number"
          min={1}
          max={65535}
          className="input input-bordered w-full"
          {...register('emailPort', { valueAsNumber: true })}
        />
      </div>

      <div className="form-control md:col-span-2">
        <label className="label cursor-pointer justify-start gap-3">
          <input type="checkbox" className="checkbox" {...register('emailSecure')} />
          <span className="label-text">Connexion sécurisée (TLS/SSL)</span>
        </label>
      </div>

      <div className="form-control">
        <label className="label" htmlFor="email-user">
          <span className="label-text">Utilisateur</span>
        </label>
        <input
          id="email-user"
          type="text"
          className="input input-bordered w-full"
          {...register('emailUser')}
        />
      </div>

      <div className="form-control">
        <label className="label" htmlFor="email-pass">
          <span className="label-text">Mot de passe</span>
        </label>
        <input
          id="email-pass"
          type="password"
          className="input input-bordered w-full"
          {...register('emailPass')}
        />
      </div>

      <div className="form-control md:col-span-2">
        <label className="label" htmlFor="email-from">
          <span className="label-text">Adresse expéditrice</span>
        </label>
        <input
          id="email-from"
          type="email"
          className="input input-bordered w-full"
          placeholder="noreply@example.com"
          {...register('emailFrom')}
        />
      </div>
    </div>
  )
}

function WebhookFields({ register }: { register: FormRegister }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="form-control md:col-span-2">
        <label className="label" htmlFor="webhook-url">
          <span className="label-text">URL du webhook</span>
        </label>
        <input
          id="webhook-url"
          type="url"
          className="input input-bordered w-full"
          placeholder="https://example.com/webhook"
          {...register('webhookUrl')}
        />
      </div>

      <div className="form-control md:col-span-2">
        <label className="label" htmlFor="webhook-secret">
          <span className="label-text">Secret (optionnel)</span>
        </label>
        <input
          id="webhook-secret"
          type="password"
          className="input input-bordered w-full"
          {...register('webhookSecret')}
        />
      </div>
    </div>
  )
}

interface LogFilters {
  channel: '' | NotificationChannel
  type: '' | NotificationType
  status: '' | 'sent' | 'failed'
}

function buildLogQueryString(filters: LogFilters): string {
  const params = new URLSearchParams()
  params.set('limit', '50')
  if (filters.channel) params.set('channel', filters.channel)
  if (filters.type) params.set('type', filters.type)
  if (filters.status) params.set('status', filters.status)
  return `?${params.toString()}`
}

function LogsTab(): React.ReactElement {
  const [filters, setFilters] = useState<LogFilters>({
    channel: '',
    type: '',
    status: '',
  })

  const logsQuery = useQuery({
    queryKey: ['notification-logs', filters],
    queryFn: () =>
      unwrap(
        api.get<NotificationLog[]>(`/api/v1/notifications/logs${buildLogQueryString(filters)}`),
      ),
  })

  const hasFilters = Boolean(filters.channel || filters.type || filters.status)

  return (
    <div className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="form-control">
              <label className="label" htmlFor="log-channel">
                <span className="label-text">Canal</span>
              </label>
              <select
                id="log-channel"
                className="select select-bordered w-full"
                value={filters.channel}
                onChange={(e) =>
                  setFilters({ ...filters, channel: e.target.value as LogFilters['channel'] })
                }
              >
                <option value="">Tous</option>
                {NOTIFICATION_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {CHANNEL_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="log-type">
                <span className="label-text">Type</span>
              </label>
              <select
                id="log-type"
                className="select select-bordered w-full"
                value={filters.type}
                onChange={(e) =>
                  setFilters({ ...filters, type: e.target.value as LogFilters['type'] })
                }
              >
                <option value="">Tous</option>
                {NOTIFICATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="log-status">
                <span className="label-text">Statut</span>
              </label>
              <select
                id="log-status"
                className="select select-bordered w-full"
                value={filters.status}
                onChange={(e) =>
                  setFilters({ ...filters, status: e.target.value as LogFilters['status'] })
                }
              >
                <option value="">Tous</option>
                <option value="sent">Envoyé</option>
                <option value="failed">Échec</option>
              </select>
            </div>

            {hasFilters && (
              <div className="form-control">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setFilters({ channel: '', type: '', status: '' })}
                >
                  Réinitialiser
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <LogsContent query={logsQuery} />
    </div>
  )
}

function LogsContent({
  query,
}: {
  query: ReturnType<typeof useQuery<NotificationLog[]>>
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
          Erreur lors du chargement de l'historique :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const logs = query.data ?? []

  if (logs.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <Bell className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucune notification</h2>
          <p className="text-base-content/60">
            Aucune notification ne correspond aux critères sélectionnés.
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
              <th>Date</th>
              <th>Canal</th>
              <th>Type</th>
              <th>Titre</th>
              <th>Destinataire</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="hover">
                <td className="whitespace-nowrap">{formatDate(log.sentAt)}</td>
                <td>
                  <LogChannelBadge channel={log.channel} />
                </td>
                <td>
                  <LogTypeBadge type={log.type} />
                </td>
                <td className="font-medium">{log.title}</td>
                <td className="font-mono text-xs">{log.recipient}</td>
                <td>
                  <LogStatusBadge status={log.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function isKnownChannel(channel: string): channel is NotificationChannel {
  return (NOTIFICATION_CHANNELS as readonly string[]).includes(channel)
}

function LogChannelBadge({ channel }: { channel: string }): React.ReactElement {
  const label = isKnownChannel(channel) ? CHANNEL_LABELS[channel] : channel
  return <span className="badge badge-outline">{label}</span>
}

function LogTypeBadge({ type }: { type: NotificationType }): React.ReactElement {
  return <span className="badge badge-ghost">{TYPE_LABELS[type] ?? type}</span>
}

function LogStatusBadge({ status }: { status: NotificationStatus }): React.ReactElement {
  const label = STATUS_LABELS[status] ?? status
  const cls =
    status === 'sent' ? 'badge-success' : status === 'failed' ? 'badge-error' : 'badge-warning'
  return <span className={`badge ${cls}`}>{label}</span>
}
