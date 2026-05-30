import QuotationBuilder from '@/components/quotation/QuotationBuilder';
import Link from 'next/link';
import { History } from 'lucide-react';

export default function QuotationPage() {
  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink">New Quotation</h1>
          <p className="text-sm text-ink-muted mt-1">
            Fill customer info, then use AI Suggest or pick items manually.
          </p>
        </div>
        <Link
          href="/quotation/history"
          className="text-sm text-dc-blue hover:text-dc-blue transition-colors flex items-center gap-1"
        >
          <History className="h-4 w-4" /> History
        </Link>
      </header>

      <QuotationBuilder />
    </div>
  );
}
