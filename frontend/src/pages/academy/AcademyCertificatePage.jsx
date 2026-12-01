import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, ArrowLeft, Printer } from 'lucide-react';

export default function AcademyCertificatePage({ academyId: propAcademyId, basePath }) {
  const params = useParams();
  const academyId = propAcademyId || params.academyId || 'ransomware';
  const resolvedBasePath = basePath || `/academy/${academyId}`;
  const navigate = useNavigate();
  const [cert, setCert] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = sessionStorage.getItem('cyber_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    fetch(`/api/academy/${encodeURIComponent(academyId)}/certificate`, { headers, credentials: 'include' })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.success) setCert(d.certificate);
        else setError(d.error || 'Certificate locked.');
      })
      .catch(() => setError('Unable to load certificate.'));
  }, [academyId]);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate(resolvedBasePath)} className="text-xs text-[#00e5ff] hover:underline inline-flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Course
        </button>
        {cert && (
          <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] font-bold text-xs inline-flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-amber-400/30 bg-[#0B1221] p-6 text-xs text-amber-300">{error}</div>
      ) : cert ? (
        <div className="rounded-2xl border-2 border-[#00ff9c]/60 bg-[#0B1221] p-10 text-center space-y-6 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#00ff9c]/15 border border-[#00ff9c]/50 flex items-center justify-center text-[#00ff9c]">
            <Award className="w-8 h-8" />
          </div>
          <div className="text-xs uppercase tracking-[0.25em] text-[#00e5ff]">Certificate of Completion</div>
          <h1 className="text-3xl font-bold text-white">{cert.fullName}</h1>
          <p className="text-sm text-[#8899A6]">has successfully completed all 3 skill levels and both Attack &amp; Defense modes in</p>
          <div className="text-2xl font-bold text-[#00ff9c]">{cert.academyTitle}</div>
          <div className="pt-6 border-t border-white/10 flex justify-between text-xs text-[#8899A6]">
            <span>Date: {cert.completedAt}</span>
            <span>Certificate ID: {cert.certificateId}</span>
          </div>
        </div>
      ) : (
        <div className="text-xs text-[#00e5ff]">Loading certificate...</div>
      )}
    </div>
  );
}
