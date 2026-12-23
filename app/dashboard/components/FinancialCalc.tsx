"use client"

import { useState } from "react"
import Modal from "@/app/components/Modal"
import {
  BASIS, INTEREST_TAX, bankAfterTax, calcAverage, calcCompound, calcNoran, calcRetirement, doublingYears, equivalentAnnualRate,
  formatWon, grow, incomeTaxRate, pricePath, realRate, type InterestType, type PricePath, type RetirementInput,
} from "@/lib/finance/calc"
import { Answer, Bars, CalcLayout, Card, Money, Num, Pick, Rows } from "./calcParts"
import LongTermCareCalc from "./LongTermCareCalc"
import PensionCalc from "./PensionCalc"

const MENU = [
  { id: "retirement", label: "노후 자금", desc: "국민연금·퇴직연금을 뺀 뒤 더 준비할 돈", Calc: RetirementCalc },
  { id: "care", label: "재가·장기요양", desc: "등급과 이용 횟수에 따른 본인부담", Calc: LongTermCareCalc },
  { id: "compare", label: "보험 vs 은행 저축", desc: "같은 돈을 넣고 같은 시점에 받는 금액 비교", Calc: CompareCalc },
  { id: "inflation", label: "화폐가치 하락", desc: "물가가 오르면 지금 돈의 가치가 얼마나 줄어드는지", Calc: InflationCalc },
  { id: "compound", label: "복리 계산", desc: "일시납·월적립식과 거치기간", Calc: CompoundCalc },
  { id: "variable", label: "코스트 애버리지", desc: "한 번에 투자할 때와 나눠 투자할 때 비교", Calc: AverageCalc },
  { id: "noranwoo", label: "노란우산공제", desc: "사업자 소득공제 한도와 절세액", Calc: NoranCalc },
  { id: "pension", label: "연금 시뮬레이터", desc: "변액·공시이율·달러 연금 예상 수령액", Calc: PensionCalc },
]

export default function FinancialCalc() {
  const [tab, setTab] = useState("retirement")
  const [version, setVersion] = useState(0) // 초기화하면 계산기를 새로 그린다
  return (
    <div className="im im-page">
      <header className="im-page-head">
        <div>
          <h1>금융계산기</h1>
          <p>{MENU.find((m) => m.id === tab)!.desc}</p>
        </div>
        <button type="button" className="im-btn" onClick={() => window.close()}>창 닫기</button>
      </header>
      <nav className="im-scroll" aria-label="계산기 종류">
        {MENU.map((m) => (
          <button
            key={m.id} type="button" className={`im-chip${tab === m.id ? " on" : ""}`} aria-pressed={tab === m.id}
            onClick={(e) => { setTab(m.id); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }) }}
          >{m.label}</button>
        ))}
      </nav>
      {/* 다른 계산기에 다녀와도 넣은 값이 남도록 숨기기만 한다 */}
      {MENU.map(({ id, Calc }) => <div key={`${id}-${version}`} hidden={tab !== id}><Calc /></div>)}
      <p className="im-hint">
        상담용 예상 금액이며 확정된 금액이 아닙니다. 세금과 제도 기준은 {BASIS}입니다.{" "}
        <button type="button" className="im-link" onClick={() => setVersion((v) => v + 1)}>모든 계산기 초기화</button>
      </p>
    </div>
  )
}

