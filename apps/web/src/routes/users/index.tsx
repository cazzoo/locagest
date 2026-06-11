import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Mail, Plus, Trash2, UserCog } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api-client.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface LinkedOwner {
  id: string
  type: string
  name: string
  email: string | null
}

interface UserWithOwners {
  id: string
  email: string
  name: string
  role: string
  createdAt: string
  updatedAt: string
  linkedOwners: LinkedOwner[]
}

interface OwnerOption {
  id: string
  type: string
  name: string
  email: string | null
}

const ROLE_BADGES: Record<string, string> = {
  admin: 'badge-primary',
  manager: 'badge-secondary',
  viewer: 'badge-ghost',
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrateur',
  manager: 'Gestionnaire',
  viewer: 'Observateur',
}

const OWNER_TYPE_LABELS: Record<string, string> = {
  individual: 'Particulier',
  sci: 'SCI',
  indivision: 'Indivision',
  company: 'Société',
}

export function UsersPage(): React.ReactElement {
  const [expandedUser, setExpandedUser] = useState<string | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const queryClient = useQueryClient()

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => unwrap(api.get<UserWithOwners[]>('/api/v1/auth/users')),
  })

  const ownersQuery = useQuery({
    queryKey: ['all-owners'],
    queryFn: () => unwrap(api.get<OwnerOption[]>('/api/v1/owners')),
  })

  const deleteMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await api.delete(`/api/v1/auth/users/${userId}`)
      if (!res.ok) throw new Error(res.error.message)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Gestion des utilisateurs</h1>
          <p className="text-sm text-base-content/60">
            Comptes d'accès et association aux propriétaires
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus className="w-4 h-4" />
          Nouvel utilisateur
        </button>
      </header>

      {usersQuery.isLoading && (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}

      {usersQuery.isError && (
        <div className="alert alert-error">
          <span>Erreur lors du chargement des utilisateurs</span>
        </div>
      )}

      {usersQuery.data && (
        <div className="space-y-3">
          {usersQuery.data.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              expanded={expandedUser === user.id}
              onToggle={() => setExpandedUser(expandedUser === user.id ? null : user.id)}
              owners={ownersQuery.data ?? []}
              onDelete={() => deleteMutation.mutate(user.id)}
            />
          ))}
        </div>
      )}

      {showCreateModal && (
        <CreateUserModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false)
            queryClient.invalidateQueries({ queryKey: ['users'] })
          }}
        />
      )}
    </div>
  )
}

