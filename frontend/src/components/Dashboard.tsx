import { useEffect, useMemo, useState, type FC } from "react"
import { Activity, BarChart3, BookOpen, Scale, Users } from "lucide-react"
import podDigitalLogo from "../assets/pod-digital-10-years.svg"
import grosvenorLogo from "../assets/grosvenor-gardens-logo.png"
import headerImage from "../assets/capturnav3.png"
import { GgFilter } from "./gg/Filter"
import { OperationsTab } from "./gg/OperationsTab"
import { OverviewTab } from "./gg/OverviewTab"
import { PatientsTab } from "./gg/PatientsTab"
import { ServicesTab } from "./gg/ServicesTab"
import { StoryTab } from "./gg/StoryTab"
import { useGgDashboard, type TabId } from "./gg/state"
import { clinicSites } from "../lib/gg/prepare"
import { DEC_MAY, storyLegend, storyPrior } from "../lib/gg/story"

const tabs: { id: TabId; name: string; tagline: string; icon: typeof BookOpen; title: string }[] = [
  { id: "story", name: "Sales story", tagline: "The read", icon: BookOpen, title: "Sales story" },
  { id: "overview", name: "Overview", tagline: "The numbers", icon: BarChart3, title: "Overview" },
  { id: "services", name: "Services", tagline: "Pricing", icon: Scale, title: "Services & pricing" },
  { id: "patients", name: "Patients", tagline: "Journeys", icon: Users, title: "Patients & journeys" },
  { id: "operations", name: "Operations", tagline: "Risks & growth", icon: Activity, title: "Operations, risks & growth" },
]

export const Dashboard: FC = () => {
  const [isScrolled, setIsScrolled] = useState(false)
  const { dataset, error, tab, range, site, bubble, patient, selectTab, setRange, setBubble, setPatient, setSite } = useGgDashboard()
  const sites = useMemo(() => (dataset ? clinicSites(dataset.visits) : []), [dataset])
  const selectedSite = site && sites.includes(site) ? site : null
  const scoped = useMemo(() => {
    if (!dataset || !selectedSite) return dataset
    return { ...dataset, visits: dataset.visits.filter((visit) => visit.site === selectedSite) }
  }, [dataset, selectedSite])
  const current = tabs.find((item) => item.id === tab) ?? tabs[0]

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-cream">
      <header
        className="relative border-b border-slate-700 py-6"
        style={{ backgroundImage: `url(${headerImage})`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }}
      >
        <div className="absolute inset-0 bg-black/40"></div>
        <div className="relative z-10 px-6 lg:px-10">
          <div className="flex items-center justify-between gap-4">
            <span className="logo-shine" style={{ ["--logo-mask" as string]: `url(${podDigitalLogo})` }}>
              <img src={podDigitalLogo} alt="Pod Digital Logo" className="h-12 w-auto" />
            </span>
            <img src={grosvenorLogo} alt="Grosvenor Gardens Healthcare" className="h-12 w-auto bg-white px-2 py-1 sm:h-14" />
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-40">
        <nav
          className={`transition-all duration-700 ease-in-out ${isScrolled ? "nav-scrolled" : "nav-default"}`}
          style={isScrolled ? { backgroundImage: `url(${headerImage})`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" } : {}}
        >
          {isScrolled && <div className="absolute inset-0 bg-black/40 transition-opacity duration-700 ease-in-out"></div>}
          <div className="relative z-10 px-4 lg:px-10">
            <div className="flex w-full">
              {tabs.map((item) => {
                const Icon = item.icon
                const isActive = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`nav-tab flex-1 ${isActive ? "nav-tab-active" : "nav-tab-inactive"} ${isScrolled ? "nav-tab-scrolled" : "nav-tab-default"}`}
                  >
                    <Icon className={`nav-icon ${isActive ? "nav-icon-active" : "nav-icon-inactive"} ${isScrolled ? "nav-icon-scrolled" : "nav-icon-default"}`} />
                    <div className="text-center">
                      <div className={`nav-title ${isActive ? "nav-title-active" : "nav-title-inactive"} ${isScrolled ? "nav-title-scrolled" : "nav-title-default"}`}>{item.name}</div>
                      <div className={`nav-description hidden sm:block ${isActive ? "nav-description-active" : "nav-description-inactive"} ${isScrolled ? "nav-description-scrolled" : "nav-description-default"}`}>{item.tagline}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </nav>
        <GgFilter
          dataset={scoped}
          range={range}
          onChange={setRange}
          sites={sites}
          site={selectedSite}
          onSite={setSite}
          extra={tab === "story" ? [{ id: "decmay", label: "Dec–May vs Dec–May", range: DEC_MAY }] : []}
          caption={tab === "story" && range ? `${storyLegend(range)}${dataset && storyPrior(range).start < dataset.minDate ? " Not enough history before this period." : ""}` : undefined}
        />
      </div>

      <main className="space-y-4 px-4 py-6 lg:px-10">
        <h1 className="font-serif text-[32px] leading-tight text-ink">{current.title}</h1>
        {error ? <p className="border border-line bg-paper px-4 py-6 text-sm text-ink">{error}</p> : null}
        {tab === "story" && <StoryTab dataset={scoped} range={range} bubble={bubble} onBubble={setBubble} />}
        {tab === "overview" && <OverviewTab dataset={scoped} range={range} />}
        {tab === "services" && <ServicesTab dataset={scoped} range={range} />}
        {tab === "patients" && <PatientsTab dataset={scoped} range={range} patient={patient} onPatient={setPatient} />}
        {tab === "operations" && <OperationsTab dataset={scoped} range={range} />}
      </main>
    </div>
  )
}
