'use client'

import { useState } from 'react'

// ── 보장금액 기준 (최소 / 표준 / 여유) ──────────────────────────────────────
const PRESETS = {
  min: {
    cancer: 2000, brain: 1000, heart: 1000, surgery: 100,
    nursing: 15, silson: false,
  },
  standard: {
    cancer: 3500, brain: 2500, heart: 2000, surgery: 200,
    nursing: 20, silson: true,
  },
  comfort: {
    cancer: 5000, brain: 3000, heart: 3000, surgery: 500,
    nursing: 30, silson: true,
  },
}

// ── 40대 기준 보험료율 (원/월 per 만원 담보) ────────────────────────────────
const RATE = {
  cancer:  7.40,
  brain:   5.00,
  heart:   6.00,
  surgery: 0.80,
  nursing: 250,
}
const SILSON_FLAT = { min: 0, standard: 15_000, comfort: 25_000 }

// ── 나이대 배수 ──────────────────────────────────────────────────────────────
type AgeGroup = '30대' | '40대' | '50대' | '60대'
const AGE_MULT: Record<AgeGroup, number> = {
  '30대': 1.0,
  '40대': 1.55,
  '50대': 1.55 * 1.65,
  '60대': 1.55 * 1.65 * 1.75,
}
const COMPANY_GAP: Record<AgeGroup, number> = {
  '30대': 50_000,
  '40대': Math.round(50_000 * 1.55),
  '50대': Math.round(50_000 * 1.55 * 1.65),
  '60대': Math.round(50_000 * 1.55 * 1.65 * 1.75),
}

function calcPremium(tier: 'min' | 'standard' | 'comfort'): number {
  const p = PRESETS[tier]
  return Math.round(
    p.cancer * RATE.cancer +
    p.brain  * RATE.brain  +
    p.heart  * RATE.heart  +
    p.surgery * RATE.surgery +
    p.nursing * RATE.nursing +
    (p.silson ? SILSON_FLAT[tier] : 0)
  )
}

function fmtWon(won: number) {
  if (won >= 10_000) return `${Math.round(won / 10_000).toLocaleString()}만원`
  return `${won.toLocaleString()}원`
}

// ── 주요 담보 비교 ─────────────────────────────────────────────────────────
const COMPARE_ITEMS = [
  { label: '암진단비', minV: PRESETS.min.cancer,   comV: PRESETS.comfort.cancer,   rate: RATE.cancer },
  { label: '뇌혈관',   minV: PRESETS.min.brain,    comV: PRESETS.comfort.brain,    rate: RATE.brain  },
  { label: '심장질환', minV: PRESETS.min.heart,    comV: PRESETS.comfort.heart,    rate: RATE.heart  },
  { label: '수술비',   minV: PRESETS.min.surgery,  comV: PRESETS.comfort.surgery,  rate: RATE.surgery },
]

// ── 메인 컴포넌트 ──────────────────────────────────────────────────────────
export default function PremiumTierCard({ onShowDisclosure }: { onShowDisclosure: () => void }) {
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('40대')

  const mult = AGE_MULT[ageGroup]
  const gap  = COMPANY_GAP[ageGroup]
  const R = (n: number) => Math.round(n / 10_000) * 10_000

  const minP = Math.round(calcPremium('min') * mult)
  const stdP = Math.round(calcPremium('standard') * mult)
  const comP = Math.round(calcPremium('comfort') * mult)
  const diffPct = Math.round((comP / minP - 1) * 100)
  const total20min = minP * 12 * 20
  const total20com = comP * 12 * 20

  return (
    <section className="im-card">
      <div className="im-card-head"><h2>연령대별 보험료 기준</h2></div>
      <div className="im-types four" role="group" aria-label="연령대">
        {(Object.keys(AGE_MULT) as AgeGroup[]).map(ag => (
          <button key={ag} type="button" className={ageGroup === ag ? 'on' : ''} aria-pressed={ageGroup === ag} onClick={() => setAgeGroup(ag)}>{ag}</button>
        ))}
      </div>

      <dl className="im-tiers">
        {([['최소', minP], ['표준', stdP], ['여유', comP]] as const).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{fmtWon(R(value))}</dd>
            <span className="bar"><i style={{ width: `${(value / comP) * 100}%` }} /></span>
          </div>
        ))}
      </dl>
      <p className="im-text">최소와 여유의 차이는 월 <b>{fmtWon(Math.round((comP - minP) / 1_000) * 1_000)}</b>({diffPct}%)입니다. 보장이 같아도 회사에 따라 월 {fmtWon(R(stdP - gap / 2))}에서 {fmtWon(R(stdP + gap / 2))}까지, <b>{fmtWon(gap)}</b> 정도 차이가 납니다.</p>

      <dl className="im-pay">
        {COMPARE_ITEMS.map(({ label, minV, comV, rate }) => (
          <div key={label}>
            <dt>{label}<small>{minV.toLocaleString()}만원 → {comV.toLocaleString()}만원</small></dt>
            <dd>{(comV - minV) * rate * mult < 1000 ? '월 1천원 미만' : `월 +${fmtWon(Math.round((comV - minV) * rate * mult / 1000) * 1000)}`}</dd>
          </div>
        ))}
        <div><dt>20년 총납<small>최소 {fmtWon(R(total20min))} → 여유 {fmtWon(R(total20com))}</small></dt><dd>+{fmtWon(R(total20com - total20min))}</dd></div>
      </dl>
      <button type="button" className="im-btn" onClick={onShowDisclosure}>고지 유형별 보험료 차이</button>
      <p className="im-hint">사무직, 100세 만기, 20년납 기준 예시입니다. 성별과 건강상태에 따라 다릅니다.</p>
    </section>
  )
}
