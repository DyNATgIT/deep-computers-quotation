import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Cpu, Package, FileText, LogOut } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Deep Computers — Quotation System',
  description: 'AI-powered PC component quotations with Tally Prime sync',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen flex">
          {/* Sidebar */}
          <aside className="w-60 bg-brand text-white flex flex-col">
            <div className="px-5 py-5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Cpu className="h-6 w-6" />
                <div>
                  <div className="font-bold">DEEP COMPUTERS</div>
                  <div className="text-[10px] tracking-widest opacity-60">QUOTATION SYSTEM</div>
                </div>
              </div>
            </div>
            <nav className="flex-1 p-3 space-y-1 text-sm">
              <NavLink href="/inventory" icon={<Package className="h-4 w-4" />}>Inventory</NavLink>
              <NavLink href="/quotation" icon={<FileText className="h-4 w-4" />}>New Quotation</NavLink>
            </nav>
            <div className="p-3 border-t border-white/10">
              <form action="/auth/signout" method="post">
                <button className="flex w-full items-center gap-2 rounded px-3 py-2 text-sm hover:bg-white/10">
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </form>
            </div>
          </aside>

          <main className="flex-1 overflow-x-hidden">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

function NavLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded px-3 py-2 hover:bg-white/10">
      {icon} {children}
    </Link>
  );
}
