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
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <header>
        <h1 className="text-2xl font-bold">User Management</h1>
        <p className="text-sm text-slate-600 mt-1">
          Promote staff to admin or demote them. Admin-only page.
        </p>
      </header>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2 text-left">User</th>
              <th className="px-3 py-2 text-left">Role</th>
              <th className="px-3 py-2 text-left">Joined</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={4} className="p-6 text-center text-slate-500">Loading…</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={4} className="p-6 text-center text-slate-500">No users yet</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      {u.role === 'admin'
                        ? <Shield className="h-4 w-4 text-blue-600" />
                        : <User className="h-4 w-4 text-slate-400" />}
                      <div>
                        <div className="text-sm">{u.email}</div>
                        {u.full_name && <div className="text-xs text-slate-500">{u.full_name}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={clsx(
                      'inline-block px-2 py-0.5 rounded text-xs',
                      u.role === 'admin' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700',
                    )}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500">
                    {new Date(u.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric',
                    })}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {u.role === 'admin' ? (
                      <button
                        onClick={() => updateRole(u.id, 'salesperson')}
                        disabled={savingId === u.id}
                        className="text-xs text-slate-600 hover:text-red-700 disabled:opacity-40"
                      >
                        {savingId === u.id ? '…' : 'Demote to salesperson'}
                      </button>
                    ) : (
                      <button
                        onClick={() => updateRole(u.id, 'admin')}
                        disabled={savingId === u.id}
                        className="text-xs text-brand-accent hover:underline disabled:opacity-40"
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

      <p className="text-xs text-slate-500">
        💡 New users sign up at <code>/signup</code>. The very first user becomes admin automatically;
        anyone after that joins as salesperson.
      </p>
    </div>
  );
}
