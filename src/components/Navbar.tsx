import { useEffect, useState } from "react";
import { Menu, X, Moon } from "lucide-react";

const navLinks = [
  { label: "理念", href: "#manifesto" },
  { label: "能力", href: "#ecosystem" },
  { label: "声音库", href: "#library" },
  { label: "预约", href: "#cta" },
];

interface NavbarProps {
  onCtaClick: () => void;
}

export function Navbar({ onCtaClick }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDark = !scrolled;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-cream/85 backdrop-blur-md border-b border-ink/5"
          : "bg-midnight/20 backdrop-blur-sm"
      }`}
    >
      <div className="container flex h-20 items-center justify-between">
        <a
          href="#hero"
          className={`flex items-center gap-2 transition-colors ${
            isDark ? "text-cream" : "text-ink"
          }`}
        >
          <Moon className="h-5 w-5" strokeWidth={2} />
          <span className="font-display text-xl font-semibold tracking-tight">
            SomnaLoop
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors ${
                isDark
                  ? "text-cream/75 hover:text-cream"
                  : "text-ink/70 hover:text-ink"
              }`}
            >
              {link.label}
            </a>
          ))}
          <a
            href="/dashboard"
            className={`text-sm font-medium transition-colors ${
              isDark
                ? "text-cream/75 hover:text-cream"
                : "text-ink/70 hover:text-ink"
            }`}
          >
            睡眠管理
          </a>
          <a
            href="/sleepbox"
            className={`text-sm font-medium transition-colors ${
              isDark
                ? "text-cream/75 hover:text-cream"
                : "text-ink/70 hover:text-ink"
            }`}
          >
            睡眠盒子
          </a>
          <button
            onClick={onCtaClick}
            className={`rounded-full px-5 py-2.5 text-sm font-medium transition-transform hover:scale-105 active:scale-95 ${
              isDark
                ? "bg-cream text-midnight"
                : "bg-ink text-cream"
            }`}
          >
            预约体验
          </button>
        </nav>

        <button
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors md:hidden ${
            isDark
              ? "border-cream/25 text-cream"
              : "border-ink/10 text-ink"
          }`}
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="切换菜单"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-b border-ink/5 bg-cream/95 backdrop-blur-md md:hidden">
          <div className="container flex flex-col gap-4 py-6">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-base font-medium text-ink/80 hover:text-ink"
              >
                {link.label}
              </a>
            ))}
            <a
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="text-base font-medium text-ink/80 hover:text-ink"
            >
              睡眠管理
            </a>
            <a
              href="/sleepbox"
              onClick={() => setMobileOpen(false)}
              className="text-base font-medium text-ink/80 hover:text-ink"
            >
              睡眠盒子
            </a>
            <button
              onClick={() => {
                setMobileOpen(false);
                onCtaClick();
              }}
              className="mt-2 rounded-full bg-ink px-5 py-3 text-sm font-medium text-cream"
            >
              预约体验
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
