import { createContext, useContext, type ReactNode } from "react"
import { getWhq, type WhqData } from "./whq-data"

export type WhqScopeValue = {
  data: WhqData
  previous: WhqData | null
  filtered: boolean
  rangeLabel: string
}

const ScopeContext = createContext<WhqScopeValue | null>(null)

export function WhqScopeProvider({ value, children }: { value: WhqScopeValue; children: ReactNode }) {
  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>
}

export function useScope(): WhqScopeValue {
  return useContext(ScopeContext) ?? { data: getWhq(), previous: null, filtered: false, rangeLabel: "All time" }
}

export function useWhq(): WhqData {
  return useScope().data
}
