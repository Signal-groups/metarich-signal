'use client'

import { useCanPropose } from '../ProAccess'
import { PRO_STEPS } from './ProSidebar'
import type { StepNumber, StepStatus } from '../../../lib/coverageAnalysis/types'

export default function StepIndicator({ stepStatus }: { stepStatus: Partial<Record<StepNumber, StepStatus>> }) {
  const canPropose = useCanPropose()
  const steps = PRO_STEPS.filter((step) => canPropose || step.id !== 7)
  return (
    <div className="coverage-pro-progress" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }} aria-label="진행 상태">
      {steps.map(({ id: step }) => (
        <div key={step} className={stepStatus[step] === 'done' ? 'done' : ''} />
      ))}
    </div>
  )
}
