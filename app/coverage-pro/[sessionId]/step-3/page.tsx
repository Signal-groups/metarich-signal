import { Suspense } from 'react'
import CoverageProWorkspace from '../../components/CoverageProWorkspace'
import type { StepNumber } from '../../../../lib/coverageAnalysis/types'
import LoadingScreen from '@/app/components/LoadingScreen'

export default function Step3Page() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <CoverageProWorkspace initialStep={3 as StepNumber} />
    </Suspense>
  )
}
