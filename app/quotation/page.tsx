import QuotationBuilder from '@/components/quotation/QuotationBuilder';
import Link from 'next/link';
import { History } from 'lucide-react';

export default function QuotationPage() {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">New Quotation</h1>
          <p className="text-sm text-slate-600 mt-1">
            Fill customer info, then use AI Suggest or pick items manually.
          </p>
        </div>
        <Link
          href="/quotation/history"
          className="text-sm text-brand-accent hover:underline flex items-center gap-1"
        >
          <History className="h-4 w-4" /> History
        </Link>
      </header>

      <QuotationBuilder />
    </div>
  );
}
