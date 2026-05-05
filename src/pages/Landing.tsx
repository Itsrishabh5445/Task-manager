import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, Users, ListTodo, ShieldCheck } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="container flex items-center justify-between py-6">
        <Link to="/" className="font-bold text-xl text-gradient">◆ Tasklane</Link>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
          <Button asChild><Link to="/auth">Get started</Link></Button>
        </div>
      </header>

      <section className="container pt-12 pb-24 text-center max-w-4xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium mb-6">
          <span className="h-2 w-2 rounded-full bg-success animate-pulse"/> Now live with role-based projects
        </div>
        <h1 className="text-5xl md:text-7xl font-bold leading-tight tracking-tight">
          Team task management,<br/><span className="text-gradient">finally calm.</span>
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
          Create projects, invite teammates as Admin or Member, assign tasks with deadlines, and track progress in real time.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild size="lg" className="bg-gradient-primary shadow-glow">
            <Link to="/auth">Start free <ArrowRight className="h-4 w-4 ml-1"/></Link>
          </Button>
          <Button asChild size="lg" variant="outline"><Link to="/auth">Sign in</Link></Button>
        </div>
      </section>

      <section className="container pb-24 grid md:grid-cols-3 gap-6">
        {[
          { icon: Users, title: "Per-project roles", desc: "Admins manage members & all tasks. Members own their work." },
          { icon: ListTodo, title: "Status & deadlines", desc: "Track To Do, In Progress, Done. Spot overdue at a glance." },
          { icon: ShieldCheck, title: "Secure by default", desc: "Row-level security keeps every project private to its team." },
        ].map(f => (
          <div key={f.title} className="p-6 rounded-2xl bg-card border shadow-sm hover:shadow-elegant transition-shadow">
            <div className="h-10 w-10 rounded-lg bg-gradient-primary flex items-center justify-center mb-4">
              <f.icon className="h-5 w-5 text-primary-foreground"/>
            </div>
            <h3 className="font-semibold text-lg mb-1">{f.title}</h3>
            <p className="text-sm text-muted-foreground">{f.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        Built with Lovable Cloud · Authentication · Database · Role-based access
      </footer>
    </div>
  );
}
