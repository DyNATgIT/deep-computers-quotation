'use client';

import { useEffect, useState } from 'react';
import { Shield, User, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'salesperson';
  created_at: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/admin/users');
      const text = await res.text();
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setUsers(json.users ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateRole = async (id: string, role: 'admin' | 'salesperson') => {
    setSavingId(id);
    setError(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, role }),
      });
      const text = await res.text();
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-7 animate-fade-in">
      <header>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink">User Management</h1>
        <p className="text-sm text-ink-muted mt-1">
          Promote staff to admin or demote them. Admin-only page.
        </p>
      </header>

      {error && (
        <div className="card border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-canvas-subtle border-b border-line-subtle">
            <tr>
              <th className="px-4 py-3 text-left label">User</th>
              <th className="px-4 py-3 text-left label">Role</th>
              <th className="px-4 py-3 text-left label">Joined</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {loading ? (
              <tr><td colSpan={4} className="p-8 text-center text-ink-muted">Loading…</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-ink-muted">No users yet</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {u.role === 'admin'
                        ? <Shield className="h-4 w-4 text-dc-blue" />
                        : <User className="h-4 w-4 text-ink-faint" />}
                      <div>
                        <div className="text-sm text-ink">{u.email}</div>
                        {u.full_name && <div className="text-xs text-ink-muted">{u.full_name}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx(
                      'pill',
                      u.role === 'admin' ? 'bg-dc-blue-soft text-dc-blue border border-dc-blue/15' : 'bg-canvas-subtle text-ink-muted border border-line',
                    )}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {new Date(u.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role === 'admin' ? (
                      <button
                        onClick={() => updateRole(u.id, 'salesperson')}
                        disabled={savingId === u.id}
                        className="text-xs text-ink-muted hover:text-status-danger disabled:opacity-40 transition-colors"
                      >
                        {savingId === u.id ? '…' : 'Demote to salesperson'}
                      </button>
                    ) : (
                      <button
                        onClick={() => updateRole(u.id, 'admin')}
                        disabled={savingId === u.id}
                        className="text-xs text-dc-blue hover:text-dc-blue disabled:opacity-40 transition-colors"
                      >
                        {savingId === u.id ? '…' : 'Promote to admin'}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-ink-faint">
        💡 New users sign up at <code className="text-dc-blue font-mono">/signup</code>. The very first user becomes admin automatically;
        anyone after that joins as salesperson.
      </p>
    </div>
  );
}