function UserCard({
  user,
  expanded,
  onToggle,
  owners,
  onDelete,
}: {
  user: UserWithOwners
  expanded: boolean
  onToggle: () => void
  owners: OwnerOption[]
  onDelete: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [selectedOwnerIds, setSelectedOwnerIds] = useState<Set<string>>(
    new Set(user.linkedOwners.map((o) => o.id)),
  )

  const linkMutation = useMutation({
    mutationFn: async (ownerIds: string[]) => {
      const res = await api.put(`/api/v1/auth/users/${user.id}/owners`, { ownerIds })
      if (!res.ok) throw new Error(res.error.message)
      return unwrap(api.get<UserWithOwners>(`/api/v1/auth/users/${user.id}`))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const toggleOwner = (ownerId: string) => {
    const next = new Set(selectedOwnerIds)
    if (next.has(ownerId)) next.delete(ownerId)
    else next.add(ownerId)
    setSelectedOwnerIds(next)
  }

  const saveLinks = () => {
    linkMutation.mutate([...selectedOwnerIds])
  }

  const hasChanges =
    [...selectedOwnerIds].sort().join(',') !==
    user.linkedOwners
      .map((o) => o.id)
      .sort()
      .join(',')

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <button
          type="button"
          className="flex items-center justify-between w-full text-left bg-transparent border-0 p-0 cursor-pointer"
          onClick={onToggle}
        >
          <div className="flex items-center gap-3">
            <div className="avatar placeholder">
              <div className="bg-primary text-primary-content w-10 rounded-full">
                <span className="text-sm">{user.name.charAt(0).toUpperCase()}</span>
              </div>
            </div>
            <div>
              <h3 className="font-semibold">{user.name}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <Mail className="w-3 h-3 text-base-content/50" />
                <span className="text-xs text-base-content/60">{user.email}</span>
                <span className={`badge badge-xs ${ROLE_BADGES[user.role]}`}>
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-base-content/60">Propriétaires liés</p>
              <p className="font-bold">{user.linkedOwners.length}</p>
            </div>
            {expanded ? (
              <ChevronUp className="w-5 h-5 text-base-content/40" />
            ) : (
              <ChevronDown className="w-5 h-5 text-base-content/40" />
            )}
          </div>
        </button>

        {expanded && (
          <div className="mt-4 border-t border-base-200 pt-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-base-content/60">Rôle</p>
                <p className="font-semibold">{ROLE_LABELS[user.role]}</p>
              </div>
              <div>
                <p className="text-xs text-base-content/60">Créé le</p>
                <p className="font-semibold">
                  {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                </p>
              </div>
              <div>
                <p className="text-xs text-base-content/60">Propriétaires liés</p>
                <p className="font-semibold">{user.linkedOwners.length}</p>
              </div>
            </div>

            {user.linkedOwners.length > 0 && (
              <div>
                <p className="text-xs text-base-content/60 mb-1">Propriétaires associés</p>
                <div className="flex flex-wrap gap-2">
                  {user.linkedOwners.map((o) => (
                    <span key={o.id} className="badge badge-outline badge-sm">
                      {o.name}
                      <span className="text-base-content/40 ml-1">
                        ({OWNER_TYPE_LABELS[o.type] ?? o.type})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-sm font-medium mb-2 flex items-center gap-2">
                <UserCog className="w-4 h-4" />
                Associer des propriétaires
              </p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {owners.map((owner) => (
                  <label
                    key={owner.id}
                    className="flex items-center gap-2 cursor-pointer p-1 hover:bg-base-200 rounded"
                  >
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm checkbox-primary"
                      checked={selectedOwnerIds.has(owner.id)}
                      onChange={() => toggleOwner(owner.id)}
                    />
                    <span className="text-sm">{owner.name}</span>
                    <span className="text-xs text-base-content/50">
                      ({OWNER_TYPE_LABELS[owner.type] ?? owner.type})
                    </span>
                  </label>
                ))}
              </div>
              {hasChanges && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm mt-2"
                  onClick={saveLinks}
                  disabled={linkMutation.isPending}
                >
                  {linkMutation.isPending ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : null}
                  Enregistrer
                </button>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button type="button" className="btn btn-error btn-outline btn-sm" onClick={onDelete}>
                <Trash2 className="w-4 h-4" />
                Supprimer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function CreateUserModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void
  onSuccess: () => void
}): React.ReactElement {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'admin' | 'manager' | 'viewer'>('manager')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères')
      return
    }

    const res = await api.post('/api/v1/auth/users', { email, name, password, role })
    if (!res.ok) {
      setError(res.error.message)
      return
    }
    onSuccess()
  }

  return (
    <dialog className="modal modal-open">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Nouvel utilisateur</h3>

        {error && (
          <div className="alert alert-error mb-3">
            <span className="text-sm">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <span className="label text-xs">Nom</span>
            <input
              type="text"
              className="input input-bordered input-sm w-full"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <span className="label text-xs">Email</span>
            <input
              type="email"
              className="input input-bordered input-sm w-full"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <span className="label text-xs">Mot de passe</span>
            <input
              type="password"
              className="input input-bordered input-sm w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>
          <div>
            <span className="label text-xs">Rôle</span>
            <select
              className="select select-bordered select-sm w-full"
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'manager' | 'viewer')}
            >
              <option value="admin">Administrateur</option>
              <option value="manager">Gestionnaire</option>
              <option value="viewer">Observateur</option>
            </select>
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Créer
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="button" onClick={onClose}>
          close
        </button>
      </form>
    </dialog>
  )
}