// ── 노후 자금 ─────────────────────────────────────────────
const LEVELS = [
  { id: "unprepared", title: "1단계 미준비", subtitle: "국가 지원만으로는 부족한 노후", image: "/retirement-unprepared.png", income: 350_000, expense: 800_000, quote: "노후 준비를 미루면 은퇴 자체가 사라질 수 있습니다.", point: "기초연금만으로는 식비와 주거비도 빠듯해 은퇴 후 소득활동 가능성을 함께 상담해야 합니다." },
  { id: "minimum", title: "2단계 최소 준비", subtitle: "연금은 있지만 여전히 부족한 노후", image: "/retirement-minimum.png", income: 1_050_000, expense: 1_150_000, quote: "연금만으로는 생활은 가능해도 안정은 부족할 수 있습니다.", point: "의료비와 간병비가 생기면 바로 적자로 전환될 수 있어 개인연금과 건강 대비가 필요합니다." },
  { id: "standard", title: "3단계 표준 준비", subtitle: "기본 생활은 가능하지만 여유가 부족한 노후", image: "/retirement-standard.png", income: 2_300_000, expense: 2_000_000, quote: "은퇴 준비는 단순한 돈이 아니라 삶의 선택권입니다.", point: "생활비는 가능하지만 장기 간병, 의료비, 물가상승을 따로 점검해야 안정적인 노후가 됩니다." },
  { id: "comfort", title: "4단계 여유 준비", subtitle: "삶의 질을 유지하는 노후", image: "/retirement-comfort.png", income: 4_000_000, expense: 3_500_000, quote: "노후 준비의 차이는 결국 삶의 자유를 결정합니다.", point: "연금, 자산소득, 건강 대비가 함께 준비되어 자녀 의존도를 낮추고 선택권을 확보할 수 있습니다." },
]
const RETIREMENT_DEFAULT: RetirementInput = {
  age: 40, retireAge: 65, lifeAge: 90, monthlyExpense: 2_000_000, nationalJoinYears: 20, nationalAvgIncome: 3_500_000,
  pensionType: "db", salary: 4_000_000, workYears: 20, dcAnnualSalary: 48_000_000, dcYears: 20, dcRate: 4, irpMonthly: 300_000, irpYears: 20, irpRate: 4,
  monthlyPrivatePension: 500_000, monthlyAssetIncome: 300_000, savingRate: 0, inflation: 3,
}

