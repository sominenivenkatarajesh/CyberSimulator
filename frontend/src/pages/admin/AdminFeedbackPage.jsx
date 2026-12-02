import React, { useEffect, useState, useCallback } from 'react';
import { Download, Send, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

export default function AdminFeedbackPage() {
  const [messages, setMessages] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [banner, setBanner] = useState({ type: '', text: '' });

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter, type: typeFilter, page: String(page), limit: '15' });
      const res = await fetch(`/api/admin/feedback?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessages(data.messages);
        setTotal(data.total ?? data.messages.length);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      showBanner('err', 'Failed to load messages.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, page]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const handleUpdate = async (msgId, status, replyText = '') => {
    const res = await fetch(`/api/admin/feedback/${encodeURIComponent(msgId)}`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status, replyText }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', replyText ? 'Reply sent via email & saved to thread.' : `Status updated to ${status}.`);
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
      fetchMessages();
    } else showBanner('err', data.error || 'Update failed.');
  };

  const handleExportCsv = async () => {
    const params = new URLSearchParams({ status: statusFilter, type: typeFilter });
    const res = await fetch(`/api/admin/feedback/export?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    if (!res.ok) return showBanner('err', 'Failed to export CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'feedback-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {banner.text && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/30 text-[#00ff9c]' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['all', 'new', 'read', 'resolved'].map((st) => (
              <button
                key={st}
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs capitalize border transition ${
                  statusFilter === st
                    ? 'border-[#00e5ff]/35 text-[#00e5ff] bg-[#00e5ff]/10 font-medium'
                    : 'border-white/[0.07] bg-white/[0.02] text-[#94A3B8] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white">
              <option value="all">All Types</option>
              <option value="contact">Contact</option>
              <option value="feedback">Feedback</option>
            </select>
          </div>
          <button onClick={handleExportCsv} className="px-3 py-1.5 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/20 transition">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {loading && messages.length === 0 ? (
            <TableSkeleton rows={5} cols={3} />
          ) : messages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Inbox clear"
              description="No feedback or contact messages match your active filters."
            />
          ) : (
            messages.map((m) => {
              const expanded = expandedId === m.id;
              return (
                <div key={m.id} className="rounded-xl border border-white/[0.08] bg-[#050810]/80 p-4 space-y-3 hover:border-white/15 transition">
                  <button onClick={() => setExpandedId(expanded ? null : m.id)} className="w-full text-left flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[#00e5ff]/10 border border-[#00e5ff]/25 text-[#00e5ff] font-mono text-[10px] uppercase mr-2">{m.type || 'contact'}</span>
                      <span className="text-xs font-semibold text-white">{m.subject || 'No Subject'}</span>
                      <span className="text-xs text-[#94A3B8] ml-2">&mdash; {m.name} ({m.email})</span>
                      {!expanded && <p className="text-xs text-[#64748B] mt-1 truncate max-w-2xl">{m.message}</p>}
                    </div>
                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase ${m.status === 'new' ? 'bg-amber-400/15 text-amber-300' : m.status === 'resolved' ? 'bg-[#00ff9c]/10 text-[#00ff9c]' : 'bg-white/10 text-white'}`}>
                        {m.status}
                      </span>
                      <span className="font-mono text-[#64748B]">{(m.createdAt || '').slice(0, 10)}</span>
                      {expanded ? <ChevronUp className="w-4 h-4 text-[#94A3B8]" /> : <ChevronDown className="w-4 h-4 text-[#94A3B8]" />}
                    </div>
                  </button>

                  {expanded && (
                    <div className="pt-3 border-t border-white/[0.08] space-y-3 text-xs">
                      <p className="text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">{m.message}</p>
                      <div className="flex items-center gap-2">
                        <span className="text-[#94A3B8]">Status:</span>
                        <select
                          value={m.status || 'new'}
                          onChange={(e) => handleUpdate(m.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg bg-[#090F1D] border border-white/15 text-xs text-white"
                        >
                          <option value="new">New</option>
                          <option value="read">Read</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </div>

                      {(m.replies?.length > 0 || m.adminReply) && (
                        <div className="space-y-1.5">
                          {(m.replies || [{ text: m.adminReply, adminUsername: m.repliedBy, timestamp: m.repliedAt }]).map((rep, idx) => (
                            <div key={idx} className="rounded-lg bg-purple-500/10 border border-purple-400/20 p-2.5 text-purple-200">
                              <strong>@{rep.adminUsername} ({(rep.timestamp || '').slice(0, 16).replace('T', ' ')}):</strong> {rep.text}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[m.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          placeholder="Write a reply (sends email & saves to thread)..."
                          className="flex-1 px-3 py-2 rounded-lg bg-[#090F1D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
                        />
                        <button
                          onClick={() => replyDrafts[m.id]?.trim() && handleUpdate(m.id, 'resolved', replyDrafts[m.id])}
                          className="px-3.5 py-2 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/35 text-[#00e5ff] font-medium inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/20 transition"
                        >
                          <Send className="w-3.5 h-3.5" /> Reply
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <PaginationBar
          page={page}
          totalPages={totalPages}
          total={total}
          showing={messages.length}
          itemLabel="messages"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>
    </div>
  );
}
