'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { ArrowRight, Loader2, Sparkles, Package, MessageCircle, Cpu } from 'lucide-react';
import Logo from '@/components/Logo';
import Image from 'next/image';

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get('next') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setError(error.message);
    else router.push(next);
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden">
      {/* Layered ambient background blobs */}
      <div className="absolute top-0 -left-32 w-[500px] h-[500px] rounded-full bg-dc-red-soft/60 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/3 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-dc-purple-soft/40 blur-3xl pointer-events-none animate-float" />
      <div className="absolute bottom-0 -right-32 w-[500px] h-[500px] rounded-full bg-dc-blue-soft/60 blur-3xl pointer-events-none" />

      {/* LEFT — Hero */}
      <div className="hidden lg:flex flex-1 relative items-center justify-center p-12 z-10">
        <div className="relative max-w-md text-center space-y-8 animate-slide-up">
          {/* Floating logo with glow */}
          <div className="relative flex justify-center">
            <div className="absolute inset-0 bg-gradient-brand opacity-30 blur-3xl rounded-full scale-75" />
            <div className="relative">
              <Image
                src="/dc-logo.jpg"
                alt="Deep Computers"
                width={220}
                height={220}
                className="object-contain animate-float"
                priority
              />
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-5xl font-extrabold tracking-[-0.03em] text-gradient leading-none">
              DEEP COMPUTERS
            </h1>
            <p className="text-base text-ink-muted leading-relaxed">
              The AI-powered quotation system,
              <br />
              <span className="text-ink">re-imagined for the modern shop.</span>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <FeatureCard
              icon={<Sparkles className="h-4 w-4" />}
              label="AI Suggest"
              tint="blue"
            />
            <FeatureCard
              icon={<Package className="h-4 w-4" />}
              label="Live Stock"
              tint="purple"
            />
            <FeatureCard
              icon={<MessageCircle className="h-4 w-4" />}
              label="WhatsApp"
              tint="green"
            />
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-ink-faint pt-2">
            <Cpu className="h-3 w-3" />
            <span>Crafted in Bhopal · Powered by Gemini AI</span>
          </div>
        </div>
      </div>

      {/* RIGHT — Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 relative z-10">
        <div className="w-full max-w-sm animate-slide-up">
          <div className="card-elevated p-8 space-y-7">
            {/* Mobile logo */}
            <div className="lg:hidden flex justify-center">
              <Logo size={48} showWordmark />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-ink tracking-tight">Welcome back</h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Sign in to your quotation workspace.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input mt-1.5 w-full h-11"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className="label">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input mt-1.5 w-full h-11"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-status-danger-border bg-status-danger-bg/80 backdrop-blur-sm px-3 py-2.5 text-sm text-status-danger animate-slide-up-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-brand w-full h-11 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="text-center text-sm">
              <span className="text-ink-muted">No account yet? </span>
              <Link href="/signup" className="text-dc-blue hover:text-dc-blue-glow font-semibold transition-colors">
                Create one →
              </Link>
            </div>
          </div>

          <p className="text-center text-[11px] text-ink-faint pt-5 flex items-center justify-center gap-1.5">
            <Sparkles className="h-3 w-3" />
            The first user automatically becomes admin
          </p>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  icon, label, tint,
}: {
  icon: React.ReactNode;
  label: string;
  tint: 'blue' | 'purple' | 'green';
}) {
  const tints = {
    blue:   'text-dc-blue bg-dc-blue-soft',
    purple: 'text-dc-purple bg-dc-purple-soft',
    green:  'text-status-success bg-status-success-bg',
  };
  return (
    <div className="card p-3.5 text-center card-hover-lift">
      <div className={`mx-auto mb-2 w-9 h-9 rounded-lg flex items-center justify-center ${tints[tint]}`}>
        {icon}
      </div>
      <div className="text-[10px] text-ink-muted font-semibold uppercase tracking-[0.08em]">
        {label}
      </div>
    </div>
  );
}