function RetirementCalc() {
  const [s, setS] = useState(RETIREMENT_DEFAULT)
  const [levelId, setLevelId] = useState("standard")
  const [showImage, setShowImage] = useState(false)
  const [copied, setCopied] = useState("")
  const patch = (next: Partial<RetirementInput>) => setS((prev) => ({ ...prev, ...next }))
  const level = LEVELS.find((l) => l.id === levelId)!
  const r = calcRetirement(s)
  const short = r.balance < 0
  const bridge = Math.max(Math.min(r.nationalStart, s.lifeAge) - s.retireAge, 0)
  const powerLoss = Math.round((1 - 1 / grow(1, s.inflation, r.months / 12)) * 100)
  const saving = r.monthlySaving === null ? "은퇴까지 남은 기간이 없어 지금 가진 자산에서 준비해야 합니다." : `지금부터 ${r.yearsToRetire}년 동안 매달 ${formatWon(r.monthlySaving)}씩 준비하면 채울 수 있습니다.`

  const copySummary = async () => {
    const text = [
      `[노후 생활 예시] ${level.title}`, level.subtitle, "",
      `[은퇴 목표] 현재 ${s.age}세 / ${s.retireAge}세 은퇴 / ${s.lifeAge}세 기준`,
      `[희망 월 생활비] ${formatWon(s.monthlyExpense)}`,
      `[예상 월 수입] ${formatWon(r.monthlyIncome)}${bridge ? ` (국민연금은 ${r.nationalStart}세부터)` : ""}`,
      short ? `[총 부족 자금] ${formatWon(-r.balance)}` : `[예상 결과] 총 ${formatWon(r.balance)} 여유`,
      ...(short ? [saving] : []), "현재 물가 기준의 예상 금액입니다.", "", level.quote, level.point,
    ].join("\n")
    let done = "복사했습니다"
    try {
      const blob = await (await fetch(level.image)).blob()
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), [blob.type]: blob })])
    } catch {
      // 그림 복사를 막는 브라우저에서는 글만 복사한다
      try { await navigator.clipboard.writeText(text) } catch { done = "복사하지 못했습니다" }
    }
    setCopied(done)
    window.setTimeout(() => setCopied(""), 1800)
  }

  return (
    <>
      <CalcLayout
        summary={`물가 ${s.inflation}% · 저축 수익률 ${s.savingRate}%`}
        input={<>
          <div role="group" aria-label="목표 생활 수준">
            <p className="im-label">목표 생활 수준</p>
            <div className="im-choices two">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" className={levelId === l.id ? "on" : ""} aria-pressed={levelId === l.id} onClick={() => { setLevelId(l.id); patch({ monthlyExpense: l.expense }) }}>
                  <span>{l.title}</span><b>월 {formatWon(l.expense)}</b>
                </button>
              ))}
            </div>
          </div>
          <div className="im-amounts">
            <Num label="현재 나이" value={s.age} onChange={(age) => patch({ age })} unit="세" min={15} max={100} />
            <Num label="은퇴 나이" value={s.retireAge} onChange={(retireAge) => patch({ retireAge })} unit="세" min={30} max={100} />
            <Num label="기대 수명" value={s.lifeAge} onChange={(lifeAge) => patch({ lifeAge })} unit="세" min={50} max={120} />
            <Money label="희망 월 생활비" value={s.monthlyExpense} onChange={(monthlyExpense) => patch({ monthlyExpense })} />
          </div>
          <p className="im-label">국민연금</p>
          <div className="im-amounts">
            <Num label="예상 가입기간" value={s.nationalJoinYears} onChange={(nationalJoinYears) => patch({ nationalJoinYears })} unit="년" max={45} />
            <Money label="평균 월소득" value={s.nationalAvgIncome} onChange={(nationalAvgIncome) => patch({ nationalAvgIncome })} />
          </div>
          <Pick label="퇴직연금" value={s.pensionType} options={[["db", "DB형"], ["dc", "DC형"], ["irp", "IRP"]]} onChange={(pensionType) => patch({ pensionType })} />
          <div className="im-amounts">
            {s.pensionType === "db" && <>
              <Money label="퇴직 전 평균 월급여" value={s.salary} onChange={(salary) => patch({ salary })} />
              <Num label="총 근속 예상" value={s.workYears} onChange={(workYears) => patch({ workYears })} unit="년" max={60} />
            </>}
            {s.pensionType === "dc" && <>
              <Money label="연봉" value={s.dcAnnualSalary} onChange={(dcAnnualSalary) => patch({ dcAnnualSalary })} />
              <Num label="운용 기간" value={s.dcYears} onChange={(dcYears) => patch({ dcYears })} unit="년" max={60} />
            </>}
            {s.pensionType === "irp" && <>
              <Money label="월 납입액" value={s.irpMonthly} onChange={(irpMonthly) => patch({ irpMonthly })} />
              <Num label="납입 기간" value={s.irpYears} onChange={(irpYears) => patch({ irpYears })} unit="년" max={60} />
            </>}
          </div>
          <p className="im-label">그 밖의 수입</p>
          <div className="im-amounts">
            <Money label="개인연금 월 수령" value={s.monthlyPrivatePension} onChange={(monthlyPrivatePension) => patch({ monthlyPrivatePension })} />
            <Money label="자산소득 월 수입" value={s.monthlyAssetIncome} onChange={(monthlyAssetIncome) => patch({ monthlyAssetIncome })} />
          </div>
        </>}
        assume={<>
          <div className="im-amounts">
            <Num label="물가상승률" value={s.inflation} onChange={(inflation) => patch({ inflation })} unit="%" max={20} step={0.1} />
            <Num label="앞으로 저축 수익률" value={s.savingRate} onChange={(savingRate) => patch({ savingRate })} unit="%" max={20} step={0.1} />
            {s.pensionType === "dc" && <Num label="DC 수익률" value={s.dcRate} onChange={(dcRate) => patch({ dcRate })} unit="%" min={-10} max={20} step={0.1} />}
            {s.pensionType === "irp" && <Num label="IRP 수익률" value={s.irpRate} onChange={(irpRate) => patch({ irpRate })} unit="%" min={-10} max={20} step={0.1} />}
          </div>
          <p className="im-hint">필요 자금과 부족 금액은 지금 물가로 계산합니다. 물가상승률은 은퇴 시점 생활비를 따로 보여 줄 때만 씁니다.</p>
          <p className="im-hint">국민연금은 2026년 산식(전체 평균소득 319만 3,511원, 소득대체율 43%)으로 어림한 값입니다. 2025년까지의 가입기간은 소득대체율이 달라 실제와 차이가 납니다.</p>
        </>}
      >
        <Answer label={`${s.retireAge}세부터 ${s.lifeAge}세까지 ${short ? "부족한 돈" : "남는 돈"}`} value={formatWon(Math.abs(r.balance))} bad={short}>
          {r.months === 0 ? "기대 수명을 은퇴 나이보다 크게 넣어 주세요." : short ? saving : "지금 준비로 생활비는 채울 수 있습니다. 의료비와 간병비를 따로 점검하세요."}
        </Answer>
        {bridge > 0 && <p className="im-warn">국민연금은 {r.nationalStart}세부터 나옵니다. 은퇴 후 {bridge}년은 국민연금 없이 지내는 것으로 계산했습니다.</p>}
        {s.nationalJoinYears < 10 && <p className="im-warn">국민연금은 10년 이상 가입해야 매달 연금으로 받습니다. 10년이 안 되면 일시금으로 돌려받습니다.</p>}
        <Card title="한 달 수입과 생활비">
          <Rows rows={[
            ["국민연금", formatWon(r.national), `${r.nationalStart}세부터`],
            ["퇴직연금", formatWon(r.severance), `적립금 ${formatWon(r.lump)}을 ${r.months / 12}년으로 나눔`],
            ["개인연금 + 자산소득", formatWon(r.own)],
            ["희망 생활비", `-${formatWon(s.monthlyExpense)}`],
            [`월 ${r.monthlyBalance < 0 ? "부족" : "여유"}${bridge ? ` (${r.nationalStart}세 이후)` : ""}`, formatWon(Math.abs(r.monthlyBalance))],
          ]} />
        </Card>
        <Card title="은퇴 기간 전체">
          <Bars rows={[["필요한 돈", r.totalNeeded, true], ["국민연금 + 퇴직연금", r.totalPension], ["개인연금 + 자산소득", r.totalOwn]]} />
          <p className="im-hint">물가가 해마다 {s.inflation}% 오르면 지금의 월 {formatWon(s.monthlyExpense)} 생활은 {s.retireAge}세에 월 {formatWon(r.futureExpense)}이 듭니다.</p>
        </Card>
        <Card title="준비할 방향">
          <ul className="im-bullets">
            <li><b>국민연금 수령액 확인</b><br />국민연금공단 앱(내 곁에 국민연금)에서 실제 예상액을 조회하세요.</li>
            <li><b>퇴직연금 관리</b><br />DB형은 근속 유지, DC형·IRP는 수익률 관리가 핵심입니다.</li>
            <li><b>{short ? `개인연금으로 부족한 ${formatWon(-r.balance)} 준비` : "개인연금 유지"}</b><br />{short ? saving : "지금 준비한 개인연금과 자산소득을 유지하세요."}</li>
            <li><b>물가와 의료비 별도 대비</b><br />물가가 연 {s.inflation}% 오르면 은퇴 기간 {r.months / 12}년 동안 돈의 가치가 약 {powerLoss}% 줄어듭니다. 장기요양 비용도 따로 준비하세요.</li>
          </ul>
        </Card>
        <Card title={level.title}>
          <p className="im-text"><b>{level.quote}</b></p>
          <p className="im-text">{level.point}</p>
          <p className="im-hint">{level.subtitle}. 예시 월 수입 {formatWon(level.income)}, 월 생활비 {formatWon(level.expense)}</p>
          <div className="im-wrap im-gap">
            <button type="button" className="im-btn" onClick={() => setShowImage(true)}>생활 예시 그림</button>
            <button type="button" className="im-btn primary" onClick={copySummary} aria-live="polite">{copied || "상담자료 복사"}</button>
          </div>
        </Card>
      </CalcLayout>
      {showImage && (
        <Modal wide title={level.title} desc="노후 생활 예시" onClose={() => setShowImage(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="im-figure"><img src={level.image} alt={`${level.title}: ${level.subtitle}`} /></div>
        </Modal>
      )}
    </>
  )
}

