'use client';

import { useState } from 'react';
import TallyUploader from '@/components/TallyUploader';
import InventoryTable from '@/components/InventoryTable';

export default function InventoryPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7 animate-fade-in">
      <header>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink">Inventory</h1>
        <p className="text-sm text-ink-muted mt-1">
          Sync your TallyPrime stock here. The AI will only suggest items present in this table.
        </p>
      </header>

      <section>
        <h2 className="section-heading mb-3">
          Step 1 — Sync from Tally
        </h2>
        <TallyUploader onComplete={() => setRefreshKey((k) => k + 1)} />
      </section>

      <section>
        <h2 className="section-heading mb-3">
          Step 2 — Current stock
        </h2>
        <InventoryTable refreshKey={refreshKey} />
      </section>
    </div>
  );
}
