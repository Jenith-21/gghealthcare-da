import { useEffect, useState } from "react"
import { buildDataset, lastMonths, type Dataset, type Range } from "../../lib/gg/prepare"

export type TabId = "story" | "overview" | "services" | "patients" | "operations"

const TABS: TabId[] = ["story", "overview", "services", "patients", "operations"]
const PREFIX: Record<TabId, string> = { story: "y", overview: "o", services: "s", patients: "p", operations: "r" }

function isTab(value: string | null): value is TabId {
  return TABS.includes(value as TabId)
}

function readRange(params: URLSearchParams, tab: TabId): Range | null {
  const prefix = PREFIX[tab]
  const start = params.get(`${prefix}From`)
  const end = params.get(`${prefix}To`)
  if (start && end) return start <= end ? { start, end } : { start: end, end: start }
  return null
}

function writeRange(params: URLSearchParams, tab: TabId, range: Range) {
  params.set(`${PREFIX[tab]}From`, range.start)
  params.set(`${PREFIX[tab]}To`, range.end)
}

function readParams(): URLSearchParams {
  return new URLSearchParams(window.location.search)
}

export function useGgDashboard() {
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [params, setParams] = useState(readParams)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetch("/data/appointments.csv"), fetch("/data/gg_website_fees.csv")])
      .then(async ([appointments, prices]) => {
        if (!appointments.ok || !prices.ok) throw new Error("The appointment or fee-list file could not be loaded.")
        return buildDataset(await appointments.text(), await prices.text())
      })
      .then((next) => {
        if (!cancelled) setDataset(next)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "The clinic files could not be loaded.")
      })
    const onPop = () => setParams(readParams())
    window.addEventListener("popstate", onPop)
    return () => {
      cancelled = true
      window.removeEventListener("popstate", onPop)
    }
  }, [])

  const write = (next: URLSearchParams) => {
    const query = next.toString()
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
    setParams(new URLSearchParams(next))
  }

  useEffect(() => {
    if (!dataset) return
    const next = readParams()
    let changed = false
    const active = isTab(next.get("tab")) ? next.get("tab")! as TabId : "story"
    if (!isTab(next.get("tab"))) {
      next.set("tab", active)
      changed = true
    }
    const sharedStart = next.get("from")
    const sharedEnd = next.get("to")
    if (sharedStart && sharedEnd) {
      writeRange(next, active, sharedStart <= sharedEnd ? { start: sharedStart, end: sharedEnd } : { start: sharedEnd, end: sharedStart })
      changed = true
    }
    for (const tab of TABS) {
      if (!readRange(next, tab)) {
        writeRange(next, tab, lastMonths(dataset.maxDate, 12))
        changed = true
      }
    }
    const range = readRange(next, active)
    if (range && (next.get("from") !== range.start || next.get("to") !== range.end)) {
      next.set("from", range.start)
      next.set("to", range.end)
      changed = true
    }
    if (changed) write(next)
  }, [dataset])

  const tab: TabId = isTab(params.get("tab")) ? (params.get("tab") as TabId) : "story"
  const range = dataset ? readRange(params, tab) ?? lastMonths(dataset.maxDate, 12) : null

  const selectTab = (nextTab: TabId) => {
    const next = new URLSearchParams(params)
    next.set("tab", nextTab)
    const nextRange = readRange(next, nextTab) ?? (dataset ? lastMonths(dataset.maxDate, 12) : null)
    if (nextRange) {
      next.set("from", nextRange.start)
      next.set("to", nextRange.end)
    }
    write(next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const setRange = (nextRange: Range) => {
    const ordered = nextRange.start <= nextRange.end ? nextRange : { start: nextRange.end, end: nextRange.start }
    const next = new URLSearchParams(params)
    next.set("tab", tab)
    writeRange(next, tab, ordered)
    next.set("from", ordered.start)
    next.set("to", ordered.end)
    write(next)
  }

  const setBubble = (value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set("bubble", value)
    else next.delete("bubble")
    write(next)
  }

  const setPatient = (value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set("patient", value)
    else next.delete("patient")
    write(next)
  }

  const setSite = (value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set("site", value)
    else next.delete("site")
    write(next)
  }

  return { dataset, error, tab, range, site: params.get("site") || null, bubble: params.get("bubble") || null, patient: params.get("patient") || null, selectTab, setRange, setBubble, setPatient, setSite }
}
