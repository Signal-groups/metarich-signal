import { Suspense } from 'react'
import CoverageProWorkspace from './components/CoverageProWorkspace'
import LoadingScreen from '@/app/components/LoadingScreen'

export default function CoverageProPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <CoverageProWorkspace initialStep={1} />
    </Suspense>
  )
}

