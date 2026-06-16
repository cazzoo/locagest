import { zodResolver } from '@hookform/resolvers/zod'
import {
  LLM_PROVIDERS,
  type LlmProvider,
  PROVIDER_DEFAULT_MODELS,
  PROVIDER_LABELS,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  Brain,
  Download,
  FileSpreadsheet,
  HardDrive,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Settings as SettingsIcon,
  Trash2,
  Webhook,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { unwrap } from '../../lib/unwrap.ts'

type Tab = 'ai' | 'notifications' | 'backup' | 'export'

interface LlmSettingsResponse {
  provider: LlmProvider
  model: string
  apiKeyMasked: string
  baseUrl: string | null
  temperature: number
  maxTokens: number
}

interface TestConnectionResult {
  ok: boolean
  error?: string
  model?: string
}

interface BackupInfo {
  filename: string
  size: number
  createdAt: string
}

export function SettingsPage(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<Tab>('ai')

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Paramètres</h1>
        <p className="text-sm text-base-content/60">Configurez les options avancées de LocaGest</p>
      </header>

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'ai' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('ai')}
        >
          <Brain className="w-4 h-4" />
          Assistant IA
        </button>
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'backup' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('backup')}
        >
          <HardDrive className="w-4 h-4" />
          Sauvegardes
        </button>
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'notifications' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell className="w-4 h-4" />
          Notifications
        </button>
        <button
          type="button"
          role="tab"
          className={`tab gap-2 ${activeTab === 'export' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('export')}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Import / Export
        </button>
      </div>

      {activeTab === 'ai' && <AiSettingsTab />}
      {activeTab === 'notifications' && <NotificationsTab />}
      {activeTab === 'backup' && <BackupTab />}
      {activeTab === 'export' && <ExportTab />}
    </div>
  )
}

const aiSettingsFormSchema = z.object({
  provider: z.enum(LLM_PROVIDERS),
  model: z.string().min(1, 'Le modèle est requis').max(100, 'Modèle trop long'),
  apiKey: z.string().default(''),
  baseUrl: z.string().default(''),
  temperature: z
    .number({ invalid_type_error: 'Valeur numérique requise' })
    .min(0, 'Minimum 0')
    .max(2, 'Maximum 2'),
  maxTokens: z
    .number({ invalid_type_error: 'Valeur numérique requise' })
    .int('Doit être un entier')
    .min(1, 'Minimum 1')
    .max(32000, 'Maximum 32000'),
})

type AiSettingsFormInput = z.input<typeof aiSettingsFormSchema>
type AiSettingsFormOutput = z.output<typeof aiSettingsFormSchema>

const FORM_DEFAULTS: AiSettingsFormInput = {
  provider: 'openai',
  model: PROVIDER_DEFAULT_MODELS.openai,
  apiKey: '',
  baseUrl: '',
  temperature: 0.7,
  maxTokens: 2048,
}

function buildDefaults(existing: LlmSettingsResponse | null): AiSettingsFormInput {
  if (!existing) return FORM_DEFAULTS
  return {
    provider: existing.provider,
    model: existing.model,
    apiKey: '',
    baseUrl: existing.baseUrl ?? '',
    temperature: existing.temperature,
    maxTokens: existing.maxTokens,
  }
}

function AiSettingsTab(): React.ReactElement {
  const queryClient = useQueryClient()
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null)

  const settingsQuery = useQuery({
    queryKey: ['ai-settings'],
    queryFn: () => unwrap(api.get<LlmSettingsResponse | null>('/api/v1/ai/settings')),
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AiSettingsFormInput, unknown, AiSettingsFormOutput>({
    resolver: zodResolver(aiSettingsFormSchema),
    defaultValues: FORM_DEFAULTS,
  })

  useEffect(() => {
    if (settingsQuery.data !== undefined) {
      reset(buildDefaults(settingsQuery.data))
    }
  }, [settingsQuery.data, reset])

  const watchedProvider = watch('provider')

  const providerRegister = register('provider', {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const next = e.target.value as LlmProvider
      setValue('model', PROVIDER_DEFAULT_MODELS[next])
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values: AiSettingsFormOutput) => {
      const body: {
        provider: LlmProvider
        model: string
        temperature: number
        maxTokens: number
        baseUrl: string
        apiKey?: string
      } = {
        provider: values.provider,
        model: values.model,
        temperature: values.temperature,
        maxTokens: values.maxTokens,
        baseUrl: values.baseUrl.trim(),
      }
      const apiKey = values.apiKey.trim()
      if (apiKey) body.apiKey = apiKey
      return unwrap(api.put<{ saved: true }>('/api/v1/ai/settings', body))
    },
    onSuccess: () => {
      setSaveSuccess(true)
      setSaveError(null)
      setTestResult(null)
      queryClient.invalidateQueries({ queryKey: ['ai-settings'] })
      setValue('apiKey', '')
      setTimeout(() => setSaveSuccess(false), 3000)
    },
    onError: (err) => {
      setSaveError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement")
      setSaveSuccess(false)
    },
  })

  const testMutation = useMutation({
    mutationFn: async (): Promise<TestConnectionResult> => {
      const raw = await api.post<TestConnectionResult>('/api/v1/ai/test')
      if (raw.ok) return raw.data
      const fallback = raw as unknown as { data?: TestConnectionResult }
      if (fallback.data) return fallback.data
      throw new Error(raw.error.message)
    },
    onSuccess: (data) => {
      setTestResult(data)
    },
    onError: (err) => {
      setTestResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Erreur lors du test',
      })
    },
  })

  const onSubmit: SubmitHandler<AiSettingsFormOutput> = (values) => {
    setSaveError(null)
    setSaveSuccess(false)
    saveMutation.mutate(values)
  }

  if (settingsQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (settingsQuery.isError) {
    return (
      <div className="alert alert-error">
        <span>
          Erreur lors du chargement des paramètres :{' '}
          {settingsQuery.error instanceof Error ? settingsQuery.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const hasExistingApiKey = settingsQuery.data !== null

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex items-center gap-2 mb-2">
          <SettingsIcon className="w-5 h-5 text-base-content/60" />
          <h2 className="card-title">Configuration du fournisseur IA</h2>
        </div>
        <p className="text-sm text-base-content/60 mb-4">
          Configurez le modèle de langage utilisé par l'assistant IA. La clé API est stockée de
          manière sécurisée côté serveur.
        </p>

        {saveSuccess && (
          <div className="alert alert-success mb-4">
            <span>Paramètres enregistrés avec succès.</span>
          </div>
        )}

        {saveError && (
          <div className="alert alert-error mb-4">
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="settings-provider">
                <span className="label-text">Fournisseur</span>
              </label>
              <select
                id="settings-provider"
                className="select select-bordered w-full"
                {...providerRegister}
              >
                {LLM_PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {PROVIDER_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="settings-model">
                <span className="label-text">Modèle</span>
              </label>
              <input
                id="settings-model"
                type="text"
                className="input input-bordered w-full"
                placeholder={PROVIDER_DEFAULT_MODELS[watchedProvider]}
                {...register('model')}
              />
              {errors.model && (
                <span className="text-xs text-error mt-1">{errors.model.message}</span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="settings-api-key">
                <span className="label-text">Clé API</span>
                {hasExistingApiKey && (
                  <span className="label-text-alt text-base-content/50">
                    Une clé est déjà configurée
                  </span>
                )}
              </label>
              <input
                id="settings-api-key"
                type="password"
                className="input input-bordered w-full"
                placeholder="•••• laisser vide pour conserver"
                autoComplete="off"
                {...register('apiKey')}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="settings-base-url">
                <span className="label-text">URL personnalisée (laisser vide pour défaut)</span>
              </label>
              <input
                id="settings-base-url"
                type="url"
                className="input input-bordered w-full"
                placeholder="https://api.openai.com/v1"
                {...register('baseUrl')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="settings-temperature">
                <span className="label-text">Température</span>
                <span className="label-text-alt text-base-content/50">0 = précis, 2 = créatif</span>
              </label>
              <input
                id="settings-temperature"
                type="number"
                min={0}
                max={2}
                step={0.1}
                className="input input-bordered w-full"
                {...register('temperature', { valueAsNumber: true })}
              />
              {errors.temperature && (
                <span className="text-xs text-error mt-1">{errors.temperature.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="settings-max-tokens">
                <span className="label-text">Tokens maximum</span>
              </label>
              <input
                id="settings-max-tokens"
                type="number"
                min={1}
                max={32000}
                step={1}
                className="input input-bordered w-full"
                {...register('maxTokens', { valueAsNumber: true })}
              />
              {errors.maxTokens && (
                <span className="text-xs text-error mt-1">{errors.maxTokens.message}</span>
              )}
            </div>
          </div>

          {testResult && (
            <div className={`alert ${testResult.ok ? 'alert-success' : 'alert-error'}`}>
              <span>
                {testResult.ok
                  ? `Connexion réussie : ${testResult.model ?? 'modèle inconnu'}`
                  : `Échec de la connexion : ${testResult.error ?? 'erreur inconnue'}`}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setTestResult(null)}
              >
                Fermer
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2 justify-end">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setTestResult(null)
                testMutation.mutate()
              }}
              disabled={testMutation.isPending}
            >
              {testMutation.isPending ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Tester la connexion
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || saveMutation.isPending}
            >
              {(isSubmitting || saveMutation.isPending) && (
                <span className="loading loading-spinner loading-sm" />
              )}
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

type NotifChannel = 'email' | 'ntfy' | 'gotify' | 'webhook'

interface NotifChannelConfig {
  id: string
  channel: NotifChannel
  enabled: boolean
  config: Record<string, unknown>
}

interface NotifLog {
  id: string
  channel: string
  type: string
  title: string
  message: string
  recipient: string
  status: 'sent' | 'failed' | 'pending'
  sentAt: string
}

const CHANNEL_LABELS: Record<NotifChannel, string> = {
  email: 'Email (SMTP)',
  ntfy: 'ntfy.sh',
  gotify: 'Gotify',
  webhook: 'Webhook',
}

const CHANNEL_ICONS: Record<NotifChannel, React.ReactNode> = {
  email: <Mail className="w-4 h-4" />,
  ntfy: <Bell className="w-4 h-4" />,
  gotify: <MessageSquare className="w-4 h-4" />,
  webhook: <Webhook className="w-4 h-4" />,
}

const CHANNEL_FIELDS: Record<
  NotifChannel,
  { key: string; label: string; type: string; placeholder: string; required: boolean }[]
> = {
  email: [
    {
      key: 'host',
      label: 'Hôte SMTP',
      type: 'text',
      placeholder: 'smtp.example.com',
      required: true,
    },
    { key: 'port', label: 'Port', type: 'number', placeholder: '587', required: false },
    { key: 'secure', label: 'SSL/TLS', type: 'checkbox', placeholder: '', required: false },
    {
      key: 'user',
      label: 'Utilisateur',
      type: 'text',
      placeholder: 'user@example.com',
      required: true,
    },
    {
      key: 'pass',
      label: 'Mot de passe',
      type: 'password',
      placeholder: '••••••••',
      required: true,
    },
    {
      key: 'from',
      label: 'Adresse expéditeur',
      type: 'text',
      placeholder: 'locagest@example.com',
      required: true,
    },
  ],
  ntfy: [
    {
      key: 'url',
      label: 'URL du serveur',
      type: 'text',
      placeholder: 'https://ntfy.sh',
      required: true,
    },
    { key: 'topic', label: 'Topic', type: 'text', placeholder: 'locagest-alerts', required: true },
    {
      key: 'token',
      label: 'Token (optionnel)',
      type: 'password',
      placeholder: '••••••••',
      required: false,
    },
    { key: 'priority', label: 'Priorité', type: 'text', placeholder: 'default', required: false },
  ],
  gotify: [
    {
      key: 'url',
      label: 'URL du serveur',
      type: 'text',
      placeholder: 'https://gotify.example.com',
      required: true,
    },
    {
      key: 'token',
      label: "Token d'application",
      type: 'password',
      placeholder: '••••••••',
      required: true,
    },
    { key: 'priority', label: 'Priorité', type: 'number', placeholder: '5', required: false },
  ],
  webhook: [
    {
      key: 'url',
      label: 'URL du webhook',
      type: 'url',
      placeholder: 'https://hooks.example.com/...',
      required: true,
    },
    {
      key: 'secret',
      label: 'Secret (optionnel)',
      type: 'password',
      placeholder: '••••••••',
      required: false,
    },
  ],
}

function NotificationsTab(): React.ReactElement {
  const queryClient = useQueryClient()
  const [editingChannel, setEditingChannel] = useState<NotifChannel | null>(null)
  const [editingConfigId, setEditingConfigId] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const configsQuery = useQuery({
    queryKey: ['notification-configs'],
    queryFn: () => unwrap(api.get<NotifChannelConfig[]>('/api/v1/notifications/config')),
  })

  const logsQuery = useQuery({
    queryKey: ['notification-logs'],
    queryFn: () => unwrap(api.get<NotifLog[]>('/api/v1/notifications/logs?limit=10')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/notifications/config/${id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
      setSuccess('Canal supprimé')
      setTimeout(() => setSuccess(null), 3000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      unwrap(api.patch<{ ok: true }>(`/api/v1/notifications/config/${id}`, { enabled })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour')
    },
  })

  const testMutation = useMutation({
    mutationFn: (channel: NotifChannel) =>
      unwrap(api.post<{ sent: true }>('/api/v1/notifications/test', { channel })),
    onSuccess: () => {
      setSuccess('Notification de test envoyée')
      setTimeout(() => setSuccess(null), 3000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors du test')
    },
  })

  const checkMutation = useMutation({
    mutationFn: () =>
      unwrap(
        api.post<{ rentLate: number; documentExpiry: number; leaseEvents: number }>(
          '/api/v1/notifications/check',
        ),
      ),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['notification-logs'] })
      setSuccess(
        `Vérifications : ${data.rentLate} retards, ${data.documentExpiry} documents, ${data.leaseEvents} baux`,
      )
      setTimeout(() => setSuccess(null), 5000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la vérification')
    },
  })

  const configs = configsQuery.data ?? []
  const logs = logsQuery.data ?? []

  function startEdit(channel: NotifChannel, existingId?: string): void {
    setEditingChannel(channel)
    setEditingConfigId(existingId ?? null)
  }

  if (editingChannel) {
    return (
      <ChannelEditForm
        channel={editingChannel}
        configId={editingConfigId}
        existingConfigs={configs}
        onBack={() => {
          setEditingChannel(null)
          setEditingConfigId(null)
          queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="alert alert-error">
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setError(null)}>
            Fermer
          </button>
        </div>
      )}
      {success && (
        <div className="alert alert-success">
          <span>{success}</span>
        </div>
      )}

      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold">Canaux de notification</h2>
          <p className="text-sm text-base-content/60">
            Configurez les canaux pour les alertes automatiques
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={checkMutation.isPending}
            onClick={() => checkMutation.mutate()}
            title="Vérifier les alertes en attente"
          >
            {checkMutation.isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Vérifier
          </button>
          <div className="dropdown dropdown-end">
            <div tabIndex={0} role="button" className="btn btn-primary btn-sm">
              <Plus className="w-4 h-4" /> Ajouter
            </div>
            <ul className="dropdown-content menu bg-base-100 rounded-box z-10 w-52 p-2 shadow border border-base-300">
              {(['email', 'ntfy', 'gotify', 'webhook'] as const).map((ch) => (
                <li key={ch}>
                  <button type="button" onClick={() => startEdit(ch)}>
                    {CHANNEL_ICONS[ch]} {CHANNEL_LABELS[ch]}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {configsQuery.isLoading ? (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : configs.length === 0 ? (
        <div className="text-center py-12 text-base-content/60">
          <Bell className="w-12 h-12 mx-auto mb-2 opacity-30" />
          <p>Aucun canal configuré</p>
          <p className="text-sm">Ajoutez un canal pour recevoir les alertes</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {configs.map((cfg) => (
            <div key={cfg.id} className="card bg-base-100 border border-base-300">
              <div className="card-body p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {CHANNEL_ICONS[cfg.channel]}
                    <div>
                      <h3 className="font-semibold">{CHANNEL_LABELS[cfg.channel]}</h3>
                      <p className="text-xs text-base-content/60">
                        {cfg.channel === 'email' && ((cfg.config.host as string) ?? '')}
                        {cfg.channel === 'ntfy' &&
                          `${(cfg.config.url as string) ?? ''}/${(cfg.config.topic as string) ?? ''}`}
                        {cfg.channel === 'gotify' && ((cfg.config.url as string) ?? '')}
                        {cfg.channel === 'webhook' && ((cfg.config.url as string) ?? '')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="toggle toggle-primary toggle-sm"
                      checked={cfg.enabled}
                      onChange={() => toggleMutation.mutate({ id: cfg.id, enabled: !cfg.enabled })}
                      aria-label={`Activer ${CHANNEL_LABELS[cfg.channel]}`}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      title="Tester"
                      disabled={!cfg.enabled || testMutation.isPending}
                      onClick={() => testMutation.mutate(cfg.channel)}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      title="Modifier"
                      onClick={() => startEdit(cfg.channel, cfg.id)}
                    >
                      <SettingsIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs text-error"
                      title="Supprimer"
                      onClick={() => deleteMutation.mutate(cfg.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="divider" />

      <div>
        <h3 className="text-lg font-semibold mb-2">Dernières notifications</h3>
        {logsQuery.isLoading ? (
          <div className="flex justify-center py-4">
            <span className="loading loading-spinner loading-sm text-primary" />
          </div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-base-content/60 text-center py-4">
            Aucune notification envoyée
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Canal</th>
                  <th>Titre</th>
                  <th>Statut</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="badge badge-sm badge-outline">{log.channel}</span>
                    </td>
                    <td className="text-sm">{log.title}</td>
                    <td>
                      <span
                        className={`badge badge-sm ${log.status === 'sent' ? 'badge-success' : 'badge-error'}`}
                      >
                        {log.status === 'sent' ? 'Envoyé' : 'Échoué'}
                      </span>
                    </td>
                    <td className="text-xs text-base-content/60">
                      {new Date(log.sentAt).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function ChannelEditForm({
  channel,
  configId,
  existingConfigs,
  onBack,
}: {
  channel: NotifChannel
  configId: string | null
  existingConfigs: NotifChannelConfig[]
  onBack: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  const existing = configId ? existingConfigs.find((c) => c.id === configId) : null
  const fields = CHANNEL_FIELDS[channel]

  const defaultValues: Record<string, string> = {}
  for (const f of fields) {
    if (f.type === 'checkbox') {
      defaultValues[f.key] = existing ? String(existing.config[f.key] ?? '') : ''
    } else {
      defaultValues[f.key] = existing ? String(existing.config[f.key] ?? '') : ''
    }
  }

  const [formValues, setFormValues] = useState(defaultValues)

  const saveMutation = useMutation({
    mutationFn: async () => {
      const config: Record<string, unknown> = {}
      for (const f of fields) {
        const val = formValues[f.key]
        if (f.type === 'number' && val) {
          config[f.key] = Number(val)
        } else if (f.type === 'checkbox') {
          config[f.key] = val === 'on'
        } else {
          config[f.key] = val
        }
      }

      if (configId) {
        return unwrap(
          api.patch<{ ok: true }>(`/api/v1/notifications/config/${configId}`, { config }),
        )
      }
      return unwrap(
        api.post<NotifChannelConfig>('/api/v1/notifications/config', {
          channel,
          enabled: existing?.enabled ?? false,
          config,
        }),
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-configs'] })
      onBack()
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement")
    },
  })

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex items-center gap-2 mb-4">
          {CHANNEL_ICONS[channel]}
          <h2 className="card-title">
            {configId ? 'Modifier' : 'Configurer'} {CHANNEL_LABELS[channel]}
          </h2>
        </div>

        {error && (
          <div className="alert alert-error mb-4">
            <span>{error}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setError(null)}>
              Fermer
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((f) => (
            <div
              key={f.key}
              className={`form-control ${f.type === 'checkbox' ? 'flex-row items-center gap-3' : ''}`}
            >
              {f.type === 'checkbox' ? (
                <>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm checkbox-primary"
                    defaultChecked={existing ? Boolean(existing.config[f.key]) : false}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [f.key]: e.target.checked ? 'on' : '' }))
                    }
                  />
                  <span className="label-text">{f.label}</span>
                </>
              ) : (
                <>
                  <label className="label">
                    <span className="label-text">
                      {f.label}
                      {f.required && <span className="text-error"> *</span>}
                    </span>
                  </label>
                  <input
                    type={f.type}
                    className="input input-bordered w-full"
                    placeholder={f.placeholder}
                    value={formValues[f.key] ?? ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
                  />
                </>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && <span className="loading loading-spinner loading-sm" />}
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  )
}

function BackupTab(): React.ReactElement {
  const queryClient = useQueryClient()
  const [confirmAction, setConfirmAction] = useState<{
    type: 'restore' | 'delete'
    filename: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const backupsQuery = useQuery({
    queryKey: ['backups'],
    queryFn: () => unwrap(api.get<BackupInfo[]>('/api/v1/backup')),
  })

  const createMutation = useMutation({
    mutationFn: () => unwrap(api.post<{ filename: string; size: number }>('/api/v1/backup')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] })
      setSuccess('Sauvegarde créée avec succès')
      setTimeout(() => setSuccess(null), 3000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    },
  })

  const restoreMutation = useMutation({
    mutationFn: (filename: string) =>
      unwrap(api.post<{ restored: true }>('/api/v1/backup/restore', { filename })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] })
      setConfirmAction(null)
      setSuccess('Restauration effectuée avec succès')
      setTimeout(() => setSuccess(null), 3000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la restauration')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (filename: string) =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/backup/${encodeURIComponent(filename)}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] })
      setConfirmAction(null)
      setSuccess('Sauvegarde supprimée')
      setTimeout(() => setSuccess(null), 3000)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression')
    },
  })

  function formatSize(bytes: number): string {
    const mb = bytes / 1024 / 1024
    return `${mb.toFixed(2)} MB`
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const backups = backupsQuery.data ?? []

  return (
    <div className="space-y-4">
      {error && (
        <div className="alert alert-error">
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setError(null)}>
            Fermer
          </button>
        </div>
      )}
      {success && (
        <div className="alert alert-success">
          <span>{success}</span>
        </div>
      )}

      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold">Sauvegardes</h2>
          <p className="text-sm text-base-content/60">Gérez les sauvegardes de vos données</p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          {createMutation.isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : (
            <HardDrive className="w-4 h-4" />
          )}
          Créer une sauvegarde
        </button>
      </div>

      {backupsQuery.isLoading ? (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : backups.length === 0 ? (
        <div className="text-center py-12 text-base-content/60">
          <HardDrive className="w-12 h-12 mx-auto mb-2 opacity-30" />
          <p>Aucune sauvegarde</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Fichier</th>
                <th>Taille</th>
                <th>Date</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr key={b.filename}>
                  <td className="font-mono text-xs">{b.filename}</td>
                  <td>{formatSize(b.size)}</td>
                  <td>{formatDate(b.createdAt)}</td>
                  <td className="text-right">
                    <div className="flex gap-1 justify-end">
                      <a
                        href={`/api/v1/backup/download/${b.filename}`}
                        className="btn btn-ghost btn-xs"
                        title="Télécharger"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        className="btn btn-warning btn-xs"
                        title="Restaurer"
                        onClick={() => setConfirmAction({ type: 'restore', filename: b.filename })}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-error btn-xs"
                        title="Supprimer"
                        onClick={() => setConfirmAction({ type: 'delete', filename: b.filename })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {confirmAction && (
        <div
          className="modal modal-open"
          role="dialog"
          aria-modal="true"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setConfirmAction(null)
          }}
        >
          <button
            type="button"
            className="fixed inset-0 bg-black/50 cursor-default"
            onClick={() => setConfirmAction(null)}
            aria-label="Fermer"
          />
          <div className="modal-box relative z-10">
            <h3 className="text-lg font-bold">
              {confirmAction.type === 'restore'
                ? 'Confirmer la restauration'
                : 'Confirmer la suppression'}
            </h3>
            <p className="py-4">
              {confirmAction.type === 'restore'
                ? 'Voulez-vous vraiment restaurer cette sauvegarde ? Les données actuelles seront remplacées.'
                : 'Voulez-vous vraiment supprimer cette sauvegarde ? Cette action est irréversible.'}
            </p>
            <p className="text-sm text-base-content/60 font-mono">{confirmAction.filename}</p>
            <div className="modal-action">
              <button type="button" className="btn btn-sm" onClick={() => setConfirmAction(null)}>
                Annuler
              </button>
              <button
                type="button"
                className={`btn btn-sm ${confirmAction.type === 'restore' ? 'btn-warning' : 'btn-error'}`}
                disabled={restoreMutation.isPending || deleteMutation.isPending}
                onClick={() => {
                  if (!confirmAction) return
                  setError(null)
                  if (confirmAction.type === 'restore') {
                    restoreMutation.mutate(confirmAction.filename)
                  } else {
                    deleteMutation.mutate(confirmAction.filename)
                  }
                }}
              >
                {(restoreMutation.isPending || deleteMutation.isPending) && (
                  <span className="loading loading-spinner loading-sm" />
                )}
                {confirmAction.type === 'restore' ? 'Restaurer' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ExportTab(): React.ReactElement {
  const exports = [
    { type: 'properties', label: 'Propriétés', desc: 'Nom, adresse, surface, DPE, propriétaires' },
    { type: 'tenants', label: 'Locataires', desc: 'Nom, contact, revenus, garant' },
    { type: 'leases', label: 'Baux', desc: 'Référence, propriété, locataire, loyer, statut' },
    {
      type: 'rent-payments',
      label: 'Paiements de loyers',
      desc: 'Période, montant, statut, méthode',
    },
    { type: 'charges', label: 'Charges', desc: 'Catégorie, montant, date, déductibilité' },
    { type: 'all', label: 'Toutes les données', desc: 'Export combiné de toutes les entités' },
  ]

  return (
    <div className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Export de données (CSV)
          </h3>
          <p className="text-sm text-base-content/60 mb-4">
            Téléchargez vos données au format CSV pour les importer dans Excel, Google Sheets ou un
            autre outil.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exports.map((exp) => (
              <div
                key={exp.type}
                className="flex items-center justify-between p-4 bg-base-200 rounded-lg"
              >
                <div>
                  <p className="font-medium">{exp.label}</p>
                  <p className="text-xs text-base-content/50">{exp.desc}</p>
                </div>
                <a
                  href={`/api/v1/backup/export/${exp.type}`}
                  className="btn btn-outline btn-sm gap-2"
                >
                  <Download className="w-4 h-4" />
                  CSV
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
