import QuotationBuilder from '@/components/quotation/QuotationBuilder';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default async function EditQuotationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <Link href="/quotation/history" className="text-xs text-slate-500 hover:underline flex items-center gap-1">
            <ArrowLeft className="h-3 w-3" /> Back to history
          </Link>
          <h1 className="text-2xl font-bold mt-1">Edit Quotation</h1>
        </div>
      </header>

      <QuotationBuilder loadId={id} />
    </div>
  );
}
