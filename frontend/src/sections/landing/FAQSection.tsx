import { Badge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { MotionReveal } from '../../components/ui/MotionReveal'

const questions = [
  {
    question: 'Does Unbound upload my CSVs?',
    answer: 'Unbound analyzes CSVs on your machine. If you enable sharing, viewers see only the published aggregate dashboard snapshot.',
  },
  {
    question: 'What can I ask about my data?',
    answer: 'Ask questions your columns can answer, such as monthly sales trends, top products, category comparisons, averages, and changes between periods.',
  },
  {
    question: 'Can I edit a dashboard after it is created?',
    answer: 'Yes. Switch chart types, add new chart views, pick columns manually, or ask the Chart Assistant to modify, add, or remove charts with a live preview before applying.',
  },
  {
    question: 'Do I need to know SQL?',
    answer: 'No. Ask in plain language. Unbound turns the request into a checked analysis plan and lets DuckDB compute the exact numbers, showing the SQL transparently.',
  },
  {
    question: 'Can other people view a dashboard?',
    answer: 'Yes, with optional cloud storage configured. Publish a read-only snapshot link, set an expiry if needed, or revoke it later.',
  },
]

export function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="px-5 py-16 md:px-10 md:py-24 xl:px-[8vw]">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[.82fr_1.18fr] md:gap-16">
        <MotionReveal>
          <div>
            <Badge tone="accent">04 / FAQ</Badge>
            <h2 id="faq-title" className="landing-heading mt-4 text-text">
              Frequently asked questions.
            </h2>
            <p className="mt-3 max-w-xs text-sm leading-6 text-text-soft">
              Details on local processing, SQL transparency, and dashboard sharing.
            </p>
            <a
              href="#contact"
              className="mt-5 inline-flex min-h-10 items-center gap-2 text-xs font-bold text-accent transition hover:text-accent-strong"
            >
              Send feedback <Icon name="arrow" size={14} />
            </a>
          </div>
        </MotionReveal>

        <MotionReveal delay={80}>
          <div className="space-y-3">
            {questions.map(({ question, answer }, index) => (
              <details
                key={question}
                open={index === 0}
                className="landing-disclosure rounded-2xl border border-line bg-surface-1/80 px-5 transition hover:border-line-strong open:border-accent/40 open:bg-surface-1 open:shadow-[0_12px_32px_-20px_var(--shadow)]"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3.5 py-3 text-sm font-bold text-text [&::-webkit-details-marker]:hidden">
                  <span className="font-mono text-[10px] text-accent">0{index + 1}</span>
                  <span>{question}</span>
                  <span aria-hidden="true" className="landing-disclosure-icon ml-auto" />
                </summary>
                <p className="pb-4 pl-7 text-xs leading-6 text-text-soft sm:text-sm">{answer}</p>
              </details>
            ))}
          </div>
        </MotionReveal>
      </div>
    </section>
  )
}
