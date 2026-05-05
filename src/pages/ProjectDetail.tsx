import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, ArrowLeft, Trash2, Crown, User as UserIcon, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { format, isPast, parseISO } from "date-fns";

type Member = { id: string; user_id: string; role: "admin" | "member"; profiles: { email: string; full_name: string | null } | null };
type Task = { id: string; title: string; description: string | null; status: "todo"|"in_progress"|"done"; priority: "low"|"medium"|"high"; due_date: string | null; assignee_id: string | null; created_by: string };
type Project = { id: string; name: string; description: string | null; owner_id: string };

const taskSchema = z.object({
  title: z.string().trim().min(1, "Title required").max(120),
  description: z.string().trim().max(1000).optional(),
});

const STATUS = [{v:"todo",l:"To do"},{v:"in_progress",l:"In progress"},{v:"done",l:"Done"}] as const;

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [taskOpen, setTaskOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: "", description: "", priority: "medium", due_date: "", assignee_id: "" });
  const [inviteEmail, setInviteEmail] = useState("");

  const myRole = members.find(m => m.user_id === user?.id)?.role;
  const isAdmin = myRole === "admin";

  const load = async () => {
    if (!id) return;
    setLoading(true);
    const [{ data: p }, { data: m }, { data: t }] = await Promise.all([
      supabase.from("projects").select("*").eq("id", id).maybeSingle(),
      supabase.from("project_members").select("id,user_id,role, profiles(email, full_name)").eq("project_id", id),
      supabase.from("tasks").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    ]);
    setProject(p as any);
    setMembers((m as any) || []);
    setTasks((t as any) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = taskSchema.safeParse(taskForm);
    if (!parsed.success) return toast.error(parsed.error.errors[0].message);
    if (!user || !id) return;
    const { error } = await supabase.from("tasks").insert({
      project_id: id, created_by: user.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      priority: taskForm.priority as any,
      due_date: taskForm.due_date || null,
      assignee_id: taskForm.assignee_id || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Task created");
    setTaskOpen(false);
    setTaskForm({ title: "", description: "", priority: "medium", due_date: "", assignee_id: "" });
    load();
  };

  const updateTask = async (taskId: string, patch: Partial<Task>) => {
    const { error } = await supabase.from("tasks").update(patch).eq("id", taskId);
    if (error) return toast.error(error.message);
    load();
  };

  const deleteTask = async (taskId: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) return toast.error(error.message);
    toast.success("Task deleted");
    load();
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !id) return;
    const { data: prof } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
    if (!prof) return toast.error("No user with that email. Ask them to sign up first.");
    const { error } = await supabase.from("project_members").insert({ project_id: id, user_id: prof.id, role: "member" });
    if (error) return toast.error(error.message.includes("duplicate") ? "Already a member" : error.message);
    toast.success("Member added");
    setInviteEmail(""); setMemberOpen(false);
    load();
  };

  const removeMember = async (memberId: string) => {
    const { error } = await supabase.from("project_members").delete().eq("id", memberId);
    if (error) return toast.error(error.message);
    load();
  };

  const toggleRole = async (memberId: string, role: "admin"|"member") => {
    const { error } = await supabase.from("project_members").update({ role: role === "admin" ? "member" : "admin" }).eq("id", memberId);
    if (error) return toast.error(error.message);
    load();
  };

  const deleteProject = async () => {
    if (!id || !confirm("Delete this project and all its tasks? This cannot be undone.")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Project deleted");
    window.location.href = "/projects";
  };

  if (loading) return <p className="text-muted-foreground">Loading…</p>;
  if (!project) return <div><p>Project not found.</p><Link to="/projects" className="text-primary">← Back</Link></div>;

  const stats = {
    total: tasks.length,
    todo: tasks.filter(t=>t.status==="todo").length,
    inProgress: tasks.filter(t=>t.status==="in_progress").length,
    done: tasks.filter(t=>t.status==="done").length,
    overdue: tasks.filter(t=>t.due_date && t.status!=="done" && isPast(parseISO(t.due_date))).length,
  };

  const assigneeName = (uid: string | null) => {
    if (!uid) return "Unassigned";
    const m = members.find(x => x.user_id === uid);
    return m?.profiles?.full_name || m?.profiles?.email || "Unknown";
  };

  return (
    <div className="space-y-6">
      <Link to="/projects" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4 mr-1"/>All projects</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{project.name}</h1>
            {isAdmin && <Badge variant="secondary" className="gap-1"><Crown className="h-3 w-3"/>Admin</Badge>}
          </div>
          {project.description && <p className="text-muted-foreground mt-1 max-w-2xl">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          {isAdmin && <Button variant="outline" onClick={deleteProject}><Trash2 className="h-4 w-4 mr-1"/>Delete project</Button>}
          <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
            <DialogTrigger asChild><Button className="bg-gradient-primary"><Plus className="h-4 w-4 mr-1"/>New task</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create task</DialogTitle></DialogHeader>
              <form onSubmit={createTask} className="space-y-4">
                <div className="space-y-2"><Label>Title</Label><Input value={taskForm.title} onChange={e=>setTaskForm({...taskForm,title:e.target.value})} required/></div>
                <div className="space-y-2"><Label>Description</Label><Textarea value={taskForm.description} onChange={e=>setTaskForm({...taskForm,description:e.target.value})}/></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2"><Label>Priority</Label>
                    <Select value={taskForm.priority} onValueChange={v=>setTaskForm({...taskForm,priority:v})}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>Due date</Label><Input type="date" value={taskForm.due_date} onChange={e=>setTaskForm({...taskForm,due_date:e.target.value})}/></div>
                </div>
                <div className="space-y-2"><Label>Assignee</Label>
                  <Select value={taskForm.assignee_id || "unassigned"} onValueChange={v=>setTaskForm({...taskForm,assignee_id: v==="unassigned" ? "" : v})}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {members.map(m => <SelectItem key={m.user_id} value={m.user_id}>{m.profiles?.full_name || m.profiles?.email}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter><Button type="submit">Create</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { l: "Total", v: stats.total },
          { l: "To do", v: stats.todo },
          { l: "In progress", v: stats.inProgress },
          { l: "Done", v: stats.done },
          { l: "Overdue", v: stats.overdue, danger: true },
        ].map(s => (
          <Card key={s.l} className="border-border/50"><CardContent className="p-4">
            <div className="text-xs text-muted-foreground uppercase tracking-wider">{s.l}</div>
            <div className={`text-2xl font-bold mt-1 ${s.danger && s.v > 0 ? "text-destructive" : ""}`}>{s.v}</div>
          </CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="tasks">
        <TabsList><TabsTrigger value="tasks">Tasks</TabsTrigger><TabsTrigger value="members">Members ({members.length})</TabsTrigger></TabsList>

        <TabsContent value="tasks" className="space-y-3 mt-4">
          {tasks.length === 0 ? (
            <Card className="border-dashed border-2"><CardContent className="py-12 text-center text-muted-foreground">No tasks yet. Create one to get started.</CardContent></Card>
          ) : tasks.map(t => {
            const overdue = t.due_date && t.status !== "done" && isPast(parseISO(t.due_date));
            const canEdit = isAdmin || t.assignee_id === user?.id;
            return (
              <Card key={t.id} className="border-border/50">
                <CardContent className="p-4 flex flex-wrap items-center gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <div className="font-medium flex items-center gap-2">
                      {t.title}
                      {overdue && <AlertTriangle className="h-4 w-4 text-destructive"/>}
                    </div>
                    {t.description && <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{t.description}</p>}
                    <div className="text-xs text-muted-foreground mt-1 flex gap-3 flex-wrap">
                      <span>👤 {assigneeName(t.assignee_id)}</span>
                      {t.due_date && <span className={overdue ? "text-destructive font-medium" : ""}>📅 {format(parseISO(t.due_date), "MMM d, yyyy")}</span>}
                      <Badge variant={t.priority === "high" ? "destructive" : t.priority === "medium" ? "secondary" : "outline"} className="text-xs">{t.priority}</Badge>
                    </div>
                  </div>
                  <Select value={t.status} disabled={!canEdit} onValueChange={(v: any) => updateTask(t.id, { status: v })}>
                    <SelectTrigger className="w-[140px]"><SelectValue/></SelectTrigger>
                    <SelectContent>{STATUS.map(s => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
                  </Select>
                  {isAdmin && (
                    <Button size="icon" variant="ghost" onClick={() => deleteTask(t.id)}><Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive"/></Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="members" className="mt-4 space-y-3">
          {isAdmin && (
            <Dialog open={memberOpen} onOpenChange={setMemberOpen}>
              <DialogTrigger asChild><Button variant="outline"><Plus className="h-4 w-4 mr-1"/>Add member</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add member</DialogTitle></DialogHeader>
                <form onSubmit={inviteMember} className="space-y-4">
                  <div className="space-y-2"><Label>Email</Label><Input type="email" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="teammate@company.com" required/>
                    <p className="text-xs text-muted-foreground">User must already have an account.</p>
                  </div>
                  <DialogFooter><Button type="submit">Add</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
          <div className="space-y-2">
            {members.map(m => (
              <Card key={m.id} className="border-border/50"><CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">
                    {(m.profiles?.full_name || m.profiles?.email || "?").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium">{m.profiles?.full_name || m.profiles?.email}</div>
                    <div className="text-xs text-muted-foreground">{m.profiles?.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.role === "admin" ? "default" : "outline"} className="gap-1">
                    {m.role === "admin" ? <Crown className="h-3 w-3"/> : <UserIcon className="h-3 w-3"/>}
                    {m.role}
                  </Badge>
                  {isAdmin && m.user_id !== project.owner_id && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => toggleRole(m.id, m.role)}>Make {m.role === "admin" ? "member" : "admin"}</Button>
                      <Button size="icon" variant="ghost" onClick={() => removeMember(m.id)}><Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive"/></Button>
                    </>
                  )}
                </div>
              </CardContent></Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
