import { createContext, useContext } from 'react'

/** 보장제안(제안서 생성·리모델링) 사용 가능 여부. layout이 로그인한 사람의 등급을 확인해 넣는다. */
export const ProposalAccess = createContext(false)
export const useCanPropose = () => useContext(ProposalAccess)