// ── 보험 vs 은행 저축 ──────────────────────────────────────
function CompareCalc() {
  const [s, setS] = useState({ monthly: 500_000, payYears: 5, holdYears: 10, refund: 124, bankRate: 3.5, inflation: 3 })
  const [type, setType] = useState<InterestType>("simple")
  const patch = (next: Partial<typeof s>) => setS((prev) => ({ ...prev, ...next }))
  const hold = Math.max(s.holdYears, s.payYears)
  const paid = s.monthly * s.payYears * 12
  const insurance = paid * s.refund / 100
  const bank = bankAfterTax(s.monthly, s.payYears, s.bankRate, type, hold)
  const diff = insurance - bank
  const net = s.bankRate * (1 - INTEREST_TAX)
  return (
    <CalcLayout
      summary={`은행 ${s.bankRate}% ${type === "simple" ? "단리" : "월복리"} · 세금 15.4% · 물가 ${s.inflation}%`}
      input={<>
        <div className="im-amounts">
          <Money label="월 납입액" value={s.monthly} onChange={(monthly) => patch({ monthly })} />
          <Num label="납입 기간" value={s.payYears} onChange={(payYears) => patch({ payYears })} unit="년" min={1} max={40} />
          <Num label="보험 환급률" value={s.refund} onChange={(refund) => patch({ refund })} unit="%" max={1000} step={0.1} />
          <Num label="환급 시점 (가입 후)" value={s.holdYears} onChange={(holdYears) => patch({ holdYears })} unit="년" min={1} max={60} />
        </div>
        <p className="im-hint">환급률은 시점마다 다릅니다. 가입설계서에서 같은 해의 환급률과 연수를 함께 넣으세요.</p>
      </>}
      assume={<>
        <Pick label="은행 이자 방식" value={type} options={[["simple", "단리 적금"], ["compound", "월복리"]]} onChange={setType} />
        <div className="im-amounts">
          <Num label="은행 이율 (연)" value={s.bankRate} onChange={(bankRate) => patch({ bankRate })} unit="%" max={20} step={0.1} />
          <Num label="물가상승률" value={s.inflation} onChange={(inflation) => patch({ inflation })} unit="%" max={20} step={0.1} />
        </div>
        <p className="im-hint">납입이 끝난 뒤 환급 시점까지는 은행 돈도 같은 이율(세후)로 해마다 굴린다고 봅니다.</p>
        <p className="im-hint">보험차익 비과세는 요건이 있습니다. 월납은 10년 이상 유지, 5년 이상 납입, 모든 회사 합계 월 150만원 이하여야 합니다. 여기서는 요건을 지킨 것으로 봅니다.</p>
      </>}
    >
      <Answer label={`가입 ${hold}년 뒤 ${diff >= 0 ? "보험" : "은행"}이 더 많은 금액`} value={formatWon(Math.abs(diff))}>
        환급률 {s.refund}%를 1년 이율로 바꾸면 연 {equivalentAnnualRate(s.refund, s.payYears, hold).toFixed(2)}%입니다. 은행은 세금을 빼고 연 {net.toFixed(2)}%입니다.
      </Answer>
      <Card title={`${hold}년 뒤 받는 돈`}>
        <Bars rows={[["보험 예상 환급", insurance, true], ["은행 저축 (세후)", bank], ["넣은 돈", paid]]} />
      </Card>
      <Card title="은행 이자의 실제 가치">
        <Rows rows={[
          ["은행 이율", `연 ${s.bankRate}%`],
          ["이자소득세 15.4%", `-${(s.bankRate * INTEREST_TAX).toFixed(2)}%p`],
          ["세금 뺀 이율", `연 ${net.toFixed(2)}%`],
          ["물가까지 뺀 실질 이율", `연 ${realRate(net, s.inflation).toFixed(2)}%`, `물가상승률 ${s.inflation}% 기준`],
        ]} />
      </Card>
      <Card title="은행 저축, 해마다 쌓이는 돈">
        <table className="im-table three">
          <thead><tr><th>경과</th><th>넣은 돈</th><th>은행 세후</th></tr></thead>
          <tbody>{Array.from({ length: hold }, (_, i) => i + 1).filter((y) => hold <= 12 || y % 5 === 0 || y === hold).map((y) => (
            <tr key={y}><th>{y}년</th><td>{formatWon(s.monthly * Math.min(y, s.payYears) * 12)}</td><td>{formatWon(bankAfterTax(s.monthly, s.payYears, s.bankRate, type, y))}</td></tr>
          ))}</tbody>
        </table>
        <p className="im-hint">보험은 중간에 해지하면 환급금이 넣은 돈보다 적거나 없을 수 있습니다. 해마다의 해약환급금은 가입설계서로 확인하세요.</p>
      </Card>
      <p className="im-warn">종신보험 같은 보장성보험은 저축이 목적인 상품이 아닙니다. 은행 예금과 견줄 때는 이 점과 중도해지 손실을 꼭 함께 설명하세요.</p>
    </CalcLayout>
  )
}

