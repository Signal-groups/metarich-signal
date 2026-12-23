"use client"
import { useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import Modal from "../../components/Modal"
import PremiumTierCard from "./PremiumTierCard"

// ══════════════════════════════════════════════════════════
// 타입
// ══════════════════════════════════════════════════════════
type MainTab = "health" | "death" | "saving" | "dollar"
type ViewTab = "company" | "coverage" | "cross"
type CompanyType = "생명" | "손해"
type CompanyFilter = "전체" | CompanyType
type PlanLevel = "min" | "standard" | "full"
type Disclosure = "standard" | "325" | "335" | "355" | "3105"
type AgeBandKey = "20s"|"30s"|"40s"|"50s"|"60s"|"70s"|"80s"
type JobGrade = "1"|"2"|"3"
type PayPeriod = 10|20|30
type ScopeType = "wide"|"narrow"|""

// ══════════════════════════════════════════════════════════
// 상수
// ══════════════════════════════════════════════════════════
const AGE_MAP: Record<AgeBandKey,number> = { "20s":25,"30s":35,"40s":45,"50s":55,"60s":65,"70s":75,"80s":80 }
const AGE_LABEL: Record<AgeBandKey,string> = { "20s":"20대","30s":"30대","40s":"40대","50s":"50대","60s":"60대","70s":"70대","80s":"80대" }
const PLAN_LABEL: Record<PlanLevel,string> = { min:"최소", standard:"표준", full:"여유" }
const PLAN_DESC: Record<PlanLevel,string> = { min:"핵심 진단비만 (암·뇌·심장)", standard:"진단비 전체 + 수술비", full:"진단비+수술비+간병·입원 풀커버" }
const DISC_LABEL: Record<Disclosure,string> = { standard:"표준체(일반고지)","325":"간편 3·2·5","335":"간편 3·3·5","355":"간편 3·5·5","3105":"간편 3·10·5" }
const PAY_FACTOR: Record<number,number> = { 10:1.28, 20:1.00, 30:0.82 }
const JOB_FACTOR: Record<JobGrade,number> = { "1":1.00,"2":1.10,"3":1.25 }
const f = (v:number) => `${Math.round(v).toLocaleString()}원`
const fm = (v:number) => `${v.toLocaleString()}만원`

// ══════════════════════════════════════════════════════════
// 보험사
// ══════════════════════════════════════════════════════════
type Company = { id:string; name:string; type:CompanyType; savingRate:number; refund5:number; refund7:number; refund10:number; uwNote:string }
const COMPANIES: Company[] = [
  { id:"meritz",   name:"메리츠화재",  type:"손해", savingRate:2.80, refund5:88, refund7:94,  refund10:101, uwNote:"간편고지 가장 유연 · 암담보 최저" },
  { id:"kb",       name:"KB손보",      type:"손해", savingRate:2.88, refund5:89, refund7:95,  refund10:102, uwNote:"암·유사암 경쟁력 · 간편고지 적극" },
  { id:"hyundai",  name:"현대해상",    type:"손해", savingRate:2.90, refund5:89, refund7:95,  refund10:102, uwNote:"암·뇌혈관 경쟁력 · 간편고지 유리" },
  { id:"db",       name:"DB손보",      type:"손해", savingRate:2.82, refund5:88, refund7:94,  refund10:101, uwNote:"뇌심장 업계 최저 수준" },
  { id:"sf",       name:"삼성화재",    type:"손해", savingRate:2.85, refund5:88, refund7:94,  refund10:101, uwNote:"수술비 계열 강세 · 표준 심사" },
  { id:"hanwhaF",  name:"한화손보",    type:"손해", savingRate:2.86, refund5:89, refund7:95,  refund10:102, uwNote:"전담보 중간 · 간편고지 중간" },
  { id:"heungkuk", name:"흥국생명",    type:"생명", savingRate:3.08, refund5:90, refund7:97,  refund10:104, uwNote:"뇌·심장 진단비 생보 최저 수준 · 간편고지 적극" },
  { id:"nonghyup", name:"농협손해보험", type:"손해", savingRate:2.87, refund5:88, refund7:95,  refund10:102, uwNote:"30대 건강담보 경쟁력 · 지역 네트워크 강세" },
  { id:"sl",       name:"삼성생명",    type:"생명", savingRate:3.05, refund5:91, refund7:97,  refund10:104, uwNote:"종신보험 최강 · 심사 엄격" },
  { id:"hl",       name:"한화생명",    type:"생명", savingRate:3.15, refund5:92, refund7:98,  refund10:105, uwNote:"질병사망 경쟁력 · 생보 표준심사" },
  { id:"kyobo",    name:"교보생명",    type:"생명", savingRate:3.00, refund5:90, refund7:97,  refund10:104, uwNote:"간병 강세 · 심사 엄격" },
  { id:"shinhan",  name:"신한라이프",  type:"생명", savingRate:3.18, refund5:91, refund7:99,  refund10:106, uwNote:"암진단비 경쟁력 · 간편고지 손보 수준" },
  { id:"kbLife",   name:"KB라이프",    type:"생명", savingRate:3.10, refund5:90, refund7:98,  refund10:105, uwNote:"뇌·심장·암 진단비 저렴 · 간편고지 적극" },
  { id:"mirae",    name:"미래에셋생명", type:"생명", savingRate:3.12, refund5:90, refund7:98,  refund10:105, uwNote:"암진단비 최저 수준 · 간편고지 유연" },
]

// ══════════════════════════════════════════════════════════
// 담보
// ══════════════════════════════════════════════════════════
type Coverage = {
  id:string; title:string; scope:ScopeType
  category:"암"|"뇌심장"|"수술"|"간병"|"사망"
  amount:Record<PlanLevel,number>; unit:string; baseRate:number
  checkPoint:string; rankNote:string
  sensitivityTags:("나이"|"성별"|"유병력")[]
  active:Record<PlanLevel,boolean>
}

const HEALTH_COV: Coverage[] = [
  { id:"cancer",      title:"암 진단비",           scope:"",       category:"암",     unit:"만원", baseRate:7.84,  active:{min:true,  standard:true,  full:true},  amount:{min:2000,standard:3000,full:5000},  sensitivityTags:["나이","유병력"], checkPoint:"면책90일·감액기간·유사암한도", rankNote:"40대: 미래에셋·신한·KB라이프 최저 / 50대↑: 생보가 손보 역전 / 유병력 시 격차 더 확대" },
  { id:"similar",     title:"유사암·소액암 진단비", scope:"",       category:"암",     unit:"만원", baseRate:3.61,  active:{min:false, standard:true,  full:true},  amount:{min:0,   standard:1000, full:2000}, sensitivityTags:["성별"],          checkPoint:"일반암 대비 지급금액 차이",   rankNote:"여성 60%↑·성별 따라 회사 순위 달라짐" },
  { id:"brain_wide",  title:"뇌혈관질환 진단비",    scope:"wide",   category:"뇌심장", unit:"만원", baseRate:9.76,  active:{min:true,  standard:true,  full:true},  amount:{min:1000,standard:1000,full:2000}, sensitivityTags:["나이","성별"],    checkPoint:"뇌출혈/뇌졸중/뇌혈관질환 구분", rankNote:"KB라이프·흥국생명 전 연령 최저 / 50대↑: DB손보 대비 격차 더 벌어짐 / 남성 50%↑" },
  { id:"brain_narrow",title:"뇌출혈 진단비",         scope:"narrow", category:"뇌심장", unit:"만원", baseRate:6.24,  active:{min:false, standard:true,  full:true},  amount:{min:0,   standard:1000, full:1000}, sensitivityTags:["나이","성별"],    checkPoint:"뇌혈관질환보다 좁은 범위",   rankNote:"광의(뇌혈관질환) 대비 30~40% 저렴" },
  { id:"heart_wide",  title:"허혈성심장질환 진단비", scope:"wide",   category:"뇌심장", unit:"만원", baseRate:8.64,  active:{min:true,  standard:true,  full:true},  amount:{min:1000,standard:1000,full:2000}, sensitivityTags:["나이","성별"],    checkPoint:"급성심근경색/허혈성심장질환 구분", rankNote:"KB라이프·흥국생명 전 연령 최저 / 50대↑: 손보와 격차 확대 / 남성 30%↑ 성별 차이 최대" },
  { id:"heart_narrow",title:"급성심근경색 진단비",   scope:"narrow", category:"뇌심장", unit:"만원", baseRate:5.25,  active:{min:false, standard:true,  full:true},  amount:{min:0,   standard:1000, full:1000}, sensitivityTags:["나이","성별"],    checkPoint:"허혈성심장질환보다 좁은 범위", rankNote:"광의(허혈성) 대비 35~45% 저렴" },
  { id:"surgery",     title:"질병수술비",            scope:"",       category:"수술",   unit:"만원", baseRate:150.96,active:{min:false, standard:true,  full:true},  amount:{min:0,   standard:30,   full:50},   sensitivityTags:["나이"],           checkPoint:"동일질병 반복지급·약관상 수술정의", rankNote:"나이 민감 낮음·현대해상·KB손보 강세" },
  { id:"nSurgery",    title:"N대수술비",             scope:"",       category:"수술",   unit:"만원", baseRate:4.59,  active:{min:false, standard:true,  full:true},  amount:{min:0,   standard:1000, full:2000}, sensitivityTags:["나이","성별"],    checkPoint:"포함/제외 수술 목록 확인",   rankNote:"삼성화재 손보 최저·나이 오를수록 생보·손보 격차" },
  { id:"cancerTreat", title:"암주요치료비",           scope:"",       category:"암",     unit:"만원", baseRate:7.93,  active:{min:false, standard:false, full:true},  amount:{min:0,   standard:0,    full:2000}, sensitivityTags:["나이","유병력"],  checkPoint:"치료인정범위·연간한도·지급횟수", rankNote:"메리츠 암 담보 전반 강세" },
  { id:"care",        title:"간병/재가 급여",         scope:"",       category:"간병",   unit:"만원", baseRate:81.42, active:{min:false, standard:false, full:true},  amount:{min:0,   standard:0,    full:100},  sensitivityTags:["나이","성별"],    checkPoint:"장기요양등급·갱신·지급기간",  rankNote:"나이 민감도 최고·60대 40대 대비 4배·생보 강세" },
]
const DEATH_COV: Coverage[] = [
  { id:"whole",       title:"종신보험",              scope:"",       category:"사망",   unit:"만원", baseRate:1.65, active:{min:false,standard:false,full:false},  amount:{min:5000,standard:10000,full:20000}, sensitivityTags:["나이","성별"], checkPoint:"해약환급금·저해약구조·수익자", rankNote:"대형생보(삼성·교보·한화) 유리·손보 가입 시 20%↑" },
  { id:"term",        title:"정기특약/정기보험",      scope:"",       category:"사망",   unit:"만원", baseRate:0.42, active:{min:false,standard:false,full:false},  amount:{min:5000,standard:10000,full:20000}, sensitivityTags:["나이","성별"], checkPoint:"만기 이후 보장 종료·갱신여부", rankNote:"신한라이프·KB라이프 정기 담보 강세" },
  { id:"diseaseDeath",title:"질병사망",              scope:"",       category:"사망",   unit:"만원", baseRate:0.72, active:{min:false,standard:false,full:false},  amount:{min:0,   standard:5000, full:10000}, sensitivityTags:["나이","성별","유병력"], checkPoint:"재해사망 제외여부·보험기간", rankNote:"생보 강세·유병력 시 손보가 오히려 유리한 역전 현상" },
]

// ══════════════════════════════════════════════════════════
// 계수 테이블
// ══════════════════════════════════════════════════════════
// 담보별 회사 경쟁력 계수 (나이 관계없이 담보 특성으로 결정)
// 각 담보별로 어느 회사가 강한지 반영 - CO_AGE와 곱해져 나이별 최저회사 결정
const COV_CO: Record<string,Record<string,number>> = {
  // 암진단비: 미래에셋/신한/KB라이프 저렴 → 손보 중간 → 교보/삼성생명 고가
  cancer:       {mirae:0.78,shinhan:0.80,kbLife:0.82,meritz:0.88,db:0.92,hyundai:0.94,kb:0.94,nonghyup:0.96,hanwhaF:0.99,sf:1.01,heungkuk:1.06,hl:1.08,sl:1.12,kyobo:1.18},
  similar:      {mirae:0.82,meritz:0.84,db:0.86,kb:0.88,hyundai:0.90,nonghyup:0.92,sf:0.94,hanwhaF:0.96,heungkuk:0.98,kbLife:1.00,shinhan:1.04,hl:1.08,sl:1.10,kyobo:1.16},
  // 뇌혈관: KB라이프/흥국생명 저렴 → DB손보 중간 → 교보/삼성 고가
  brain_wide:   {kbLife:0.78,heungkuk:0.80,db:0.87,nonghyup:0.90,hyundai:0.92,kb:0.93,meritz:0.96,sf:0.98,hanwhaF:1.01,mirae:1.04,shinhan:1.08,hl:1.10,sl:1.12,kyobo:1.20},
  brain_narrow: {kbLife:0.78,heungkuk:0.80,db:0.85,nonghyup:0.88,hyundai:0.90,kb:0.92,meritz:0.94,sf:0.96,hanwhaF:0.99,mirae:1.04,shinhan:1.08,hl:1.10,sl:1.12,kyobo:1.20},
  // 허혈성심장: KB라이프/흥국생명 저렴
  heart_wide:   {kbLife:0.78,heungkuk:0.80,db:0.86,nonghyup:0.88,meritz:0.91,kb:0.93,hyundai:0.95,sf:0.97,hanwhaF:1.01,mirae:1.02,shinhan:1.08,hl:1.10,sl:1.12,kyobo:1.20},
  heart_narrow: {kbLife:0.78,heungkuk:0.80,db:0.84,nonghyup:0.87,meritz:0.89,kb:0.91,hyundai:0.93,sf:0.95,hanwhaF:0.99,mirae:1.02,shinhan:1.08,hl:1.10,sl:1.12,kyobo:1.20},
  // 수술비: 손보 저렴 → 생보 고가
  surgery:      {hyundai:0.78,kb:0.80,sf:0.82,db:0.84,meritz:0.87,nonghyup:0.89,hanwhaF:0.91,heungkuk:0.93,kbLife:1.08,mirae:1.10,shinhan:1.10,sl:1.14,hl:1.14,kyobo:1.18},
  nSurgery:     {sf:0.80,db:0.83,kb:0.85,hyundai:0.87,meritz:0.90,nonghyup:0.92,hanwhaF:0.94,heungkuk:0.96,kbLife:1.04,shinhan:1.06,mirae:1.08,sl:1.10,hl:1.12,kyobo:1.14},
  // 암치료비: 메리츠/신한/KB라이프 강세
  cancerTreat:  {meritz:0.80,kbLife:0.83,shinhan:0.85,mirae:0.87,db:0.90,hyundai:0.92,kb:0.93,nonghyup:0.96,sf:0.98,hanwhaF:1.00,heungkuk:1.02,sl:1.06,hl:1.08,kyobo:1.12},
  // 간병: 생보 강세(교보/한화생명)
  care:         {kyobo:0.82,hl:0.84,sl:0.86,kbLife:0.88,shinhan:0.90,mirae:0.92,heungkuk:0.95,nonghyup:0.97,hanwhaF:1.04,sf:1.06,db:1.08,kb:1.10,hyundai:1.12,meritz:1.14},
  whole:        {sl:0.84,hl:0.86,kyobo:0.88,shinhan:0.90,kbLife:0.91,mirae:0.92,heungkuk:0.96,nonghyup:1.04,sf:1.10,hanwhaF:1.12,hyundai:1.14,db:1.16,kb:1.13,meritz:1.18},
  term:         {shinhan:0.82,kbLife:0.84,sl:0.86,hl:0.88,kyobo:0.90,mirae:0.92,heungkuk:0.96,nonghyup:1.02,sf:1.08,hanwhaF:1.12,hyundai:1.14,db:1.15,kb:1.13,meritz:1.16},
  diseaseDeath: {sl:0.84,hl:0.86,kyobo:0.88,shinhan:0.89,kbLife:0.90,mirae:0.91,heungkuk:0.96,nonghyup:1.00,sf:1.08,hanwhaF:1.12,hyundai:1.12,db:1.14,kb:1.12,meritz:1.15},
}
const AGE_F: Record<string,Record<AgeBandKey,number>> = {
  cancer:       {"20s":0.60,"30s":0.80,"40s":1.00,"50s":1.48,"60s":2.30,"70s":3.40,"80s":4.20},
  similar:      {"20s":0.65,"30s":0.85,"40s":1.00,"50s":1.30,"60s":1.78,"70s":2.30,"80s":2.80},
  brain_wide:   {"20s":0.45,"30s":0.68,"40s":1.00,"50s":1.68,"60s":2.92,"70s":4.50,"80s":5.80},
  brain_narrow: {"20s":0.42,"30s":0.65,"40s":1.00,"50s":1.58,"60s":2.70,"70s":4.10,"80s":5.30},
  heart_wide:   {"20s":0.40,"30s":0.65,"40s":1.00,"50s":1.76,"60s":3.18,"70s":5.10,"80s":6.80},
  heart_narrow: {"20s":0.38,"30s":0.62,"40s":1.00,"50s":1.65,"60s":2.95,"70s":4.70,"80s":6.20},
  surgery:      {"20s":0.75,"30s":0.88,"40s":1.00,"50s":1.24,"60s":1.58,"70s":2.00,"80s":2.50},
  nSurgery:     {"20s":0.55,"30s":0.77,"40s":1.00,"50s":1.43,"60s":2.12,"70s":3.20,"80s":4.20},
  cancerTreat:  {"20s":0.60,"30s":0.80,"40s":1.00,"50s":1.48,"60s":2.24,"70s":3.30,"80s":4.10},
  care:         {"20s":0.35,"30s":0.55,"40s":1.00,"50s":1.90,"60s":3.85,"70s":6.50,"80s":9.00},
  whole:        {"20s":0.55,"30s":0.72,"40s":1.00,"50s":1.54,"60s":2.62,"70s":4.00,"80s":5.50},
  term:         {"20s":0.48,"30s":0.65,"40s":1.00,"50s":1.50,"60s":2.45,"70s":3.80,"80s":5.20},
  diseaseDeath: {"20s":0.50,"30s":0.68,"40s":1.00,"50s":1.58,"60s":2.58,"70s":4.00,"80s":5.40},
}
const GENDER_F: Record<string,Record<string,number>> = {
  cancer:{남성:1.06,여성:0.96}, similar:{남성:0.80,여성:1.28},
  brain_wide:{남성:1.24,여성:0.82}, brain_narrow:{남성:1.22,여성:0.83},
  heart_wide:{남성:1.30,여성:0.77}, heart_narrow:{남성:1.28,여성:0.79},
  surgery:{남성:1.05,여성:0.97}, nSurgery:{남성:1.09,여성:0.93},
  cancerTreat:{남성:1.06,여성:0.96}, care:{남성:0.93,여성:1.10},
  whole:{남성:1.20,여성:0.85}, term:{남성:1.22,여성:0.83}, diseaseDeath:{남성:1.18,여성:0.87},
}
// 3·2·5 가장 비쌈(간편고지 가장 느슨) → 표준체 가장 저렴
// 순서: 3·2·5 > 3·3·5 > 3·5·5 > 3·10·5 > 표준체
const DISC_F: Record<string,Record<Disclosure,number>> = {
  meritz:  {standard:1.00,"325":1.38,"335":1.28,"355":1.20,"3105":1.12},
  kb:      {standard:1.00,"325":1.40,"335":1.30,"355":1.22,"3105":1.14},
  hyundai: {standard:1.00,"325":1.42,"335":1.32,"355":1.24,"3105":1.16},
  db:      {standard:1.00,"325":1.42,"335":1.32,"355":1.24,"3105":1.16},
  sf:      {standard:1.00,"325":1.44,"335":1.34,"355":1.26,"3105":1.18},
  hanwhaF: {standard:1.00,"325":1.44,"335":1.34,"355":1.26,"3105":1.18},
  heungkuk:{standard:1.00,"325":1.46,"335":1.36,"355":1.28,"3105":1.20},
  nonghyup:{standard:1.00,"325":1.40,"335":1.30,"355":1.22,"3105":1.14},
  sl:      {standard:1.00,"325":1.50,"335":1.40,"355":1.30,"3105":1.20},
  hl:      {standard:1.00,"325":1.48,"335":1.38,"355":1.28,"3105":1.18},
  kyobo:   {standard:1.00,"325":1.52,"335":1.42,"355":1.32,"3105":1.22},
  shinhan: {standard:1.00,"325":1.46,"335":1.36,"355":1.26,"3105":1.16},
  kbLife:  {standard:1.00,"325":1.48,"335":1.38,"355":1.28,"3105":1.18},
  mirae:   {standard:1.00,"325":1.46,"335":1.36,"355":1.28,"3105":1.18},
}

// ══════════════════════════════════════════════════════════
// 나이대별 회사 경쟁력 조정 (나이에 따라 회사 순위가 달라지는 핵심)
// 1.0=유지, 0.9=10%저렴, 1.1=10%비쌈 — COV_CO에 곱해짐
// ══════════════════════════════════════════════════════════
const CO_AGE_ADJ: Partial<Record<string,Partial<Record<string,Partial<Record<AgeBandKey,number>>>>>> = {
  // 뇌심장: KB라이프·흥국생명 → 고령일수록 큰 강점 / DB손보 → 고령일수록 불리
  brain_wide: {
    kbLife:   {"20s":1.18,"30s":1.10,"40s":1.00,"50s":0.88,"60s":0.80,"70s":0.76,"80s":0.74},
    heungkuk: {"20s":1.14,"30s":1.08,"40s":1.00,"50s":0.90,"60s":0.82,"70s":0.78,"80s":0.76},
    db:       {"20s":0.92,"30s":0.95,"40s":1.00,"50s":1.06,"60s":1.12,"70s":1.16,"80s":1.20},
    sf:       {"20s":0.94,"30s":0.97,"40s":1.00,"50s":1.05,"60s":1.10,"70s":1.13,"80s":1.16},
    hyundai:  {"20s":0.93,"30s":0.96,"40s":1.00,"50s":1.05,"60s":1.11,"70s":1.15,"80s":1.18},
  },
  brain_narrow: {
    kbLife:   {"20s":1.16,"30s":1.08,"40s":1.00,"50s":0.89,"60s":0.82,"70s":0.78,"80s":0.76},
    heungkuk: {"20s":1.12,"30s":1.06,"40s":1.00,"50s":0.91,"60s":0.83,"70s":0.80,"80s":0.78},
    db:       {"20s":0.93,"30s":0.96,"40s":1.00,"50s":1.05,"60s":1.10,"70s":1.14,"80s":1.18},
  },
  heart_wide: {
    kbLife:   {"20s":1.18,"30s":1.10,"40s":1.00,"50s":0.88,"60s":0.80,"70s":0.76,"80s":0.74},
    heungkuk: {"20s":1.14,"30s":1.08,"40s":1.00,"50s":0.90,"60s":0.82,"70s":0.78,"80s":0.76},
    db:       {"20s":0.92,"30s":0.95,"40s":1.00,"50s":1.06,"60s":1.12,"70s":1.16,"80s":1.20},
  },
  heart_narrow: {
    kbLife:   {"20s":1.16,"30s":1.08,"40s":1.00,"50s":0.89,"60s":0.82,"70s":0.78,"80s":0.76},
    heungkuk: {"20s":1.12,"30s":1.06,"40s":1.00,"50s":0.91,"60s":0.83,"70s":0.80,"80s":0.78},
  },
  // 암진단비: 신한·미래에셋·KB라이프 → 50대↑ 큰 강점 / 손보 → 고령 불리
  cancer: {
    shinhan:  {"20s":1.18,"30s":1.10,"40s":1.00,"50s":0.89,"60s":0.82,"70s":0.79,"80s":0.78},
    mirae:    {"20s":1.16,"30s":1.08,"40s":1.00,"50s":0.90,"60s":0.83,"70s":0.80,"80s":0.79},
    kbLife:   {"20s":1.14,"30s":1.06,"40s":1.00,"50s":0.91,"60s":0.84,"70s":0.81,"80s":0.80},
    meritz:   {"20s":0.93,"30s":0.96,"40s":1.00,"50s":1.06,"60s":1.12,"70s":1.16,"80s":1.20},
    hyundai:  {"20s":0.92,"30s":0.95,"40s":1.00,"50s":1.07,"60s":1.14,"70s":1.18,"80s":1.22},
    db:       {"20s":0.93,"30s":0.96,"40s":1.00,"50s":1.06,"60s":1.11,"70s":1.15,"80s":1.19},
  },
  // 수술비: 손보 전 연령 강세, 고령에서 현대해상·KB손보 더 유리
  surgery: {
    hyundai:  {"20s":1.00,"30s":0.98,"40s":1.00,"50s":0.96,"60s":0.92,"70s":0.90,"80s":0.89},
    kb:       {"20s":0.99,"30s":0.98,"40s":1.00,"50s":0.97,"60s":0.93,"70s":0.91,"80s":0.90},
    kyobo:    {"20s":0.96,"30s":0.98,"40s":1.00,"50s":1.03,"60s":1.06,"70s":1.08,"80s":1.10},
  },
}

// ══════════════════════════════════════════════════════════
// 보험료 계산
// ══════════════════════════════════════════════════════════
function calcPrem(co:Company, cov:Coverage, ab:AgeBandKey, gender:string, disc:Disclosure, job:JobGrade, pay:PayPeriod, amt?:number):number {
  const amount = amt ?? cov.amount["standard"]
  if (amount <= 0) return 0
  const af = AGE_F[cov.id]?.[ab] ?? 1.0
  const gf = GENDER_F[cov.id]?.[gender] ?? 1.0
  const df = DISC_F[co.id]?.[disc] ?? 1.0
  const cf = COV_CO[cov.id]?.[co.id] ?? 1.0
  const acf = CO_AGE_ADJ[cov.id]?.[co.id]?.[ab] ?? 1.0
  const jf = JOB_FACTOR[job]
  const pf = PAY_FACTOR[pay] ?? 1.0
  return Math.round(amount * cov.baseRate * af * gf * df * cf * acf * jf * pf)
}
function coTotal(co:Company, covs:Coverage[], pl:PlanLevel, overrides:Record<string,number>, ab:AgeBandKey, gender:string, disc:Disclosure, job:JobGrade, pay:PayPeriod):number {
  return covs.filter(c=>c.active[pl]).reduce((s,c)=>s+calcPrem(co,c,ab,gender,disc,job,pay,overrides[c.id]??c.amount[pl]),0)
}
function crossTotal2(c1:Company, c2:Company, covs:Coverage[], pl:PlanLevel, overrides:Record<string,number>, ab:AgeBandKey, gender:string, disc:Disclosure, job:JobGrade, pay:PayPeriod):number {
  return covs.filter(c=>c.active[pl]).reduce((s,c)=>{
    const amt = overrides[c.id]??c.amount[pl]; if(amt<=0) return s
    return s+Math.min(calcPrem(c1,c,ab,gender,disc,job,pay,amt), calcPrem(c2,c,ab,gender,disc,job,pay,amt))
  },0)
}
function refundRate(co:Company, yr:number, payYrs:number):number {
  if(yr<=1) return Math.max(0, 18+co.refund5*0.06)
  if(yr<=5) return Math.max(0, co.refund5*(yr/5))
  if(yr<=7) return co.refund5+((co.refund7-co.refund5)*(yr-5))/2
  if(yr<=10) return co.refund7+((co.refund10-co.refund7)*(yr-7))/3
  return co.refund10+Math.min(65,(yr-10)*(co.savingRate*0.72))+(payYrs<=10?8:payYrs<=20?4:2)
}

// ══════════════════════════════════════════════════════════
// 메인 컴포넌트
// ══════════════════════════════════════════════════════════
export default function PremiumComparePage() {
  const [mainTab, setMainTab]     = useState<MainTab>("health")
  const [viewTab, setViewTab]     = useState<ViewTab>("company")
  const [ageBand, setAgeBand]     = useState<AgeBandKey>("40s")
  const [gender,  setGender]      = useState("남성")
  const [jobGrade,setJobGrade]    = useState<JobGrade>("1")
  const [disc,    setDisc]        = useState<Disclosure>("standard")
  const [planLv,  setPlanLv]      = useState<PlanLevel>("standard")
  const [coFilter,setCoFilter]    = useState<CompanyFilter>("전체")
  const [payPeriod,setPayPeriod]  = useState<PayPeriod>(20)
  const [monthlySav,setMonthlySav]= useState(300000)
  const [overrides,setOverrides]  = useState<Record<string,number>>({})
  const [condOpen, setCondOpen]   = useState(false)
  const [showDiscPopup, setShowDiscPopup] = useState(false)

  const coverages = mainTab==="death" ? DEATH_COV : HEALTH_COV
  const visibleCos = useMemo(()=>COMPANIES.filter(c=>coFilter==="전체"||c.type===coFilter),[coFilter])

  const handlePlan = (lv:PlanLevel)=>{ setPlanLv(lv); setOverrides({}) }

  // 담보 행 계산
  const rows = useMemo(()=>coverages.map(cov=>{
    const active = cov.active[planLv]
    const a = overrides[cov.id]??cov.amount[planLv]
    const prems = visibleCos.map(co=>({ co, prem: active&&a>0 ? calcPrem(co,cov,ageBand,gender,disc,jobGrade,payPeriod,a) : 0 }))
    const valid = prems.filter(p=>p.prem>0).sort((a,b)=>a.prem-b.prem)
    return { cov, active, amount:a, prems, best:valid[0], worst:valid[valid.length-1], sorted:valid }
  }),[coverages,planLv,overrides,visibleCos,ageBand,gender,disc,jobGrade,payPeriod])

  // 회사별 합계
  const coTotals = useMemo(()=>visibleCos.map(co=>({
    co, total:coTotal(co,coverages,planLv,overrides,ageBand,gender,disc,jobGrade,payPeriod)
  })).sort((a,b)=>a.total-b.total),[visibleCos,coverages,planLv,overrides,ageBand,gender,disc,jobGrade,payPeriod])

  // 교차설계 (전사 최저)
  const crossBest = rows.reduce((s,r)=>s+(r.best?.prem??0),0)
  const bestSingle = coTotals[0]

  // 경우의 수
  const cases = useMemo(()=>{
    const arr:{ label:string; sublabel:string; total:number }[]=[]
    // 단독
    coTotals.forEach(ct=>{
      if(ct.total>0) arr.push({ label:`${ct.co.name} 단독`, sublabel:ct.co.type, total:ct.total })
    })
    // 2사 교차
    for(let i=0;i<Math.min(visibleCos.length,3);i++){
      for(let j=i+1;j<Math.min(visibleCos.length,3);j++){
        const t = crossTotal2(visibleCos[i],visibleCos[j],coverages,planLv,overrides,ageBand,gender,disc,jobGrade,payPeriod)
        if(t>0) arr.push({ label:`${visibleCos[i].name} + ${visibleCos[j].name}`, sublabel:"2사 교차", total:t })
      }
    }
    // 전사 교차
    if(crossBest>0) arr.push({ label:"전사 최적 교차설계", sublabel:`${visibleCos.length}개사 담보별 최저 조합`, total:crossBest })
    return arr.sort((a,b)=>a.total-b.total)
  },[coTotals,visibleCos,coverages,planLv,overrides,ageBand,gender,disc,jobGrade,payPeriod,crossBest])

  const saving = bestSingle ? Math.max(bestSingle.total-crossBest,0) : 0
  const worstSingle = coTotals.length > 1 ? coTotals[coTotals.length-1] : undefined
  const companySpread = worstSingle && bestSingle ? worstSingle.total - bestSingle.total : 0

  // 저축
  const savResults = useMemo(()=>COMPANIES.filter(c=>c.type==="생명").map(co=>{
    const r=co.savingRate/100/12, m=payPeriod*12
    const fv=monthlySav*((Math.pow(1+r,m)-1)/r)
    return {co, fv, pension:fv/240}
  }).sort((a,b)=>b.fv-a.fv),[monthlySav,payPeriod])

  const empty = !coTotals.some(t=>t.total>0)

  return (
    <div className="im im-page">
      <header className="im-page-head">
        <div>
          <h1>보험료 비교</h1>
          <p>회사별, 담보별 예상 보험료를 비교하고 가장 낮은 조합을 찾습니다.</p>
        </div>
        <button type="button" className="im-btn" onClick={()=>{ if(window.opener){ window.opener.focus(); window.close(); } else { window.location.href = window.location.origin + "/dashboard"; } }}>대시보드</button>
      </header>

      <nav className="im-tabs four" aria-label="보험 유형">
        {([["health","건강보험"],["death","종신·사망"],["saving","단기납·저축"],["dollar","달러보험"]] as [MainTab,string][]).map(([id,l])=>(
          <button key={id} type="button" className={mainTab===id?"on":""} aria-pressed={mainTab===id} onClick={()=>setMainTab(id)}>{l}</button>
        ))}
      </nav>

      <div className="im-split">
        {/* ── 고객 조건 ── */}
        <section className={`im-card im-fold${condOpen?" open":""}`}>
          <button type="button" className="im-fold-head" aria-expanded={condOpen} onClick={()=>setCondOpen(o=>!o)}>
            <span><b>고객 조건</b><small>{AGE_LABEL[ageBand]} {gender} · {payPeriod}년납 · {DISC_LABEL[disc]} · {jobGrade}급</small></span>
            <ChevronDown size={20} className="chev" />
          </button>
          <div className="im-fold-body">
            <label className="im-label" htmlFor="pc-age">나이대</label>
            <select id="pc-age" className="im-input" value={ageBand} onChange={e=>setAgeBand(e.target.value as AgeBandKey)}>
              {(Object.keys(AGE_LABEL) as AgeBandKey[]).map(k=><option key={k} value={k}>{AGE_LABEL[k]} ({AGE_MAP[k]}세)</option>)}
            </select>
            <Pick label="성별" value={gender} options={[["남성","남성"],["여성","여성"]]} onChange={setGender}/>
            <Pick label="납입기간" value={payPeriod} options={[[10,"10년"],[20,"20년"],[30,"30년"]]} onChange={v=>setPayPeriod(v as PayPeriod)}/>
            <label className="im-label" htmlFor="pc-disc">고지유형</label>
            <select id="pc-disc" className="im-input" value={disc} onChange={e=>setDisc(e.target.value as Disclosure)}>
              {(Object.keys(DISC_LABEL) as Disclosure[]).map(d=><option key={d} value={d}>{DISC_LABEL[d]}</option>)}
            </select>
            <Pick label="직업급수" value={jobGrade} options={[["1","1급"],["2","2급"],["3","3급"]]} onChange={v=>setJobGrade(v as JobGrade)}/>
            <Pick label="보험사" value={coFilter} options={[["전체","전체"],["손해","손해"],["생명","생명"]]} onChange={v=>setCoFilter(v as CompanyFilter)}/>
          </div>
        </section>

        <div className="im-stack">
          {(mainTab==="health"||mainTab==="death") && (<>
            <section className="im-card">
              <Pick label="보장 수준" value={planLv} options={(["min","standard","full"] as PlanLevel[]).map(lv=>[lv,PLAN_LABEL[lv]])} onChange={v=>handlePlan(v as PlanLevel)}/>
              <p className="im-hint">{PLAN_DESC[planLv]}</p>
              {!empty && (
                <details className="im-more">
                  <summary>담보금액 직접 조정{Object.keys(overrides).length>0 && ` (${Object.keys(overrides).length}개 변경)`}</summary>
                  <div className="im-amounts wide">
                    {coverages.filter(c=>c.active[planLv]).map(cov=>(
                      <label key={cov.id} className="im-amount">
                        <span title={cov.title}>{cov.title}</span>
                        <input className="im-input" type="number" inputMode="numeric" min={0} step={100} value={overrides[cov.id]??cov.amount[planLv]}
                          onChange={e=>{const v=Math.max(0,Number(e.target.value)||0); setOverrides(p=>{const next={...p}; if(v===cov.amount[planLv]) delete next[cov.id]; else next[cov.id]=v; return next})}}/>
                        <i>{cov.unit}</i>
                      </label>
                    ))}
                  </div>
                  <button type="button" className="im-link" onClick={()=>setOverrides({})}>기본값으로 되돌리기</button>
                </details>
              )}
            </section>

            {empty ? (
              <div className="im-card im-empty">
                <b>비교할 담보가 없습니다</b>
                <p>{mainTab==="death" ? "종신·사망 담보는 보장 수준 설정에 아직 연결되지 않아 계산되지 않습니다." : "담보금액이나 보장 수준을 다시 골라 주세요."}</p>
              </div>
            ) : (<>
              <dl className="im-card im-stats three">
                <div><dt>한 회사로 최저</dt><dd>{f(bestSingle.total)}</dd><dt>{bestSingle.co.name}</dt></div>
                <div><dt>나눠 가입하면</dt><dd>{f(crossBest)}</dd><dt>월 {f(saving)} 절감</dt></div>
                <div><dt>회사 간 차이</dt><dd>{f(companySpread)}</dd><dt>최고 - 최저</dt></div>
              </dl>

              <nav className="im-seg small wide" aria-label="보기 방식">
                {([["company","회사별"],["coverage","담보별"],["cross","조합별"]] as [ViewTab,string][]).map(([v,l])=>(
                  <button key={v} type="button" className={viewTab===v?"on":""} aria-pressed={viewTab===v} onClick={()=>setViewTab(v)}>{l}</button>
                ))}
              </nav>

              {viewTab==="company" && <CompanyView totals={coTotals} rows={rows} months={payPeriod*12} crossBest={crossBest}/>}
              {viewTab==="coverage" && <CoverageView rows={rows}/>}
              {viewTab==="cross" && <CasesView cases={cases} crossBest={crossBest} rows={rows} payPeriod={payPeriod}/>}
            </>)}

            {mainTab==="health" && <PremiumTierCard onShowDisclosure={()=>setShowDiscPopup(true)}/>}
          </>)}

          {mainTab==="saving" && <SavingView results={savResults} monthly={monthlySav} setMonthly={setMonthlySav} payYrs={payPeriod}/>}
          {mainTab==="dollar" && <DollarView ageBand={ageBand} gender={gender} payPeriod={payPeriod}/>}

          <p className="im-warn">
            위 보험료 비교는 나이·성별·인수기준 기반의 <strong>방향성 예시</strong>입니다. 개인의 직업·성별·병력에 따라 실제 설계 결과와 다를 수 있습니다.
            실제 보험료는 산출일·심사결과·약관개정에 따라 달라지며, 이 도구는 담보별 회사 조합을 보여 주는 <strong>상담 보조 도구</strong>입니다.
          </p>
        </div>
      </div>

      {showDiscPopup && (
        <Modal title="고지 유형별 보험료 차이" desc="기준이 느슨할수록 보험료가 올라갑니다." onClose={()=>setShowDiscPopup(false)}>
          <ol className="im-levels">
            {DISC_LEVELS.map(item=>(
              <li key={item.label}>
                <div><b>{item.label}</b><small>{item.sublabel}</small><strong>{item.badge}</strong></div>
                <span className="bar"><i style={{width:item.barW}}/></span>
                <p>{item.desc}</p>
                <p className="im-hint">대상: {item.qualify}</p>
              </li>
            ))}
          </ol>
          <p className="im-hint">실제 보험료는 나이·성별·보험사별로 상이하며, 위 수치는 40대 기준 방향성 예시입니다.</p>
        </Modal>
      )}
    </div>
  )
}

const DISC_LEVELS = [
  { label:"건강고지형", sublabel:"표준체 일반고지", badge:"기준", barW:"42%", desc:"건강에 이상이 없는 표준 가입자. 모든 담보 정상 가입 가능", qualify:"건강 이력 없는 일반인" },
  { label:"표준형 간편고지", sublabel:"간편 3·10·5", badge:"+12~22%", barW:"57%", desc:"10년 이내 입원 이력만 없으면 가입 가능, 기준 완화", qualify:"경미한 과거 치료 이력 있는 분" },
  { label:"경증간편형", sublabel:"간편 3·5·5", badge:"+20~32%", barW:"70%", desc:"5년 이내 입원 이력만 확인. 경증 질환자도 가입 가능", qualify:"고혈압·당뇨 경증 등 유병자" },
  { label:"유병자보험", sublabel:"간편 3·3·5", badge:"+28~42%", barW:"83%", desc:"3년 이내 입원 3회 이하면 가입 시도 가능, 보험료 높음", qualify:"중증 만성질환자" },
  { label:"초간편", sublabel:"간편 3·2·5", badge:"+38~52%", barW:"100%", desc:"2년 이내 입원 이력만 없으면 가입 가능. 가장 느슨한 기준", qualify:"기존 거절 이력 있는 분도 시도 가능" },
]

function Pick<T extends string|number>({ label, value, options, onChange }: { label:string; value:T; options:[T,string][]; onChange:(v:T)=>void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="im-label">{label}</p>
      <div className="im-types auto">
        {options.map(([v,l])=><button key={v} type="button" className={value===v?"on":""} aria-pressed={value===v} onClick={()=>onChange(v)}>{l}</button>)}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════
// 회사별 비교
// ══════════════════════════════════════════════════════════
function CompanyView({ totals, rows, months, crossBest }: {
  totals:{co:Company;total:number}[]
  rows:{cov:Coverage;best?:{co:Company;prem:number}}[]
  months:number; crossBest:number
}) {
  return (
    <section className="im-card">
      <div className="im-card-head"><h2>회사별 월 보험료</h2><span className="im-hint">낮은 순</span></div>
      <ol className="im-rank">
        <li className="best">
          <span className="im-type">조합</span>
          <span><b>담보별 최저 회사 조합</b><small>총 납입 {f(crossBest*months)}</small></span>
          <span className="amt"><b>{f(crossBest)}</b><small>비교 기준</small></span>
        </li>
        {totals.map((item,i)=>{
          const strong=rows.filter(r=>r.best?.co.id===item.co.id).map(r=>r.cov.title)
          return (
            <li key={item.co.id}>
              <span className="im-type">{i+1}</span>
              <span><b>{item.co.name}</b><small>{item.co.type} · 총 납입 {f(item.total*months)}</small><small>{strong.length ? `최저 담보: ${strong.slice(0,2).join(", ")}` : item.co.uwNote}</small></span>
              <span className="amt"><b>{f(item.total)}</b><small>{item.total>crossBest ? `+${f(item.total-crossBest)}` : "조합과 같음"}</small></span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// 담보별 범위
// ══════════════════════════════════════════════════════════
function CoverageView({ rows }: {
  rows:{cov:Coverage;active:boolean;amount:number;best?:{co:Company;prem:number};worst?:{co:Company;prem:number};sorted:{co:Company;prem:number}[]}[]
}) {
  const [exp,setExp]=useState<string|null>(null)
  return (
    <section className="im-stack">
      <div className="im-result-head"><h2>담보별 최저와 최고</h2><span>누르면 전체 순위</span></div>
      <div className="im-rows">
        {rows.filter(r=>r.active&&r.best&&r.worst).map(row=>{
          const open=exp===row.cov.id
          return (
            <article key={row.cov.id} className={`im-row${open?" open":""}`}>
              <button type="button" className="im-row-head cov" aria-expanded={open} onClick={()=>setExp(open?null:row.cov.id)}>
                <span className="im-row-main"><b>{row.cov.title}</b><small>{fm(row.amount)} · {row.best!.co.name} 최저</small></span>
                <span className="im-row-amt"><b>{f(row.best!.prem)}</b><small>최고 {f(row.worst!.prem)}</small></span>
                <ChevronDown size={18} className="chev" />
              </button>
              {open && (
                <div className="im-row-body">
                  <p>{row.cov.rankNote}</p>
                  <p className="im-hint">확인할 점: {row.cov.checkPoint}. {row.cov.sensitivityTags.join(", ")}에 따라 보험료 차이가 큽니다.</p>
                  <dl className="im-pay">
                    {row.sorted.map((item,i)=><div key={item.co.id}><dt>{i+1}위 {item.co.name}</dt><dd>{f(item.prem)}</dd></div>)}
                  </dl>
                </div>
              )}
            </article>
          )
        })}
      </div>
      <p className="im-hint">뇌혈관질환처럼 보장 범위가 넓은 담보(광의)는 뇌출혈 같은 좁은 담보(협의)보다 보험료가 높습니다.</p>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// 조합별 비교 + 담보별 선택 회사
// ══════════════════════════════════════════════════════════
function CasesView({ cases, crossBest, rows, payPeriod }: {
  cases:{label:string;sublabel:string;total:number}[]
  crossBest:number; payPeriod:number
  rows:{cov:Coverage;active:boolean;amount:number;best?:{co:Company;prem:number}}[]
}) {
  const minVal = cases[0]?.total??0
  const crossRows = rows.filter(r=>r.active&&(r.best?.prem??0)>0)
  return (<>
    <section className="im-card">
      <div className="im-card-head"><h2>담보별 최저 회사 조합</h2><span className="im-hint">{f(crossBest)}</span></div>
      <dl className="im-pay">
        {crossRows.map(row=><div key={row.cov.id}><dt>{row.cov.title}<small>{fm(row.amount)} · {row.best?.co.name}</small></dt><dd>{f(row.best?.prem??0)}</dd></div>)}
        <div className="sum"><dt>월 합계</dt><dd>{f(crossBest)}</dd></div>
      </dl>
    </section>
    <section className="im-card">
      <div className="im-card-head"><h2>가입 방법별 월 보험료</h2><span className="im-hint">낮은 순</span></div>
      <ol className="im-rank">
        {cases.map((c,i)=>(
          <li key={c.label} className={i===0?"best":""}>
            <span className="im-type">{i+1}</span>
            <span><b>{c.label}</b><small>{c.sublabel} · 총 납입 {f(c.total*payPeriod*12)}</small></span>
            <span className="amt"><b>{f(c.total)}</b><small>{i===0?"최저":`+${f(c.total-minVal)}`}</small></span>
          </li>
        ))}
      </ol>
    </section>
  </>)
}

// ══════════════════════════════════════════════════════════
// 저축성
// ══════════════════════════════════════════════════════════
type ShortPayWholeLifeProduct = {
  rank: number
  company: string
  product: string
  paidUpRate: number
  year10Rate: number
}

const SHORT_PAY_WHOLE_LIFE_JUNE: Record<5 | 7, ShortPayWholeLifeProduct[]> = {
  7: [
    { rank: 1, company: "메트라이프", product: "백만인을위한달러종신", paidUpRate: 99.7, year10Rate: 124.8 },
    { rank: 2, company: "ABL생명", product: "THE드림종신", paidUpRate: 100.0, year10Rate: 117.6 },
    { rank: 2, company: "하나생명", product: "하나로THE연결된종신", paidUpRate: 100.0, year10Rate: 117.6 },
    { rank: 2, company: "동양생명", product: "우리WON알뜰플러스종신", paidUpRate: 100.0, year10Rate: 117.6 },
    { rank: 2, company: "라이나생명", product: "THE채우는종신", paidUpRate: 99.9, year10Rate: 117.6 },
    { rank: 2, company: "신한라이프", product: "모아더드림Plus", paidUpRate: 90.0, year10Rate: 117.6 },
    { rank: 7, company: "iMlife", product: "당당한 인생종신", paidUpRate: 99.7, year10Rate: 117.4 },
    { rank: 8, company: "한화생명", product: "H종신", paidUpRate: 100.0, year10Rate: 117.2 },
    { rank: 9, company: "교보생명", product: "K-실속종신", paidUpRate: 100.0, year10Rate: 117.0 },
    { rank: 10, company: "DB생명", product: "뉴-알차고행복한PLUS", paidUpRate: 99.9, year10Rate: 116.5 },
  ],
  5: [
    { rank: 1, company: "메트라이프", product: "백만인을위한달러종신", paidUpRate: 98.3, year10Rate: 124.9 },
    { rank: 2, company: "KB라이프", product: "KB약속플러스종신", paidUpRate: 99.9, year10Rate: 121.0 },
    { rank: 3, company: "ABL생명", product: "THE드림종신", paidUpRate: 98.2, year10Rate: 120.5 },
    { rank: 3, company: "푸본현대", product: "MAX종신보험 원픽", paidUpRate: 96.9, year10Rate: 120.5 },
    { rank: 3, company: "하나생명", product: "하나로THE연결된종신", paidUpRate: 96.0, year10Rate: 120.5 },
    { rank: 3, company: "신한라이프", product: "모아더드림Plus", paidUpRate: 90.0, year10Rate: 120.5 },
    { rank: 7, company: "iMlife", product: "당당한 인생종신", paidUpRate: 99.7, year10Rate: 120.4 },
    { rank: 8, company: "교보생명", product: "K-실속종신", paidUpRate: 99.5, year10Rate: 120.2 },
    { rank: 9, company: "한화생명", product: "H종신", paidUpRate: 99.3, year10Rate: 120.0 },
    { rank: 10, company: "KDB생명", product: "더블찬스2", paidUpRate: 96.7, year10Rate: 117.8 },
  ],
}

function ShortPayWholeLifeJuneTable() {
  const [years, setYears] = useState<5|7>(7)
  return (
    <section className="im-card">
      <div className="im-card-head"><h2>단기납 종신보험 환급률</h2><span className="im-badge">2026년 6월 기준</span></div>
      <Pick label="납입기간" value={years} options={[[7,"7년납"],[5,"5년납"]]} onChange={setYears}/>
      <ol className="im-rank">
        {SHORT_PAY_WHOLE_LIFE_JUNE[years].map(item=>(
          <li key={`${item.company}-${item.product}`}>
            <span className="im-type">{item.rank}</span>
            <span><b>{item.company}</b><small>{item.product}</small></span>
            <span className="amt"><b>{item.year10Rate.toFixed(1)}%</b><small>완납 때 {item.paidUpRate.toFixed(1)}%</small></span>
          </li>
        ))}
      </ol>
      <p className="im-hint">큰 숫자는 10년 시점 환급률입니다. 업로드 자료 기준이며 지금 판매 조건은 각 회사에 확인하세요.</p>
    </section>
  )
}

function SavingView({ results, monthly, setMonthly, payYrs }: {results:{co:Company;fv:number;pension:number}[];monthly:number;setMonthly:(v:number)=>void;payYrs:number}) {
  const months=payYrs*12
  const yrs=[1,2,3,5,7,10,15,20,25,30]
  const matrix=yrs.map(yr=>{
    const cells=results.map(r=>({co:r.co,amount:monthly*Math.min(yr,payYrs)*12*(refundRate(r.co,yr,payYrs)/100),rate:refundRate(r.co,yr,payYrs)}))
    return {yr,cells,max:Math.max(...cells.map(c=>c.amount))}
  })
  return (<>
    <ShortPayWholeLifeJuneTable />
    <section className="im-card">
      <div className="im-card-head"><h2>저축성 적립액 비교</h2></div>
      <label className="im-amount">
        <span>월 납입액</span>
        <input className="im-input" type="number" inputMode="numeric" min={0} step={10000} value={monthly} onChange={e=>setMonthly(Math.max(0,Number(e.target.value)||0))}/>
        <i>원</i>
      </label>
      <p className="im-hint">{payYrs}년 동안 총 {f(monthly*months)}을 냅니다. 납입기간은 고객 조건에서 바꿉니다.</p>
      <ol className="im-rank">
        {results.map((r,i)=>(
          <li key={r.co.id}>
            <span className="im-type">{i+1}</span>
            <span><b>{r.co.name}</b><small>예시이율 {r.co.savingRate}% · 월연금 {f(r.pension)}</small><small>환급률 5년 {r.co.refund5}% · 7년 {r.co.refund7}% · 10년 {r.co.refund10}%</small></span>
            <span className="amt"><b>{f(r.fv)}</b><small>적립액</small></span>
          </li>
        ))}
      </ol>
    </section>
    <section className="im-card">
      <div className="im-card-head"><h2>연차별 해약환급금</h2><span className="im-hint">옆으로 밀어 보기</span></div>
      <div className="im-xscroll">
        <table className="im-table matrix">
          <thead><tr><th>연차</th>{results.map(r=><th key={r.co.id}>{r.co.name}</th>)}</tr></thead>
          <tbody>
            {matrix.map(row=>(
              <tr key={row.yr}>
                <th>{row.yr}년</th>
                {row.cells.map(cell=><td key={cell.co.id} className={cell.amount>0&&cell.amount===row.max?"top":""}>{f(cell.amount)}<small>{cell.rate.toFixed(1)}%</small></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  </>)
}

// ══════════════════════════════════════════════════════════
// 달러 상품
// ══════════════════════════════════════════════════════════
type DollarProd={id:string;name:string;company:string;type:string;base:Record<AgeBandKey,Record<"남성"|"여성",number>>;r10:number;r20:number;r30:number;pension:number;note:string}
const DOLLAR_PRODS:DollarProd[]=[
  {id:"sl_w",name:"삼성 달러종신",company:"삼성생명",type:"달러종신",base:{"20s":{"남성":48000,"여성":41000},"30s":{"남성":62000,"여성":53000},"40s":{"남성":88000,"여성":74000},"50s":{"남성":138000,"여성":114000},"60s":{"남성":220000,"여성":178000},"70s":{"남성":0,"여성":0},"80s":{"남성":0,"여성":0}},r10:82,r20:104,r30:138,pension:380,note:"삼성생명 공시이율 달러종신"},
  {id:"hl_w",name:"한화 달러종신",company:"한화생명",type:"달러종신",base:{"20s":{"남성":46000,"여성":39000},"30s":{"남성":60000,"여성":51000},"40s":{"남성":85000,"여성":72000},"50s":{"남성":134000,"여성":110000},"60s":{"남성":214000,"여성":172000},"70s":{"남성":0,"여성":0},"80s":{"남성":0,"여성":0}},r10:83,r20:106,r30:142,pension:390,note:"환급률 경쟁력"},
  {id:"kyobo_w",name:"교보 달러종신",company:"교보생명",type:"달러종신",base:{"20s":{"남성":47000,"여성":40000},"30s":{"남성":61000,"여성":52000},"40s":{"남성":86000,"여성":73000},"50s":{"남성":136000,"여성":112000},"60s":{"남성":216000,"여성":174000},"70s":{"남성":0,"여성":0},"80s":{"남성":0,"여성":0}},r10:81,r20:103,r30:136,pension:375,note:"교보생명 브랜드"},
  {id:"sl_a",name:"삼성 달러연금",company:"삼성생명",type:"달러연금",base:{"20s":{"남성":45000,"여성":44000},"30s":{"남성":58000,"여성":57000},"40s":{"남성":82000,"여성":80000},"50s":{"남성":128000,"여성":125000},"60s":{"남성":0,"여성":0},"70s":{"남성":0,"여성":0},"80s":{"남성":0,"여성":0}},r10:88,r20:112,r30:155,pension:420,note:"장수리스크 대비 연금전환"},
  {id:"hl_a",name:"한화 달러연금",company:"한화생명",type:"달러연금",base:{"20s":{"남성":44000,"여성":43000},"30s":{"남성":57000,"여성":56000},"40s":{"남성":80000,"여성":78000},"50s":{"남성":125000,"여성":122000},"60s":{"남성":0,"여성":0},"70s":{"남성":0,"여성":0},"80s":{"남성":0,"여성":0}},r10:89,r20:114,r30:158,pension:430,note:"환급률 최상위"},
]
function DollarView({ageBand,gender,payPeriod}:{ageBand:AgeBandKey;gender:string;payPeriod:PayPeriod}) {
  const pf=PAY_FACTOR[payPeriod]??1
  const eligible=DOLLAR_PRODS.filter(p=>p.base[ageBand][(gender as "남성"|"여성")]>0)
  return (
    <section className="im-card">
      <div className="im-card-head"><h2>달러종신 · 달러연금</h2></div>
      <p className="im-hint">1만달러 기준 · {AGE_LABEL[ageBand]} {gender} · {payPeriod}년납 · 환율 1,350원</p>
      {eligible.length===0 ? (
        <div className="im-empty"><b>{AGE_LABEL[ageBand]}는 가입할 수 없습니다</b><p>고객 조건에서 다른 나이대를 골라 주세요.</p></div>
      ) : (
        <ol className="im-rank plain">
          {eligible.map(p=>(
            <li key={p.id}>
              <span><b>{p.name}</b><small>{p.note} · 월연금 ${p.pension}</small><small>환급률 10년 {p.r10}% · 20년 {p.r20}% · 30년 {p.r30}%</small></span>
              <span className="amt"><b>{f(Math.round(p.base[ageBand][(gender as "남성"|"여성")]*pf))}</b><small>월 보험료</small></span>
            </li>
          ))}
        </ol>
      )}
      <p className="im-warn">달러 상품은 환율 변동에 따라 원화 환산액이 달라집니다. 장기 자산 분산·달러 헤지 목적이며, 실제 산출액은 보험사 시스템을 통해 확인하세요.</p>
    </section>
  )
}
