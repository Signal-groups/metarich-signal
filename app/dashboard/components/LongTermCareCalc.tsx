"use client"

import { useState } from "react"
import Modal from "@/app/components/Modal"
import {
  BURDEN_RATES, CARE_LIMITS, CARE_LIMITS_2027, FACILITY_RATES, calcCare, formatWon,
  type CareBurden, type CareGrade, type CareInput, type CareService, type DaycareTime, type VisitCareTime,
} from "@/lib/finance/calc"
import { Answer, CalcLayout, Card, Money, Num, Rows, Select } from "./calcParts"

const RESOURCES = [
  { title: "장기요양 등급과 본인부담", image: "/coverage-stats/longterm-care-grade-cost-2605.png" },
  { title: "치매 전단계", image: "/coverage-stats/dementia-prestage-guide.png" },
  { title: "요양병원 요양원 차이", image: "/coverage-stats/nursing-hospital-vs-nursing-home.png" },
]
const SERVICES: [CareService, string][] = [
  ["daycare", "주야간보호센터"], ["visitCare", "방문요양"], ["bathCar", "방문목욕(차량 내)"], ["bathHome", "방문목욕(가정 내)"],
  ["bathNoCar", "방문목욕(차량 미이용)"], ["nursingHome", "요양원"], ["groupHome", "공동생활가정"],
]
const DAYCARE_TIMES: [DaycareTime, string][] = [
  ["3to6", "3시간 이상 ~ 6시간 미만"], ["6to8", "6시간 이상 ~ 8시간 미만"], ["8to10", "8시간 이상 ~ 10시간 미만"], ["10to13", "10시간 이상 ~ 13시간 이하"], ["13plus", "13시간 초과"],
]
const VISIT_TIMES = (["30", "60", "90", "120", "150", "180", "210", "240"] as VisitCareTime[]).map((t) => [t, `${t}분 이상`] as const)
const BURDENS: [CareBurden, string][] = [["general", "일반 대상자"], ["reduce40", "40% 감경 대상자"], ["reduce60", "60% 감경 대상자"], ["exempt", "기초생활/의료급여 수급자"]]
const GRADES: { id: CareGrade; label: string; desc: string; services: string; example: string }[] = [
  { id: "1", label: "1등급", desc: "일상생활에서 전적으로 다른 사람의 도움 필요", services: "모든 재가·시설 서비스", example: "요양원, 방문요양, 주야간보호" },
  { id: "2", label: "2등급", desc: "일상생활에서 상당 부분 도움 필요", services: "모든 재가·시설 서비스", example: "요양원, 방문요양, 주야간보호" },
  { id: "3", label: "3등급", desc: "일상생활에서 부분적으로 도움 필요", services: "재가 서비스, 인정받으면 시설 입소", example: "방문요양, 주야간보호, 요양원" },
  { id: "4", label: "4등급", desc: "일상생활에서 일정 부분 도움 필요", services: "재가 서비스 위주", example: "방문요양, 주야간보호, 방문목욕" },
  { id: "5", label: "5등급", desc: "치매 진단 후 인지기능이 떨어진 상태(치매 특별등급)", services: "재가 서비스 위주", example: "방문요양, 주야간보호" },
  { id: "cognitive", label: "인지지원등급", desc: "치매 증상이 있으나 신체기능은 비교적 유지", services: "주야간보호·인지활동 서비스 한정", example: "주야간보호(인지활동 프로그램)" },
]
const FLOW = [
  ["장기요양 신청", "국민건강보험공단에 등급 신청 (의사 소견서 필요)"],
  ["방문 조사", "공단 직원이 집에 찾아와 심신 기능 상태 조사 (약 90항목)"],
  ["등급 판정", "등급판정위원회에서 1~5등급 또는 인지지원등급 결정 (30일 이내)"],
  ["장기요양 인정서 수령", "등급, 이용할 수 있는 서비스, 월 한도액이 적힌 인정서 수령"],
  ["서비스 이용", "재가 서비스 또는 시설 입소를 골라 계약"],
]

