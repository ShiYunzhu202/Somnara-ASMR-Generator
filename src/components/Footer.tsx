import { Moon } from "lucide-react";

const navLinks = [
  { label: "理念", href: "#manifesto" },
  { label: "能力", href: "#ecosystem" },
  { label: "声音库", href: "#library" },
  { label: "预约", href: "#cta" },
];

const legalLinks = [
  { label: "隐私说明", href: "#" },
  { label: "使用条款", href: "#" },
  { label: "联系我们", href: "#" },
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-ink/5 bg-cream py-16 md:py-20">
      <div className="container">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <a href="#hero" className="flex items-center gap-2 text-ink">
              <Moon className="h-5 w-5" strokeWidth={2} />
              <span className="font-display text-xl font-semibold tracking-tight">
                SomnaLoop
              </span>
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/60">
              生理状态驱动的助眠声音设计。用声音与感知科学，为身体创造一个值得放松的夜晚。
            </p>
          </div>

          <div className="md:col-span-3 md:col-start-7">
            <h3 className="font-mono text-xs uppercase tracking-wider text-moon-gray">
              导航
            </h3>
            <ul className="mt-4 flex flex-col gap-3">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-ink/70 transition-colors hover:text-ink"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-xs uppercase tracking-wider text-moon-gray">
              法律与联系
            </h3>
            <ul className="mt-4 flex flex-col gap-3">
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-ink/70 transition-colors hover:text-ink"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 border-t border-ink/5 pt-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="text-xs text-ink/40">
              &copy; {currentYear} SomnaLoop. 保留所有权利。
            </p>
            <p className="max-w-md text-xs leading-relaxed text-ink/40">
              免责声明：本演示非医疗设备，不提供诊断或真实睡眠分期。所有声音素材均为演示用途。
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
