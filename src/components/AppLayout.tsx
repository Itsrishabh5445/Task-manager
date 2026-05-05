import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, FolderKanban, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const initials = (user?.user_metadata?.full_name || user?.email || "U").slice(0, 2).toUpperCase();

  const navItem = ({ isActive }: { isActive: boolean }) =>
    cn("flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
      isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-foreground");

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <aside className="fixed inset-y-0 left-0 w-64 border-r border-border bg-card/80 backdrop-blur-sm hidden md:flex flex-col">
        <Link to="/dashboard" className="px-6 py-5 font-bold text-xl flex items-center gap-2">
          <span className="text-gradient">◆ Tasklane</span>
        </Link>
        <nav className="px-3 space-y-1 flex-1">
          <NavLink to="/dashboard" className={navItem}><LayoutDashboard className="h-4 w-4"/>Dashboard</NavLink>
          <NavLink to="/projects" className={navItem}><FolderKanban className="h-4 w-4"/>Projects</NavLink>
        </nav>
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-9 w-9 rounded-full bg-gradient-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">{initials}</div>
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">{user?.user_metadata?.full_name || "Member"}</div>
              <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={async () => { await signOut(); navigate("/"); }}>
            <LogOut className="h-4 w-4 mr-2"/> Sign out
          </Button>
        </div>
      </aside>
      <header className="md:hidden sticky top-0 z-10 flex items-center justify-between px-4 h-14 border-b bg-card/90 backdrop-blur">
        <Link to="/dashboard" className="font-bold text-gradient">◆ Tasklane</Link>
        <div className="flex gap-2">
          <Button asChild variant="ghost" size="sm"><Link to="/dashboard">Dashboard</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/projects">Projects</Link></Button>
          <Button variant="outline" size="sm" onClick={async () => { await signOut(); navigate("/"); }}><LogOut className="h-4 w-4"/></Button>
        </div>
      </header>
      <main className="md:pl-64">
        <div className="max-w-6xl mx-auto p-6 lg:p-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
