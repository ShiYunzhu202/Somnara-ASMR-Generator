import { useState } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  BarChart3,
  Settings,
  Cpu,
  Menu,
  X,
  Moon,
  Bell,
  User,
} from "lucide-react";

const navItems = [
  { to: "/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { to: "/reports", label: "睡眠报告", icon: BarChart3 },
  { to: "/device", label: "设备控制", icon: Cpu },
  { to: "/settings", label: "设置", icon: Settings },
];

function Sidebar({ closeMobile }: { closeMobile?: () => void }) {
  const location = useLocation();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-ink/5 px-6">
        <Moon className="h-5 w-5 text-ink" />
        <span className="font-display text-lg font-semibold text-ink">SomnaLoop</span>
      </div>
      <nav className="flex-1 space-y-1 p-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={closeMobile}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                active
                  ? "bg-ink text-cream"
                  : "text-ink/70 hover:bg-ink/5 hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-ink/5 p-4">
        <Link
          to="/"
          className="block rounded-xl px-4 py-3 text-sm font-medium text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink"
        >
          返回官网
        </Link>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-ink/10 bg-cream-2 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile header */}
      <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-ink/10 bg-cream/95 px-4 backdrop-blur-md lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <Moon className="h-5 w-5" />
          SomnaLoop
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 text-ink"
          aria-label="切换菜单"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/20" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-64 bg-cream-2 shadow-xl">
            <Sidebar closeMobile={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="min-h-screen lg:ml-64 lg:pt-0 pt-16">
        <div className="border-b border-ink/10 bg-cream/80 backdrop-blur-sm">
          <div className="container flex h-16 items-center justify-end gap-4">
            <button className="relative flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink">
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" />
            </button>
            <button className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink">
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="container py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