// ── 화폐가치 ─────────────────────────────────────────────
function InflationCalc() {
  const [amount, setAmount] = useState(100_000_000)
  const [years, setYears] = useState(20)
  const [rate, setRate] = useState(3)
  const worth = grow(amount, rate, -years)
  const need = grow(amount, rate, years)
  const loss = Math.round((1 - 1 / grow(1, rate, years)) * 100)
  return (
    <CalcLayout
      summary={`물가상승률 연 ${rate}%`}
      input={<div className="im-amounts">
        <Money label="현재 금액" value={amount} onChange={setAmount} />
        <Num label="기간" value={years} onChange={setYears} unit="년" max={80} />
      </div>}
      assume={<>
        <div className="im-amounts"><Num label="물가상승률 (연)" value={rate} onChange={setRate} unit="%" max={30} step={0.1} /></div>
        <p className="im-hint">물가가 해마다 같은 비율로 오른다고 봅니다. 한국은행의 물가안정 목표는 연 2%입니다.</p>
      </>}
    >
      <Answer label={`${years}년 뒤 ${formatWon(amount)}의 실제 가치`} value={formatWon(worth)} bad>
        지금 돈의 가치가 약 {loss}% 줄어듭니다.
      </Answer>
      <Card title="지금과 비교">
        <Bars rows={[[`${years}년 뒤 같은 것을 사는 데 필요한 돈`, need, true], ["지금 금액", amount], [`${years}년 뒤 지금 금액의 가치`, worth]]} />
        <p className="im-text">지금 {formatWon(amount)}으로 살 수 있는 것을 {years}년 뒤에도 사려면 약 {formatWon(need)}이 필요합니다.</p>
      </Card>
    </CalcLayout>
  )
}

