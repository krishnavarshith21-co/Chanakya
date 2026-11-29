'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  FileText,
  Download,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  MinusCircle,
  X,
  ExternalLink,
} from 'lucide-react';
import { store } from '@/lib/store';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { AuditRecord, AuditStage } from '@/lib/types';

const STAGES: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All Stages' },
  { value: 'inbound_validation', label: 'Inbound Validation (KAVACH)' },
  { value: 'control_plane_permission', label: 'Control Plane Permission' },
  { value: 'outgoing_verification', label: 'Outgoing Verification (Verifier)' },
  { value: 'final_authorization', label: 'Final Authorization (Gateway)' },
  { value: 'policy_governance', label: 'Policy Governance' },
  { value: 'session_lifecycle', label: 'Session Lifecycle' },
];

function inferStage(r: AuditRecord): AuditStage {
  if (r.stage) return r.stage;
  if (r.actor === 'KAVACH' || r.eventType.includes('inbound')) return 'inbound_validation';
  if (r.eventType.startsWith('cp_')) return 'control_plane_permission';
  if (r.actor === 'VERIFIER' || r.eventType.includes('verification')) return 'outgoing_verification';
  if (r.actor === 'GATEWAY' || r.eventType.includes('gateway')) return 'final_authorization';
  if (r.eventType.includes('policy')) return 'policy_governance';
  return 'session_lifecycle';
}

const STAGE_BADGE: Record<AuditStage, string> = {
  inbound_validation: 'bg-crimson/15 text-crimson border-crimson/30',
  control_plane_permission: 'bg-amber/15 text-amber border-amber/30',
  outgoing_verification: 'bg-teal/15 text-teal border-teal/30',
  final_authorization: 'bg-gold/15 text-gold border-gold/30',
  policy_governance: 'bg-emerald/15 text-emerald border-emerald/30',
  session_lifecycle: 'bg-white/10 text-silver border-white/15',
};

