import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Check, Download, RefreshCw, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface IrlEntry {
  quarter: string
  value: number
}

interface RevisionPreview {
  leaseId: string
  propertyName: string
  tenantName: string
  currentRent: number
  currentIrlValue: number | null
  newIrlValue: number
  newIrlQuarter: string
  newRent: number
  increaseAmount: number
  increasePercent: number
  revisionDate: string
}

const fmtEuros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('fr-FR')

const quarterLabel = (q: string) => {
  const [year, tq] = q.split('_T')
  return `T${tq} ${year}`
}

export function IrlPage(): React.ReactElement {
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = useState<'history' | 'revisions'>('history')

  const historyQuery = useQuery({
    queryKey: ['irl-history'],
    queryFn: () => unwrap(api.get<IrlEntry[]>('/api/v1/irl/history')),
  })

  const latestQuery = useQuery({
    queryKey: ['irl-latest'],
    queryFn: () => unwrap(api.get<{ quarter: string; value: number }>('/api/v1/irl/latest')),
  })

  const revisionsQuery = useQuery({
    queryKey: ['irl-revisions'],
    queryFn: () => unwrap(api.get<RevisionPreview[]>('/api/v1/irl/revisions/due')),
  })

  const fetchMutation = useMutation({
    mutationFn: () => unwrap(api.post<{ fetched: number; new: number }>('/api/v1/irl/fetch')),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['irl-history'] })
      qc.invalidateQueries({ queryKey: ['irl-latest'] })
    },
  })

  const applyMutation = useMutation({
    mutationFn: (leaseId: string) =>
      unwrap(
        api.post<{ oldRent: number; newRent: number; irlQuarter: string }>(
          `/api/v1/irl/revisions/${leaseId}/apply`,
        ),
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['irl-revisions'] })
    },
  })

  const noticeMutation = useMutation({
    mutationFn: (leaseId: string) =>
      unwrap(api.post<{ fileName: string }>(`/api/v1/irl/notice/${leaseId}`)),
  })

  const history = historyQuery.data ?? []
  const latest = latestQuery.data
  const revisions = revisionsQuery.data ?? []

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-primary" />
            IRL — Indice de Référence des Loyers
          </h1>
          <p className="text-sm text-base-content/60">
            Suivi automatique de l'IRL et révisions de loyer
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={fetchMutation.isPending}
          onClick={() => fetchMutation.mutate()}
        >
          {fetchMutation.isPending ? (
            <span className="loading loading-spinner loading-xs" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          Mettre à jour depuis l'INSEE
        </button>
      </header>

      {fetchMutation.isSuccess && fetchMutation.data && (
        <div className="alert alert-success">
          <Check className="w-5 h-5" />
          <span>
            {fetchMutation.data.fetched} valeur(s) récupérée(s), {fetchMutation.data.new}{' '}
            nouvelle(s)
          </span>
        </div>
      )}

      {fetchMutation.isError && (
        <div className="alert alert-error">
          <AlertTriangle className="w-5 h-5" />
          <span>Erreur lors de la récupération : {fetchMutation.error.message}</span>
        </div>
      )}

      {latest && (
        <div className="stats stats-vertical sm:stats-horizontal shadow w-full">
          <div className="stat">
            <div className="stat-title">Dernier IRL publié</div>
            <div className="stat-value text-primary">{latest.value.toFixed(2)}</div>
            <div className="stat-desc">{quarterLabel(latest.quarter)}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Baux éligibles à révision</div>
            <div className="stat-value text-secondary">{revisions.length}</div>
            <div className="stat-desc">
              {revisions.length > 0
                ? `Augmentation moyenne : +${(revisions.reduce((a, r) => a + r.increasePercent, 0) / revisions.length).toFixed(2)}%`
                : 'Aucune révision en attente'}
            </div>
          </div>
        </div>
      )}

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'history' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Historique IRL
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'revisions' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('revisions')}
        >
          Révisions à appliquer ({revisions.length})
        </button>
      </div>

      {activeTab === 'history' && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-0">
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Trimestre</th>
                    <th>Valeur IRL</th>
                    <th>Variation annuelle</th>
                  </tr>
                </thead>
                <tbody>
                  {historyQuery.isLoading && (
                    <tr>
                      <td colSpan={3}>
                        <span className="loading loading-spinner loading-sm" />
                      </td>
                    </tr>
                  )}
                  {history.map((entry, idx) => {
                    const prev = history[idx + 4]
                    const variation = prev
                      ? (((entry.value - prev.value) / prev.value) * 100).toFixed(2)
                      : null
                    return (
                      <tr key={entry.quarter}>
                        <td className="font-medium">{quarterLabel(entry.quarter)}</td>
                        <td>{entry.value.toFixed(2)}</td>
                        <td>
                          {variation !== null ? (
                            <span
                              className={`badge ${Number(variation) > 0 ? 'badge-warning' : 'badge-success'}`}
                            >
                              {Number(variation) > 0 ? '+' : ''}
                              {variation}%
                            </span>
                          ) : (
                            <span className="text-base-content/40">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {history.length === 0 && !historyQuery.isLoading && (
                    <tr>
                      <td colSpan={3} className="text-center text-base-content/50 py-8">
                        Aucune donnée IRL. Cliquez sur « Mettre à jour depuis l'INSEE » pour
                        récupérer les valeurs.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'revisions' && (
        <div className="space-y-4">
          {revisionsQuery.isLoading && (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner loading-lg" />
            </div>
          )}

          {revisions.length === 0 && !revisionsQuery.isLoading && (
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body text-center py-12 text-base-content/50">
                <Check className="w-12 h-12 mx-auto mb-2 text-success" />
                <p className="text-lg font-medium">Aucune révision en attente</p>
                <p className="text-sm">Tous les baux indexés sur l'IRL sont à jour.</p>
              </div>
            </div>
          )}

          {revisions.map((rev) => (
            <div key={rev.leaseId} className="card bg-base-100 border border-base-300">
              <div className="card-body">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-lg">{rev.propertyName}</h3>
                    <p className="text-sm text-base-content/60">Locataire : {rev.tenantName}</p>
                    <p className="text-sm text-base-content/60">
                      Date de révision : {fmtDate(rev.revisionDate)}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-right">
                    <div>
                      <p className="text-xs text-base-content/50">Loyer actuel</p>
                      <p className="text-lg font-bold">{fmtEuros(rev.currentRent)}/mois</p>
                    </div>
                    <div>
                      <p className="text-xs text-base-content/50">Nouveau loyer</p>
                      <p className="text-lg font-bold text-primary">{fmtEuros(rev.newRent)}/mois</p>
                    </div>
                    <div>
                      <p className="text-xs text-base-content/50">Revenu annuel actuel</p>
                      <p className="text-sm font-semibold">{fmtEuros(rev.currentRent * 12)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-base-content/50">Revenu annuel après</p>
                      <p className="text-sm font-semibold text-primary">
                        {fmtEuros(rev.newRent * 12)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="badge badge-outline">
                    IRL : {rev.newIrlValue.toFixed(2)} ({quarterLabel(rev.newIrlQuarter)})
                  </span>
                  {rev.increaseAmount > 0 ? (
                    <span className="badge badge-warning">
                      +{fmtEuros(rev.increaseAmount)} (+{rev.increasePercent.toFixed(2)}%)
                    </span>
                  ) : (
                    <span className="badge badge-success">Aucune augmentation</span>
                  )}
                </div>

                <div className="card-actions justify-end mt-3 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    disabled={noticeMutation.isPending}
                    onClick={() => noticeMutation.mutate(rev.leaseId)}
                  >
                    <Download className="w-4 h-4" />
                    Avis de révision PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={applyMutation.isPending}
                    onClick={() => applyMutation.mutate(rev.leaseId)}
                  >
                    <Check className="w-4 h-4" />
                    Appliquer la révision
                  </button>
                </div>

                {applyMutation.isSuccess && applyMutation.variables === rev.leaseId && (
                  <div className="alert alert-success mt-2 py-2">
                    <Check className="w-4 h-4" />
                    <span className="text-sm">Révision appliquée avec succès</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