// ── 복리 ─────────────────────────────────────────────────
const RATES = [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 24]
function CompoundCalc() {
  const [mode, setMode] = useState<"single" | "monthly">("single")
  const [s, setS] = useState({ currentAge: 40, startAge: 65, principal: 50_000_000, monthly: 500_000, saveYears: 10, rate: 5 })
  const patch = (next: Partial<typeof s>) => setS((prev) => ({ ...prev, ...next }))
  const r = calcCompound({ mode, ...s })
  const double = doublingYears(s.rate)
  return (
    <CalcLayout
      summary={`연 수익률 ${s.rate}%, 연복리`}
      input={<>
        <Pick label="넣는 방법" value={mode} options={[["single", "일시납"], ["monthly", "월적립식"]]} onChange={setMode} />
        <div className="im-amounts">
          <Num label="현재 나이" value={s.currentAge} onChange={(currentAge) => patch({ currentAge })} unit="세" max={100} />
          <Num label="받는 나이" value={s.startAge} onChange={(startAge) => patch({ startAge })} unit="세" max={120} />
          {mode === "single" ? <Money label="일시납 원금" value={s.principal} onChange={(principal) => patch({ principal })} /> : <>
            <Money label="월 적립액" value={s.monthly} onChange={(monthly) => patch({ monthly })} />
            <Num label="저축기간" value={s.saveYears} onChange={(saveYears) => patch({ saveYears })} unit="년" max={80} />
          </>}
        </div>
        {mode === "monthly" && r.saveYears < s.saveYears && <p className="im-warn">받는 나이까지 {r.total}년만 남아 {r.saveYears}년 저축하는 것으로 계산합니다.</p>}
      </>}
      assume={<>
        <div className="im-amounts"><Num label="연 수익률" value={s.rate} onChange={(rate) => patch({ rate })} unit="%" max={30} step={0.1} /></div>
        <p className="im-hint">수익률이 해마다 같다고 보고, 세금과 수수료는 빼지 않았습니다.</p>
      </>}
    >
      <Answer label={`${s.startAge}세에 예상되는 금액`} value={formatWon(r.final)}>
        {mode === "single" ? `${r.total}년 동안 그대로 굴린 금액입니다.` : `${r.saveYears}년 저축하고 ${r.holdYears}년 더 굴린 금액입니다.`}
      </Answer>
      <Card title="단리와 복리 비교">
        <Bars rows={[["복리", r.final, true], ["단리", r.simple], ["원금", r.paid]]} />
        <Rows rows={[
          mode === "monthly" && ["저축이 끝날 때 금액", formatWon(r.saved)],
          ["거치기간", `${r.holdYears}년`],
          ["복리로 더 늘어난 금액", formatWon(Math.max(r.final - r.simple, 0))],
        ]} />
      </Card>
      <Card title="72의 법칙">
        <p className="im-text">72를 수익률로 나누면 원금이 2배가 되는 기간을 어림할 수 있습니다. {double !== null && <>연 {s.rate}%면 <b>약 {(72 / s.rate).toFixed(1)}년</b>이고, 정확히는 {double.toFixed(1)}년입니다.</>}</p>
        <div className="im-rates" role="group" aria-label="수익률 바꾸기">
          {RATES.map((rate) => <button key={rate} type="button" className={rate === s.rate ? "on" : ""} aria-pressed={rate === s.rate} onClick={() => patch({ rate })}><b>{rate}%</b><small>{(72 / rate).toFixed(1)}년</small></button>)}
        </div>
        <p className="im-hint">누르면 위 계산에 바로 적용됩니다. 예를 들어 3.5%는 약 {(72 / 3.5).toFixed(1)}년, 5%는 약 {(72 / 5).toFixed(1)}년이 걸립니다.</p>
      </Card>
    </CalcLayout>
  )
}

