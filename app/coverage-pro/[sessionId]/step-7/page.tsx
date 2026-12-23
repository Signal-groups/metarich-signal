import { Suspense } from 'react'
import CoverageProWorkspace from '../../components/CoverageProWorkspace'
import type { StepNumber } from '../../../../lib/coverageAnalysis/types'
import LoadingScreen from '@/app/components/LoadingScreen'

export default function Step7Page() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <CoverageProWorkspace initialStep={7 as StepNumber} />
    </Suspense>
  )
}