export default function AuditPage() {
  const searchParams = useSearchParams();
  const initialSession = searchParams.get('session') ?? 'all';

  const records = useMemo(() => store.getAuditRecords(), []);
  const sessions = useMemo(() => {
    const ids = Array.from(new Set(records.map((r) => r.sessionId)));
    return ids;
  }, [records]);

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [validationFilter, setValidationFilter] = useState('all');
  const [authFilter, setAuthFilter] = useState('all');
  const [sessionFilter, setSessionFilter] = useState(initialSession);
  const [inspectRecord, setInspectRecord] = useState<AuditRecord | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (inspectRecord && !dlg.open) {
      dlg.showModal();
    } else if (!inspectRecord && dlg.open) {
      dlg.close();
    }
  }, [inspectRecord]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const stage = inferStage(r);
      if (stageFilter !== 'all' && stage !== stageFilter) return false;
      if (validationFilter !== 'all' && r.validationOutcome !== validationFilter) return false;
      if (authFilter !== 'all' && r.authorizationStatus !== authFilter) return false;
      if (sessionFilter !== 'all' && r.sessionId !== sessionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.sessionId.toLowerCase().includes(q) ||
          r.actor.toLowerCase().includes(q) ||
          r.proposedAction.toLowerCase().includes(q) ||
          (r.reason ?? '').toLowerCase().includes(q) ||
          (r.productId ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, stageFilter, validationFilter, authFilter, sessionFilter, search]);

  const sanitizeExportText = (val: unknown) =>
    String(val ?? '').replace(/\b(unitCost|passwordHash|password)\s*[:=]\s*\S+/gi, '[REDACTED]');

  const exportJSON = () => {
    const payload = filtered.map((r) => ({
      id: r.id,
      sequence: r.sequence ?? null,
      timestamp: r.timestamp,
      sessionId: r.sessionId,
      roundNumber: r.roundNumber,
      stage: inferStage(r),
      actor: r.actor,
      eventType: r.eventType,
      productId: r.productId ?? null,
      quantity: r.quantity ?? null,
      quoteAmount: r.quoteAmount ?? null,
      policyVersion: r.policyVersion ?? null,
      proposedAction: sanitizeExportText(r.proposedAction),
      validationOutcome: r.validationOutcome,
      authorizationStatus: r.authorizationStatus,
      reason: r.reason ? sanitizeExportText(r.reason) : null,
      relatedQuoteId: r.relatedQuoteId ?? null,
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chanakya-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    const headers = [
      'id',
      'sequence',
      'timestamp',
      'sessionId',
      'roundNumber',
      'stage',
      'actor',
      'eventType',
      'productId',
      'quantity',
      'quoteAmount',
      'policyVersion',
      'validationOutcome',
      'authorizationStatus',
      'proposedAction',
      'reason',
      'relatedQuoteId',
    ];
    const escapeCell = (val: unknown) => {
      const cleaned = sanitizeExportText(val);
      const formulaSafe = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
      return `"${formulaSafe.replace(/"/g, '""')}"`;
    };
    const rows = filtered.map((r) =>
      [
        r.id,
        r.sequence ?? '',
        r.timestamp,
        r.sessionId,
        r.roundNumber,
        inferStage(r),
        r.actor,
        r.eventType,
        r.productId ?? '',
        r.quantity ?? '',
        r.quoteAmount ?? '',
        r.policyVersion ?? '',
        r.validationOutcome,
        r.authorizationStatus,
        r.proposedAction,
        r.reason ?? '',
        r.relatedQuoteId ?? '',
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chanakya-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gold uppercase tracking-widest">
            Chronological Stage-Separated Ledger
          </span>
          <h1 className="font-serif text-3xl text-ivory mt-1">Audit Trail</h1>
          <p className="text-sm text-slate mt-1">
            Showing {filtered.length} of {records.length} append-only local audit records with decoupled validation, permission, verification, and authorization stages.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={exportCSV}
            className="px-3.5 py-2 rounded-xl border border-white/10 text-xs text-silver hover:text-ivory hover:bg-white/5 flex items-center gap-1.5 transition-colors"
          >
            <Download size={13} /> Export CSV
          </button>
          <button
            type="button"
            onClick={exportJSON}
            className="px-3.5 py-2 rounded-xl bg-gold/15 border border-gold/30 text-xs text-gold hover:bg-gold/25 flex items-center gap-1.5 font-medium transition-colors"
          >
            <Download size={13} /> Export JSON
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="liquid-glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, actor, action..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-ivory placeholder:text-slate focus:outline-none focus:border-gold/50"
          />
        </div>

        <select
          aria-label="Filter by audit stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-silver"
        >
          {STAGES.map((s) => (
            <option key={s.value} value={s.value} className="bg-[#0B141B]">
              {s.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by validation outcome"
          value={validationFilter}
          onChange={(e) => setValidationFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-silver"
        >
          <option value="all" className="bg-[#0B141B]">
            All Validation States
          </option>
          <option value="passed" className="bg-[#0B141B]">
            Validation Passed
          </option>
          <option value="failed" className="bg-[#0B141B]">
            Validation Failed
          </option>
          <option value="skipped" className="bg-[#0B141B]">
            Validation Skipped
          </option>
        </select>

        <select
          aria-label="Filter by authorization status"
          value={authFilter}
          onChange={(e) => setAuthFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-silver"
        >
          <option value="all" className="bg-[#0B141B]">
            All Auth States
          </option>
          <option value="authorized" className="bg-[#0B141B]">
            Authorized
          </option>
          <option value="denied" className="bg-[#0B141B]">
            Denied
          </option>
          <option value="not_required" className="bg-[#0B141B]">
            Not Required (Advisory/Verify)
          </option>
        </select>

        <select
          aria-label="Filter by session ID"
          value={sessionFilter}
          onChange={(e) => setSessionFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-silver"
        >
          <option value="all" className="bg-[#0B141B]">
            All Sessions ({sessions.length})
          </option>
          {sessions.map((sid) => (
            <option key={sid} value={sid} className="bg-[#0B141B]">
              {sid}
            </option>
          ))}
        </select>
      </div>

      {/* Scrollable Accessible Ledger Table */}
      <div className="liquid-glass rounded-2xl overflow-hidden border border-white/10">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Filter size={22} className="text-slate mx-auto mb-2" />
            <p className="text-sm text-ivory">No audit records match the active filters.</p>
          </div>
        ) : (
          <div
            tabIndex={0}
            aria-label="Audit trail ledger"
            className="overflow-x-auto max-h-[640px] focus:outline-none"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-obsidian/95 backdrop-blur border-b border-white/10 text-[10px] font-mono text-slate uppercase">
                <tr>
                  <th className="px-3 py-3 whitespace-nowrap">Timestamp · ID</th>
                  <th className="px-3 py-3 whitespace-nowrap">Stage & Actor</th>
                  <th className="px-3 py-3 whitespace-nowrap">Session / Quote</th>
                  <th className="px-3 py-3">Action & Decision Reason</th>
                  <th className="px-3 py-3 whitespace-nowrap">Validation</th>
                  <th className="px-3 py-3 whitespace-nowrap">Authorization</th>
                  <th className="px-3 py-3 whitespace-nowrap text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map((rec) => {
                  const stage = inferStage(rec);
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-white/[0.025] transition-colors align-top"
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono">
                        <div className="text-ivory">{formatDate(rec.timestamp)}</div>
                        <div className="text-[10px] text-slate max-w-[140px] truncate" title={rec.id}>
                          #{rec.sequence ?? '—'} · {rec.id}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border font-mono text-[10px] uppercase ${STAGE_BADGE[stage]}`}
                        >
                          {stage.replace(/_/g, ' ')}
                        </span>
                        <div className="font-mono text-[11px] text-silver mt-1">
                          {rec.actor} · R{rec.roundNumber}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] max-w-[175px]">
                        <div className="text-silver truncate" title={rec.sessionId}>
                          {rec.sessionId}
                        </div>
                        <div className="text-slate mt-0.5 truncate" title={rec.productId}>
                          {rec.productId ? `${rec.productId}` : '—'}
                          {rec.quantity ? ` × ${rec.quantity}` : ''}
                          {rec.quoteAmount ? ` · ${formatCurrency(rec.quoteAmount)}` : ''}
                          {rec.policyVersion ? ` · v${rec.policyVersion}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 max-w-xs">
                        <div className="text-ivory font-medium break-words">{rec.proposedAction}</div>
                        {rec.reason && <div className="text-slate mt-0.5 break-words">{rec.reason}</div>}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono">
                        {rec.validationOutcome === 'passed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald">
                            <CheckCircle2 size={13} /> passed
                          </span>
                        ) : rec.validationOutcome === 'failed' ? (
                          <span className="inline-flex items-center gap-1 text-crimson">
                            <XCircle size={13} /> failed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate">
                            <MinusCircle size={13} /> skipped
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] uppercase ${
                            rec.authorizationStatus === 'authorized'
                              ? 'bg-emerald/15 text-emerald'
                              : rec.authorizationStatus === 'denied'
                                ? 'bg-crimson/15 text-crimson'
                                : 'bg-white/5 text-slate'
                          }`}
                        >
                          {rec.authorizationStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setInspectRecord(rec)}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/10 text-gold text-[11px] font-mono inline-flex items-center gap-1"
                        >
                          <FileText size={11} /> JSON
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Native <dialog> Inspector Modal */}
      <dialog
        ref={dialogRef}
        closedby="any"
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = '';
          setInspectRecord(null);
        }}
        className="w-[min(92vw,42rem)] m-auto rounded-2xl bg-[#0B141B] text-[#F2EFE8] border border-white/15 p-0 backdrop:bg-black/75 shadow-2xl"
      >
        {inspectRecord && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono text-gold uppercase">
                  Audit Event Payload
                </span>
                <h2 className="font-mono text-sm font-semibold text-ivory mt-0.5">
                  {inspectRecord.id}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close audit detail dialog"
                onClick={() => dialogRef.current?.close()}
                className="p-1.5 rounded-lg text-slate hover:text-ivory hover:bg-white/5"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-mono">
              <Link
                href={`/app/negotiations/${inspectRecord.sessionId}`}
                className="px-2.5 py-1 rounded bg-gold/15 text-gold hover:bg-gold/25 inline-flex items-center gap-1"
              >
                Open Session {inspectRecord.sessionId} <ExternalLink size={11} />
              </Link>
              {inspectRecord.relatedQuoteId && (
                <span className="px-2.5 py-1 rounded bg-white/5 text-silver">
                  Token: {inspectRecord.relatedQuoteId}
                </span>
              )}
            </div>

            <pre className="p-4 rounded-xl bg-obsidian border border-white/10 text-[11px] font-mono text-silver overflow-auto max-h-80">
              {JSON.stringify(inspectRecord, null, 2)}
            </pre>
          </div>
        )}
      </dialog>
    </div>
  );
}
