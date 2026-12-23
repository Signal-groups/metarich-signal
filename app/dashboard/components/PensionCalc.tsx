"use client"

import { useState } from "react"
import Modal from "@/app/components/Modal"
import { calcPension, formatWon, lifeAnnuityRate, pensionSavingTax, type PayType, type PensionInput } from "@/lib/finance/calc"
import { Answer, Bars, CalcLayout, Card, Money, Num, Pick, Rows } from "./calcParts"

type Product = "variable" | "declared" | "dollar"
const PAY_TYPES: [PayType, string, string][] = [
  ["5y", "5년 확정", "짧게 많이"], ["10y", "10년 확정", "안정 균형형"], ["15y", "15년 확정", "중기 보장"], ["20y", "20년 확정", "장기 보장"],
  ["lifetime", "종신", "평생 수령"], ["inherit", "상속연금", "원금 유지, 이자 수령"],
]
const SCENARIOS: [string, number][] = [["비관형", -1], ["기준형", 2.5], ["낙관형", 3.75]]
const RATE_NAME: Record<Product, string> = { variable: "예상 투자수익률", declared: "공시이율", dollar: "달러 공시이율" }

export default function PensionCalc() {
  const [child, setChild] = useState(false)
  const [product, setProduct] = useState<Product>("variable")
  const [gender, setGender] = useState<"male" | "female">("male")
  const [age, setAge] = useState(40)
  const [childAge, setChildAge] = useState(10)
  const [monthlyWon, setMonthlyWon] = useState(500_000)
  const [monthlyUsd, setMonthlyUsd] = useState(310)
  const [exchange, setExchange] = useState(1380)
  const [payYears, setPayYears] = useState(20)
  const [startAge, setStartAge] = useState(65)
  const [rates, setRates] = useState<Record<Product, number>>({ variable: 4, declared: 2.42, dollar: 4.66 })
  const [payoutRate, setPayoutRate] = useState(2.42)
  const [fee, setFee] = useState(8)
  const [guarantee, setGuarantee] = useState(100)
  const [manualLifeRate, setManualLifeRate] = useState<number | null>(null)
  const [until, setUntil] = useState({ male: 85, female: 90 })
  const [payType, setPayType] = useState<PayType>("lifetime")
  const [salary, setSalary] = useState(50_000_000)
  const [showGuide, setShowGuide] = useState(false)

  // 달러 상품은 달러로 계산하고, 화면에 원화를 함께 적는다
  const dollar = product === "dollar"
  const monthly = dollar ? monthlyUsd : monthlyWon
  const money = (v: number) => dollar ? `$${Math.round(v).toLocaleString("en-US")}` : formatWon(v)
  const inWon = (v: number) => dollar ? `약 ${formatWon(v * exchange)}` : undefined
  const subjectAge = child ? childAge : age
  const realStart = Math.max(subjectAge + payYears, startAge)
  const autoLifeRate = lifeAnnuityRate(gender, realStart)
  const input: PensionInput = {
    age: subjectAge, monthly, payYears, wantedStartAge: startAge, growth: rates[product], fee, payoutRate,
    lifeRate: manualLifeRate ?? autoLifeRate, guarantee: product === "variable" ? guarantee : 0, untilAge: until[gender], payType,
  }
  const r = calcPension(input)
  const step = dollar ? 100 : 200_000
  const presets = ([["안정형", Math.max(monthly - step, step / 2)], ["기본형", monthly], ["집중형", monthly + step]] as const)
    .map(([label, m]) => ({ label, monthly: m, pension: calcPension({ ...input, monthly: m }).monthlyPension }))
  const tax = pensionSavingTax({
    yearlyPaid: monthly * 12 * (dollar ? exchange : 1), salary, startAge: r.startAge, lifetime: payType === "lifetime",
    yearlyPension: r.monthlyPension * 12 * (dollar ? exchange : 1),
  })

  return (
    <>
      <CalcLayout
        summary={`${RATE_NAME[product]} ${rates[product]}% · 사업비 ${fee}% · 지급이율 ${payoutRate}%`}
        input={<>
          <Pick label="누구의 연금인가요" value={child ? "child" : "self"} options={[["self", "본인"], ["child", "자녀"]]} onChange={(v) => setChild(v === "child")} />
          <Pick label="상품" value={product} options={[["variable", "변액"], ["declared", "공시이율"], ["dollar", "달러"]]} onChange={setProduct} />
          <Pick label="성별" value={gender} options={[["male", "남성"], ["female", "여성"]]} onChange={setGender} />
          <div className="im-amounts">
            {child
              ? <Num label="자녀 현재 나이" value={childAge} onChange={setChildAge} unit="세" max={50} />
              : <Num label="현재 나이" value={age} onChange={setAge} unit="세" min={10} max={75} />}
            {dollar
              ? <Num label="월 납입액" value={monthlyUsd} onChange={setMonthlyUsd} unit="달러" min={1} max={1_000_000} />
              : <Money label="월 납입액" value={monthlyWon} onChange={setMonthlyWon} max={100_000} />}
            <Num label="납입기간" value={payYears} onChange={setPayYears} unit="년" min={1} max={40} />
            <Num label="연금 개시 나이" value={startAge} onChange={setStartAge} unit="세" min={45} max={90} />
          </div>
          {realStart > startAge && <p className="im-warn">납입이 {realStart}세에 끝나서 연금도 {realStart}세부터 받는 것으로 계산합니다.</p>}
        </>}
        assume={<>
          <div className="im-amounts">
            <Num label={RATE_NAME[product]} value={rates[product]} onChange={(v) => setRates({ ...rates, [product]: v })} unit="%" min={-10} max={15} step={0.01} />
            <Num label="사업비" value={fee} onChange={setFee} unit="%" max={50} step={0.1} />
            <Num label="확정형 지급이율" value={payoutRate} onChange={setPayoutRate} unit="%" max={10} step={0.01} />
            <Num label={`종신형 지급률${manualLifeRate === null ? " (자동)" : ""}`} value={Number((manualLifeRate ?? autoLifeRate).toFixed(2))} onChange={setManualLifeRate} unit="%" max={30} step={0.01} />
            <Num label="종신 수령 기준 나이" value={until[gender]} onChange={(v) => setUntil({ ...until, [gender]: v })} unit="세" min={60} max={120} />
            {product === "variable" && <Num label="최저 보증 비율" value={guarantee} onChange={setGuarantee} unit="%" max={300} />}
            {dollar && <Num label="환율" value={exchange} onChange={setExchange} unit="원" min={1} max={10_000} />}
          </div>
          {manualLifeRate !== null && <button type="button" className="im-btn" onClick={() => setManualLifeRate(null)}>지급률 자동으로 되돌리기</button>}
          <p className="im-hint">종신형 지급률은 KDB·IBK 사례를 참고한 값이며 {r.startAge}세 {gender === "male" ? "남성" : "여성"} 기준입니다. 공시이율 2.42%는 2026년 7월, 달러 4.66%는 2026년 4월 값입니다. 상담 전에 최신 값으로 바꿔 주세요.</p>
          {product === "variable" && <p className="im-hint">최저 보증은 연금 개시까지 유지했을 때 납입액의 몇 %를 보증하는지입니다. 보증이 없는 상품이면 0으로 넣으세요.</p>}
        </>}
      >
        <Answer label={`${r.startAge}세부터 매달 받는 연금 (${PAY_TYPES.find(([id]) => id === payType)![1]})`} value={money(r.monthlyPension)}>
          {dollar && `${inWon(r.monthlyPension)}, 환율 ${exchange.toLocaleString()}원 기준. `}
          {r.guaranteed ? "운용 결과가 납입액보다 적어 최저 보증 금액으로 계산했습니다." : "세금을 빼기 전 예상 금액이며 확정된 금액이 아닙니다."}
        </Answer>

        <Card title="수령 방식 비교">
          <div className="im-choices" role="group" aria-label="수령 방식">
            {PAY_TYPES.map(([id, label, sub]) => (
              <button key={id} type="button" className={payType === id ? "on" : ""} aria-pressed={payType === id} onClick={() => setPayType(id)}>
                <span>{label}</span><b>{money(r.pay(id))}</b><small>{sub}</small>
              </button>
            ))}
          </div>
        </Card>

        <Card title="납입부터 수령까지">
          <ReserveChart key={`${subjectAge}-${r.endAge}`} from={subjectAge} paidUp={r.paidUpAge} start={r.startAge} end={r.endAge} valueAt={r.reserveAt} format={money} />
          <Rows rows={[
            ["총 납입", money(r.totalPaid), `${subjectAge}세 ~ ${r.paidUpAge}세, 월 ${money(monthly)} × ${payYears * 12}개월`],
            r.deferYears > 0 && ["거치 기간", `${r.deferYears}년`, `${r.paidUpAge}세 ~ ${r.startAge}세, 넣지 않고 굴리는 기간`],
            ["연금 개시 때 적립금", money(r.reserve), inWon(r.reserve) ?? `${r.startAge}세 시점`],
            ["1년 연금액", money(r.monthlyPension * 12), inWon(r.monthlyPension * 12)],
            ["총 수령 예상", money(r.totalReceived), `${r.startAge}세 ~ ${r.endAge}세, 납입액의 ${r.totalPaid ? (r.totalReceived / r.totalPaid).toFixed(1) : 0}배`],
            payType === "inherit" && ["남는 원금", money(r.reserve), "연금과 별도로 상속되는 적립금"],
          ]} />
        </Card>

        <Card title="납입액을 바꾸면">
          <Bars rows={presets.map((p) => [`${p.label} (월 ${money(p.monthly)})`, p.pension, p.label === "기본형"])} format={(v) => `월 ${money(v)}`} />
        </Card>

        {product === "variable" && (
          <Card title="변액연금 3가지 시나리오">
            <Bars
              rows={SCENARIOS.map(([label, growth]) => {
                const s = calcPension({ ...input, growth })
                return [`${label} (연 ${growth}%)${s.guaranteed ? " 최저 보증 적용" : ""}`, s.monthlyPension]
              })}
              format={(v) => `월 ${money(v)}`}
            />
            <p className="im-hint">수익률은 비교용 가정입니다. 변액연금은 운용 결과에 따라 원금 손실이 날 수 있습니다.</p>
          </Card>
        )}

        {dollar && (
          <Card title="메트라이프 달러연금 참고">
            <Rows rows={[
              ["최저이율 0.7%", "$1,084/년", "적립 $25,294"], ["평균이율 2.5%", "$2,515/년", "적립 $53,695"], ["2026년 4월 이율 4.66%", "$9,153/년", "적립 $177,781"],
            ]} />
            <p className="im-hint">5년납, 월 $310, 90세 개시 설계서 기준입니다. 환율이 내려가면 원화로 받는 금액이 줄어듭니다.</p>
          </Card>
        )}

        <Card title="연금저축으로 준비한다면">
          <p className="im-hint">세액공제는 연금저축(세제적격)만 받습니다. 위의 변액·공시이율·달러 연금보험은 세액공제가 없는 대신, 요건을 지키면 보험차익이 비과세입니다.</p>
          <div className="im-amounts wide"><Money label="총급여(연봉)" value={salary} onChange={setSalary} max={1_000_000} /></div>
          <Rows rows={[
            ["1년 세액공제", formatWon(tax.credit), `연 600만원까지 ${(tax.creditRate * 100).toFixed(1)}%`],
            [`${payYears}년 합계`, formatWon(tax.credit * payYears)],
            ["받을 때 1년 세금", formatWon(tax.tax), tax.over ? "연 1,500만원을 넘으면 16.5% 분리과세와 종합과세 중 선택" : `연금소득세 ${(tax.rate * 100).toFixed(1)}%`],
          ]} />
          <p className="im-hint">연금소득세는 55~69세 5.5%, 70~79세 4.4%, 80세부터 3.3%이고 종신형은 나이와 관계없이 3.3%입니다. 세액공제는 낸 세금 안에서만 돌려받습니다.</p>
        </Card>

        <div className="im-wrap"><button type="button" className="im-btn" onClick={() => setShowGuide(true)}>상속세·증여세 안내</button></div>
        <p className="im-hint">2026년 기초연금은 월 최대 349,700원입니다(소득 하위 70%). 실제 연금액은 공시이율, 수익률, 상품에 따라 달라지니 가입설계서로 확인하세요.</p>
      </CalcLayout>
      {showGuide && <InheritanceGuide onClose={() => setShowGuide(false)} />}
    </>
  )
}

