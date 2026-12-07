import { useMemo, useState } from "react"
import { breakdownCustomerPurchases } from "../lib/whq-breakdown"
import {
  formatCount,
  formatMoney,
  formatUkDate,
  RETARGET,
  retargetDefinitions,
  retargetList,
  type RetargetCustomer,
  type RetargetGroupId,
  type RetargetSegmentId,
  type RetargetTagId,
} from "../lib/whq-data"
import { useWhq } from "../lib/whq-scope"
import { useOpenBreakdown } from "./BreakdownDialog"

const PAGE_SIZE = 15

type SortKey = "customerId" | "groupOrder" | "segmentOrder" | "currentMembership" | "monthsPaid" | "totalSpent" | "retreats" | "daysSinceShopOrder" | "expiry" | "postcodeArea" | "signupGoal"

function Tag({ label }: { label: string }) {
  return (
    <span className="inline-block whitespace-nowrap rounded-sm border border-line px-1.5 py-0.5 text-[10px] text-taupe">
      {label}
    </span>
  )
}

function dated(iso: string | null, days: number | null): string {
  if (!iso) return "—"
  return `${formatUkDate(iso)} · ${formatCount(days ?? 0)} days`
}

function renewalText(row: RetargetCustomer): string {
  if (!row.showRenewal) return "—"
  const expiry = row.expiry ? formatUkDate(row.expiry) : "No expiry"
  const renew = row.autoRenew === false ? "auto-renew off" : row.autoRenew === true ? "auto-renew on" : "auto-renew not recorded"
  return `${expiry} · ${renew}`
}

function csvCell(value: string | number): string {
  const text = String(value ?? "")
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function compareNullable(left: string | number | null, right: string | number | null, ascending: boolean): number {
  if (left == null && right == null) return 0
  if (left == null) return 1
  if (right == null) return -1
  const compared = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))
  return ascending ? compared : -compared
}

const selectClass = "border border-line bg-paper px-2 py-1.5 text-[12px] text-[#243044]"

