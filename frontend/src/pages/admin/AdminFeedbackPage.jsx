import React, { useEffect, useState, useCallback } from 'react';
import { Download, Send, ChevronDown, ChevronUp } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminFeedbackPage() {
  const [messages, setMessages] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedId, setExpandedId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [banner, setBanner] = useState({ type: '', text: '' });

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchMessages = useCallback(async () => {
    const params = new URLSearchParams({ status: statusFilter, type: typeFilter, page: String(page), limit: '15' });
    const res = await fetch(`/api/admin/feedback?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) {
      setMessages(data.messages);
      setTotalPages(data.totalPages || 1);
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
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-red-500/10 border-red-500/40 text-red-400'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {['all', 'new', 'read', 'resolved'].map((st) => (
              <button
                key={st}
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs uppercase border ${statusFilter === st ? 'border-[#00e5ff] text-[#00e5ff] bg-[#00e5ff]/10' : 'border-white/10 text-[#8899A6]'}`}
              >
                {st}
              </button>
            ))}
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
              <option value="all">All Types</option>
              <option value="contact">Contact</option>
              <option value="feedback">Feedback</option>
            </select>
          </div>
          <button onClick={handleExportCsv} className="px-3 py-2 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        <div className="space-y-2.5">
          {messages.map((m) => {
            const expanded = expandedId === m.id;
            return (
              <div key={m.id} className="rounded-lg border border-white/10 bg-[#050810] p-4 space-y-3">
                <button onClick={() => setExpandedId(expanded ? null : m.id)} className="w-full text-left flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-[#00e5ff]/15 text-[#00e5ff] text-[10px] uppercase mr-2">{m.type || 'contact'}</span>
                    <span className="text-xs font-bold text-white">{m.subject || 'No Subject'}</span>
                    <span className="text-xs text-[#8899A6] ml-2">&mdash; {m.name} ({m.email})</span>
                    {!expanded && <p className="text-xs text-[#8899A6] mt-1 truncate max-w-2xl">{m.message}</p>}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${m.status === 'new' ? 'bg-amber-400/20 text-amber-300' : m.status === 'resolved' ? 'bg-[#00ff9c]/15 text-[#00ff9c]' : 'bg-white/10 text-white'}`}>
                      {m.status}
                    </span>
                    <span className="text-[#8899A6]">{(m.createdAt || '').slice(0, 10)}</span>
                    {expanded ? <ChevronUp className="w-4 h-4 text-[#8899A6]" /> : <ChevronDown className="w-4 h-4 text-[#8899A6]" />}
                  </div>
                </button>

                {expanded && (
                  <div className="pt-3 border-t border-white/10 space-y-3 text-xs">
                    <p className="text-[#E0E6ED] whitespace-pre-wrap">{m.message}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-[#8899A6]">Status:</span>
                      <select
                        value={m.status || 'new'}
                        onChange={(e) => handleUpdate(m.id, e.target.value)}
                        className="px-2.5 py-1 rounded bg-[#0B1221] border border-white/15 text-xs text-white"
                      >
                        <option value="new">New</option>
                        <option value="read">Read</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>

                    {(m.replies?.length > 0 || m.adminReply) && (
                      <div className="space-y-1.5">
                        {(m.replies || [{ text: m.adminReply, adminUsername: m.repliedBy, timestamp: m.repliedAt }]).map((rep, idx) => (
                          <div key={idx} className="rounded bg-purple-500/10 border border-purple-400/20 p-2.5 text-purple-200">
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
                        className="flex-1 px-3 py-2 rounded bg-[#0B1221] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
                      />
                      <button
                        onClick={() => replyDrafts[m.id]?.trim() && handleUpdate(m.id, 'resolved', replyDrafts[m.id])}
                        className="px-3 py-2 rounded bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" /> Reply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {messages.length === 0 && <div className="py-8 text-center text-xs text-[#8899A6]">No messages found.</div>}
        </div>

        <div className="flex items-center justify-between text-xs text-[#8899A6]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
