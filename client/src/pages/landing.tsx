import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  MessageSquare,
  Shield,
  Zap,
  FileText,
  CheckCircle,
  Users,
  BarChart3,
  Bot,
  Lock,
} from "lucide-react";

const features = [
  {
    icon: MessageSquare,
    title: "Chat-First Interface",
    description: "Interact with your finances in natural language. Create invoices, record payments, and get insights through conversation.",
  },
  {
    icon: Bot,
    title: "AI-Powered Automation",
    description: "Document classification, expense routing, reconciliation suggestions, and intelligent variance analysis.",
  },
  {
    icon: Shield,
    title: "Confirm-Before-Write",
    description: "Every action is reviewed before execution. AI drafts, humans approve. Full control with zero mistakes.",
  },
  {
    icon: Lock,
    title: "RBAC & Audit Trail",
    description: "Role-based access control with immutable audit logs. Every action tracked for compliance.",
  },
  {
    icon: FileText,
    title: "Document Evidence",
    description: "Link source documents to every transaction. Evidence-first approach for complete traceability.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Dashboards",
    description: "AR/AP aging, budget variance, cash flow trends, and close readiness at a glance.",
  },
];

const capabilities = [
  "Accounts Payable & Receivable",
  "Invoice Generation & Tracking",
  "Payment Recording & Allocation",
  "Journal Entry Management",
  "Budget Planning & Tracking",
  "Bank Reconciliation",
  "Period Close Checklists",
  "Multi-Level Approvals",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background" data-testid="page-landing">
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-lg bg-background/80 border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-primary flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-lg">FinanceAI</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#capabilities" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Capabilities
            </a>
            <Button asChild data-testid="button-login">
              <a href="/api/login">Get Started</a>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <Badge variant="secondary" className="mb-6">
              AI-Powered Accounting Operations
            </Badge>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
              Finance Operations,{" "}
              <span className="text-primary">Reimagined</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
              The chat-first accounting platform that automates day-to-day finance workflows. 
              AI drafts, humans approve. Every action confirmed, every change audited.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" asChild data-testid="button-hero-cta">
                <a href="/api/login">
                  <Zap className="h-4 w-4 mr-2" />
                  Start for Free
                </a>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#features">Learn More</a>
              </Button>
            </div>
            <div className="flex items-center justify-center gap-6 mt-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                No credit card required
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                Free forever tier
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 px-6 bg-muted/30" id="features">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold mb-4">Built for Modern Finance Teams</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Everything you need to streamline accounting operations, from AI-powered automation to bulletproof audit trails.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => (
                <Card key={feature.title} className="hover-elevate border-card-border">
                  <CardContent className="p-6">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 px-6" id="capabilities">
          <div className="max-w-5xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl font-bold mb-4">Complete Finance Operations Suite</h2>
                <p className="text-muted-foreground mb-8">
                  From vendor bills to customer invoices, journal entries to bank reconciliation. 
                  All connected through an intelligent AI assistant that understands your business.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {capabilities.map((capability) => (
                    <div key={capability} className="flex items-center gap-2 text-sm">
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                      {capability}
                    </div>
                  ))}
                </div>
              </div>
              <Card className="bg-card border-card-border">
                <CardContent className="p-6">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="h-8 w-8 rounded-full bg-chart-1 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-white" />
                    </div>
                    <div className="rounded-lg bg-muted p-3 text-sm">
                      I've analyzed your Q4 expenses. Marketing is 16% under budget, but Engineering is 7% over due to cloud infrastructure costs. Want me to draft a variance report?
                    </div>
                  </div>
                  <div className="flex items-start gap-3 mb-4 flex-row-reverse">
                    <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                      <Users className="h-4 w-4 text-primary-foreground" />
                    </div>
                    <div className="rounded-lg bg-primary text-primary-foreground p-3 text-sm">
                      Yes, and also create a journal entry to adjust the Engineering accrual.
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-chart-1 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-white" />
                    </div>
                    <div className="rounded-lg bg-muted p-3 text-sm">
                      <p className="mb-2">Draft prepared:</p>
                      <div className="bg-background rounded p-2 text-xs font-mono mb-2">
                        JE-2024-0089: Engineering Accrual<br/>
                        DR Cloud Services $7,000<br/>
                        CR Accrued Expenses $7,000
                      </div>
                      <Badge variant="outline" className="text-xs">Awaiting Confirmation</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="py-20 px-6 bg-primary text-primary-foreground">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Transform Your Finance Operations?</h2>
            <p className="text-primary-foreground/80 mb-8 max-w-2xl mx-auto">
              Join finance teams who are already saving hours every week with AI-powered automation.
            </p>
            <Button size="lg" variant="secondary" asChild>
              <a href="/api/login" data-testid="button-footer-cta">
                Get Started Free
              </a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="py-8 px-6 border-t border-border">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-primary flex items-center justify-center">
              <TrendingUp className="h-3 w-3 text-primary-foreground" />
            </div>
            <span className="text-sm font-medium">FinanceAI</span>
          </div>
          <p className="text-sm text-muted-foreground">
            2024 FinanceAI. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
