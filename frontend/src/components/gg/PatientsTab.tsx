import { useCallback, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { HISTORY_NOTE, comparisonText, filterTopPatients, limitTopPatients, patientCells, patientSortValue, patients, topPatientSummary, topPatients, patientDetail, type PatientSortKey, type TopPatient } from "../../lib/gg/analytics"
import { patientsBreakdowns, type BreakdownView } from "../../lib/gg/breakdowns"
import { formatCount, formatExactMoney, formatPct, formatSignedPct, formatTileMoney } from "../../lib/gg/format"
import { JOURNEY_PAYERS, STARTING_SERVICES, feeTitle, gynaeJourney, serviceFlow, treatmentPaths, type GynaeStart, type JourneyPayer, type StartingService, type TreatmentPath } from "../../lib/gg/journeys"
import type { Dataset, Range } from "../../lib/gg/prepare"
import { DataTable, GREY, GRID, KpiCard, NAVY, Panel, axisTick } from "../widgets"
import { BreakdownModal, useItemDetail } from "./Breakdown"
import { Definitions } from "./Definitions"
import { ServiceFlow } from "./Flow"
import { PatientPanel, StatusPill } from "./PatientPanel"
import { GgTip, PanelBody, changeLine, fromBar, showNumber } from "./bits"

const PAYER_FILTERS = ["All", "Self-pay", "Insured", "Mixed"] as const
const SERVICE_FILTERS = ["All", "Gynaecology", "Pregnancy", "Paediatrics", "Physiotherapy", "GP & packages", "Other"] as const
const STATUS_FILTERS = ["All", "Active", "Lapsed"] as const
const LIMITS = [25, 50, 100, "all"] as const

export function PatientsTab({ dataset, range, patient, onPatient }: { dataset: Dataset | null; range: Range | null; patient: string | null; onPatient: (id: string | null) => void }) {
  const view = useMemo(() => (dataset && range ? patients(dataset.visits, range) : null), [dataset, range])
  const parts = useMemo(() => (dataset && range ? patientsBreakdowns(dataset.visits, range) : null), [dataset, range])
  const [openId, setOpenId] = useState<string | null>(null)
  const [allJourneys, setAllJourneys] = useState(true)
  const [flowMode, setFlowMode] = useState<"service" | "treatment">("treatment")
  const [openTreatment, setOpenTreatment] = useState<string | null>(null)
  const [journeyStart, setJourneyStart] = useState<StartingService>("Gynaecology")
  const [journeyPayer, setJourneyPayer] = useState<JourneyPayer>("All")
  const journeyCohort = allJourneys ? null : range
  const paths = useMemo(() => (dataset ? treatmentPaths(dataset.visits, journeyCohort, { start: journeyStart, payer: journeyPayer }) : []), [dataset, journeyCohort, journeyStart, journeyPayer])
  const gynae = useMemo(() => (dataset ? gynaeJourney(dataset.visits, journeyCohort) : null), [dataset, journeyCohort])
  const flow = useMemo(() => (dataset ? serviceFlow(dataset.visits, journeyCohort, flowMode) : null), [dataset, journeyCohort, flowMode])
  const [patientQuery, setPatientQuery] = useState("")
  const [patientPayer, setPatientPayer] = useState<(typeof PAYER_FILTERS)[number]>("All")
  const [patientService, setPatientService] = useState<(typeof SERVICE_FILTERS)[number]>("All")
  const [patientStatus, setPatientStatus] = useState<(typeof STATUS_FILTERS)[number]>("All")
  const [patientLimit, setPatientLimit] = useState<(typeof LIMITS)[number]>("all")
  const [visiblePatients, setVisiblePatients] = useState<TopPatient[]>([])
  const cohort = useMemo(() => (dataset && range ? topPatients(dataset.visits, range) : []), [dataset, range])
  const shownPatients = useMemo(() => limitTopPatients(filterTopPatients(cohort, { query: patientQuery, payer: patientPayer, service: patientService, status: patientStatus }), patientLimit), [cohort, patientQuery, patientPayer, patientService, patientStatus, patientLimit])
  const periodRevenue = useMemo(() => cohort.reduce((sum, row) => sum + row.revenue, 0), [cohort])
  const selected = useMemo(() => (dataset && range && patient ? patientDetail(dataset.visits, patient, range) : null), [dataset, range, patient])
  const onVisiblePatients = useCallback((rows: TopPatient[]) => {
    setVisiblePatients((current) => current.length === rows.length && current.every((row, index) => row.id === rows[index]?.id) ? current : rows)
  }, [])
  const movePatient = useCallback((delta: number) => {
    if (!visiblePatients.length) return
    const index = visiblePatients.findIndex((row) => row.id === patient)
    const next = index === -1 ? (delta > 0 ? 0 : visiblePatients.length - 1) : index + delta
    if (next < 0 || next >= visiblePatients.length) return
    onPatient(visiblePatients[next].id)
  }, [visiblePatients, patient, onPatient])
  const { detail, show, clearDetail } = useItemDetail(dataset, range)
  const ready = view != null
  const open = openId && parts ? patientPick(openId, parts, (view?.funnelValues ?? []).map((item) => item.label)) : null
  const popup = detail ?? open
  const openChart = (id: string) => { clearDetail(); setOpenId(id) }
  const openItem = (kind: string, key: string, title = key) => { setOpenId(null); show(kind, key, title) }
  const empty = ready && view.tiers.every((tier) => tier.patients === 0)
  const tierColumns = useMemo(() => [
    { key: "label", header: "Spend", sort: (row: NonNullable<typeof view>["tiers"][number]) => row.label, render: (row: NonNullable<typeof view>["tiers"][number]) => row.label },
    { key: "patients", header: "Patients, current", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.patients, render: (row: NonNullable<typeof view>["tiers"][number]) => formatCount(row.patients) },
    { key: "previousPatients", header: "Patients, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.previousPatients ?? -1, render: (row: NonNullable<typeof view>["tiers"][number]) => showNumber(row.previousPatients, formatCount) },
    { key: "patientChange", header: "Patients chg %", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.previousPatients == null || row.previousPatients === 0 ? -9999 : ((row.patients - row.previousPatients) / row.previousPatients) * 100, render: (row: NonNullable<typeof view>["tiers"][number]) => showNumber(row.previousPatients == null || row.previousPatients === 0 ? null : ((row.patients - row.previousPatients) / row.previousPatients) * 100, formatSignedPct) },
    { key: "revenue", header: "Revenue, current", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.revenue, render: (row: NonNullable<typeof view>["tiers"][number]) => formatExactMoney(row.revenue) },
    { key: "previousRevenue", header: "Revenue, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.previousRevenue ?? -1, render: (row: NonNullable<typeof view>["tiers"][number]) => showNumber(row.previousRevenue, formatExactMoney) },
    { key: "revenueChange", header: "Rev. chg %", align: "right" as const, sort: (row: NonNullable<typeof view>["tiers"][number]) => row.previousRevenue == null || row.previousRevenue === 0 ? -9999 : ((row.revenue - row.previousRevenue) / row.previousRevenue) * 100, render: (row: NonNullable<typeof view>["tiers"][number]) => showNumber(row.previousRevenue == null || row.previousRevenue === 0 ? null : ((row.revenue - row.previousRevenue) / row.previousRevenue) * 100, formatSignedPct) },
  ], [])
  const pathColumns = useMemo(() => [
    { key: "step1", header: "Step 1", sort: (row: TreatmentPath) => row.step1, render: (row: TreatmentPath) => <span title={feeTitle(row.step1) || undefined}>{row.step1}</span> },
    { key: "step2", header: "Step 2", sort: (row: TreatmentPath) => row.step2, render: (row: TreatmentPath) => <span title={feeTitle(row.step2) || undefined}>{row.step2}</span> },
    { key: "step3", header: "Step 3", sort: (row: TreatmentPath) => row.step3, render: (row: TreatmentPath) => <span title={feeTitle(row.step3) || undefined}>{row.step3}</span> },
    { key: "patients", header: "Patients", align: "right" as const, sort: (row: TreatmentPath) => row.patients, render: (row: TreatmentPath) => formatCount(row.patients) },
    { key: "value", header: "Value per patient", align: "right" as const, sort: (row: TreatmentPath) => row.value, render: (row: TreatmentPath) => formatExactMoney(row.value) },
    { key: "multiple", header: "× one-visit patients with the same Step 1", align: "right" as const, sort: (row: TreatmentPath) => row.multiple ?? -1, render: (row: TreatmentPath) => row.multiple == null ? "—" : `${row.multiple.toFixed(1)}×` },
  ], [])
  const lapsedColumns = useMemo(() => [
    { key: "service", header: "First service", sort: (row: NonNullable<typeof view>["lapsed"][number]) => row.service, render: (row: NonNullable<typeof view>["lapsed"][number]) => row.service },
    { key: "patients", header: "Patients, current", align: "right" as const, sort: (row: NonNullable<typeof view>["lapsed"][number]) => row.patients, render: (row: NonNullable<typeof view>["lapsed"][number]) => formatCount(row.patients) },
    { key: "previousPatients", header: "Patients, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["lapsed"][number]) => row.previousPatients ?? -1, render: (row: NonNullable<typeof view>["lapsed"][number]) => showNumber(row.previousPatients, formatCount) },
    { key: "patientChange", header: "% change", align: "right" as const, sort: (row: NonNullable<typeof view>["lapsed"][number]) => row.patientChange ?? -9999, render: (row: NonNullable<typeof view>["lapsed"][number]) => showNumber(row.patientChange, formatSignedPct) },
    { key: "averageValue", header: "Average value so far", align: "right" as const, sort: (row: NonNullable<typeof view>["lapsed"][number]) => row.averageValue, render: (row: NonNullable<typeof view>["lapsed"][number]) => formatExactMoney(row.averageValue) },
  ], [])
  const patientColumns = useMemo(() => {
    const text = (index: number) => (row: TopPatient) => patientCells(row)[index]
    const column = (key: PatientSortKey, header: string, index: number, align?: "right") => ({
      key,
      header,
      align,
      sort: (row: TopPatient) => patientSortValue(row, key),
      render: (row: TopPatient) => {
        if (key === "status") return <StatusPill status={row.status} />
        if (key === "comparison") {
          const label = comparisonText(row)
          const tone = label === "new" || label.endsWith("▲") ? "text-up" : label.endsWith("▼") ? "text-down" : "text-taupe"
          return <span className={tone}>{label}</span>
        }
        if (key === "firstTreatment" || key === "mainTreatment") {
          const label = key === "firstTreatment" ? row.firstTreatment : row.mainTreatment
          return <span title={feeTitle(label) || undefined}>{label}</span>
        }
        return text(index)(row)
      },
      csv: text(index),
    })
    return [
      column("rank", "Rank", 0, "right"),
      column("id", "Patient ID", 1),
      column("revenue", "Revenue (period)", 2, "right"),
      column("comparison", "vs comparison", 3, "right"),
      column("lifetime", "Lifetime revenue", 4, "right"),
      column("visits", "Visits (period)", 5, "right"),
      column("firstTreatment", "First treatment", 6),
      column("mainTreatment", "Main treatment", 7),
      column("services", "Services used", 8, "right"),
      column("payer", "Payer", 9),
      column("clinician", "Main clinician", 10),
      column("firstVisit", "First visit", 11),
      column("lastVisit", "Last visit", 12),
      column("status", "Status", 13),
    ]
  }, [])
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setAllJourneys((value) => !value)} className={`border px-2.5 py-1 text-[12px] ${allJourneys ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>
          {allJourneys ? "Showing all data" : "Show all data"}
        </button>
      </div>

      <Panel title="Journeys across services" aside="First three treatments. Paths with five or more patients.">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-taupe">Starting service</span>
            {STARTING_SERVICES.map((option) => (
              <button key={option} type="button" onClick={() => setJourneyStart(option)} className={`border px-2.5 py-1 text-[12px] ${journeyStart === option ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>{option}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-taupe">Payer</span>
            {JOURNEY_PAYERS.map((option) => (
              <button key={option} type="button" onClick={() => setJourneyPayer(option)} className={`border px-2.5 py-1 text-[12px] ${journeyPayer === option ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>{option}</button>
            ))}
          </div>
        </div>
        <DataTable rows={paths} columns={pathColumns} searchText={(row) => row.path} filename="gg-treatment-journeys.csv" initialSort="patients" emptyLabel="No path has five patients in this cohort." />
      </Panel>

      <Panel title="Where gynae patients go after their first treatment" aside={gynae?.caption ?? "Loading…"}>
        <GynaeTable rows={gynae?.rows ?? []} open={openTreatment} onOpen={setOpenTreatment} />
      </Panel>

      <Panel title="How patients move between services" aside="Width is patients. Smaller links are grouped as Other.">
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setFlowMode("service")} className={`border px-2.5 py-1 text-[12px] ${flowMode === "service" ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>Service lines</button>
          <button type="button" onClick={() => setFlowMode("treatment")} className={`border px-2.5 py-1 text-[12px] ${flowMode === "treatment" ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>Gynae treatments</button>
        </div>
        {flow ? <ServiceFlow model={flow} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>

      <Panel title="Top patients">
        <p className="mb-3 text-[13px] text-taupe">Patient IDs are pseudonymised. Amounts marked est. are approximate.</p>
        <h3 className="font-serif text-[20px] text-ink">Top patients by revenue</h3>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <input value={patientQuery} onChange={(event) => setPatientQuery(event.target.value)} placeholder="Patient ID" className="w-full max-w-xs border border-line bg-paper px-3 py-2 text-[13px] outline-none focus:border-[#968963] sm:w-40" />
          <FilterGroup label="Payer" options={PAYER_FILTERS} value={patientPayer} onChange={setPatientPayer} />
          <FilterGroup label="First service" options={SERVICE_FILTERS} value={patientService} onChange={setPatientService} />
          <FilterGroup label="Status" options={STATUS_FILTERS} value={patientStatus} onChange={setPatientStatus} />
          <FilterGroup label="Show" options={LIMITS} value={patientLimit} onChange={setPatientLimit} labelOf={(option) => option === "all" ? "All" : `Top ${option}`} />
        </div>
        <p className="mt-3 text-[13px] text-[#243044]">{topPatientSummary(shownPatients, periodRevenue, patientLimit)}</p>
        <div className="mt-3">
          <DataTable rows={shownPatients} columns={patientColumns} searchText={(row) => row.id} filename="gg-top-patients.csv" showSearch={false} initialSort="revenue" emptyLabel="No patients match." onRow={(row) => onPatient(row.id)} rowClass={(row) => row.id === patient ? "ring-2 ring-inset ring-[#8B7E57]" : ""} onVisible={onVisiblePatients} />
        </div>
      </Panel>

      <Panel title="Pregnancy journey" aside="Started with an early scan, obstetrics or nuchal." onClick={parts ? () => openChart("funnel") : undefined}>
        <PanelBody ready={ready} empty={!view?.funnelCohort} emptyText="No early-pregnancy patients started in this range." height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(view?.funnel ?? []).slice(1)} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} />
              <YAxis type="category" dataKey="label" width={220} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={(value) => formatPct(value)} />} />
              <Bar dataKey="share" name="Share of the cohort" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={14} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("funnel", row.label))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {(view?.funnelValues ?? []).map((item, index) => (
            <KpiCard key={item.label} label={item.label} value={item.value == null ? "—" : formatTileMoney(item.value)} lines={item.pct == null ? [{ text: HISTORY_NOTE, direction: "flat" }] : [changeLine({ current: item.value ?? 0, previous: item.previous, pct: item.pct })]} caption={`${formatCount(item.patients)} patients`} onClick={parts ? () => openChart(`value-${index}`) : undefined} />
          ))}
        </div>
      </Panel>

      <Panel title="Patients by spend" aside="Revenue inside the selected range" onClick={parts ? () => openChart("tiers") : undefined}>
        <PanelBody ready={ready} empty={empty} height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.tiers ?? []} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} />
              <YAxis type="category" dataKey="label" width={110} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={(value) => formatPct(value)} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="patientShare" name="Share of patients" fill={GREY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("tier", row.label))} />
              <Bar dataKey="revenueShare" name="Share of revenue" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("tier", row.label))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
        {ready ? <div className="mt-4"><DataTable rows={view.tiers} columns={tierColumns} searchText={(row) => row.label} filename="gg-spend-tiers.csv" initialSort="revenue" onRow={(row) => openItem("tier", row.label)} /></div> : null}
      </Panel>

      <Panel title="Visit-count distribution" aside="Visits inside the selected range" onClick={parts ? () => openChart("visits") : undefined}>
        <PanelBody ready={ready} empty={empty} height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.visitBuckets ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} width={48} />
              <Tooltip content={(props) => <GgTip active={props.active} label={`${props.label} visits`} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={(value) => formatPct(value)} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="patientShare" name="Share of patients" fill={GREY} cursor="pointer" isAnimationActive={false} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("visit-bucket", row.label, row.label === "6+" ? "6 or more visits" : `${row.label} visits`))} />
              <Bar dataKey="revenueShare" name="Share of revenue" fill={NAVY} cursor="pointer" isAnimationActive={false} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("visit-bucket", row.label, row.label === "6+" ? "6 or more visits" : `${row.label} visits`))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Lapsed repeat patients" aside="Last visit was over six months before the period ended." onClick={parts ? () => openChart("lapsed") : undefined}>
        {ready ? <DataTable rows={view.lapsed} columns={lapsedColumns} searchText={(row) => row.service} filename="gg-lapsed.csv" initialSort="patients" emptyLabel="No lapsed repeat patients in this cohort." onRow={(row) => openItem("lapsed", row.service, `Lapsed · ${row.service}`)} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>
      <Definitions title="How journeys are calculated" notes={[
        "A journey collapses repeated treatments in a row, then keeps the first three steps. Value is all revenue for that patient.",
        "All data is the default. The date filter keeps patients whose first visit is in the range.",
        "Starting service and payer both come from the first visit. Paths need five patients.",
        "The multiple compares a path with patients who had one visit of the same first step.",
        "Gynae rows need 20 patients. Next steps are listed when at least 12 patients take them.",
        "The flow keeps links of 12 or more patients into step two, and eight or more into step three.",
        "Recent cohorts have had little time to return, so filtered value is lower than all-data value.",
      ]} />
      {popup ? <BreakdownModal title={popup.title} view={popup.view} onClose={() => { clearDetail(); setOpenId(null) }} /> : null}
      {selected ? <PatientPanel detail={selected} onClose={() => onPatient(null)} onMove={movePatient} /> : null}
    </div>
  )
}

function FilterGroup<T extends string | number>({ label, options, value, onChange, labelOf }: { label: string; options: readonly T[]; value: T; onChange: (value: T) => void; labelOf?: (option: T) => string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[12px] text-taupe">{label}</span>
      {options.map((option) => (
        <button key={String(option)} type="button" onClick={() => onChange(option)} className={`border px-2.5 py-1 text-[12px] ${value === option ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>{labelOf ? labelOf(option) : String(option)}</button>
      ))}
    </div>
  )
}

function GynaeTable({ rows, open, onOpen }: { rows: GynaeStart[]; open: string | null; onOpen: (treatment: string | null) => void }) {
  if (!rows.length) return <p className="py-8 text-[13px] text-taupe">No first treatment has 20 patients in this cohort.</p>
  return (
    <div className="max-h-[520px] overflow-auto border border-line">
      <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
        <thead className="sticky top-0 bg-paper text-[11px] uppercase tracking-[0.08em] text-taupe">
          <tr>
            {["First treatment", "Patients", "% insured", "% one visit, self-pay", "% one visit, insured", "Value per patient", "Value if they come back", "Top 3 next steps"].map((header) => (
              <th key={header} className="border-b border-line px-3 py-2 font-medium">{header}</th>
            ))}
          </tr>
        </thead>
        {rows.map((row) => (
          <tbody key={row.treatment}>
            <tr className={`cursor-pointer hover:bg-cream ${row.muted ? "text-taupe" : ""}`} onClick={() => onOpen(open === row.treatment ? null : row.treatment)}>
              <td className="border-b border-line px-3 py-2" title={row.feeTitle || undefined}>{row.treatment}</td>
              <td className="border-b border-line px-3 py-2 text-right">{formatCount(row.patients)}</td>
              <td className="border-b border-line px-3 py-2 text-right">{formatCount(Math.round(row.insuredShare))}%</td>
              <td className="border-b border-line px-3 py-2 text-right">{row.oneVisitSelfPay == null ? "—" : `${formatCount(Math.round(row.oneVisitSelfPay))}%`}</td>
              <td className="border-b border-line px-3 py-2 text-right">{row.oneVisitInsured == null ? "—" : `${formatCount(Math.round(row.oneVisitInsured))}%`}</td>
              <td className="border-b border-line px-3 py-2 text-right">{formatExactMoney(row.value)}</td>
              <td className="border-b border-line px-3 py-2 text-right">{row.returnValue == null ? "—" : formatExactMoney(row.returnValue)}</td>
              <td className="border-b border-line px-3 py-2">{row.nextText}</td>
            </tr>
            {open === row.treatment ? (
              <tr>
                <td colSpan={8} className="border-b border-line bg-cream px-3 py-3">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-[0.08em] text-taupe">
                        <th className="px-2 py-1 text-left font-medium">Next step</th>
                        <th className="px-2 py-1 text-right font-medium">Patients</th>
                        <th className="px-2 py-1 text-right font-medium">Value per patient</th>
                      </tr>
                    </thead>
                    <tbody>
                      {row.next.length ? row.next.map((step) => (
                        <tr key={step.label}>
                          <td className="px-2 py-1" title={feeTitle(step.label) || undefined}>{step.label}</td>
                          <td className="px-2 py-1 text-right">{formatCount(step.patients)}</td>
                          <td className="px-2 py-1 text-right">{formatExactMoney(step.value)}</td>
                        </tr>
                      )) : <tr><td className="px-2 py-1 text-taupe" colSpan={3}>No second step.</td></tr>}
                    </tbody>
                  </table>
                </td>
              </tr>
            ) : null}
          </tbody>
        ))}
      </table>
    </div>
  )
}

function patientPick(id: string, parts: ReturnType<typeof patientsBreakdowns>, labels: string[]): { title: string; view: BreakdownView } | null {
  if (id === "tiers") return { title: "Patients by spend", view: parts.tiers }
  if (id === "firstServices") return { title: "Patient value by first service", view: parts.firstServices }
  if (id === "visits") return { title: "Visit-count distribution", view: parts.visits }
  if (id === "funnel") return { title: "Pregnancy journey", view: parts.funnel }
  if (id === "lapsed") return { title: "Lapsed repeat patients", view: parts.lapsed }
  if (id.startsWith("value-")) {
    const index = Number(id.slice(6))
    const view = parts.values[index]
    return view ? { title: labels[index] ?? "Cohort value", view } : null
  }
  return null
}
