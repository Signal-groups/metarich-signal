import { Suspense } from 'react'
import CoverageProWorkspace from '../../components/CoverageProWorkspace'
import type { StepNumber } from '../../../../lib/coverageAnalysis/types'
import LoadingScreen from '@/app/components/LoadingScreen'

export default function Step6Page() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <CoverageProWorkspace initialStep={6 as StepNumber} />
    </Suspense>
  )
}
