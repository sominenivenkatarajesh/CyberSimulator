import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, Crosshair, ShieldCheck, Terminal, ChevronRight } from 'lucide-react';
import SandboxBadge from '../../shared/SandboxBadge';
import RatingSection from '../../components/shared/RatingSection';
import { invalidateCache } from '../../utils/apiCache';

function authHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

export default function AcademyTopicRunnerPage({ academyId: propAcademyId, basePath }) {
  const params = useParams();
  const academyId = propAcademyId || params.academyId || 'ransomware';
  const topicId = params.topicId;
  const resolvedBasePath = basePath || `/courses/${academyId}`;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedStep = Number(searchParams.get('step') || 0);
  const stepStartRef = useRef(Date.now());

  const [topic, setTopic] = useState(null);
  const [activeTab, setActiveTab] = useState(requestedStep >= 1 && requestedStep <= 4 ? requestedStep : 1);
  const [answers, setAnswers] = useState({});
  const [exFeedback, setExFeedback] = useState(null);
  const [practicalAnswer, setPracticalAnswer] = useState('');
  const [prFeedback, setPrFeedback] = useState(null);

  // Shared Virtual Lab Environment state
  const [stages, setStages] = useState([]);
  const [cards, setCards] = useState([]);
  const [sequence, setSequence] = useState({});
  const [genericLab, setGenericLab] = useState(null);
  const [selectedGenericCards, setSelectedGenericCards] = useState([]);
  const [simResult, setSimResult] = useState(null);
  const [defEnv, setDefEnv] = useState(null);
  const [attackIdInput, setAttackIdInput] = useState('');
  const [defActions, setDefActions] = useState({});
  const [simRunning, setSimRunning] = useState(false);

  const isRansomware = academyId === 'ransomware' || academyId === 'ransomware-defense';

  useEffect(() => {
    stepStartRef.current = Date.now();
    fetch(`/api/academy/${encodeURIComponent(academyId)}/topics/${encodeURIComponent(topicId)}`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.topic) {
          setTopic(data.topic);
          if (requestedStep >= 1 && requestedStep <= 4) {
            setActiveTab(requestedStep);
          } else if (data.topic.steps) {
            const keys = ['learn', 'exercises', 'practical', 'simulator'];
            const firstUnfinished = keys.findIndex((k) => !data.topic.steps[k]);
            setActiveTab(firstUnfinished >= 0 ? firstUnfinished + 1 : 4);
          }
        }
      })
      .catch(() => {});
  }, [academyId, topicId, requestedStep]);

  useEffect(() => {
    if (!topic) return;
    if (isRansomware) {
      if (topic.mode === 'attack') {
        fetch('/api/academy/techniques', { headers: authHeaders(), credentials: 'include' })
          .then((r) => r.json())
          .then((data) => {
            if (data.success) {
              setStages(data.stages || []);
              setCards(data.cards || []);
              const defaults = {};
              (data.stages || []).forEach((st) => {
                const first = (data.cards || []).find((c) => c.stage === st.id);
                if (first) defaults[st.id] = first.id;
              });
              setSequence(defaults);
            }
          })
          .catch(() => {});
      } else {
        fetch('/api/academy/environment', { headers: authHeaders(), credentials: 'include' })
          .then((r) => r.json())
          .then((data) => {
            if (data.success) setDefEnv(data.environment);
          })
          .catch(() => {});
      }
    } else {
      fetch(`/api/academy/${encodeURIComponent(academyId)}/lab`, { headers: authHeaders(), credentials: 'include' })
        .then((r) => r.json())
        .then((data) => {
          if (data.success) {
            setGenericLab(data);
            setSelectedGenericCards((data.cards || []).map((c) => c.title));
          }
        })
        .catch(() => {});
    }
  }, [topic, academyId, isRansomware]);

  const invalidateProgressCaches = () => {
    const norm = academyId === 'ransomware-defense' ? 'ransomware' : academyId;
    invalidateCache(`academy:${norm}`);
    invalidateCache(`academy:${academyId}`);
    invalidateCache('courses:list');
    invalidateCache('overview:');
  };

  const markStep = async (step) => {
    const elapsedSec = Math.max(1, Math.min(1800, Math.round((Date.now() - stepStartRef.current) / 1000)));
    stepStartRef.current = Date.now();
    await fetch(`/api/academy/${encodeURIComponent(academyId)}/topics/${encodeURIComponent(topicId)}/step-complete`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ step, durationSec: elapsedSec }),
    }).catch(() => {});
    invalidateProgressCaches();
  };

  const handleLearnNext = async () => {
    await markStep('learn');
    setActiveTab(2);
  };

  const handleEvalExercises = async () => {
    const res = await fetch(`/api/academy/${encodeURIComponent(academyId)}/topics/${encodeURIComponent(topicId)}/evaluate-exercises`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ answers }),
    });
    const data = await res.json();
    setExFeedback(data);
    if (data?.passed) invalidateProgressCaches();
  };

  const handleEvalPractical = async () => {
    const res = await fetch(`/api/academy/${encodeURIComponent(academyId)}/topics/${encodeURIComponent(topicId)}/evaluate-practical`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ answer: practicalAnswer }),
    });
    const data = await res.json();
    setPrFeedback(data);
    if (data?.passed) invalidateProgressCaches();
  };

  const handleRunAttackSim = async () => {
    setSimRunning(true);
    try {
      if (isRansomware) {
        const res = await fetch('/api/academy/attack/launch', {
          method: 'POST',
          headers: authHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ sequence }),
        });
        const data = await res.json();
        if (data.success) {
          setSimResult({
            attackId: data.attackId,
            attackSummary: `Executed ${stages.length}-stage kill chain on ${data.state?.companyName || 'Apex Logistics'}. Entry host compromised; simulated ransom note written.`,
            recoveryStatus: 'PENDING DEFENSE — Use Attack ID in Defense Mode to contain & restore.',
          });
          await markStep('simulator');
        }
      } else {
        const res = await fetch(`/api/academy/${encodeURIComponent(academyId)}/lab/attack`, {
          method: 'POST',
          headers: authHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ topicId, selectedCards: selectedGenericCards }),
        });
        const data = await res.json();
        if (data.success && data.incident) {
          setSimResult({
            attackId: data.incident.incidentId,
            attackSummary: `Executed ${selectedGenericCards.length} technique cards on ${data.incident.asset}. Synthetic logs generated.`,
            logs: data.incident.logs,
            recoveryStatus: 'PENDING DEFENSE — Switch to Defense Mode to investigate & contain.',
          });
        }
      }
    } finally {
      setSimRunning(false);
    }
  };

  const handleCompleteDefenseSim = async () => {
    setSimRunning(true);
    try {
      if (isRansomware) {
        await markStep('simulator');
        setSimResult({
          attackId: attackIdInput.trim() || 'SEEDED-RANGE-01',
          attackSummary: 'Initial intrusion triggered suspicious process execution and simulated file-locking attempts on workstation shares.',
          defenseReport: 'Inspected host telemetry, isolated compromised workstation, terminated malicious encryptor process, and restored clean BACKUP-01 snapshot.',
          recoveryStatus: 'VERIFIED & RESTORED — All business-critical files intact.',
        });
      } else {
        const res = await fetch(`/api/academy/${encodeURIComponent(academyId)}/lab/defense`, {
          method: 'POST',
          headers: authHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ topicId, incidentId: attackIdInput }),
        });
        const data = await res.json();
        if (data.success) {
          setSimResult({
            attackId: data.incidentId,
            attackSummary: data.attackSummary,
            defenseReport: data.defenseReport,
            recoveryStatus: data.recoveryStatus,
          });
        }
      }
    } finally {
      setSimRunning(false);
    }
  };

  if (!topic) {
    return <div className="p-8 text-xs text-[#00e5ff] font-mono">LOADING TOPIC...</div>;
  }

  const tabs = [
    { id: 1, label: '1. Learn' },
    { id: 2, label: '2. Exercises' },
    { id: 3, label: '3. Practical' },
    { id: 4, label: '4. Live Simulator' },
  ];

  const defenseSteps = isRansomware
    ? [
        '1. Inspect Telemetry & Process Tree (ps / netstat)',
        '2. Isolate Infected Workstation from SMB/LAN',
        '3. Terminate Malicious Encryptor Process',
        '4. Restore Clean Snapshot from BACKUP-01',
      ]
    : (genericLab?.defenseCmds || ['Inspect logs', 'Isolate asset', 'Apply control', 'Verify recovery']).map((cmd, i) => `${i + 1}. Run: ${cmd}`);

  const allDefDone = defenseSteps.length > 0 && defenseSteps.every((_, i) => defActions[i]);

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate(resolvedBasePath)}
          className="text-xs text-[#00e5ff] hover:underline inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Course Overview
        </button>
        <SandboxBadge />
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
        <div>
          <div className="text-[11px] uppercase text-[#00e5ff]">
            {topic.mode} mode &middot; {topic.level} &middot; Topic #{topic.order}
          </div>
          <h1 className="text-xl font-bold text-white mt-1">{topic.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs border transition ${
                activeTab === tab.id
                  ? 'bg-[#00e5ff]/15 border-[#00e5ff] text-white font-bold'
                  : 'bg-[#050810] border-white/10 text-[#8899A6] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: LEARN */}
        {activeTab === 1 && (
          <div className="space-y-5 text-xs leading-relaxed">
            <div className="flex items-center gap-2 text-[#00e5ff] font-bold uppercase">
              <BookOpen className="w-4 h-4" /> Concept Briefing
            </div>
            <p className="text-[#E0E6ED] text-sm whitespace-pre-wrap">{topic.lesson}</p>

            {Array.isArray(topic.diagramSteps) && topic.diagramSteps.length > 0 && (
              <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                {topic.diagramSteps.map((ds, idx) => (
                  <div key={idx} className="rounded-lg border border-[#00e5ff]/25 bg-[#050810] p-3 space-y-1">
                    <div className="text-[11px] font-bold text-[#00e5ff]">{ds.step}</div>
                    <div className="text-[11px] text-[#E0E6ED]">{ds.detail}</div>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(topic.bookRefs) && topic.bookRefs.length > 0 && (
              <div className="rounded-lg border border-white/10 bg-[#050810] p-3 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#8899A6] font-bold">
                  Recommended Books &amp; Technical Standards
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {topic.bookRefs.map((bk) => (
                    <span key={bk} className="text-[11px] px-2.5 py-1 rounded bg-[#0B1221] border border-[#00e5ff]/20 text-[#00e5ff]">
                      {bk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={handleLearnNext}
                className="px-4 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold inline-flex items-center gap-1.5"
              >
                Proceed to Exercises <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: EXERCISES */}
        {activeTab === 2 && (
          <div className="space-y-4 text-xs">
            {(topic.exercises || []).map((ex, idx) => (
              <div key={ex.id} className="rounded-lg border border-white/10 bg-[#050810] p-4 space-y-2.5">
                <div className="text-white font-semibold">{idx + 1}. {ex.question}</div>
                <div className="space-y-1.5">
                  {(ex.options || []).map((opt, oIdx) => (
                    <label key={oIdx} className="flex items-center gap-2 text-[#E0E6ED] cursor-pointer">
                      <input
                        type="radio"
                        name={ex.id}
                        checked={answers[ex.id] === oIdx}
                        onChange={() => setAnswers((prev) => ({ ...prev, [ex.id]: oIdx }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            {exFeedback && (
              <div className={`p-3 rounded-lg border ${exFeedback.passed ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-red-500/10 border-red-500/40 text-red-400'}`}>
                {exFeedback.passed
                  ? `Passed! (${exFeedback.correctCount}/${exFeedback.totalCount})`
                  : `Score ${exFeedback.correctCount}/${exFeedback.totalCount}. Review and try again.`}
              </div>
            )}

            <div className="flex justify-between">
              <button onClick={handleEvalExercises} className="px-4 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold">
                Submit Exercises
              </button>
              {exFeedback?.passed && (
                <button onClick={() => setActiveTab(3)} className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] font-bold inline-flex items-center gap-1">
                  Go to Practical <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PRACTICAL */}
        {activeTab === 3 && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-white/10 bg-[#050810] p-4 space-y-3">
              <div className="text-white font-semibold">{topic.practical?.prompt}</div>
              <textarea
                rows={3}
                value={practicalAnswer}
                onChange={(e) => setPracticalAnswer(e.target.value)}
                placeholder="Write your tactical analysis..."
                className="w-full px-3 py-2 rounded bg-[#0B1221] border border-white/15 text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>

            {prFeedback && (
              <div className={`p-3 rounded-lg border ${prFeedback.passed ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-amber-400/10 border-amber-400/40 text-amber-300'}`}>
                {prFeedback.message}
              </div>
            )}

            <div className="flex justify-between">
              <button onClick={handleEvalPractical} className="px-4 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold">
                Submit Practical
              </button>
              {prFeedback?.passed && (
                <button onClick={() => setActiveTab(4)} className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] font-bold inline-flex items-center gap-1">
                  Launch Live Simulator <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: LIVE SIMULATOR */}
        {activeTab === 4 && (
          <div className="space-y-4 text-xs">
            {topic.mode === 'attack' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-red-400 font-bold uppercase">
                  <Crosshair className="w-4 h-4" /> Safe Technique Card Builder ({genericLab?.asset || 'Virtual Lab'})
                </div>
                {isRansomware ? (
                  <div className="grid md:grid-cols-2 gap-3">
                    {stages.map((st) => {
                      const stageCards = cards.filter((c) => c.stage === st.id);
                      return (
                        <div key={st.id} className="rounded-lg border border-white/10 bg-[#050810] p-3 space-y-2">
                          <div className="text-white font-semibold">{st.label}</div>
                          <select
                            value={sequence[st.id] || ''}
                            onChange={(e) => setSequence((prev) => ({ ...prev, [st.id]: e.target.value }))}
                            className="w-full px-2.5 py-2 rounded bg-[#0B1221] border border-white/15 text-xs text-white"
                          >
                            {stageCards.map((c) => (
                              <option key={c.id} value={c.id}>{c.title} ({c.mitre})</option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid md:grid-cols-3 gap-3">
                    {(genericLab?.cards || []).map((c) => (
                      <div key={c.id} className="rounded-lg border border-red-500/30 bg-[#050810] p-3 space-y-1">
                        <div className="text-[10px] text-red-400 font-bold uppercase">{c.stage} &middot; {c.mitre}</div>
                        <div className="text-white font-semibold">{c.title}</div>
                        <p className="text-[#8899A6]">{c.description}</p>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={handleRunAttackSim}
                  disabled={simRunning}
                  className="px-4 py-2 rounded-lg bg-red-500 text-white font-bold hover:bg-red-400 disabled:opacity-50"
                >
                  {simRunning ? 'Running Safe Simulation...' : 'Run Safe Attack Simulation'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[#00ff9c] font-bold uppercase">
                  <ShieldCheck className="w-4 h-4" /> Defense Terminal &amp; Containment ({genericLab?.asset || defEnv?.companyName || 'Virtual Lab'})
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  <Terminal className="w-4 h-4 text-[#00e5ff]" />
                  <input
                    type="text"
                    value={attackIdInput}
                    onChange={(e) => setAttackIdInput(e.target.value)}
                    placeholder="Optional Incident/Attack ID from Attack Mode..."
                    className="flex-1 px-3 py-2 rounded bg-[#050810] border border-white/15 text-white"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {defenseSteps.map((label, idx) => (
                    <button
                      key={idx}
                      onClick={() => setDefActions((prev) => ({ ...prev, [idx]: true }))}
                      className={`p-3 rounded-lg border text-left transition flex items-center justify-between ${
                        defActions[idx]
                          ? 'bg-[#00ff9c]/10 border-[#00ff9c]/50 text-[#00ff9c]'
                          : 'bg-[#050810] border-white/10 text-[#E0E6ED] hover:border-[#00e5ff]/50'
                      }`}
                    >
                      <span>{label}</span>
                      {defActions[idx] && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleCompleteDefenseSim}
                  disabled={!allDefDone || simRunning}
                  className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] font-bold disabled:opacity-40"
                >
                  Verify Recovery &amp; Generate Combined Report
                </button>
              </div>
            )}

            {simResult && (
              <div className="rounded-xl border border-[#00e5ff]/35 bg-[#050810] p-4 space-y-2.5">
                <div className="text-sm font-bold text-white">
                  Combined Simulation Result &middot; <span className="text-[#00e5ff]">{simResult.attackId}</span>
                </div>
                <div><strong className="text-red-400">Attack Analysis:</strong> {simResult.attackSummary}</div>
                {simResult.logs && (
                  <pre className="p-2.5 rounded bg-black/50 text-[11px] text-[#00ff9c] overflow-x-auto">
                    {simResult.logs.join('\n')}
                  </pre>
                )}
                {simResult.defenseReport && (
                  <div><strong className="text-[#00ff9c]">Defense Report:</strong> {simResult.defenseReport}</div>
                )}
                <div><strong className="text-amber-300">Recovery Verification:</strong> {simResult.recoveryStatus}</div>
              </div>
            )}
          </div>
        )}
      </div>

      <RatingSection targetType="chapter" targetId={topicId} title="Topic Ratings & Reviews" />
    </div>
  );
}