// ── 코스트 애버리지 ────────────────────────────────────────
function AverageCalc() {
  const [monthly, setMonthly] = useState(1_000_000)
  const [months, setMonths] = useState(6)
  const [path, setPath] = useState<PricePath>("wave")
  const prices = pricePath(path, months)
  const r = calcAverage(monthly, prices)
  const diff = r.monthlyValue - r.lumpValue
  const top = Math.max(...prices)
  const gain = (v: number) => `${v >= r.principal ? "+" : ""}${formatWon(v - r.principal)} (${((v / r.principal - 1) * 100).toFixed(1)}%)`
  return (
    <CalcLayout
      summary={`가격이 ${{ wave: "오르내림", up: "매달 3% 상승", down: "매달 3% 하락" }[path]}`}
      input={<>
        <div className="im-amounts">
          <Money label="월 투자금" value={monthly} onChange={(v) => setMonthly(Math.max(v, 10_000))} />
          <Num label="기간" value={months} onChange={setMonths} unit="개월" min={2} max={36} />
        </div>
        <p className="im-hint">일시납은 같은 총액 {formatWon(r.principal)}을 첫 달에 한 번에 넣는 것으로 비교합니다.</p>
      </>}
      assume={<>
        <Pick label="가격 흐름" value={path} options={[["wave", "오르내림"], ["up", "상승"], ["down", "하락"]]} onChange={setPath} />
        <p className="im-hint">실제 시세가 아니라 설명을 위해 만든 가격입니다. 매월 같은 날 사고, 마지막 달 가격으로 평가합니다. 수수료는 넣지 않았습니다.</p>
      </>}
    >
      <Answer label={`이 흐름에서는 ${diff >= 0 ? "나눠 넣기" : "한 번에 넣기"}가 더 유리`} value={`${formatWon(Math.abs(diff))} 차이`}>
        평균 매입가는 나눠 넣기 {Math.round(r.averageCost).toLocaleString()}원, 한 번에 넣기 {prices[0].toLocaleString()}원입니다.
      </Answer>
      <Card title={`${months}개월 뒤 평가금액`}>
        <Bars rows={[["나눠 넣기 (월적립식)", r.monthlyValue, true], ["한 번에 넣기 (일시납)", r.lumpValue], ["넣은 돈", r.principal]]} />
        <Rows rows={[["나눠 넣기 손익", gain(r.monthlyValue)], ["한 번에 넣기 손익", gain(r.lumpValue)]]} />
        <p className="im-hint">가격이 오르내리면 쌀 때 더 많이 사서 평균 매입가가 낮아집니다. 계속 오르기만 하면 한 번에 넣는 쪽이 유리하고, 어느 쪽이든 손실이 날 수 있습니다.</p>
      </Card>
      <Card title="달마다의 예시 가격 (원)">
        <div className="im-prices" aria-hidden>
          {prices.map((price, i) => <div key={i}>{months <= 8 && price.toLocaleString()}<i style={{ height: `${(price / top) * 108}px` }} />{(months <= 12 || i % 6 === 0) && i + 1}</div>)}
        </div>
        <details className="im-more">
          <summary>달마다 산 수량 표로 보기</summary>
          <table className="im-table three">
            <thead><tr><th>월차</th><th>예시 가격</th><th>산 수량</th></tr></thead>
            <tbody>{prices.map((price, i) => <tr key={i}><th>{i + 1}월차</th><td>{price.toLocaleString()}원</td><td>{(monthly / price).toFixed(1)}주</td></tr>)}</tbody>
          </table>
          <p className="im-hint">합계: 나눠 넣기 {r.qty.toFixed(1)}주, 한 번에 넣기 {r.lumpQty.toFixed(1)}주</p>
        </details>
      </Card>
    </CalcLayout>
  )
}

