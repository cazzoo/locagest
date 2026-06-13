import { useQuery } from '@tanstack/react-query'
import { Activity, Filter } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface AuditEntry {
  id: string
  action: string
  entityType: string
  entityId: string
  actorId: string | null
  actorName: string | null
  details: string | null
  createdAt: string
}

const ENTITY_LABELS: Record<string, string> = {
  property: 'Propriété',
  tenant: 'Locataire',
  owner: 'Propriétaire',
  lease: 'Bail',
  document: 'Document',
  letter: 'Lettre',
  rent_payment: 'Loyer',
}

const ACTION_LABELS: Record<string, string> = {
  create: 'Création',
  update: 'Modification',
  delete: 'Suppression',
  activate: 'Activation',
  terminate: 'Résiliation',
  renew: 'Renouvellement',
  collect_deposit: 'Encaissement dépôt',
  return_deposit: 'Restitution dépôt',
  upload: 'Import',
  request: 'Demande',
  generate: 'Génération',
  send: 'Envoi',
  acknowledge: 'Accusé de réception',
}

const ACTION_BADGE: Record<string, string> = {
  create: 'badge-success',
  update: 'badge-info',
  delete: 'badge-error',
  activate: 'badge-success',
  terminate: 'badge-warning',
  renew: 'badge-accent',
  collect_deposit: 'badge-info',
  return_deposit: 'badge-info',
  upload: 'badge-success',
  request: 'badge-ghost',
  generate: 'badge-accent',
  send: 'badge-info',
  acknowledge: 'badge-success',
}

export function AuditPage(): React.ReactElement {
  const [filterAction, setFilterAction] = useState<string>('')
  const [filterEntityType, setFilterEntityType] = useState<string>('')

  const queryParams = new URLSearchParams()
  if (filterAction) queryParams.set('action', filterAction)
  if (filterEntityType) queryParams.set('entity_type', filterEntityType)
  queryParams.set('limit', '200')
  const queryStr = queryParams.toString()

  const { data: entries = [], isLoading } = useQuery<AuditEntry[]>({
    queryKey: ['audit', filterAction, filterEntityType],
    queryFn: () => unwrap(api.get<AuditEntry[]>(`/api/v1/audit${queryStr ? `?${queryStr}` : ''}`)),
  })

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <Activity className="w-6 h-6 text-primary" />
        <h1 className="text-2xl font-bold">Journal d'activité</h1>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <Filter className="w-4 h-4 text-base-content/50" />
        <select
          className="select select-bordered select-sm"
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
        >
          <option value="">Toutes les actions</option>
          {Object.entries(ACTION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          className="select select-bordered select-sm"
          value={filterEntityType}
          onChange={(e) => setFilterEntityType(e.target.value)}
        >
          <option value="">Tous les types</option>
          {Object.entries(ENTITY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {(filterAction || filterEntityType) && (
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => {
              setFilterAction('')
              setFilterEntityType('')
            }}
          >
            Réinitialiser
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg" />
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12 text-base-content/50">Aucune activité enregistrée</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Type</th>
                <th>Acteur</th>
                <th>Détails</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="text-sm whitespace-nowrap">{formatDate(entry.createdAt)}</td>
                  <td>
                    <span
                      className={`badge badge-sm ${ACTION_BADGE[entry.action] ?? 'badge-ghost'}`}
                    >
                      {ACTION_LABELS[entry.action] ?? entry.action}
                    </span>
                  </td>
                  <td className="text-sm">{ENTITY_LABELS[entry.entityType] ?? entry.entityType}</td>
                  <td className="text-sm">{entry.actorName ?? '—'}</td>
                  <td className="text-sm max-w-md truncate">{entry.details ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
