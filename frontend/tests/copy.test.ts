import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { operations } from "../src/lib/gg/analytics"
import { gynaeJourney } from "../src/lib/gg/journeys"
import { buildDataset } from "../src/lib/gg/prepare"
import { salesStory } from "../src/lib/gg/story"

const here = path.dirname(fileURLToPath(import.meta.url))
const tabs = ["StoryTab.tsx", "OverviewTab.tsx", "ServicesTab.tsx", "PatientsTab.tsx", "OperationsTab.tsx"]
const sources = Object.fromEntries(tabs.map((name) => [name, readFileSync(path.resolve(here, "../src/components/gg", name), "utf8")]))

const dataset = buildDataset(
  readFileSync(path.resolve(here, "../public/data/appointments.csv"), "utf8"),
  readFileSync(path.resolve(here, "../public/data/gg_website_fees.csv"), "utf8"),
)
const year = { start: "2025-12-01", end: "2026-11-30" }

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function quoted(source: string, attr: string): string[] {
  return [...source.matchAll(new RegExp(`${attr}="([^"]+)"`, "g"))].map((match) => match[1])
}

describe("headings stay on one tab", () => {
  it("does not repeat a heading on another tab", () => {
    const seen = new Map<string, string>()
    const duplicates: string[] = []
    for (const [name, source] of Object.entries(sources)) {
      for (const title of quoted(source, "title")) {
        const previous = seen.get(title)
        if (previous && previous !== name) duplicates.push(`${title} (${previous}, ${name})`)
        else seen.set(title, name)
      }
    }
    const story = salesStory(dataset.visits, dataset.priceItems, year, dataset.minDate, dataset.maxDate)
    for (const title of [story.gynaeTitle, story.freshTitle, story.customerTitle, story.mixTitle, story.listTitle]) {
      const previous = seen.get(title)
      if (previous && previous !== "StoryTab.tsx") duplicates.push(`${title} (${previous}, StoryTab.tsx)`)
    }
    expect(duplicates).toEqual([])
  })
})

describe("captions stay short", () => {
  it("keeps every caption under 25 words", () => {
    const literals = Object.values(sources).flatMap((source) => [...quoted(source, "aside"), ...quoted(source, "caption")])
    const story = salesStory(dataset.visits, dataset.priceItems, year, dataset.minDate, dataset.maxDate)
    const ops = operations(dataset.visits, year)
    const generated = [
      ...story.sentences,
      story.funnel.caption,
      story.maternity.caption,
      story.fresh.note ?? "",
      gynaeJourney(dataset.visits, null).caption,
      ops.leadCaption,
    ].filter(Boolean)
    const long = [...literals, ...generated].filter((text) => words(text) >= 25)
    expect(long).toEqual([])
  })
})
