'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { ArrowRight, Loader2 } from 'lucide-react';
import Logo from '@/components/Logo';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null); setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) { setError(error.message); return; }
    if (data.session) router.push('/dashboard');
    else setMsg('Check your email to confirm your account.');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-canvas-subtle">
      <div className="w-full max-w-sm space-y-8 animate-slide-up">
        <div className="text-center">
          <Logo size={56} showWordmark className="justify-center" />
        </div>

        <div>
          <h1 className="text-3xl font-bold text-ink">Create account</h1>
          <p className="mt-2 text-sm text-ink-muted">
            First user becomes admin · others join as salesperson.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label">Email</label>
            <input
              type="email" required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mt-1.5 w-full h-11"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="label">Password (min 6 chars)</label>
            <input
              type="password" minLength={6} required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input mt-1.5 w-full h-11"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-status-danger-border bg-status-danger-bg px-3 py-2.5 text-sm text-status-danger">
              {error}
            </div>
          )}
          {msg && (
            <div className="rounded-lg border border-status-success-border bg-status-success-bg px-3 py-2.5 text-sm text-status-success">
              {msg}
            </div>
          )}

          <button
            type="submit" disabled={loading}
            className="btn-brand w-full h-11 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
              <>Create account <ArrowRight className="h-4 w-4" /></>
            )}
          </button>
        </form>

        <div className="text-center text-sm">
          <span className="text-ink-muted">Already have an account? </span>
          <Link href="/login" className="text-dc-blue hover:text-dc-blue-glow font-medium">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
