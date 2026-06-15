import { Calculator, TrendingUp } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { IrlPage } from '../irl/index.tsx'
import { RegularisationPage } from '../regularisation/index.tsx'

type OpsTab = 'irl' | 'regularisation'

export function FinanceOpsPage(): React.ReactElement {
  const [params, setParams] = useSearchParams()
  const tab: OpsTab = params.get('tab') === 'regularisation' ? 'regularisation' : 'irl'

  const setTab = (newTab: OpsTab) => {
    const next = new URLSearchParams(params)
    next.set('tab', newTab)
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-4">
      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${tab === 'irl' ? 'tab-active' : ''}`}
          onClick={() => setTab('irl')}
        >
          <TrendingUp className="w-4 h-4 inline mr-1" />
          IRL / Révisions
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${tab === 'regularisation' ? 'tab-active' : ''}`}
          onClick={() => setTab('regularisation')}
        >
          <Calculator className="w-4 h-4 inline mr-1" />
          Régularisation
        </button>
      </div>

      {tab === 'irl' && <IrlPage />}
      {tab === 'regularisation' && <RegularisationPage />}
    </div>
  )
}
