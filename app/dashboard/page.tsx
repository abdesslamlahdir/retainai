'use client';

import { useEffect, useState } from 'react';

interface CustomerRow {
  id: string;
  subscriptionId: string;
  name: string;
  email: string;
  mrr: number;
  currency: string;
  createdAt: number;
  failedPayments: number;
  riskScore: number;
}

function RiskBadge({ score }: { score: number }) {
  const config =
    score > 70
      ? { label: 'Élevé', bg: 'bg-red-100', text: 'text-red-700', ring: 'ring-red-300', bar: 'bg-red-500' }
      : score > 40
      ? { label: 'Moyen', bg: 'bg-orange-100', text: 'text-orange-700', ring: 'ring-orange-300', bar: 'bg-orange-500' }
      : { label: 'Faible', bg: 'bg-green-100', text: 'text-green-700', ring: 'ring-green-300', bar: 'bg-green-500' };

  return (
    <div className="flex flex-col gap-1 min-w-[96px]">
      <div className="flex items-center justify-between">
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ring-1 ${config.bg} ${config.text} ${config.ring}`}>
          {config.label}
        </span>
        <span className={`text-xs font-bold ${config.text}`}>{score}</span>
      </div>
      <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${config.bar}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function formatDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatMRR(amount: number, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount);
}

export default function DashboardPage() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/subscriptions')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setRows(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const totalMRR = rows.reduce((s, r) => s + r.mrr, 0);
  const atRisk = rows.filter((r) => r.riskScore > 70).length;
  const avgRisk =
    rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.riskScore, 0) / rows.length) : 0;

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard Abonnements</h1>
            <p className="text-sm text-gray-500 mt-0.5">Abonnements Stripe actifs · mis à jour en temps réel</p>
          </div>
          <button
            onClick={() => { setLoading(true); setError(null); fetch('/api/subscriptions').then(r => r.json()).then(d => { if (d.error) throw new Error(d.error); setRows(d); }).catch(e => setError(e.message)).finally(() => setLoading(false)); }}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 shadow-sm transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Actualiser
          </button>
        </div>

        {/* Stats */}
        {!loading && !error && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Clients actifs" value={rows.length.toString()} sub="abonnements actifs" />
            <StatCard
              label="MRR Total"
              value={formatMRR(totalMRR, rows[0]?.currency ?? 'eur')}
              sub="revenu mensuel récurrent"
            />
            <StatCard
              label="Clients à risque"
              value={atRisk.toString()}
              sub={`score moyen : ${avgRisk}/100`}
              highlight={atRisk > 0}
            />
          </div>
        )}

        {/* Content */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-gray-500">Chargement des abonnements Stripe…</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
            <strong>Erreur :</strong> {error}
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="text-center py-24 text-gray-400">Aucun abonnement actif trouvé.</div>
        )}

        {!loading && !error && rows.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  <th className="text-left px-5 py-3">Client</th>
                  <th className="text-right px-5 py-3">MRR</th>
                  <th className="text-left px-5 py-3">Inscrit le</th>
                  <th className="text-center px-5 py-3">Paiements échoués</th>
                  <th className="text-left px-5 py-3">Score de risque</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((row) => (
                  <tr key={row.subscriptionId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-medium text-gray-900">{row.name}</div>
                      {row.email && <div className="text-xs text-gray-400">{row.email}</div>}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold text-gray-900 tabular-nums">
                      {formatMRR(row.mrr, row.currency)}
                    </td>
                    <td className="px-5 py-4 text-gray-600">{formatDate(row.createdAt)}</td>
                    <td className="px-5 py-4 text-center">
                      {row.failedPayments > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold text-xs ring-1 ring-red-300">
                          ✕ {row.failedPayments}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs ring-1 ring-green-300">
                          ✓ 0
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <RiskBadge score={row.riskScore} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}

function StatCard({ label, value, sub, highlight = false }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`bg-white rounded-xl border shadow-sm p-5 ${highlight ? 'border-red-200' : 'border-gray-200'}`}>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${highlight ? 'text-red-600' : 'text-gray-900'}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}
