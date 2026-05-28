'use client';

import { useState } from 'react';
import TallyUploader from '@/components/TallyUploader';
import InventoryTable from '@/components/InventoryTable';

export default function InventoryPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <header>
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="text-sm text-slate-600 mt-1">
          Sync your TallyPrime stock here. The AI will only suggest items present in this table.
        </p>
      </header>

      <section>
        <h2 className="text-sm font-semibold uppercase text-slate-500 mb-3">
          Step 1 — Sync from Tally
        </h2>
        <TallyUploader onComplete={() => setRefreshKey((k) => k + 1)} />
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase text-slate-500 mb-3">
          Step 2 — Current stock
        </h2>
        <InventoryTable refreshKey={refreshKey} />
      </section>
    </div>
  );
}
