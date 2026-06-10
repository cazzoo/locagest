import { zodResolver } from '@hookform/resolvers/zod'
import {
  LLM_PROVIDERS,
  type LlmProvider,
  PROVIDER_DEFAULT_MODELS,
  PROVIDER_LABELS,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Brain,
  Download,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Settings as SettingsIcon,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { unwrap } from '../../lib/unwrap.ts'

type Tab = 'ai' | 'backup'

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
      </div>

      {activeTab === 'ai' && <AiSettingsTab />}
      {activeTab === 'backup' && <BackupTab />}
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
