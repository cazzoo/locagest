import {
  CONDITION_LABELS,
  type Inventory,
  ITEM_TYPE_LABELS,
  type Lease,
  type Property,
  ROOM_TYPE_LABELS,
  type Tenant,
} from '@locagest/shared'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, GitCompare } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type ComparisonItem = {
  itemName: string
  itemType: string
  entryCondition: string | null
  exitCondition: string | null
  requiresRepair: boolean
  repairEstimate: number | null
  deteriorated: boolean
}

type ComparisonRoom = {
  roomName: string
  roomType: string
  entryCondition: string | null
  exitCondition: string | null
  items: ComparisonItem[]
}

type ComparisonResult = {
  entry: Inventory | null
  exit: Inventory | null
  rooms: ComparisonRoom[]
  totalRepairEstimate: number
}

// ─── PAGE ──────────────────────────────────────────────────────

export function InventoryComparePage(): React.ReactElement {
  const [searchParams] = useSearchParams()
  const leaseId = searchParams.get('leaseId') ?? ''

  const comparisonQuery = useQuery({
    queryKey: ['inventories', 'compare', leaseId],
    queryFn: () => unwrap(api.get<ComparisonResult>(`/api/v1/inventories/compare/${leaseId}`)),
    enabled: leaseId.length > 0,
  })

  const leaseQuery = useQuery({
    queryKey: ['leases', leaseId],
    queryFn: () => unwrap(api.get<Lease>(`/api/v1/leases/${leaseId}`)),
    enabled: leaseId.length > 0,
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

  if (!leaseId) {
    return (
      <div className="space-y-4">
        <Link to="/inventories" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-warning">
          <span>
            Aucun bail spécifié. Utilisez <code className="font-mono text-xs">?leaseId=…</code> dans
            l'URL.
          </span>
        </div>
      </div>
    )
  }

  if (comparisonQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (comparisonQuery.isError || !comparisonQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/inventories" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {comparisonQuery.error instanceof Error
              ? comparisonQuery.error.message
              : 'Aucun état des lieux trouvé pour ce bail'}
          </span>
        </div>
      </div>
    )
  }

  const comparison = comparisonQuery.data
  const property = propertyQuery.data
  const tenant = tenantQuery.data

  const deterioratedCount = comparison.rooms.reduce(
    (sum, room) => sum + room.items.filter((item) => item.deteriorated).length,
    0,
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/inventories" className="btn btn-ghost btn-sm btn-square">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <GitCompare className="w-6 h-6" />
            Comparaison entrée/sortie
          </h1>
          <p className="text-sm text-base-content/60">
            {property ? (
              <Link to={`/properties/${property.id}`} className="link link-hover">
                {property.name}
              </Link>
            ) : (
              'Propriété ?'
            )}
            {tenant && ` — ${tenant.firstName} ${tenant.lastName}`}
          </p>
        </div>
      </div>

      <SummaryCard comparison={comparison} deterioratedCount={deterioratedCount} />

      {!comparison.entry && (
        <div className="alert alert-warning">
          <AlertTriangle className="w-5 h-5" />
          <span>Aucun état des lieux d'entrée enregistré pour ce bail.</span>
        </div>
      )}

      {!comparison.exit && (
        <div className="alert alert-warning">
          <AlertTriangle className="w-5 h-5" />
          <span>Aucun état des lieux de sortie enregistré pour ce bail.</span>
        </div>
      )}

      {comparison.rooms.length === 0 ? (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body items-center text-center py-12">
            <p className="text-base-content/60">
              Aucune pièce à comparer. Renseignez les états des lieux d'entrée et de sortie.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {comparison.rooms.map((room) => (
            <RoomComparisonCard key={`${room.roomType}-${room.roomName}`} room={room} />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── SUMMARY CARD ──────────────────────────────────────────────

function SummaryCard({
  comparison,
  deterioratedCount,
}: {
  comparison: ComparisonResult
  deterioratedCount: number
}): React.ReactElement {
  return (
    <div className="stats shadow w-full">
      <div className="stat">
        <div className="stat-title">Total réparations estimées</div>
        <div className="stat-value text-error text-2xl">
          {formatCurrency(comparison.totalRepairEstimate)}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">Éléments détériorés</div>
        <div className="stat-value text-warning text-2xl">{deterioratedCount}</div>
      </div>
      <div className="stat">
        <div className="stat-title">État d'entrée</div>
        <div className="stat-value text-base">
          {comparison.entry ? formatDate(comparison.entry.date) : '—'}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">État de sortie</div>
        <div className="stat-value text-base">
          {comparison.exit ? formatDate(comparison.exit.date) : '—'}
        </div>
      </div>
    </div>
  )
}

// ─── ROOM COMPARISON CARD ──────────────────────────────────────

function RoomComparisonCard({ room }: { room: ComparisonRoom }): React.ReactElement {
  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
          <div>
            <h3 className="font-bold text-lg">{room.roomName}</h3>
            <p className="text-xs text-base-content/60">
              {ROOM_TYPE_LABELS[room.roomType] ?? room.roomType}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-base-content/60">Entrée :</span>
            <CompareConditionBadge condition={room.entryCondition} />
            <span className="text-base-content/60 ml-3">Sortie :</span>
            <CompareConditionBadge condition={room.exitCondition} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Élément</th>
                <th>Type</th>
                <th>État entrée</th>
                <th>État sortie</th>
                <th>Détérioré</th>
                <th>Réparation</th>
                <th>Estimation</th>
              </tr>
            </thead>
            <tbody>
              {room.items.map((item) => (
                <tr
                  key={item.itemName}
                  className={item.deteriorated ? 'bg-error/10 hover' : 'hover'}
                >
                  <td className="font-medium">{item.itemName}</td>
                  <td>
                    <span className="badge badge-outline badge-sm">
                      {ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}
                    </span>
                  </td>
                  <td>
                    <CompareConditionBadge condition={item.entryCondition} />
                  </td>
                  <td>
                    <CompareConditionBadge condition={item.exitCondition} />
                  </td>
                  <td>
                    {item.deteriorated ? (
                      <span className="badge badge-error badge-sm">Détérioré</span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{item.requiresRepair ? <span className="text-warning">✓</span> : '—'}</td>
                  <td className="font-mono">{formatCurrency(item.repairEstimate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ─── BADGE ─────────────────────────────────────────────────────

function CompareConditionBadge({ condition }: { condition: string | null }): React.ReactElement {
  if (!condition) return <span className="text-base-content/40">—</span>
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
            : condition === 'damaged'
              ? 'badge-error'
              : 'badge-ghost'
  return <span className={`badge badge-sm ${cls}`}>{label}</span>
}
