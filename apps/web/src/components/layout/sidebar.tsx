import {
  BarChart3,
  Brain,
  Building2,
  Calculator,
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
  TrendingUp,
  UserCircle,
  Users,
} from 'lucide-react'
import { NavLink } from 'react-router'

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
      { to: '/irl', label: 'IRL / Révisions', icon: TrendingUp },
      { to: '/regularisation', label: 'Régularisation', icon: Calculator },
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
    items: [
      { to: '/ai', label: 'Assistant IA', icon: Brain },
      { to: '/tax', label: 'Assistant fiscal', icon: TrendingUp },
    ],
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

export function Sidebar(): React.ReactElement {
  return (
    <aside className="bg-base-200 min-h-screen w-64 overflow-y-auto">
      <div className="p-4 mb-2">
        <h1 className="text-xl font-bold text-primary">LocaGest</h1>
        <p className="text-xs text-base-content/50">Gestion locative</p>
      </div>
      <ul className="menu menu-md w-full gap-0 px-2">
        {NAV_GROUPS.map((group) => (
          <li key={group.title ?? 'home'}>
            {group.title && (
              <p className="menu-title text-xs text-base-content/40 uppercase tracking-wider mt-3 mb-1 px-2">
                {group.title}
              </p>
            )}
            <ul>
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 ${isActive ? 'active bg-primary/10 text-primary font-semibold border-l-2 border-primary' : ''}`
                    }
                    end={item.to === '/'}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </aside>
  )
}
