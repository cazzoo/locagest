import {
  BarChart3,
  Brain,
  Building2,
  Calculator,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  History,
  Home,
  Mail,
  Receipt,
  Scale,
  Settings,
  Shield,
  UserCircle,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'

type NavItem = {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

type NavGroup = {
  title: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: '',
    items: [{ to: '/', label: 'Tableau de bord', icon: Home }],
  },
  {
    title: 'Patrimoine',
    items: [
      { to: '/properties', label: 'Propriétés', icon: Building2 },
      { to: '/owners', label: 'Propriétaires', icon: Users },
      { to: '/leases', label: 'Baux', icon: FileText },
    ],
  },
  {
    title: 'Locataires',
    items: [{ to: '/tenants', label: 'Locataires', icon: UserCircle }],
  },
  {
    title: 'Finances',
    items: [
      { to: '/rent', label: 'Loyers', icon: Receipt },
      { to: '/charges', label: 'Charges', icon: FileSpreadsheet },
      { to: '/finance-ops', label: 'Opérations financières', icon: Calculator },
    ],
  },
  {
    title: 'Documents',
    items: [
      { to: '/documents', label: 'Documents', icon: ClipboardList },
      { to: '/inventories', label: 'États des lieux', icon: ClipboardList },
      { to: '/letters', label: 'Correspondance', icon: Mail },
    ],
  },
  {
    title: 'Intelligence',
    items: [{ to: '/ai', label: 'Assistant IA', icon: Brain }],
  },
  {
    title: 'Analyses',
    items: [
      { to: '/reports', label: 'Rapports', icon: BarChart3 },
      { to: '/legal', label: 'Réglementation', icon: Scale },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/users', label: 'Utilisateurs', icon: Shield },
      { to: '/audit', label: "Journal d'activité", icon: History },
      { to: '/settings', label: 'Paramètres', icon: Settings },
    ],
  },
]

function isPathInGroup(pathname: string, group: NavGroup): boolean {
  return group.items.some((item) =>
    item.to === '/' ? pathname === '/' : pathname.startsWith(item.to),
  )
}

export function Sidebar(): React.ReactElement {
  const location = useLocation()
  const activeGroupIndex = NAV_GROUPS.findIndex((g) => isPathInGroup(location.pathname, g))
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())

  const toggleGroup = (idx: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const isGroupExpanded = (idx: number, group: NavGroup) =>
    idx === 0 || !group.title || idx === activeGroupIndex || !collapsed.has(idx)

  return (
    <aside className="bg-base-200 min-h-screen w-64 overflow-y-auto">
      <div className="p-4 mb-2">
        <h1 className="text-xl font-bold text-primary">LocaGest</h1>
        <p className="text-xs text-base-content/50">Gestion locative</p>
      </div>
      <ul className="menu menu-md w-full gap-0 px-2">
        {NAV_GROUPS.map((group, idx) => {
          const isHome = !group.title
          const expanded = isGroupExpanded(idx, group)
          const isActiveGroup = idx === activeGroupIndex

          return (
            <li key={group.title || 'home'}>
              {group.title && (
                <button
                  type="button"
                  className="menu-title text-xs text-base-content/40 uppercase tracking-wider mt-3 mb-1 px-2 flex items-center justify-between cursor-pointer hover:text-base-content/70 bg-transparent border-0 w-full text-left"
                  onClick={() => toggleGroup(idx)}
                  aria-expanded={expanded}
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${expanded ? 'rotate-0' : '-rotate-90'}`}
                  />
                </button>
              )}
              <div className={`${expanded ? 'block' : 'hidden'}`}>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          `flex items-center gap-3 ${
                            isActive
                              ? 'active bg-primary/10 text-primary font-semibold border-l-2 border-primary'
                              : ''
                          }`
                        }
                      >
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
              {isActiveGroup && !isHome && (
                <div className="lg:hidden border-b border-base-content/10 my-1" />
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