const DEFAULT: CareInput = {
  grade: "3", service: "daycare", daycareTime: "3to6", visitTime: "180", burden: "general", weeklyCount: 3, weeks: 4, facilityDays: 30,
  nonCoveredPerDay: 0, welfareToolMonthly: 0, miscMonthly: 0, monthlyBenefit: 0,
}
const won = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`

export default function LongTermCareCalc() {
  const [s, setS] = useState(DEFAULT)
  const [image, setImage] = useState<(typeof RESOURCES)[number] | null>(null)
  const patch = (next: Partial<CareInput>) => setS((prev) => ({ ...prev, ...next }))
  const r = calcCare(s)
  const serviceName = SERVICES.find(([id]) => id === s.service)![1]
  const notice = s.grade === "cognitive" && s.service !== "daycare" ? "인지지원등급은 주야간보호와 인지활동 서비스만 이용할 수 있습니다."
    : r.facility && ["3", "4", "5"].includes(s.grade) ? "3~5등급은 등급판정위원회에서 시설급여가 필요하다고 인정받아야 입소할 수 있습니다."
    : s.service === "visitCare" && ["3", "4", "5"].includes(s.grade) && Number(s.visitTime) > 180 ? "3~5등급의 방문요양은 보통 하루 180분까지입니다. 공단이나 센터에 먼저 확인하세요."
    : ""

  return (
    <>
      <CalcLayout
        summary={`2026년 수가 · ${BURDENS.find(([id]) => id === s.burden)![1]} ${r.burdenRate}% 부담`}
        input={<>
          <Select label="장기요양 등급" value={s.grade} options={GRADES.map((g) => [g.id, g.label] as const)} onChange={(grade) => patch({ grade })} />
          <Select label="이용 서비스" value={s.service} options={SERVICES} onChange={(service) => patch({ service })} />
          {s.service === "daycare" && <Select label="하루 이용 시간" value={s.daycareTime} options={DAYCARE_TIMES} onChange={(daycareTime) => patch({ daycareTime })} />}
          {s.service === "visitCare" && <Select label="1회 이용 시간" value={s.visitTime} options={VISIT_TIMES} onChange={(visitTime) => patch({ visitTime })} />}
          <div className="im-amounts">
            {r.facility
              ? <Num label="월 입소 일수" value={s.facilityDays} onChange={(facilityDays) => patch({ facilityDays })} unit="일" max={31} />
              : <><Num label="1주 이용 횟수" value={s.weeklyCount} onChange={(weeklyCount) => patch({ weeklyCount })} unit="회" max={14} />
                <Num label="한 달 이용 주수" value={s.weeks} onChange={(weeks) => patch({ weeks })} unit="주" max={5} /></>}
            <Num label="식비·비급여 1일" value={s.nonCoveredPerDay} onChange={(nonCoveredPerDay) => patch({ nonCoveredPerDay })} unit="원" max={1_000_000} />
            <Num label="복지용구 월 비용" value={s.welfareToolMonthly} onChange={(welfareToolMonthly) => patch({ welfareToolMonthly })} unit="원" />
            <Num label="기타 월 비용" value={s.miscMonthly} onChange={(miscMonthly) => patch({ miscMonthly })} unit="원" />
          </div>
          <Money label="보험에서 나오는 월 보장금액" value={s.monthlyBenefit} onChange={(monthlyBenefit) => patch({ monthlyBenefit })} />
          <p className="im-hint">기타 비용: 상급침실료, 간식비, 이미용, 진료·약제비, 소모품 등</p>
        </>}
        assume={<>
          <Select label="본인부담 구분" value={s.burden} options={BURDENS} onChange={(burden) => patch({ burden })} />
          <p className="im-hint">재가 {BURDEN_RATES[s.burden].home}%, 시설 {BURDEN_RATES[s.burden].facility}%를 본인이 냅니다.</p>
          <p className="im-hint">2026년 보건복지부 고시 금액입니다. 야간·휴일 가산은 넣지 않았고, 요양원은 요양보호사 1명이 2.1명 이하를 돌보는 시설 기준입니다.</p>
          <p className="im-hint">2027년에는 {GRADES.find((g) => g.id === s.grade)!.label} 재가 월 한도가 {won(CARE_LIMITS_2027[s.grade])}으로 오를 예정입니다(2026년 10월 의결). 2027년 이용분은 새 수가를 확인하세요.</p>
        </>}
      >
        <Answer label="고객이 매달 준비할 돈" value={won(r.remaining)} bad={r.remaining > 0}>
          {s.monthlyBenefit > 0 ? `본인 부담 ${won(r.customer)}에서 보험 보장 ${formatWon(s.monthlyBenefit)}을 뺀 금액입니다.` : "보험 보장금액을 넣으면 뺀 금액으로 보여 줍니다."}
        </Answer>
        {notice && <p className="im-warn">{notice}</p>}
        <Card title="계산 과정">
          <Rows rows={[
            [`${serviceName} 월 급여비용`, won(r.total), `${won(r.unitCost)} × ${r.days}${r.facility ? "일" : "회"}`],
            !r.facility && ["월 한도액", won(r.limit), r.extra ? `하루 8시간 이상, 월 15일 이상 이용해 ${r.extra}% 추가` : `${GRADES.find((g) => g.id === s.grade)!.label} 기준`],
            ["공단 지원", won(r.publicPay)],
            [`본인부담 ${r.burdenRate}%`, won(r.selfPay)],
            r.over > 0 && ["한도 초과", won(r.over), "넘은 금액은 전액 본인 부담"],
            ["식비·비급여·기타", won(r.nonCovered)],
            ["본인 부담 합계", won(r.customer)],
          ]} />
        </Card>
        <Card title="준비할 내용">
          <ul className="im-bullets">
            <li><b>매달 {won(r.remaining)} 준비</b><br />장기요양은 짧게 끝나지 않고 몇 년씩 이어질 수 있습니다.</li>
            <li><b>등급 신청</b><br />만 65세 이상이거나 65세 미만 노인성 질병이 있으면 국민건강보험공단에 신청할 수 있습니다. 의사 소견서가 필요하고 30일 이내에 결과가 나옵니다.</li>
            <li><b>비급여 대비</b><br />식비, 간식비, 이미용, 소모품은 급여와 별도입니다.</li>
            <li><b>간병·장기요양 보험 점검</b><br />1등급이 요양원에 30일 있으면 일반 대상자 본인부담만 {won(FACILITY_RATES.nursingHome["1"] * 30 * 0.2)}이고 식비는 따로 냅니다.</li>
          </ul>
        </Card>
        <Card title="등급별 안내">
          <ul className="im-rank plain">
            {GRADES.map((g) => (
              <li key={g.id}>
                <span><b>{g.label}</b><small>{g.desc}</small><small>{g.services}. 예: {g.example}</small></span>
                <span className="amt"><small>재가 월 한도</small><b>{won(CARE_LIMITS[g.id])}</b></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="신청부터 이용까지">
          <ol className="im-flow">{FLOW.map(([title, desc]) => <li key={title}><b>{title}</b><small>{desc}</small></li>)}</ol>
        </Card>
        <Card title="상담 자료">
          <div className="im-wrap">{RESOURCES.map((item) => <button key={item.image} type="button" className="im-chip" onClick={() => setImage(item)}>{item.title}</button>)}</div>
        </Card>
      </CalcLayout>
      {image && (
        <Modal wide title={image.title} onClose={() => setImage(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="im-figure"><img src={image.image} alt={image.title} /></div>
        </Modal>
      )}
    </>
  )
}
