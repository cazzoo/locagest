import { type FormEvent, useEffect, useState } from 'react'
import { useAuth } from '../hooks/use-auth.tsx'

interface DemoUser {
  email: string
  name: string
  role: string
  password: string
}

const ROLE_BADGES: Record<string, { label: string; cls: string }> = {
  admin: { label: 'Admin', cls: 'badge-primary' },
  manager: { label: 'Gestionnaire', cls: 'badge-secondary' },
  viewer: { label: 'Observateur', cls: 'badge-accent' },
}

export function LoginPage(): React.ReactElement {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([])

  const isDev = import.meta.env.DEV

  useEffect(() => {
    if (!isDev) return
    fetch('/api/v1/auth/dev-seed', { method: 'POST', credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.data.users) {
          setDemoUsers(data.data.users)
        }
      })
      .catch((err: unknown) => {
        console.error('Failed to load demo users:', err)
      })
    // biome-ignore lint/correctness/useExhaustiveDependencies: isDev is a stable constant
  }, [])

  async function quickLogin(user: DemoUser): Promise<void> {
    setError('')
    setLoading(true)
    try {
      await login(user.email, user.password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-base-200">
      <div className="card w-96 bg-base-100 shadow-xl">
        <div className="card-body">
          <h1 className="text-3xl font-bold text-center text-primary mb-2">LocaGest</h1>
          <p className="text-center text-base-content/60 mb-6">Gestion locative simplifiée</p>

          {error && (
            <div className="alert alert-error mb-4">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-control">
              <label className="label" htmlFor="email">
                <span className="label-text">Email</span>
              </label>
              <input
                id="email"
                type="email"
                placeholder="votre@email.fr"
                className="input input-bordered w-full"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="password">
                <span className="label-text">Mot de passe</span>
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                className="input input-bordered w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                minLength={8}
              />
            </div>

            <button
              type="submit"
              className={`btn btn-primary w-full ${loading ? 'btn-disabled' : ''}`}
            >
              {loading ? <span className="loading loading-spinner loading-sm" /> : null}
              Se connecter
            </button>
          </form>

          {isDev && demoUsers.length > 0 && (
            <>
              <div className="divider text-xs text-base-content/40">Développement</div>
              <div className="space-y-2">
                <p className="text-xs text-base-content/50 text-center">Connexion rapide</p>
                {demoUsers.map((u) => {
                  const badge = ROLE_BADGES[u.role]
                  return (
                    <button
                      key={u.email}
                      type="button"
                      className="btn btn-outline btn-sm w-full flex items-center justify-between"
                      onClick={() => void quickLogin(u)}
                    >
                      <span className="flex items-center gap-2">
                        <span>{u.name}</span>
                        {badge ? (
                          <span className={`badge badge-xs ${badge.cls}`}>{badge.label}</span>
                        ) : null}
                      </span>
                      <span className="text-xs text-base-content/40">{u.email}</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
