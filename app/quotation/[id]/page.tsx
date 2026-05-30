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
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <header>
        <Link href="/quotation/history" className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-1 w-fit">
          <ArrowLeft className="h-3 w-3" /> Back to history
        </Link>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink mt-2">Edit Quotation</h1>
      </header>

      <QuotationBuilder loadId={id} />
    </div>
  );
}
