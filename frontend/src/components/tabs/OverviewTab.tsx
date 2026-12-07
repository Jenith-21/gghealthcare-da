import { allTimeBadge, salesStory } from "../../lib/whq-data"
import { useScope } from "../../lib/whq-scope"
import { GrowthSection } from "../GrowthSection"
import { HeadlineFindings } from "../HeadlineFindings"
import { StorySectionCharts } from "../story/StoryCharts"
import { Chapter } from "../widgets"

export function OverviewTab({ onOpenCustomers }: { onOpenCustomers: () => void }) {
  const { data } = useScope()
  return (
    <div className="space-y-8">
      <GrowthSection />
      <HeadlineFindings omit={["bursary-annual"]} />

      {salesStory(data).map((section) => (
        <Chapter key={section.step} step={section.step} title={section.title} badge={section.step === "04" ? allTimeBadge(data) : undefined}>
          <div className="max-w-3xl space-y-3">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-[15px] leading-relaxed text-[#243044]">
                {paragraph}
              </p>
            ))}
          </div>
          <StorySectionCharts step={section.step} />
          {section.step === "06" ? (
            <p>
              <button type="button" onClick={onOpenCustomers} className="text-[15px] text-[#243044] underline decoration-[#D9CDB8] underline-offset-4">
                See the full retarget list on the Customers tab →
              </button>
            </p>
          ) : null}
        </Chapter>
      ))}
    </div>
  )
}
