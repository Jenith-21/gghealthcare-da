import { createContext, useContext, useMemo, useState, type ReactNode } from "react"
import type { Finding } from "../components/finding"
import {
  buildModel,
  DEFAULT_FILTERS,
  loadLines,
  loadTrust,
  type DashboardModel,
  type Filters,
  type TabId,
  type Trust,
} from "./sales"

type SalesState = {
  filters: Filters
  setFilters: (patch: Partial<Filters>) => void
  tab: TabId
  openTab: (id: TabId) => void
  model: DashboardModel
  trust: Trust
  finding: Finding | null
  openFinding: (finding: Finding) => void
  pushFinding: (finding: Finding) => void
  replaceFinding: (finding: Finding) => void
  closeFinding: () => void
}

const SalesContext = createContext<SalesState | null>(null)

export function SalesProvider({ children }: { children: ReactNode }) {
  const lines = useMemo(() => loadLines(), [])
  const trust = useMemo(() => loadTrust(), [])
  const [filters, setFilterState] = useState<Filters>(DEFAULT_FILTERS)
  const [tab, setTab] = useState<TabId>("story")
  const [findings, setFindings] = useState<Finding[]>([])
  const finding = findings[findings.length - 1] ?? null
  const model = useMemo(() => buildModel(lines, filters), [lines, filters])
  const setFilters = (patch: Partial<Filters>) => setFilterState((current) => ({ ...current, ...patch }))
  const openTab = (next: TabId) => setTab(next)
  const openFinding = (next: Finding) => setFindings([next])
  const pushFinding = (next: Finding) => setFindings((current) => [...current, next])
  const replaceFinding = (next: Finding) => setFindings((current) => (current.length ? [...current.slice(0, -1), next] : [next]))
  const closeFinding = () => setFindings((current) => current.slice(0, -1))
  return (
    <SalesContext.Provider value={{ filters, setFilters, tab, openTab, model, trust, finding, openFinding, pushFinding, replaceFinding, closeFinding }}>
      {children}
    </SalesContext.Provider>
  )
}

export function useSales(): SalesState {
  const state = useContext(SalesContext)
  if (!state) throw new Error("Sales data is only available inside the dashboard")
  return state
}
