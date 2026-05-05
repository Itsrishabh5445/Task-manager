import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ListTodo, Clock, CheckCircle2, AlertTriangle, FolderKanban } from "lucide-react";
import { format, isPast, parseISO } from "date-fns";

type Task = {
  id: string; title: string; status: string; priority: string; due_date: string | null;
  project_id: string; assignee_id: string | null;
  projects: { name: string } | null;
};

export default function Dashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectCount, setProjectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: t }, { count }] = await Promise.all([
        supabase.from("tasks").select("id,title,status,priority,due_date,project_id,assignee_id, projects(name)").eq("assignee_id", user.id).order("due_date", { ascending: true, nullsFirst: false }),
        supabase.from("projects").select("*", { count: "exact", head: true }),
      ]);
      setTasks((t as any) || []);
      setProjectCount(count || 0);
      setLoading(false);
    })();
  }, [user]);

  const todo = tasks.filter(t => t.status === "todo").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;
  const done = tasks.filter(t => t.status === "done").length;
  const overdue = tasks.filter(t => t.due_date && t.status !== "done" && isPast(parseISO(t.due_date))).length;

  const stats = [
    { label: "Projects", value: projectCount, icon: FolderKanban, color: "text-primary" },
    { label: "To do", value: todo, icon: ListTodo, color: "text-muted-foreground" },
    { label: "In progress", value: inProgress, icon: Clock, color: "text-warning" },
    { label: "Done", value: done, icon: CheckCircle2, color: "text-success" },
    { label: "Overdue", value: overdue, icon: AlertTriangle, color: "text-destructive" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Hi {user?.user_metadata?.full_name?.split(" ")[0] || "there"} — here's what's on your plate.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stats.map(s => (
          <Card key={s.label} className="border-border/50">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</span>
                <s.icon className={`h-4 w-4 ${s.color}`}/>
              </div>
              <div className="text-3xl font-bold">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-border/50">
        <CardHeader><CardTitle>My tasks</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Loading…</p>
            : tasks.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <ListTodo className="h-10 w-10 mx-auto mb-3 opacity-40"/>
                <p>No tasks assigned to you yet.</p>
                <Link to="/projects" className="text-primary text-sm font-medium hover:underline">Browse projects →</Link>
              </div>
            ) : (
            <div className="divide-y">
              {tasks.slice(0, 10).map(t => {
                const isOverdue = t.due_date && t.status !== "done" && isPast(parseISO(t.due_date));
                return (
                  <Link key={t.id} to={`/projects/${t.project_id}`} className="flex items-center justify-between py-3 hover:bg-secondary/40 -mx-2 px-2 rounded-lg transition-colors">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.projects?.name}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {t.due_date && (
                        <span className={`text-xs ${isOverdue ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                          {format(parseISO(t.due_date), "MMM d")}
                        </span>
                      )}
                      <Badge variant={t.status === "done" ? "default" : t.status === "in_progress" ? "secondary" : "outline"}>
                        {t.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
