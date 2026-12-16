import { useNavigate } from 'react-router-dom'
import { Crown, Sparkles, Check, Zap, ShieldCheck } from 'lucide-react'
import { Button, cn } from '../components/ui/Button'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { SpatialTiltSurface, RegistrationCorners } from '../components/ui/MotionPrimitives'

function PlanCard({ title, subtitle, badge, highlighted, onClick, icon, features }) {
  const card = (
    <Card
      className={cn(
        'h-full flex flex-col transition-colors relative',
        highlighted ? 'border-primary/70 border-t-4 border-t-primary shadow-card-hover lg:-my-1.5' : 'border-border shadow-card'
      )}
    >
      <CardHeader className="pb-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-lg border',
                highlighted
                  ? 'bg-primary/10 border-primary/25 text-primary-text'
                  : 'bg-surface border-border text-foreground'
              )}
            >
              {icon}
            </span>
            <span className="font-mono text-xs text-muted">{badge}</span>
          </div>
          {highlighted ? (
            <Zap className="h-5 w-5 text-primary-text" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-muted" aria-hidden="true" />
          )}
        </div>
        <h2 className="font-display text-2xl font-normal text-foreground">{title}</h2>
        <p className="text-sm text-muted leading-relaxed">{subtitle}</p>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col pt-2 space-y-6">
        <div className="space-y-2.5 flex-1">
          {features.map((feature) => (
            <div key={feature} className="flex items-center gap-2.5 text-sm text-foreground/85">
              <Check
                className={cn('h-4 w-4 shrink-0', highlighted ? 'text-primary-text' : 'text-muted')}
                aria-hidden="true"
              />
              <span>{feature}</span>
            </div>
          ))}
        </div>

        <div className="pt-5 border-t border-border mt-auto flex flex-col sm:flex-row items-center gap-3">
          <Button onClick={onClick} className="w-full sm:w-auto min-h-[44px]" variant={highlighted ? 'default' : 'secondary'}>
            Select {badge}
          </Button>
          <span className="text-xs text-muted">
            {highlighted ? 'Full template library & AI rewrites' : 'Core ATS workflow'}
          </span>
        </div>
      </CardContent>
    </Card>
  )

  return highlighted ? (
    <SpatialTiltSurface maxTilt={1.5} className="h-full">
      {card}
    </SpatialTiltSurface>
  ) : (
    card
  )
}

export default function SelectPlan() {
  const navigate = useNavigate()

  return (
    <div className="flex-1 flex flex-col relative z-10 w-full">
      <div className="space-y-8">
        <Card className="relative bg-card border-border p-5 sm:p-8 lg:p-10 shadow-card overflow-hidden">
          <RegistrationCorners className="hidden sm:block" />
          <div className="font-mono text-xs text-primary-text mb-3">
            Workspace Selection
          </div>
          <div className="grid gap-6 sm:gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-normal tracking-tight text-foreground">
                Choose your resume workflow
              </h1>
              <p className="mt-3 max-w-xl text-sm sm:text-base text-muted leading-relaxed">
                From streamlined form-based creation to full AI-guided rewriting and expanded A4 layouts, select the workspace you prefer.
              </p>
            </div>
            <div className="rounded-xl bg-surface p-5 border border-border">
              <div className="font-mono text-xs text-primary-text mb-3">Included in both tracks</div>
              <ul className="space-y-2.5 text-sm text-foreground/85">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  <span>Structured multi-section resume flow</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  <span>ATS-safe single-column HTML &amp; PDF exports</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
                  <span>Instant workspace switching anytime</span>
                </li>
              </ul>
            </div>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <PlanCard
            title="Standard Resume"
            subtitle="Clean templates, direct section editing, and print-ready preview for every job application."
            badge="Standard"
            highlighted={false}
            icon={<Sparkles className="h-4 w-4" />}
            features={['3-step builder flow', 'ATS-friendly single-column layouts', 'PDF + print export', 'Live A4 resume preview']}
            onClick={() => navigate('/normal')}
          />
          <PlanCard
            title="Pro Resume"
            subtitle="Complete template catalog with AI bullet suggestions, ATS keyword diagnostics, and version history."
            badge="Pro"
            highlighted
            icon={<Crown className="h-4 w-4" />}
            features={['AI bullet & summary suggestions', 'All Free & Pro A4 layouts', 'Job description keyword checks', 'DOCX & PDF exports']}
            onClick={() => navigate('/premium')}
          />
        </div>
      </div>
    </div>
  )
}
