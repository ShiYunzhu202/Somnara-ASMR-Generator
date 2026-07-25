import { useEffect, useState } from "react";
import { X, Check, Loader2 } from "lucide-react";
import { subscribeEmail } from "@/api/subscribe";

interface CtaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CtaModal({ isOpen, onClose }: CtaModalProps) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSubmitted(false);
      setSubmitting(false);
      setError(null);
      setEmail("");
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;

    setSubmitting(true);
    setError(null);

    try {
      await subscribeEmail(email);
      setSubmitted(true);
      setTimeout(() => {
        onClose();
      }, 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-md scale-100 rounded-2xl bg-cream p-8 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-ink/50 transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="关闭"
        >
          <X className="h-5 w-5" />
        </button>

        {!submitted ? (
          <>
            <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-moon-gray">
              早期体验
            </p>
            <h3 className="font-serif text-3xl font-medium text-ink">
              预约 SomnaLoop
            </h3>
            <p className="mt-3 text-ink/60">
              留下邮箱，我们会在产品开放测试时第一时间通知你。
            </p>
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
              <input
                type="email"
                required
                disabled={submitting}
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-ink/10 bg-cream-2 px-4 py-3 text-sm text-ink outline-none transition-all placeholder:text-ink/30 focus:border-ink/40 focus:ring-2 focus:ring-ink/5 disabled:opacity-50"
              />
              {error && (
                <p className="text-xs text-red-600">{error}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-cream transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    提交中…
                  </>
                ) : (
                  "提交预约"
                )}
              </button>
            </form>
            <p className="mt-4 text-xs text-ink/40">
              本演示非医疗设备，不提供诊断或真实睡眠分期。
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-ink/5">
              <Check className="h-7 w-7 text-ink" />
            </div>
            <h3 className="font-serif text-2xl font-medium text-ink">
              预约已收到
            </h3>
            <p className="mt-2 text-ink/60">
              我们会在第一时间把最新消息发送给你。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
