import { LogOut, Monitor, Moon, Search, Sun } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../hooks/use-auth.tsx'
import { api } from '../../lib/api-client.ts'

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Tableau de bord',
  '/properties': 'Propriétés',
  '/tenants': 'Locataires',
  '/leases': 'Baux',
  '/rent': 'Loyers',
  '/late-payments': 'Impayés & Relances',
  '/letters': 'Correspondance',
  '/irl': 'IRL / Révisions',
  '/charges': 'Charges',
  '/documents': 'Documents',
  '/inventories': 'États des lieux',
  '/legal': 'Réglementation',
  '/ai': 'Assistant IA',
  '/reports': 'Rapports',
  '/owners': 'Propriétaires',
  '/settings': 'Paramètres',
}

type Theme = 'light' | 'dark' | 'system'

interface SearchResult {
  type: string
  id: string
  label: string
  sublabel: string | null
  url: string
}

const TYPE_BADGES: Record<string, string> = {
  owner: 'badge-primary',
  property: 'badge-secondary',
  tenant: 'badge-accent',
  lease: 'badge-info',
  document: 'badge-warning',
}

const TYPE_LABELS: Record<string, string> = {
  owner: 'Propriétaire',
  property: 'Propriété',
  tenant: 'Locataire',
  lease: 'Bail',
  document: 'Document',
}

function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return (localStorage.getItem('locagest-theme') as Theme) ?? 'light'
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.setAttribute('data-theme', prefersDark ? 'dark' : 'light')
  } else {
    root.setAttribute('data-theme', theme)
  }
  localStorage.setItem('locagest-theme', theme)
}

export function Topbar(): React.ReactElement {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [theme, setTheme] = useState<Theme>(getStoredTheme())
  const label = ROUTE_LABELS[location.pathname] ?? 'LocaGest'

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const doSearch = useCallback((q: string) => {
    if (q.trim().length < 2) {
      setSearchResults([])
      return
    }
    api
      .get<SearchResult[]>(`/api/v1/search?q=${encodeURIComponent(q.trim())}`)
      .then((res) => {
        if (res.ok) {
          setSearchResults(res.data)
          setSearchOpen(true)
        }
      })
      .catch((err: unknown) => {
        console.error('Search failed:', err)
      })
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => doSearch(searchQuery), 300)
    return () => clearTimeout(timer)
  }, [searchQuery, doSearch])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent): void {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    function handleEscape(e: KeyboardEvent): void {
      if (e.key === 'Escape') setSearchOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  function cycleTheme(): void {
    const next: Theme = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    setTheme(next)
    applyTheme(next)
  }

  async function handleLogout(): Promise<void> {
    await logout()
    navigate('/')
  }

  const initials =
    user?.name
      ?.split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      ?.slice(0, 2) ?? '??'

  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  return (
    <nav className="navbar bg-base-100 border-b border-base-300 px-6">
      <div className="flex-none lg:hidden">
        <label htmlFor="sidebar-drawer" className="btn btn-square btn-ghost drawer-button">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <title>Menu</title>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </label>
      </div>
      <div className="flex-1">
        <span className="text-lg font-semibold">{label}</span>
      </div>

      <div ref={searchRef} className="relative hidden sm:block mx-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/50" />
          <input
            type="text"
            className="input input-bordered input-sm pl-9 w-64"
            placeholder="Rechercher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchResults.length > 0) setSearchOpen(true)
            }}
          />
        </div>
        {searchOpen && searchQuery.trim().length >= 2 && (
          <div className="absolute top-full mt-1 left-0 right-0 bg-base-100 border border-base-300 rounded-box shadow-lg z-50 max-h-80 overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="p-4 text-center text-sm text-base-content/60">Aucun résultat</div>
            ) : (
              <ul className="menu menu-sm p-2 gap-1">
                {searchResults.map((r) => (
                  <li key={`${r.type}-${r.id}`}>
                    <button
                      type="button"
                      className="flex items-center gap-3"
                      onClick={() => {
                        navigate(r.url)
                        setSearchOpen(false)
                        setSearchQuery('')
                      }}
                    >
                      <span className={`badge badge-sm ${TYPE_BADGES[r.type] ?? 'badge-ghost'}`}>
                        {TYPE_LABELS[r.type] ?? r.type}
                      </span>
                      <span className="flex-1 text-left truncate">{r.label}</span>
                      {r.sublabel && (
                        <span className="text-xs text-base-content/50 truncate max-w-32">
                          {r.sublabel}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="flex-none gap-2 items-center">
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-circle"
          onClick={cycleTheme}
          title="Changer le thème"
        >
          <ThemeIcon className="w-4 h-4" />
        </button>
        <div className="dropdown dropdown-end">
          <button type="button" className="btn btn-ghost btn-circle avatar placeholder">
            <div className="bg-primary text-primary-content w-8 rounded-full">
              <span className="text-xs">{initials}</span>
            </div>
          </button>
          <ul className="dropdown-content menu bg-base-100 rounded-box z-[1] w-52 p-2 shadow">
            <li className="menu-title">
              <span>{user?.name}</span>
            </li>
            <li className="menu-title">
              <span className="text-xs opacity-60">{user?.email}</span>
            </li>
            <li>
              <hr className="my-1" />
            </li>
            <li>
              <button type="button" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
                Déconnexion
              </button>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  )
}
