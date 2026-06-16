import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

const NAVIGATION_SHORTCUTS: Record<string, { path: string; label: string }> = {
  d: { path: '/', label: 'Tableau de bord' },
  p: { path: '/properties', label: 'Propriétés' },
  l: { path: '/leases', label: 'Baux' },
  t: { path: '/tenants', label: 'Locataires' },
  r: { path: '/rent', label: 'Loyers' },
  o: { path: '/documents', label: 'Documents' },
  i: { path: '/inventories', label: 'États des lieux' },
  a: { path: '/ai', label: 'Assistant IA' },
  e: { path: '/reports', label: 'Rapports' },
  s: { path: '/settings', label: 'Paramètres' },
  u: { path: '/audit', label: "Journal d'activité" },
}

function isTypingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable
}

export function useKeyboardShortcuts(): { showHelp: boolean; setShowHelp: (v: boolean) => void } {
  const navigate = useNavigate()
  const [showHelp, setShowHelp] = useState(false)
  const [gPressed, setGPressed] = useState(false)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent): void {
      if (isTypingInField(e.target)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (gPressed) {
        const shortcut = NAVIGATION_SHORTCUTS[e.key.toLowerCase()]
        if (shortcut) {
          e.preventDefault()
          navigate(shortcut.path)
        }
        setGPressed(false)
        return
      }

      if (e.key.toLowerCase() === 'g') {
        setGPressed(true)
        setTimeout(() => setGPressed(false), 1000)
        return
      }

      if (e.key === '/') {
        e.preventDefault()
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[placeholder="Rechercher..."]',
        )
        searchInput?.focus()
        return
      }

      if (e.key === '?') {
        e.preventDefault()
        setShowHelp(true)
        return
      }

      if (e.key === 'Escape') {
        setShowHelp(false)
        setGPressed(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [navigate, gPressed])

  return { showHelp, setShowHelp }
}

export const SHORTCUT_GROUPS: Array<{
  title: string
  items: Array<{ keys: string; label: string }>
}> = [
  {
    title: 'Navigation',
    items: [
      { keys: 'g d', label: 'Tableau de bord' },
      { keys: 'g p', label: 'Propriétés' },
      { keys: 'g l', label: 'Baux' },
      { keys: 'g t', label: 'Locataires' },
      { keys: 'g r', label: 'Loyers' },
      { keys: 'g o', label: 'Documents' },
      { keys: 'g i', label: 'États des lieux' },
      { keys: 'g a', label: 'Assistant IA' },
      { keys: 'g e', label: 'Rapports' },
      { keys: 'g s', label: 'Paramètres' },
    ],
  },
  {
    title: 'Actions',
    items: [
      { keys: '/', label: 'Rechercher' },
      { keys: '?', label: 'Afficher cette aide' },
      { keys: 'Esc', label: 'Fermer les dialogues' },
    ],
  },
]