/** 나이별 적립금. 손가락이나 마우스를 대면 그 나이의 금액을 보여 준다 */
function ReserveChart({ from, paidUp, start, end, valueAt, format }: {
  from: number; paidUp: number; start: number; end: number; valueAt: (age: number) => number; format: (v: number) => string
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const W = 360, H = 190, TOP = 26, BASE = 160, L = 8, R = 352
  const ages = Array.from({ length: Math.round(end) - from + 1 }, (_, i) => from + i)
  const max = Math.max(...ages.map(valueAt), 1)
  const x = (age: number) => L + ((age - from) / (end - from)) * (R - L)
  const y = (v: number) => BASE - (v / max) * (BASE - TOP - 8)
  const line = ages.map((age) => `${x(age).toFixed(1)},${y(valueAt(age)).toFixed(1)}`).join(" ")
  const age = picked ?? start
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = from + (((e.clientX - box.left) / box.width) * W - L) / (R - L) * (end - from)
    setPicked(Math.min(end, Math.max(from, Math.round(at))))
  }
  const phases: [string, number, number][] = [["납입", from, paidUp], ["거치", paidUp, start], ["수령", start, end]]
  return (
    <figure className="im-chart">
      <figcaption><b>{age}세</b> 적립금 {format(valueAt(age))}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${start}세에 적립금 ${format(valueAt(start))}으로 가장 많고 ${end}세까지 받는 그래프`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)}>
        {phases.map(([name, a, b]) => b > a && (
          <g key={name}>
            <rect x={x(a)} y={TOP} width={x(b) - x(a)} height={BASE - TOP} className={name === "거치" ? "alt" : "phase"} />
            {x(b) - x(a) > 28 && <text x={(x(a) + x(b)) / 2} y={16} textAnchor="middle">{name}</text>}
          </g>
        ))}
        <polygon points={`${x(from)},${BASE} ${line} ${x(end)},${BASE}`} className="area" />
        <polyline points={line} className="line" />
        <line x1={L} x2={R} y1={BASE} y2={BASE} className="axis" />
        <line x1={x(age)} x2={x(age)} y1={TOP} y2={BASE} className="cross" />
        <circle cx={x(age)} cy={y(valueAt(age))} r={5} className="dot" />
        <text x={L} y={178}>{from}세</text>
        <text x={x(start)} y={178} textAnchor="middle">{start}세 개시</text>
        <text x={R} y={178} textAnchor="end">{end}세</text>
      </svg>
      <details className="im-more">
        <summary>5년마다 표로 보기</summary>
        <table className="im-table"><tbody>{ages.filter((a) => (a - from) % 5 === 0).map((a) => <tr key={a}><th>{a}세</th><td>{format(valueAt(a))}</td></tr>)}</tbody></table>
      </details>
    </figure>
  )
}

function InheritanceGuide({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="상속세·증여세 안내" desc="2026년 12월 확인 기준" onClose={onClose}>
      <h3>세율 (상속세·증여세 같음)</h3>
      <table className="im-table three">
        <thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead>
        <tbody>
          {[["1억원 이하", "10%", "-"], ["5억원 이하", "20%", "1,000만원"], ["10억원 이하", "30%", "6,000만원"], ["30억원 이하", "40%", "1억 6,000만원"], ["30억원 초과", "50%", "4억 6,000만원"]]
            .map(([a, b, c]) => <tr key={a}><th>{a}</th><td>{b}</td><td>{c}</td></tr>)}
        </tbody>
      </table>
      <h3>상속세 주요 공제</h3>
      <Rows rows={[
        ["기초공제", "2억원"], ["일괄공제", "5억원", "기초공제와 인적공제 합계 대신 선택"], ["배우자 상속공제", "5억~30억원"],
        ["금융재산 공제", "순금융재산의 20%", "최대 2억원"], ["동거주택 공제", "주택가액의 100%", "최대 6억원, 10년 이상 동거 등 요건"],
      ]} />
      <h3>증여세 기본공제 (10년 합산)</h3>
      <Rows rows={[["배우자", "6억원"], ["직계존비속(성인)", "5,000만원"], ["직계존비속(미성년)", "2,000만원"], ["기타 친족", "1,000만원"]]} />
      <h3>연금보험과 상속·증여</h3>
      <ul className="im-bullets">
        <li>사망보험금은 수익자를 정해 두면 수익자가 바로 받을 수 있습니다. 상속세 과세 대상은 될 수 있습니다.</li>
        <li>자녀에게 주는 돈은 10년마다 증여공제(성인 자녀 5,000만원)를 활용할 수 있습니다.</li>
        <li>계약자가 부모이고 수익자가 자녀이면 연금을 받을 때 증여 문제가 생길 수 있습니다. 세무사 상담을 권합니다.</li>
        <li>종신보험에 연금전환 기능이 있으면 사망 때는 유족 보장, 생존 때는 연금으로 쓸 수 있습니다.</li>
        <li>상속세 신고기한은 사망한 달의 말일부터 6개월 이내입니다.</li>
      </ul>
      <p className="im-hint">개인 상황에 따라 달라지므로 세무사 상담으로 확인하세요.</p>
    </Modal>
  )
}