// ── 노란우산 ─────────────────────────────────────────────
function NoranCalc() {
  const [revenue, setRevenue] = useState(350_000_000)
  const [profit, setProfit] = useState(15)
  const [income, setIncome] = useState(0)
  const [taxable, setTaxable] = useState(0)
  const [paying, setPaying] = useState(0)
  const business = income || revenue * profit / 100
  const base = taxable || business
  const best = calcNoran(business, base)
  const now = paying ? calcNoran(business, base, paying * 12) : null
  return (
    <CalcLayout
      summary={taxable ? "신고서의 과세표준으로 계산" : "사업소득을 과세표준으로 어림"}
      input={<>
        <div className="im-amounts">
          <Money label="연 매출액" value={revenue} onChange={setRevenue} />
          <Num label="순이익률" value={profit} onChange={setProfit} unit="%" max={100} step={0.1} />
          <Money label="사업소득 (알면 입력)" value={income} onChange={setIncome} />
          <Money label="지금 월 납부액" value={paying} onChange={setPaying} max={1000} />
        </div>
        <p className="im-hint">사업소득을 0으로 두면 매출과 순이익률로 계산합니다. 지금은 {formatWon(business)}입니다.</p>
      </>}
      assume={<>
        <div className="im-amounts"><Money label="과세표준 (알면 입력)" value={taxable} onChange={setTaxable} /></div>
        <p className="im-hint">과세표준은 종합소득세 신고서에 있습니다. 0으로 두면 사업소득을 그대로 써서 절세액이 실제보다 크게 나올 수 있습니다.</p>
        <p className="im-hint">2025년 납입분부터 적용되는 한도와 현재 소득세율 기준입니다. 법인 대표는 총급여 8,000만원 이하일 때 공제받습니다.</p>
      </>}
    >
      <Answer label="한도까지 넣으면 1년에 줄어드는 세금" value={`약 ${formatWon(best.total)}`}>
        소득세 {Math.round(best.income).toLocaleString()}원과 지방소득세 {Math.round(best.local).toLocaleString()}원을 더한 금액입니다. 적용 세율 구간은 {incomeTaxRate(base)}%입니다.
      </Answer>
      <Card title="얼마를 넣으면 되나요">
        <Rows rows={[
          ["1년 소득공제 한도", formatWon(best.limit), `사업소득 ${formatWon(business)} 기준`],
          ["권장 월 납부액", formatWon(best.monthly), "한도를 넘지 않는 금액"],
          now && ["지금 납부로 줄어드는 세금", `약 ${formatWon(now.total)}`, `1년 ${formatWon(paying * 12)} 납부 중`],
        ].filter(Boolean) as [string, string, string][]} />
        {now && (now.over > 0
          ? <p className="im-warn">1년에 {formatWon(now.over)}은 한도를 넘어 소득공제가 되지 않고 적립만 됩니다. 월 {formatWon(best.monthly)}만 넣어도 절세 효과는 거의 같습니다.</p>
          : <p className="im-hint">한도 안에서 내고 있습니다. 월 {formatWon(Math.max(best.monthly - paying, 0))}까지 더 넣어도 공제됩니다.</p>)}
      </Card>
      {!taxable && (
        <Card title="순이익률에 따라 달라지는 금액">
          <div className="im-xscroll">
            <table className="im-table noran">
              <thead><tr><th>순이익률</th><th>사업소득</th><th>공제한도</th><th>월 권장</th><th>세율</th><th>줄어드는 세금</th>{paying > 0 && <th>지금 납부 시</th>}</tr></thead>
              <tbody>{[10, 15, 20, 30].map((rate) => {
                const biz = revenue * rate / 100
                const n = calcNoran(biz, biz)
                const mine = calcNoran(biz, biz, paying * 12)
                return <tr key={rate}><th>{rate}%</th><td>{formatWon(biz)}</td><td>{formatWon(n.limit)}</td><td>{formatWon(n.monthly)}</td><td>{incomeTaxRate(biz)}%</td><td><b>{formatWon(n.total)}</b></td>{paying > 0 && <td>{formatWon(mine.total)}{mine.over > 0 && <small>{formatWon(mine.over)} 한도 초과</small>}</td>}</tr>
              })}</tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="im-hint">공제받은 돈은 나중에 공제금을 받을 때 퇴직소득세를 내고, 중간에 임의로 해지하면 세금이 더 커질 수 있습니다.</p>
    </CalcLayout>
  )
}
