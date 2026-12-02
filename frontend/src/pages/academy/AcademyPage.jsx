import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Crosshair, ShieldCheck, Award, CheckCircle2, ChevronRight, RotateCcw, BookOpen, ArrowLeft, Lock, AlertTriangle, CreditCard, Loader2, XCircle, Receipt
} from 'lucide-react';
import SandboxBadge from '../../shared/SandboxBadge';
import RatingSection from '../../components/shared/RatingSection';

function authHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

export default function AcademyPage({ academyId: propAcademyId, basePath, backTo = '/courses', backLabel = 'Back to Learning Path' }) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const queryMode = searchParams.get('mode');
  const queryLevel = searchParams.get('level');
  const academyId = propAcademyId || params.academyId || 'ransomware';
  const resolvedBasePath = basePath || `/courses/${academyId}`;
  const navigate = useNavigate();

  const [metadata, setMetadata] = useState(null);
  const [overallPercent, setOverallPercent] = useState(0);
  const [attackPercent, setAttackPercent] = useState(0);
  const [defensePercent, setDefensePercent] = useState(0);
  const [levelPercents, setLevelPercents] = useState({});
  const [comboProgress, setComboProgress] = useState({});
  const [accessLevels, setAccessLevels] = useState({});
  const [payMsg, setPayMsg] = useState({ type: '', text: '' });
  const [payingLevel, setPayingLevel] = useState(null);
  const [paymentModal, setPaymentModal] = useState(null);
  const [allSixCompleted, setAllSixCompleted] = useState(false);
  const [selectedMode, setSelectedMode] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [topicsLoading, setTopicsLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setSelectedMode(null);
    setSelectedLevel(null);
    fetch(`/api/academy/${encodeURIComponent(academyId)}`, { headers: authHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setMetadata(data.metadata);
          setOverallPercent(data.overallPercent || 0);
          setAttackPercent(data.attackPercent || 0);
          setDefensePercent(data.defensePercent || 0);
          setLevelPercents(data.levelPercents || {});
          setComboProgress(data.comboProgress || {});
          setAccessLevels(data.accessLevels || {});
          setAllSixCompleted(Boolean(data.allSixCompleted));
          if (queryMode === 'attack' || queryMode === 'defense') setSelectedMode(queryMode);
          else if (data.lastMode) setSelectedMode(data.lastMode);
          if (['beginner', 'intermediate', 'advanced'].includes(queryLevel)) setSelectedLevel(queryLevel);
          else if (data.lastLevel) setSelectedLevel(data.lastLevel);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [academyId]);

  useEffect(() => {
    if (!selectedLevel || !selectedMode) {
      setTopics([]);
      return;
    }
    setTopicsLoading(true);
    fetch(`/api/academy/${encodeURIComponent(academyId)}/topics?level=${selectedLevel}&mode=${selectedMode}`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setTopics(data.topics || []);
      })
      .catch(() => {})
      .finally(() => setTopicsLoading(false));
  }, [academyId, selectedLevel, selectedMode]);

  const persistSelection = (md, lvl) => {
    fetch(`/api/academy/${encodeURIComponent(academyId)}/selection`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ mode: md, level: lvl }),
    }).catch(() => {});
  };

  const handleSelectMode = (md) => {
    setSelectedMode(md);
    persistSelection(md, selectedLevel);
  };

  const handleSelectLevel = (lvl) => {
    setSelectedLevel(lvl);
    persistSelection(selectedMode, lvl);
  };

  const handleResetSelection = () => {
    setSelectedMode(null);
    setSelectedLevel(null);
  };

  const handlePurchaseOrRenew = async (lvl) => {
    setPayingLevel(lvl);
    setPayMsg({ type: '', text: '' });
    const expectedPrice = accessLevels[lvl]?.priceInr || 199;
    setPaymentModal({
      status: 'processing',
      level: lvl,
      amountInr: expectedPrice,
      courseTitle: metadata?.title || academyId,
      message: 'Creating secure Razorpay order...',
    });

    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ courseSlug: academyId, level: lvl }),
      });
      const orderData = await res.json();
      if (!res.ok || !orderData.success) {
        const errText = orderData.error || 'Unable to initiate checkout.';
        setPayMsg({ type: 'err', text: errText });
        setPaymentModal({
          status: 'failed',
          level: lvl,
          amountInr: expectedPrice,
          courseTitle: metadata?.title || academyId,
          message: errText,
        });
        setPayingLevel(null);
        return;
      }

      const verifyOnServer = async (rzpPayload) => {
        setPaymentModal({
          status: 'processing',
          level: lvl,
          amountInr: orderData.priceInr || orderData.amountInr || expectedPrice,
          courseTitle: orderData.courseTitle || metadata?.title || academyId,
          orderId: orderData.orderId,
          paymentId: rzpPayload.razorpay_payment_id,
          message: 'Verifying payment signature with server...',
        });
        const vRes = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: authHeaders(true),
          credentials: 'include',
          body: JSON.stringify(rzpPayload),
        });
        const vData = await vRes.json();
        if (vRes.ok && vData.success) {
          setAccessLevels(vData.levels || {});
          const okText = vData.message || `Unlocked ${lvl} for 120 days.`;
          setPayMsg({ type: 'ok', text: okText });
          setPaymentModal({
            status: 'success',
            level: lvl,
            amountInr: orderData.priceInr || orderData.amountInr || expectedPrice,
            courseTitle: orderData.courseTitle || metadata?.title || academyId,
            orderId: orderData.orderId,
            paymentId: rzpPayload.razorpay_payment_id,
            expiryDate: vData.levels?.[lvl]?.expiryDate || null,
            message: okText,
          });
        } else {
          const errText = vData.error || 'Payment verification failed.';
          setPayMsg({ type: 'err', text: errText });
          setPaymentModal({
            status: 'failed',
            level: lvl,
            amountInr: orderData.priceInr || orderData.amountInr || expectedPrice,
            courseTitle: orderData.courseTitle || metadata?.title || academyId,
            orderId: orderData.orderId,
            paymentId: rzpPayload.razorpay_payment_id,
            message: errText,
          });
        }
        setPayingLevel(null);
      };

      if (orderData.isDemo) {
        await verifyOnServer({
          razorpay_order_id: orderData.orderId,
          razorpay_payment_id: `pay_demo_${Date.now()}`,
          razorpay_signature: 'demo_verified',
        });
        return;
      }

      if (!window.Razorpay) {
        const errText = 'Razorpay Checkout SDK failed to load.';
        setPayMsg({ type: 'err', text: errText });
        setPaymentModal({
          status: 'failed',
          level: lvl,
          amountInr: orderData.priceInr || orderData.amountInr || expectedPrice,
          courseTitle: orderData.courseTitle || metadata?.title || academyId,
          orderId: orderData.orderId,
          message: errText,
        });
        setPayingLevel(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'CyberSimulator Lab',
        description: `${orderData.courseTitle} — ${lvl.toUpperCase()} (120 Days)`,
        order_id: orderData.orderId,
        handler: (response) => verifyOnServer(response),
        modal: {
          ondismiss: () => {
            setPayingLevel(null);
            setPaymentModal((prev) => (prev?.status === 'processing' ? null : prev));
          },
        },
        theme: { color: '#00e5ff' },
      });
      rzp.on('payment.failed', (resp) => {
        const reason = resp?.error?.description || resp?.error?.reason || 'Payment was declined or cancelled.';
        setPayMsg({ type: 'err', text: reason });
        setPaymentModal({
          status: 'failed',
          level: lvl,
          amountInr: orderData.priceInr || orderData.amountInr || expectedPrice,
          courseTitle: orderData.courseTitle || metadata?.title || academyId,
          orderId: orderData.orderId,
          paymentId: resp?.error?.metadata?.payment_id || null,
          message: reason,
        });
        setPayingLevel(null);
      });
      rzp.open();
    } catch (err) {
      setPayMsg({ type: 'err', text: 'Network error during payment.' });
      setPaymentModal({
        status: 'failed',
        level: lvl,
        amountInr: expectedPrice,
        courseTitle: metadata?.title || academyId,
        message: 'Network error during payment. Please check your connection and try again.',
      });
      setPayingLevel(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-[#00e5ff] font-mono">LOADING COURSE CURRICULUM...</div>;
  }

  if (!metadata) {
    return <div className="p-8 text-xs text-red-400 font-mono">Course "{academyId}" not found.</div>;
  }

  const activeComboKey = selectedLevel && selectedMode ? `${selectedLevel}:${selectedMode}` : null;
  const activeCombo = activeComboKey ? comboProgress[activeComboKey] : null;
  const expiringLevels = Object.values(accessLevels).filter((a) => a?.expiringSoon);
  const selectedLevelUnlocked = selectedLevel ? Boolean(accessLevels[selectedLevel]?.unlocked) : false;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <button
        onClick={() => navigate(backTo)}
        className="text-xs text-[#00e5ff] hover:underline inline-flex items-center gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" /> {backLabel}
      </button>

      {payMsg.text && (
        <div className={`p-3 rounded-lg border text-xs ${payMsg.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-red-500/10 border-red-500/40 text-red-400'}`}>
          {payMsg.text}
        </div>
      )}

      {expiringLevels.length > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-400/40 bg-amber-400/10 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Access expiring soon:{' '}
              {expiringLevels.map((a) => `${a.level} (${a.remainingDays}d left)`).join(', ')}. Renew to add +120 days without losing progress.
            </span>
          </div>
        </div>
      )}

      {/* Course Header + Mode/Overall Progress */}
      <div className="rounded-xl border border-[#00e5ff]/25 bg-[#0B1221] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wide">{metadata.title}</h1>
            {metadata.category && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] uppercase font-bold">
                {metadata.category}
              </span>
            )}
            <SandboxBadge />
          </div>
          <p className="text-xs text-[#8899A6]">{metadata.subtitle}</p>
          {Array.isArray(metadata.bookReferences) && metadata.bookReferences.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] uppercase tracking-wider text-[#8899A6]">Books &amp; Standards:</span>
              {metadata.bookReferences.map((bk) => (
                <span key={bk} className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#E0E6ED]">
                  {bk}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="text-right text-xs">
            <div className="text-[#8899A6]">Attack: <span className="text-red-400 font-bold">{attackPercent}%</span></div>
            <div className="text-[#8899A6]">Defense: <span className="text-[#00ff9c] font-bold">{defensePercent}%</span></div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#8899A6] uppercase">Course progress</div>
            <div className="text-lg font-bold text-[#00ff9c]">{overallPercent}% completed</div>
          </div>
          {allSixCompleted && (
            <button
              onClick={() => navigate(`${resolvedBasePath}/certificate`)}
              className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] font-bold text-xs inline-flex items-center gap-2 hover:bg-[#00ff9c]/90"
            >
              <Award className="w-4 h-4" /> View Certificate
            </button>
          )}
        </div>
      </div>

      {/* 3 Independent Level Purchase & 120-Day Access Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        {metadata.levels.map((lvl) => {
          const acc = accessLevels[lvl.id] || { priceInr: 199, unlocked: false, remainingDays: 0 };
          const isBusy = payingLevel === lvl.id;
          return (
            <div key={lvl.id} className="rounded-xl border border-white/10 bg-[#0B1221] p-4 flex flex-col justify-between gap-3 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">{lvl.title}</span>
                  <div className="flex items-center gap-1.5">
                    {acc.discountPercent > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00ff9c]/15 border border-[#00ff9c]/40 text-[#00ff9c] font-bold">
                        {acc.discountPercent}% OFF
                      </span>
                    )}
                    {acc.discountPercent > 0 && acc.basePriceInr && (
                      <span className="text-xs line-through text-[#8899A6]">₹{acc.basePriceInr}</span>
                    )}
                    <span className="text-sm font-bold text-[#00e5ff]">₹{acc.priceInr}</span>
                  </div>
                </div>
                {acc.unlocked ? (
                  <div className={`text-[11px] font-semibold ${acc.expiringSoon ? 'text-amber-300' : 'text-[#00ff9c]'}`}>
                    {acc.adminBypass ? 'Admin Access Enabled' : `Unlocked · ${acc.remainingDays} days remaining`}
                  </div>
                ) : acc.expired ? (
                  <div className="text-[11px] text-red-400 font-semibold">Access Expired (Progress preserved)</div>
                ) : (
                  <div className="text-[11px] text-[#8899A6]">Locked · Includes Attack &amp; Defense (120 days)</div>
                )}
                {acc.purchaseDate && (
                  <div className="text-[10px] text-[#8899A6]">
                    Purchased: {acc.purchaseDate.slice(0, 10)} &middot; Expires: {(acc.expiryDate || '').slice(0, 10)}
                  </div>
                )}
              </div>

              {!acc.adminBypass && (!acc.unlocked || acc.expiringSoon || acc.expired) && (
                <button
                  onClick={() => handlePurchaseOrRenew(lvl.id)}
                  disabled={isBusy}
                  className="w-full py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#00e5ff]/90 disabled:opacity-50"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {isBusy ? 'Opening Razorpay...' : acc.unlocked || acc.expired ? `Renew Course ₹${acc.priceInr} (+120d)` : `Purchase ${lvl.title} ₹${acc.priceInr}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Mode -> Level Sequential Selector OR Active Filter Banner */}
      {selectedMode && selectedLevel ? (
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={`px-2.5 py-1 rounded uppercase font-bold ${
              selectedMode === 'attack' ? 'bg-red-500/15 text-red-400' : 'bg-[#00ff9c]/15 text-[#00ff9c]'
            }`}>
              Mode: {selectedMode}
            </span>
            <span className="px-2.5 py-1 rounded bg-[#00e5ff]/15 text-[#00e5ff] uppercase font-bold">
              Level: {selectedLevel}
            </span>
            {activeCombo && (
              <span className="text-[#8899A6]">
                {activeCombo.completed}/{activeCombo.total} topics ({activeCombo.percent}%)
              </span>
            )}
            {activeCombo?.badgeEarned && (
              <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold inline-flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Track Badge Earned
              </span>
            )}
          </div>
          <button
            onClick={handleResetSelection}
            className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#8899A6] hover:text-white inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Change mode / level
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* STEP 1: ATTACK MODE / DEFENSE MODE */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold text-[#00e5ff] uppercase tracking-wider">
              Step 1 — Select Learning Mode
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {metadata.modes.map((md) => {
                const isSelected = selectedMode === md.id;
                const Icon = md.id === 'attack' ? Crosshair : ShieldCheck;
                const pct = md.id === 'attack' ? attackPercent : defensePercent;
                return (
                  <button
                    key={md.id}
                    onClick={() => handleSelectMode(md.id)}
                    className={`text-left rounded-xl border p-6 transition space-y-3 bg-[#0B1221] ${
                      isSelected
                        ? (md.id === 'attack' ? 'border-red-400 bg-red-500/10' : 'border-[#00ff9c] bg-[#00ff9c]/10')
                        : (md.id === 'attack' ? 'border-red-500/30 hover:border-red-400' : 'border-[#00ff9c]/30 hover:border-[#00ff9c]')
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Icon className={`w-6 h-6 ${md.id === 'attack' ? 'text-red-400' : 'text-[#00ff9c]'}`} />
                        <span className="text-lg font-bold text-white">{md.title}</span>
                      </div>
                      <span className="text-xs text-[#00e5ff] font-bold">{pct}%</span>
                    </div>
                    <p className="text-xs text-[#8899A6] leading-relaxed">{md.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: SKILL LEVEL (revealed after picking Mode) */}
          {selectedMode && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold text-[#00e5ff] uppercase tracking-wider">
                Step 2 — Select Skill Level ({selectedMode} mode)
              </h2>
              <div className="grid md:grid-cols-3 gap-4">
                {metadata.levels.map((lvl) => {
                  const combo = comboProgress[`${lvl.id}:${selectedMode}`] || { completed: 0, total: 7, percent: 0, badgeEarned: false };
                  const acc = accessLevels[lvl.id] || { unlocked: false, priceInr: 199 };
                  return (
                    <button
                      key={lvl.id}
                      onClick={() => handleSelectLevel(lvl.id)}
                      className={`text-left rounded-xl border p-5 transition space-y-3 ${
                        acc.unlocked
                          ? 'border-white/10 bg-[#0B1221] hover:border-[#00e5ff]/60'
                          : 'border-white/10 bg-[#0B1221]/60 opacity-85 hover:border-amber-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base font-bold text-white flex items-center gap-2">
                          {lvl.title}
                          {!acc.unlocked && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                        </span>
                        <span className="text-[11px] text-[#00ff9c] font-semibold">
                          {acc.unlocked ? `${combo.completed}/${combo.total} (${levelPercents[lvl.id] ?? combo.percent}%)` : `₹${acc.priceInr}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#8899A6] leading-relaxed">{lvl.outcome}</p>
                      {combo.badgeEarned && (
                        <div className="text-[11px] text-amber-300 font-bold inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5" /> Level Badge Earned
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: FILTERED TOPIC LIST */}
      {selectedMode && selectedLevel && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-[#00e5ff] uppercase tracking-wider">
            Topics ({topics.length}) — {selectedMode} mode &middot; {selectedLevel}
          </h2>
          {!selectedLevelUnlocked ? (
            <div className="rounded-xl border border-amber-400/35 bg-[#0B1221] p-6 text-center space-y-3 text-xs">
              <Lock className="w-7 h-7 text-amber-400 mx-auto" />
              <div className="text-sm font-bold text-white">
                {selectedLevel.toUpperCase()} Level Locked
              </div>
              <p className="text-[#8899A6] max-w-md mx-auto">
                Purchase {metadata.title} ({selectedLevel}) for ₹{accessLevels[selectedLevel]?.priceInr || 199} to unlock both Attack Mode and Defense Mode for 120 days.
              </p>
              <button
                onClick={() => handlePurchaseOrRenew(selectedLevel)}
                disabled={payingLevel === selectedLevel}
                className="px-5 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold inline-flex items-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                {payingLevel === selectedLevel ? 'Opening Razorpay...' : `Purchase ${selectedLevel} (₹${accessLevels[selectedLevel]?.priceInr || 199})`}
              </button>
            </div>
          ) : topicsLoading ? (
            <div className="text-xs text-[#8899A6] py-6">Loading topics...</div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {topics.map((t) => (
                <button
                  key={t.id}
                  onClick={() => navigate(`${resolvedBasePath}/topics/${t.id}`)}
                  className="text-left rounded-xl border border-white/10 bg-[#0B1221] hover:border-[#00e5ff]/60 p-4 flex items-center justify-between gap-4 transition group"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-[#8899A6]">#{t.order}</span>
                      <span className="text-sm font-bold text-white group-hover:text-[#00e5ff] truncate">{t.title}</span>
                    </div>
                    <p className="text-xs text-[#8899A6] truncate">{t.summary}</p>
                    <div className="text-[11px] text-[#00ff9c]">{t.completedSteps}/4 steps completed</div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {t.isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-[#00ff9c]" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-[#8899A6] group-hover:text-[#00e5ff]" />
                    )}
                    <ChevronRight className="w-4 h-4 text-[#8899A6]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <RatingSection targetType="course" targetId={academyId} title="Course Ratings & Reviews" />

      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B1221] p-6 shadow-2xl space-y-5">
            {paymentModal.status === 'processing' && (
              <div className="text-center space-y-4 py-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#00e5ff]/10 border border-[#00e5ff]/40 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 text-[#00e5ff] animate-spin" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Processing Payment</h3>
                  <p className="text-xs text-[#8899A6] mt-1">{paymentModal.message}</p>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-white/10 p-3 text-xs text-left space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Course</span>
                    <span className="text-white font-semibold truncate ml-2">{paymentModal.courseTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Level</span>
                    <span className="text-[#00e5ff] uppercase">{paymentModal.level}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Amount</span>
                    <span className="text-white font-bold">₹{paymentModal.amountInr} INR</span>
                  </div>
                </div>
              </div>
            )}

            {paymentModal.status === 'success' && (
              <div className="text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#00ff9c]/10 border border-[#00ff9c]/40 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#00ff9c]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#00ff9c]">Payment Successful</h3>
                  <p className="text-xs text-[#8899A6] mt-1">{paymentModal.message}</p>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-white/10 p-3 text-xs text-left space-y-1.5 font-mono">
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Course</span>
                    <span className="text-white truncate ml-2">{paymentModal.courseTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Level</span>
                    <span className="text-[#00ff9c] uppercase">{paymentModal.level} (120 Days)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Amount Paid</span>
                    <span className="text-white font-bold">₹{paymentModal.amountInr} INR</span>
                  </div>
                  {paymentModal.orderId && (
                    <div className="flex justify-between">
                      <span className="text-[#8899A6]">Order ID</span>
                      <span className="text-white truncate ml-2">{paymentModal.orderId}</span>
                    </div>
                  )}
                  {paymentModal.paymentId && (
                    <div className="flex justify-between">
                      <span className="text-[#8899A6]">Payment ID</span>
                      <span className="text-white truncate ml-2">{paymentModal.paymentId}</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={() => setPaymentModal(null)}
                    className="flex-1 py-2.5 rounded-lg bg-[#00ff9c] text-[#050810] text-xs font-bold hover:brightness-110 transition"
                  >
                    Start Learning
                  </button>
                  <button
                    onClick={() => {
                      setPaymentModal(null);
                      navigate('/payments');
                    }}
                    className="px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#070B14] text-xs text-white hover:border-[#00e5ff] flex items-center gap-1.5"
                  >
                    <Receipt className="w-3.5 h-3.5 text-[#00e5ff]" />
                    History
                  </button>
                </div>
              </div>
            )}

            {paymentModal.status === 'failed' && (
              <div className="text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/10 border border-rose-500/40 flex items-center justify-center">
                  <XCircle className="w-8 h-8 text-rose-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-rose-400">Payment Failed</h3>
                  <p className="text-xs text-[#8899A6] mt-1">{paymentModal.message}</p>
                </div>
                <div className="rounded-lg bg-[#070B14] border border-white/10 p-3 text-xs text-left space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Course</span>
                    <span className="text-white truncate ml-2">{paymentModal.courseTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Level</span>
                    <span className="text-amber-300 uppercase">{paymentModal.level}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8899A6]">Amount</span>
                    <span className="text-white font-bold">₹{paymentModal.amountInr} INR</span>
                  </div>
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={() => handlePurchaseOrRenew(paymentModal.level)}
                    className="flex-1 py-2.5 rounded-lg bg-[#00e5ff] text-[#050810] text-xs font-bold hover:brightness-110 transition"
                  >
                    Retry Payment
                  </button>
                  <button
                    onClick={() => setPaymentModal(null)}
                    className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#070B14] text-xs text-[#8899A6] hover:text-white"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
