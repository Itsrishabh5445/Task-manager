import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, FolderKanban, Crown, User } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1, "Name required").max(80),
  description: z.string().trim().max(500).optional(),
});

type Project = {
  id: string; name: string; description: string | null; owner_id: string; created_at: string;
  project_members: { role: string; user_id: string }[];
};

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("projects")
      .select("*, project_members(role,user_id)")
      .order("created_at", { ascending: false });
    setProjects((data as any) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.errors[0].message);
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("projects").insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      owner_id: user.id,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Project created");
    setOpen(false); setForm({ name: "", description: "" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Projects</h1>
          <p className="text-muted-foreground mt-1">Spaces for your team to collaborate.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button className="bg-gradient-primary"><Plus className="h-4 w-4 mr-1"/>New project</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create a project</DialogTitle></DialogHeader>
            <form onSubmit={create} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Q4 Launch" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Description</Label>
                <Textarea id="desc" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="What's this project about?" />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create project"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? <p className="text-muted-foreground">Loading…</p>
        : projects.length === 0 ? (
          <Card className="border-dashed border-2 bg-transparent">
            <CardContent className="py-16 text-center">
              <FolderKanban className="h-12 w-12 mx-auto mb-4 text-muted-foreground/40"/>
              <h3 className="font-semibold mb-1">No projects yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Create your first project to get started.</p>
              <Button onClick={() => setOpen(true)} className="bg-gradient-primary"><Plus className="h-4 w-4 mr-1"/>New project</Button>
            </CardContent>
          </Card>
        ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(p => {
            const myRole = p.project_members.find(m => m.user_id === user?.id)?.role;
            return (
              <Link key={p.id} to={`/projects/${p.id}`}>
                <Card className="h-full hover:shadow-elegant hover:border-primary/30 transition-all cursor-pointer group">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="h-10 w-10 rounded-lg bg-gradient-primary flex items-center justify-center text-primary-foreground font-bold">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                      {myRole === "admin" ? (
                        <Badge variant="secondary" className="gap-1"><Crown className="h-3 w-3"/>Admin</Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1"><User className="h-3 w-3"/>Member</Badge>
                      )}
                    </div>
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">{p.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 mt-1 min-h-[2.5rem]">{p.description || "No description"}</p>
                    <div className="text-xs text-muted-foreground mt-4">{p.project_members.length} member{p.project_members.length !== 1 && "s"}</div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
