import { SiteHeader } from "@/components/landing/site-header"
import { Hero } from "@/components/landing/hero"
import { KnowledgeBase } from "@/components/landing/knowledge-base"
import { AgenticAi } from "@/components/landing/agentic-ai"
import { Roles } from "@/components/landing/roles"
import { FeatureGrid } from "@/components/landing/feature-grid"
import { AnalyticsSection } from "@/components/landing/analytics-section"
import { CtaFooter } from "@/components/landing/cta-footer"
import { ScrollReveal } from "@/components/landing/scroll-reveal"

export default function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <SiteHeader />
      <main>
        <Hero />
        <ScrollReveal>
          <KnowledgeBase />
        </ScrollReveal>
        <ScrollReveal>
          <AgenticAi />
        </ScrollReveal>
        <ScrollReveal>
          <Roles />
        </ScrollReveal>
        <ScrollReveal>
          <FeatureGrid />
        </ScrollReveal>
        <ScrollReveal>
          <AnalyticsSection />
        </ScrollReveal>
        <ScrollReveal>
          <CtaFooter />
        </ScrollReveal>
      </main>
    </div>
  )
}
