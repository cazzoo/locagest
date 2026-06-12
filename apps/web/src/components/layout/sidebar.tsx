import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Brain,
  Building2,
  Calculator,
  ClipboardList,
  FileSpreadsheet,
  FileText,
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

const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: Home },
  { to: '/properties', label: 'Propriétés', icon: Building2 },
  { to: '/tenants', label: 'Locataires', icon: UserCircle },
  { to: '/leases', label: 'Baux', icon: FileText },
  { to: '/rent', label: 'Loyers', icon: Receipt },
  { to: '/late-payments', label: 'Impayés', icon: AlertTriangle },
  { to: '/letters', label: 'Correspondance', icon: Mail },
  { to: '/irl', label: 'IRL / Révisions', icon: TrendingUp },
  { to: '/charges', label: 'Charges', icon: FileSpreadsheet },
  { to: '/regularisation', label: 'Régularisation', icon: Calculator },
  { to: '/documents', label: 'Documents', icon: ClipboardList },
  { to: '/inventories', label: 'États des lieux', icon: ClipboardList },
  { to: '/legal', label: 'Réglementation', icon: Scale },
  { to: '/ai', label: 'Assistant IA', icon: Brain },
  { to: '/reports', label: 'Rapports', icon: BarChart3 },
  { to: '/tax', label: 'Assistant fiscal', icon: TrendingUp },
  { to: '/bilan', label: 'Bilan comptable', icon: BookOpen },
  { to: '/users', label: 'Utilisateurs', icon: Shield },
  { to: '/owners', label: 'Propriétaires', icon: Users },
  { to: '/settings', label: 'Paramètres', icon: Settings },
] as const

export function Sidebar(): React.ReactElement {
  return (
    <aside className="bg-base-200 min-h-screen w-64">
      <div className="p-4 mb-2">
        <h1 className="text-xl font-bold text-primary">LocaGest</h1>
        <p className="text-xs text-base-content/50">Gestion locative</p>
      </div>
      <ul className="menu menu-md w-full gap-1 px-2">
        {NAV_ITEMS.map((item) => (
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
    </aside>
  )
}
