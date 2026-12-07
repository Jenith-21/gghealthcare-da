import React, { useEffect, useMemo, useState } from "react"
import { BookOpen, Scale, ShoppingBag, Users } from "lucide-react"
import podDigitalLogo from "../assets/pod-digital-10-years.svg"
import writersHqLogo from "../assets/writers-hq-logo.png"
import headerImage from "../assets/capturnav3.png"
import { FilterBar, useDateFilter } from "./FilterBar"
import { getWhq, pageLede, previousWindow, scopeByDate } from "../lib/whq-data"
import { WhqScopeProvider } from "../lib/whq-scope"
import { BreakdownProvider } from "./BreakdownDialog"
import { OverviewTab } from "./tabs/OverviewTab"
import { MembershipTab } from "./tabs/MembershipTab"
import { RetreatsTab } from "./tabs/RetreatsTab"
import { CustomersTab } from "./tabs/CustomersTab"

type TabId = "overview" | "membership" | "retreats" | "customers"

const tabs: { id: TabId; name: string; tagline: string; icon: typeof BookOpen; title: string }[] = [
  { id: "overview", name: "Overview", tagline: "Sales story", icon: BookOpen, title: "The sales story" },
  { id: "membership", name: "Membership", tagline: "Plans", icon: Users, title: "Membership" },
  { id: "retreats", name: "Retreats", tagline: "And products", icon: ShoppingBag, title: "Retreats & products" },
  { id: "customers", name: "Customers", tagline: "Value", icon: Scale, title: "Customer value" },
]

class TabBoundary extends React.Component<{ children: React.ReactNode; resetKey: string }, { error: string | null }> {
  state = { error: null as string | null }

  static getDerivedStateFromError(error: Error) {
    return { error: error.message || "This view failed to render." }
  }

  componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    if (this.state.error) {
      return <p className="rounded-lg border border-line bg-paper px-4 py-6 text-sm text-ink">This view could not be drawn. Choose another tab, or refresh the page.</p>
    }
    return this.props.children
  }
}

export const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>("overview")
  const [isScrolled, setIsScrolled] = useState(false)
  const dateFilter = useDateFilter()
  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0]
  const scope = useMemo(() => {
    const base = getWhq()
    const data = scopeByDate(base, dateFilter.window)
    const prior = dateFilter.compare ? previousWindow(dateFilter.window) : null
    return { data, previous: prior ? scopeByDate(base, prior) : null, filtered: dateFilter.filtered, rangeLabel: dateFilter.rangeLabel }
  }, [dateFilter.window, dateFilter.compare, dateFilter.filtered, dateFilter.rangeLabel])
  const lede = pageLede(scope.data, activeTab)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const selectTab = (tab: TabId) => {
    setActiveTab(tab)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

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
            <img src={writersHqLogo} alt="Writers' HQ" className="h-12 w-auto sm:h-14" />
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
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  className={`nav-tab flex-1 ${isActive ? "nav-tab-active" : "nav-tab-inactive"} ${isScrolled ? "nav-tab-scrolled" : "nav-tab-default"}`}
                >
                  <Icon className={`nav-icon ${isActive ? "nav-icon-active" : "nav-icon-inactive"} ${isScrolled ? "nav-icon-scrolled" : "nav-icon-default"}`} />
                  <div className="text-center">
                    <div className={`nav-title ${isActive ? "nav-title-active" : "nav-title-inactive"} ${isScrolled ? "nav-title-scrolled" : "nav-title-default"}`}>{tab.name}</div>
                    <div className={`nav-description hidden sm:block ${isActive ? "nav-description-active" : "nav-description-inactive"} ${isScrolled ? "nav-description-scrolled" : "nav-description-default"}`}>{tab.tagline}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </nav>
      <FilterBar
        preset={dateFilter.preset}
        custom={dateFilter.custom}
        compare={dateFilter.compare}
        filtered={dateFilter.filtered}
        rangeLabel={dateFilter.rangeLabel}
        dateWindow={dateFilter.window}
        onPreset={dateFilter.selectPreset}
        onCustom={dateFilter.setCustom}
        onCompare={dateFilter.setCompare}
        onReset={dateFilter.reset}
      />
      </div>

      <WhqScopeProvider value={scope}>
      <BreakdownProvider resetKey={`${activeTab}|${dateFilter.rangeLabel}|${dateFilter.window?.start ?? ""}|${dateFilter.window?.end ?? ""}`}>
      <main className="space-y-4 px-4 py-6 lg:px-10">
        <div>
          <h1 className="font-serif text-[32px] leading-tight text-ink">{current.title}</h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#243044]">{lede}</p>
        </div>
        <TabBoundary resetKey={activeTab}>
          {activeTab === "overview" && <OverviewTab onOpenCustomers={() => selectTab("customers")} />}
          {activeTab === "membership" && <MembershipTab />}
          {activeTab === "retreats" && <RetreatsTab />}
          {activeTab === "customers" && <CustomersTab />}
        </TabBoundary>
      </main>
      </BreakdownProvider>
      </WhqScopeProvider>
    </div>
  )
}
