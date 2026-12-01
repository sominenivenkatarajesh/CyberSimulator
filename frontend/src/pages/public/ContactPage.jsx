import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Send, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ContactPage() {
  const { user, isAuthenticated } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.fullname || user.username || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', text: '' });
    try {
      const token = sessionStorage.getItem('cyber_token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus({ type: 'ok', text: data.message || 'Message sent! Our team will respond shortly.' });
        setSubject('');
        setMessage('');
      } else {
        setStatus({ type: 'err', text: data.error || data.message || 'Unable to send message.' });
      }
    } catch (err) {
      setStatus({ type: 'err', text: 'Network error while sending message.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050810] text-[#E0E6ED] font-mono flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-[#00e5ff]/25 bg-[#0B1221] p-6 md:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/40 flex items-center justify-center text-[#00e5ff]">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">CONTACT SUPPORT</h1>
              <p className="text-xs text-[#8899A6]">Questions, bug reports, or platform feedback</p>
            </div>
          </div>
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="text-xs text-[#00e5ff] hover:underline inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isAuthenticated ? 'Back to Dashboard' : 'Back to Login'}
          </Link>
        </div>

        {status.text && (
          <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            status.type === 'ok'
              ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]'
              : 'bg-red-500/10 border-red-500/40 text-red-400'
          }`}>
            {status.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{status.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] text-[#8899A6] uppercase mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#8899A6] uppercase mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#8899A6] uppercase mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="How can we help?"
              className="w-full px-3 py-2.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#8899A6] uppercase mb-1">Message</label>
            <textarea
              required
              minLength={10}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your question or issue (minimum 10 characters)..."
              className="w-full px-3 py-2.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#00e5ff] text-[#050810] font-bold text-xs uppercase tracking-wider hover:bg-[#00e5ff]/90 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}