export function RetargetTable() {
  const data = useWhq()
  const openBreakdown = useOpenBreakdown()
  const list = useMemo(() => retargetList(data), [data])
  const definitions = useMemo(() => retargetDefinitions(data), [data])
  const [group, setGroup] = useState<RetargetGroupId | "">("")
  const [segment, setSegment] = useState<RetargetSegmentId | "">("")
  const [tag, setTag] = useState<RetargetTagId | "">("")
  const [membership, setMembership] = useState("")
  const [postcode, setPostcode] = useState("")
  const [minimum, setMinimum] = useState("")
  const [query, setQuery] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("segmentOrder")
  const [ascending, setAscending] = useState(true)
  const [page, setPage] = useState(1)

  const memberships = useMemo(() => [...new Set(list.rows.map((row) => row.currentMembership || "(Blank)"))].sort((a, b) => a.localeCompare(b)), [list.rows])
  const postcodes = useMemo(() => [...new Set(list.rows.map((row) => row.postcodeArea || "(No postcode)"))].sort((a, b) => a.localeCompare(b)), [list.rows])
  const segmentChoices = group ? list.groups.find((item) => item.id === group)?.segments ?? [] : list.groups.flatMap((item) => item.segments)

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const minimumSpend = minimum.trim() === "" ? null : Number(minimum)
    const filtered = list.rows.filter((row) => {
      if (group && row.groupId !== group) return false
      if (segment && row.segmentId !== segment) return false
      if (tag && !row.tagIds.includes(tag)) return false
      if (membership && (row.currentMembership || "(Blank)") !== membership) return false
      if (postcode && (row.postcodeArea || "(No postcode)") !== postcode) return false
      if (minimumSpend != null && Number.isFinite(minimumSpend) && row.totalSpent < minimumSpend) return false
      if (needle && !row.customerId.toLowerCase().includes(needle)) return false
      return true
    })
    return filtered.sort((left, right) => {
      let compared = 0
      if (sortKey === "segmentOrder") compared = compareNullable(left.segmentOrder, right.segmentOrder, ascending)
      else if (sortKey === "groupOrder") compared = compareNullable(left.groupOrder, right.groupOrder, ascending)
      else if (sortKey === "daysSinceShopOrder") compared = compareNullable(left.daysSinceShopOrder, right.daysSinceShopOrder, ascending)
      else if (sortKey === "expiry") compared = compareNullable(left.showRenewal ? left.expiry : null, right.showRenewal ? right.expiry : null, ascending)
      else compared = compareNullable(left[sortKey], right[sortKey], ascending)
      if (compared !== 0) return compared
      if (sortKey === "groupOrder" && left.segmentOrder !== right.segmentOrder) return left.segmentOrder - right.segmentOrder
      if (sortKey === "segmentOrder" || sortKey === "groupOrder") return right.totalSpent - left.totalSpent
      return left.customerId.localeCompare(right.customerId)
    })
  }, [list.rows, group, segment, tag, membership, postcode, minimum, query, sortKey, ascending])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const start = visible.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE
  const pageRows = visible.slice(start, start + PAGE_SIZE)

  const chooseGroup = (id: RetargetGroupId) => {
    setPage(1)
    if (group === id && segment === "") {
      setGroup("")
      return
    }
    setGroup(id)
    setSegment("")
  }

  const chooseSegment = (id: RetargetSegmentId, groupId: RetargetGroupId) => {
    setPage(1)
    if (segment === id) {
      setSegment("")
      return
    }
    setGroup(groupId)
    setSegment(id)
  }

  const sortBy = (key: SortKey) => {
    setPage(1)
    if (sortKey === key) setAscending((value) => !value)
    else {
      setSortKey(key)
      setAscending(key === "segmentOrder" || key === "groupOrder" || key === "customerId")
    }
  }

  const exportCsv = () => {
    const header = ["Customer ID", "Group", "Segment", "Action", "Tags", "Current membership", "Payments", "Total spent", "Retreats booked", "Last shop order", "Days since shop order", "Annual expiry", "Auto-renew", "Postcode area", "Sign-up goal"]
    const body = visible.map((row) => [
      row.customerId,
      row.group,
      `${row.segmentCode} ${row.segment}`,
      row.action,
      row.tags.join("; "),
      row.currentMembership,
      row.paymentsLabel,
      row.totalSpent,
      row.retreats,
      row.lastShopOrder ?? "",
      row.daysSinceShopOrder ?? "",
      row.showRenewal ? row.expiry ?? "" : "",
      row.showRenewal ? (row.autoRenew === false ? "off" : row.autoRenew === true ? "on" : "") : "",
      row.postcodeArea,
      row.signupGoal,
    ])
    const csv = [header, ...body].map((line) => line.map(csvCell).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "who-to-retarget.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setGroup("")
    setSegment("")
    setTag("")
    setMembership("")
    setPostcode("")
    setMinimum("")
    setQuery("")
    setPage(1)
  }

  const header = (key: SortKey, label: string, align: "left" | "right" = "left") => (
    <th className={`whitespace-nowrap px-3 py-2 font-medium text-[#243044] ${align === "right" ? "text-right" : "text-left"}`}>
      <button type="button" className="underline decoration-[#D9CDB8] underline-offset-2" onClick={() => sortBy(key)}>
        {label}
        {sortKey === key ? (ascending ? " ↑" : " ↓") : ""}
      </button>
    </th>
  )

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-[26px] leading-tight text-ink">Who to retarget</h2>
        <span className="rounded-sm border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-taupe">All time / current status</span>
      </div>
      <p className="max-w-3xl text-[13px] leading-relaxed text-taupe">
        Recency is measured from {formatUkDate(list.endDate)}. Each customer is listed once, under the first action they match. Tags mark another opportunity on the same person. The date filter does not apply. Click a row to see what they bought, ranked by revenue.
      </p>
      <div className="grid gap-3 xl:grid-cols-4">
        {list.groups.map((item) => {
          const selected = group === item.id
          return (
            <article key={item.id} className={`border px-3 py-3 ${selected ? "border-[#8B7E57] bg-paper" : "border-line bg-transparent"}`}>
              <button type="button" onClick={() => chooseGroup(item.id)} className="w-full text-left">
                <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#968963]">{item.label}</p>
                <p className="mt-1 text-[13px] text-ink">{item.detail}</p>
                <p className="mt-1 text-[13px] text-[#243044]">
                  {formatCount(item.customers)} · {formatMoney(item.spend)}
                </p>
              </button>
              <div className="mt-3 space-y-1">
                {item.segments.map((chip) => {
                  const chipOn = segment === chip.id
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => chooseSegment(chip.id, item.id)}
                      className={`block w-full border px-2 py-1.5 text-left ${chipOn ? "border-[#8B7E57] bg-[#F4F2EC]" : "border-line bg-transparent"}`}
                    >
                      <span className="text-[12px] font-medium text-ink">{chip.code} · {chip.label}</span>
                      <p className="text-[12px] text-[#243044]">{formatCount(chip.customers)} · {formatMoney(chip.spend)}</p>
                    </button>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[12px] text-[#243044]">
          Group
          <select
            className={`mt-1 block ${selectClass}`}
            value={group}
            onChange={(event) => {
              setGroup(event.target.value as RetargetGroupId | "")
              setSegment("")
              setPage(1)
            }}
          >
            <option value="">All</option>
            {list.groups.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[#243044]">
          Segment
          <select
            className={`mt-1 block ${selectClass}`}
            value={segment}
            onChange={(event) => {
              const next = event.target.value as RetargetSegmentId | ""
              setSegment(next)
              const owner = list.groups.find((item) => item.segments.some((chip) => chip.id === next))
              if (owner) setGroup(owner.id)
              setPage(1)
            }}
          >
            <option value="">All</option>
            {segmentChoices.map((item) => (
              <option key={item.id} value={item.id}>{item.code} · {item.label}</option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[#243044]">
          Tag
          <select className={`mt-1 block ${selectClass}`} value={tag} onChange={(event) => { setTag(event.target.value as RetargetTagId | ""); setPage(1) }}>
            <option value="">All</option>
            {list.tags.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[#243044]">
          Current membership
          <select className={`mt-1 block ${selectClass}`} value={membership} onChange={(event) => { setMembership(event.target.value); setPage(1) }}>
            <option value="">All</option>
            {memberships.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[#243044]">
          Postcode area
          <select className={`mt-1 block ${selectClass}`} value={postcode} onChange={(event) => { setPostcode(event.target.value); setPage(1) }}>
            <option value="">All</option>
            {postcodes.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[#243044]">
          Minimum total spent
          <input type="number" min={0} value={minimum} onChange={(event) => { setMinimum(event.target.value); setPage(1) }} className={`mt-1 block w-28 ${selectClass}`} />
        </label>
        <label className="text-[12px] text-[#243044]">
          Customer ID
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search" className={`mt-1 block w-36 ${selectClass}`} />
        </label>
        <button type="button" onClick={reset} className="border border-line px-2.5 py-1.5 text-[12px] text-[#243044]">Reset</button>
        <button type="button" onClick={exportCsv} className="border border-line px-3 py-1.5 text-[12px] text-[#243044] hover:border-[#968963]">Export CSV</button>
      </div>
      <div className="overflow-auto border border-line">
        <table className="w-full min-w-[1280px] border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-[#F4F2EC]">
            <tr>
              {header("customerId", "Customer ID")}
              {header("groupOrder", "Group")}
              {header("segmentOrder", "Segment")}
              <th className="px-3 py-2 font-medium text-[#243044]">Tags</th>
              {header("currentMembership", "Current membership")}
              {header("monthsPaid", "Payments", "right")}
              {header("totalSpent", "Total spent", "right")}
              {header("retreats", "Retreats booked", "right")}
              {header("daysSinceShopOrder", "Last shop order")}
              {header("expiry", "Annual expiry and auto-renew")}
              {header("postcodeArea", "Postcode area")}
              {header("signupGoal", "Sign-up goal")}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.customerId} className="cursor-pointer border-t border-line bg-paper hover:bg-[#F4F2EC]" onClick={() => openBreakdown(breakdownCustomerPurchases(data, row.customerId))}>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{row.customerId}</td>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{row.group}</td>
                <td className="px-3 py-2">
                  <p className="whitespace-nowrap text-ink">{row.segmentCode} · {row.segment}</p>
                  <p className="mt-0.5 max-w-[260px] text-[12px] leading-snug text-taupe">{row.action}</p>
                </td>
                <td className="px-3 py-2">
                  <div className="flex max-w-[220px] flex-wrap gap-1">
                    {row.tagIds.map((id, index) => (
                      <Tag key={id} label={row.tags[index] ?? id} />
                    ))}
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{row.currentMembership || "—"}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-ink">{row.paymentsLabel}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-ink">{formatMoney(row.totalSpent)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-ink">{formatCount(row.retreats)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{dated(row.lastShopOrder, row.daysSinceShopOrder)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{renewalText(row)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-ink">{row.postcodeArea || "—"}</td>
                <td className="px-3 py-2 text-ink">{row.signupGoal || "—"}</td>
              </tr>
            ))}
            {!pageRows.length && (
              <tr>
                <td colSpan={12} className="px-3 py-6 text-center text-taupe">No customers match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-taupe">
        <p>{visible.length ? `${formatCount(start + 1)}–${formatCount(Math.min(start + PAGE_SIZE, visible.length))} of ${formatCount(visible.length)}` : "0 customers"}</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="border border-line px-2.5 py-1 text-[#243044] disabled:text-taupe">Previous</button>
          <span>Page {formatCount(safePage)} of {formatCount(pageCount)}</span>
          <button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} className="border border-line px-2.5 py-1 text-[#243044] disabled:text-taupe">Next</button>
        </div>
      </div>
      <details className="border border-line bg-paper px-4 py-3">
        <summary className="cursor-pointer text-[13px] font-medium text-[#243044]">How segments are defined</summary>
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed text-[#243044]">
          <p className="font-medium">Left out of the list</p>
          <ul className="list-disc space-y-1 pl-5">
            {definitions.exclusions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-[#243044]">
          {definitions.segments.map((item) => (
            <li key={item.code}>
              <span className="font-medium">{item.group} · {item.code} {item.label}.</span> {item.rule} Action: {item.action}.
            </li>
          ))}
        </ol>
        <div className="mt-4 space-y-2 text-[13px] leading-relaxed text-[#243044]">
          <p className="font-medium">Tags</p>
          <ul className="list-disc space-y-1 pl-5">
            {definitions.tags.map((item) => (
              <li key={item.label}><span className="font-medium">{item.label}.</span> {item.rule}</li>
            ))}
          </ul>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-taupe">A customer is paid now when their current membership is Monthly - active or Annual - active. The first matching rule is the segment. Tags are separate and can apply to any listed customer.</p>
      </details>
      <div className="space-y-1 text-[12px] leading-relaxed text-taupe">
        <p>Logins only exist up to May 2026. Login count and last login come from Memberpress, and Memberful has no login data. Gone quiet therefore means no Memberpress login since {formatUkDate(RETARGET.loginQuietBefore)} and no shop order in the last {formatCount(RETARGET.quietDays)} days.</p>
        <p>Online event attendance isn't in the data. Engaged is measured by retreat bookings and Memberpress logins only.</p>
      </div>
    </section>
  )
}
