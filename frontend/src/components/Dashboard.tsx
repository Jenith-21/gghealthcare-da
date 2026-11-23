import React, { useEffect, useState } from "react"
import { Activity, BookOpen, Factory, Filter, Scale, ShoppingBag, Users } from "lucide-react"
import podDigitalLogo from "../assets/pod-digital-10-years.svg"
import creedsLogo from "../assets/creeds-logo.png"
import headerImage from "../assets/capturnav3.png"
import { SalesProvider, useSales } from "../data/SalesContext"
import { DEFAULT_FILTERS, type DashboardModel, type TabId } from "../data/sales"
import { pctChange } from "../lib/money"
import { FilterBar } from "./FilterBar"
import { FindingModal } from "./FindingModal"
import { OverviewTab } from "./tabs/OverviewTab"
import { StoryTab } from "./tabs/StoryTab"
import { SalesQualityTab } from "./tabs/SalesQualityTab"
import { CustomerHealthTab } from "./tabs/CustomerHealthTab"
import { ProductsTab } from "./tabs/ProductsTab"
import { EquipmentTab } from "./tabs/EquipmentTab"

const tabs: { id: TabId; name: string; tagline: string; icon: typeof Activity; title: string; takeaway: string }[] = [
  {
    id: "story",
    name: "Sales story",
    icon: BookOpen,
    tagline: "Two businesses",
    title: "The sales story",
    takeaway: "",
  },
  {
    id: "overview",
    name: "Overview",
    icon: Activity,
    tagline: "Fewer orders",
    title: "Fewer orders, not smaller ones",
    takeaway: "January–September sales moved with the number of invoices. The average order held.",
  },
  {
    id: "quality",
    name: "Sales quality",
    icon: Scale,
    tagline: "Ten invoices",
    title: "Ten invoices, a quarter of sales",
    takeaway: "One in four pounds of 2026 sales came from just 10 invoices. Judge the year on the run-rate, not the headline.",
  },
  {
    id: "customers",
    name: "Customer health",
    icon: Users,
    tagline: "Who to call",
    title: "A named list to call",
    takeaway: "Creeds is losing customers faster than it wins them, and the regulars who have gone quiet are a named list.",
  },
  {
    id: "products",
    name: "Products & pricing",
    icon: ShoppingBag,
    tagline: "Not the price",
    title: "Price is not the leak",
    takeaway: "Realised prices kept pace with inflation. Volumes on the key commodity lines did not.",
  },
  {
    id: "equipment",
    name: "Equipment & cross-sell",
    icon: Factory,
    tagline: "The reorder",
    title: "Half the machines never come back",
    takeaway: "Every second machine buyer never orders sundries in the following year.",
  },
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

export const Dashboard: React.FC = () => (
  <SalesProvider>
    <DashboardFrame />
  </SalesProvider>
)

function orderHeadline(ordersChange: number | null, aovChange: number | null): string {
  const move = (value: number | null) => (value == null || Math.abs(value) < 0.5 ? "flat" : value < 0 ? "down" : "up")
  const orders = move(ordersChange)
  const aov = move(aovChange)
  if (orders === "down" && aov !== "down") return "Fewer orders, not smaller ones"
  if (orders === "down") return "Fewer orders, and smaller ones"
  if (orders === "up" && aov === "down") return "More orders, but each one is smaller"
  if (orders === "up") return "More orders, and larger ones"
  if (aov === "down") return "The same number of orders, each one smaller"
  if (aov === "up") return "The same number of orders, each one larger"
  return "Orders and the average order are steady"
}

function overviewCopy(model: DashboardModel): { title: string; takeaway: string } {
  if (model.overall) {
    return {
      title: "The whole register",
      takeaway: "",
    }
  }
  const current = model.focusYear
  const previous = model.baseYear
  return {
    title: orderHeadline(pctChange(current.orders, previous.orders), pctChange(current.aov, previous.aov)),
    takeaway: "",
  }
}

function DashboardFrame() {
  const { tab: activeTab, openTab, filters, model } = useSales()
  const [isScrolled, setIsScrolled] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersChanged =
    filters.compare !== DEFAULT_FILTERS.compare ||
    filters.invoiceSize !== DEFAULT_FILTERS.invoiceSize ||
    filters.includeFinance !== DEFAULT_FILTERS.includeFinance ||
    filters.includeInterfood !== DEFAULT_FILTERS.includeInterfood
  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0]
  const story = activeTab === "overview" ? overviewCopy(model) : { title: current.title, takeaway: current.takeaway }

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const selectTab = (tab: TabId) => {
    openTab(tab)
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
          <div className="flex items-center justify-between">
            <span className="logo-shine" style={{ ["--logo-mask" as string]: `url(${podDigitalLogo})` }}>
              <img src={podDigitalLogo} alt="Pod Digital Logo" className="h-12 w-auto" />
            </span>
            <img src={creedsLogo} alt="Creeds Logo" className="h-8 w-auto" />
          </div>
        </div>
      </header>

      <nav
        className={`sticky top-0 z-40 transition-all duration-700 ease-in-out ${isScrolled ? "nav-scrolled" : "nav-default"}`}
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

      <main className="space-y-4 px-4 py-6 lg:px-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-[32px] leading-tight text-ink">{story.title}</h1>
            {story.takeaway && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#243044]">{story.takeaway}</p>}
          </div>
          {activeTab !== "story" && <div className="relative shrink-0">
            <button
              type="button"
              aria-label="Filters"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              className={`relative grid h-9 w-9 place-items-center border bg-paper ${filtersOpen ? "border-[#968963] text-[#968963]" : "border-line text-[#243044]"}`}
            >
              <Filter className="h-4 w-4" strokeWidth={1.75} />
              {filtersChanged && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8B7E57]" />}
            </button>
            {filtersOpen && (
              <div className="absolute right-0 top-11 z-30">
                <FilterBar />
              </div>
            )}
          </div>}
        </div>
        <FindingModal />
        <TabBoundary resetKey={activeTab}>
          {activeTab === "story" && <StoryTab />}
          {activeTab === "overview" && <OverviewTab />}
          {activeTab === "quality" && <SalesQualityTab />}
          {activeTab === "customers" && <CustomerHealthTab />}
          {activeTab === "products" && <ProductsTab />}
          {activeTab === "equipment" && <EquipmentTab />}
        </TabBoundary>
      </main>
    </div>
  )
}
