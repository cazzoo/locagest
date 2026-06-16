import { Keyboard } from 'lucide-react'
import { Outlet } from 'react-router'
import { SHORTCUT_GROUPS, useKeyboardShortcuts } from '../../hooks/use-keyboard-shortcuts.ts'
import { Sidebar } from './sidebar.tsx'
import { Topbar } from './topbar.tsx'

export function Shell(): React.ReactElement {
  const { showHelp, setShowHelp } = useKeyboardShortcuts()

  return (
    <div className="drawer lg:drawer-open">
      <input id="sidebar-drawer" type="checkbox" className="drawer-toggle" />
      <div className="drawer-content flex flex-col">
        <Topbar />
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
      <div className="drawer-side z-40">
        <label htmlFor="sidebar-drawer" aria-label="close sidebar" className="drawer-overlay" />
        <Sidebar />
      </div>

      <KeyboardShortcutsHelp open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  )
}

function KeyboardShortcutsHelp({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}): React.ReactElement | null {
  if (!open) return null

  return (
    <dialog className="modal modal-open" onClose={onClose}>
      <div className="modal-box max-w-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Keyboard className="w-5 h-5" />
            Raccourcis clavier
          </h3>
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="space-y-4">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">
                {group.title}
              </h4>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <div key={item.keys} className="flex items-center justify-between py-1">
                    <span className="text-sm">{item.label}</span>
                    <div className="flex gap-1">
                      {item.keys.split(' ').map((key) => (
                        <kbd key={key} className="kbd kbd-sm">
                          {key}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 text-xs text-base-content/50 text-center">
          Appuyez sur <kbd className="kbd kbd-xs">?</kbd> à tout moment pour afficher cette aide.
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit" onClick={onClose}>
          close
        </button>
      </form>
    </dialog>
  )
}
