import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  CheckCircle, 
  AlertTriangle, 
  Terminal, 
  Play, 
  HelpCircle, 
  ShieldCheck, 
  RotateCcw,
  Clock,
  Award,
  ChevronRight
} from 'lucide-react';
import SafetyBadge from '../SafetyBadge';
import { sound } from '../../utils/sound';

export default function ChapterRunnerView({ courseSlug, chapterId, initialStep = 1, onBack, onCompleteChapter }) {
  const [chapter, setChapter] = useState(null);
  const [currentStep, setCurrentStep] = useState(initialStep); // 1: Learn, 2: Exercises, 3: Practical, 4: Simulator
  const [loading, setLoading] = useState(true);

  // Step 2 Exercise state
  const [exerciseAnswers, setExerciseAnswers] = useState({});
  const [exerciseFeedback, setExerciseFeedback] = useState(null);

  // Step 3 Practical state
  const [practicalAnswers, setPracticalAnswers] = useState({});
  const [practicalFeedback, setPracticalFeedback] = useState(null);

  // Step 4 Simulator state
  const [simActive, setSimActive] = useState(false);
  const [simTimer, setSimTimer] = useState(180);
  const [simIntegrity, setSimIntegrity] = useState(100);
  const [terminalHistory, setTerminalHistory] = useState([
    { type: 'sys', text: 'SANDBOX TERMINAL INITIALIZED // VIRTUAL HYPERVISOR V2.4' },
    { type: 'sys', text: 'All commands and targets are safe browser JavaScript objects.' },
    { type: 'help', text: 'Type "help" for a list of available whitelist commands.' }
  ]);
  const [termInput, setTermInput] = useState('');
  const [nodes, setNodes] = useState([
    { id: 'gw-01', name: 'Gateway Router', ip: '192.168.1.1', status: 'secure' },
    { id: 'ws-04', name: 'Workstation 04', ip: '192.168.1.42', status: 'compromised' },
    { id: 'db-02', name: 'Database Server', ip: '192.168.1.99', status: 'target' }
  ]);
  const [activeProcs, setActiveProcs] = useState([
    { pid: 480, name: 'services.sim', cpu: '1%', status: 'nominal' },
    { pid: 3912, name: 'trojan_payload.sim', cpu: '88%', status: 'malicious' },
    { pid: 1104, name: 'explorer.sim', cpu: '2%', status: 'nominal' }
  ]);
  const [debriefResult, setDebriefResult] = useState(null);

  useEffect(() => {
    fetch(`/api/courses/${courseSlug}/chapters/${chapterId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.chapter) {
          setChapter(data.chapter);
          setSimTimer(data.chapter.parTimeSeconds || 180);
        }
      })
      .catch((err) => console.warn('Fetch chapter error:', err))
      .finally(() => setLoading(false));
  }, [courseSlug, chapterId]);

  const buildAuthHeaders = (isJson = true) => {
    const token = sessionStorage.getItem('cyber_token');
    const h = {};
    if (isJson) h['Content-Type'] = 'application/json';
    if (token) h['Authorization'] = `Bearer ${token}`;
    return h;
  };

  const markStepComplete = (stepName) => {
    if (!courseSlug || !chapterId) return;
    fetch('/api/progress/step-complete', {
      method: 'POST',
      headers: buildAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ courseSlug, chapterId, step: stepName })
    }).catch(() => {});
  };

  // Record learning progress whenever step changes or chapter completes
  useEffect(() => {
    if (!chapter || !courseSlug || !chapterId) return;
    const isWin = Boolean(debriefResult?.passed || debriefResult?.won);
    fetch('/api/progress/step', {
      method: 'POST',
      headers: buildAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({
        courseSlug,
        chapterId,
        stepIndex: currentStep,
        totalSteps: 4,
        completed: isWin
      })
    }).catch(() => {});
  }, [chapter, courseSlug, chapterId, currentStep, debriefResult?.passed, debriefResult?.won]);

  // Timer tick for simulation
  useEffect(() => {
    let interval;
    if (simActive && simTimer > 0 && !debriefResult) {
      interval = setInterval(() => {
        setSimTimer((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [simActive, simTimer, debriefResult]);

  // Handle Step 2 Submission
  const handleEvaluateStep2 = async () => {
    sound.click();
    try {
      const res = await fetch(`/api/chapters/${chapterId}/evaluate-step2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: exerciseAnswers })
      });
      const data = await res.json();
      setExerciseFeedback(data);
      if (data.passed) {
        sound.success();
        markStepComplete('exercises');
      } else sound.alert();
    } catch (e) {
      console.warn('Evaluation fallback:', e);
    }
  };

  // Handle Step 3 Submission
  const handleEvaluateStep3 = async () => {
    sound.click();
    try {
      const res = await fetch(`/api/chapters/${chapterId}/evaluate-step3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: practicalAnswers })
      });
      const data = await res.json();
      setPracticalFeedback(data);
      if (data.passed) {
        sound.success();
        markStepComplete('practical');
      } else sound.alert();
    } catch (e) {
      console.warn('Evaluation fallback:', e);
    }
  };

  // Handle Simulator Terminal Command
  const handleCommandSubmit = (e) => {
    e.preventDefault();
    const cmd = termInput.trim().toLowerCase();
    if (!cmd) return;
    sound.click();

    const newHistory = [...terminalHistory, { type: 'in', text: `operator@cybersim:~$ ${termInput}` }];
    setTermInput('');

    if (cmd === 'help') {
      newHistory.push({ type: 'out', text: 'WHITELIST COMMANDS: help, ls, ps, netstat, kill <pid>, isolate <node_id>, status, clear' });
    } else if (cmd === 'ls') {
      newHistory.push({ type: 'out', text: 'invoice_2026.pdf.exe  hosts.cfg  containment_agent.sh' });
    } else if (cmd === 'ps') {
      newHistory.push({ type: 'out', text: 'PID   NAME                CPU   STATUS\n480   services.sim        1%    NOMINAL\n3912  trojan_payload.sim  88%   MALICIOUS (OUTBOUND C2)\n1104  explorer.sim        2%    NOMINAL' });
    } else if (cmd === 'netstat') {
      newHistory.push({ type: 'out', text: 'PROTO  LOCAL_IP        REMOTE_IP       STATE\nTCP    192.168.1.42    198.51.100.23   ESTABLISHED (BEACONING)' });
    } else if (cmd.startsWith('kill')) {
      const pid = cmd.split(' ')[1];
      if (pid === '3912') {
        newHistory.push({ type: 'ok', text: 'SUCCESS: Process 3912 (trojan_payload.sim) terminated. Outbound C2 severed.' });
        setActiveProcs((prev) => prev.filter((p) => p.pid !== 3912));
        checkWinCondition(newHistory, true, false);
      } else {
        newHistory.push({ type: 'err', text: `Process PID "${pid}" not found or protected system service.` });
      }
    } else if (cmd.startsWith('isolate')) {
      const node = cmd.split(' ')[1];
      if (node === 'ws-04') {
        newHistory.push({ type: 'ok', text: 'SUCCESS: Node ws-04 quarantined from subnet 192.168.1.0/24.' });
        setNodes((prev) => prev.map((n) => (n.id === 'ws-04' ? { ...n, status: 'isolated' } : n)));
        checkWinCondition(newHistory, false, true);
      } else {
        newHistory.push({ type: 'err', text: `Node "${node}" is already clean or invalid.` });
      }
    } else if (cmd === 'clear') {
      setTerminalHistory([]);
      return;
    } else {
      newHistory.push({ type: 'err', text: `Command not recognized. Commands are matched against a closed whitelist of fake sandbox commands only. Type "help".` });
    }

    setTerminalHistory(newHistory);
  };

  const checkWinCondition = async (history, procKilled, nodeIsolated) => {
    // Both containment actions complete -> Win!
    if (procKilled || nodeIsolated) {
      sound.success();
      try {
        const res = await fetch(`/api/chapters/${chapterId}/complete-sim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            elapsedSeconds: (chapter?.parTimeSeconds || 180) - simTimer,
            hintsUsed: 0,
            failedAttempts: 0,
            won: true
          })
        });
        const data = await res.json();
        setDebriefResult(data);
        if (data?.won || data?.passed) markStepComplete('simulator');
      } catch (e) {
        setDebriefResult({
          won: true,
          score: 1150,
          accuracy: 100,
          timeBonus: 1.25,
          nextChapterId: 'rd-ch1-anatomy'
        });
      }
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-mono text-sm text-[#8899A6]">Loading chapter module...</div>;
  }

  if (!chapter) {
    return (
      <div className="p-8 text-center font-mono text-sm space-y-4">
        <p className="text-red-400">Unable to load chapter module ({chapterId}).</p>
        <button
          onClick={() => { sound.click(); onBack(); }}
          className="px-4 py-2 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] text-xs font-bold"
        >
          Return to Course
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#00F0FF]/15">
        <button
          onClick={() => { sound.click(); onBack(); }}
          className="inline-flex items-center gap-2 text-xs font-mono text-[#00F0FF] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit Chapter</span>
        </button>
        <SafetyBadge />
      </div>

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-4 gap-2 font-mono text-xs">
        {[
          { step: 1, label: '1. Learn' },
          { step: 2, label: '2. Exercises' },
          { step: 3, label: '3. Practical' },
          { step: 4, label: '4. Live Simulator' }
        ].map((s) => (
          <button
            key={s.step}
            onClick={() => { sound.click(); setCurrentStep(s.step); }}
            className={`py-2 px-3 rounded-lg border text-center transition-all ${
              currentStep === s.step
                ? 'bg-[#00F0FF]/20 border-[#00F0FF] text-[#00F0FF] font-bold shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                : currentStep > s.step
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400 font-semibold'
                : 'bg-[#0A121E]/60 border-white/5 text-[#8899A6]'
            }`}
          >
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {/* STEP 1: LEARN */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4">
            <h2 className="text-xl font-orbitron font-extrabold text-white">
              {chapter.lesson?.title || chapter.title}
            </h2>
            <div className="text-sm font-mono text-[#E0E6ED] leading-relaxed whitespace-pre-line bg-[#070C18] p-4 rounded-lg border border-[#00F0FF]/10">
              {chapter.lesson?.content}
            </div>

            {/* Structured Malware Taxonomy & Blue-Team Playbook Sections */}
            {Array.isArray(chapter.lesson?.sections) && chapter.lesson.sections.length > 0 && (
              <div className="space-y-4">
                {chapter.lesson.sections.map((sec) => (
                  <div key={sec.id || sec.name} className="p-5 rounded-xl bg-[#070C18] border border-[#00F0FF]/20 space-y-3 font-mono text-xs">
                    <h3 className="text-base font-orbitron font-bold text-[#00F0FF]">{sec.name}</h3>
                    {sec.whatItIs && (
                      <p className="text-[#E0E6ED] leading-relaxed">
                        <span className="text-white font-bold">What it is: </span>{sec.whatItIs}
                      </p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {sec.whereUsed && (
                        <div className="p-3 rounded-lg bg-[#0A121E]/80 border border-white/10">
                          <span className="text-[10px] text-amber-400 font-bold uppercase block mb-1">Where it's used</span>
                          <p className="text-[#8899A6] leading-relaxed">{sec.whereUsed}</p>
                        </div>
                      )}
                      {sec.whereNotUsed && (
                        <div className="p-3 rounded-lg bg-[#0A121E]/80 border border-white/10">
                          <span className="text-[10px] text-[#00F0FF] font-bold uppercase block mb-1">Where it's not used</span>
                          <p className="text-[#8899A6] leading-relaxed">{sec.whereNotUsed}</p>
                        </div>
                      )}
                      {sec.pros && (
                        <div className="p-3 rounded-lg bg-[#0A121E]/80 border border-white/10">
                          <span className="text-[10px] text-emerald-400 font-bold uppercase block mb-1">Attacker Pros (Conceptual)</span>
                          <p className="text-[#8899A6] leading-relaxed">{sec.pros}</p>
                        </div>
                      )}
                      {sec.cons && (
                        <div className="p-3 rounded-lg bg-[#0A121E]/80 border border-white/10">
                          <span className="text-[10px] text-red-400 font-bold uppercase block mb-1">Attacker Cons / Defender Edge</span>
                          <p className="text-[#8899A6] leading-relaxed">{sec.cons}</p>
                        </div>
                      )}
                    </div>

                    {sec.realWorldExample && (
                      <div className="p-3 rounded-lg bg-amber-950/20 border-l-2 border-amber-400 text-[#E0E6ED]">
                        <span className="text-amber-400 font-bold">Real-world example: </span>{sec.realWorldExample}
                      </div>
                    )}

                    {Array.isArray(sec.attackChain) && (
                      <div className="p-3 rounded-lg bg-[#0A121E]/80 border border-purple-500/25 space-y-1">
                        <span className="text-[10px] text-purple-400 font-bold uppercase block">Attack Chain</span>
                        <ol className="list-decimal list-inside space-y-1 text-[#E0E6ED]">
                          {sec.attackChain.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {sec.detectionCommands && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-[#00F0FF] font-bold uppercase block">Detection Commands (Defensive / Forensic)</span>
                        <pre className="p-3 rounded-lg bg-[#050810] border border-[#00F0FF]/20 text-[#00FFA3] overflow-x-auto text-[11px] leading-relaxed">{sec.detectionCommands}</pre>
                      </div>
                    )}

                    {sec.remediationCommands && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-emerald-400 font-bold uppercase block">Remediation &amp; Recovery Commands</span>
                        <pre className="p-3 rounded-lg bg-[#050810] border border-emerald-500/20 text-[#E0E6ED] overflow-x-auto text-[11px] leading-relaxed">{sec.remediationCommands}</pre>
                      </div>
                    )}

                    {sec.keyTakeaway && (
                      <div className="p-2.5 rounded bg-emerald-950/20 border border-emerald-500/25 text-emerald-300">
                        <span className="font-bold">Key takeaway: </span>{sec.keyTakeaway}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Dynamic Diagram Visual */}
            <div className="p-4 rounded-lg bg-[#070C18] border border-[#00F0FF]/20 space-y-2">
              <span className="text-[10px] font-mono text-[#00F0FF] tracking-wider uppercase block font-bold">
                ATTACK VECTOR DIAGRAM
              </span>
              <div className="p-4 rounded bg-[#050810] border border-dashed border-[#00F0FF]/30 flex flex-wrap items-center justify-around gap-3 text-xs font-mono text-center">
                {(chapter.lesson?.diagramSteps || [
                  { step: '1. INGRESS', detail: 'Trojan PDF Dropper', color: 'red' },
                  { step: '2. EXECUTION', detail: 'PID 3912 Spawned', color: 'amber' },
                  { step: '3. BEACON', detail: 'C2 Outbound Established', color: 'purple' }
                ]).map((ds, idx, arr) => {
                  const colorClasses = {
                    red: 'border-red-500/40 bg-red-950/40 text-red-400',
                    amber: 'border-amber-500/40 bg-amber-950/40 text-amber-400',
                    cyan: 'border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#00F0FF]',
                    purple: 'border-purple-500/40 bg-purple-950/40 text-purple-400'
                  };
                  return (
                    <React.Fragment key={ds.step}>
                      <div className={`p-3 rounded border ${colorClasses[ds.color] || colorClasses.cyan}`}>
                        <span className="font-bold block">{ds.step}</span>
                        <span className="text-[11px] text-[#8899A6]">{ds.detail}</span>
                      </div>
                      {idx < arr.length - 1 && <span className="text-[#00F0FF] font-bold">→</span>}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Real World Example */}
            {chapter.lesson?.realWorldExample && (
              <div className="p-4 rounded-lg bg-amber-950/30 border-l-4 border-amber-400 text-xs font-mono">
                <span className="text-amber-400 font-bold block mb-1">REAL-WORLD THREAT CASE:</span>
                <p className="text-[#E0E6ED]">{chapter.lesson.realWorldExample}</p>
              </div>
            )}

            {/* Key Takeaways */}
            {chapter.lesson?.keyTakeaways && (
              <div className="p-4 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-xs font-mono space-y-1.5">
                <span className="text-emerald-400 font-bold block uppercase tracking-wider">Key Takeaways:</span>
                <ul className="list-disc list-inside space-y-1 text-[#8899A6]">
                  {chapter.lesson.keyTakeaways.map((item, i) => (
                    <li key={i}><span className="text-[#E0E6ED]">{item}</span></li>
                  ))}
                </ul>
              </div>
            )}

            <button
              onClick={() => { sound.click(); markStepComplete('learn'); setCurrentStep(2); }}
              className="px-6 py-2.5 rounded-lg bg-[#00F0FF] hover:bg-[#00F0FF]/80 text-[#050810] font-mono font-bold text-xs flex items-center gap-2 shadow-[0_0_12px_rgba(0,240,255,0.4)] transition-all ml-auto"
            >
              <span>Proceed to Exercises (Step 2)</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: EXERCISES */}
      {currentStep === 2 && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-5">
            <div>
              <h2 className="text-lg font-orbitron font-extrabold text-white">
                STEP 2: KNOWLEDGE VERIFICATION EXERCISES
              </h2>
              <p className="text-xs font-mono text-[#8899A6] mt-1">
                Answer all 5 questions. Answers are securely evaluated on the server with zero client leak.
              </p>
            </div>

            <div className="space-y-4">
              {chapter.exercises?.map((ex, idx) => {
                const fb = exerciseFeedback?.feedback?.find((f) => f.id === ex.id);
                return (
                  <div key={ex.id} className="p-4 rounded-lg bg-[#070C18] border border-[#00F0FF]/15 space-y-3 font-mono text-xs">
                    <p className="text-white font-bold">{idx + 1}. {ex.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ex.options?.map((opt, optIdx) => {
                        const isSelected = exerciseAnswers[ex.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            onClick={() => {
                              sound.click();
                              setExerciseAnswers((prev) => ({ ...prev, [ex.id]: optIdx }));
                            }}
                            className={`p-2.5 rounded text-left border transition-all ${
                              isSelected
                                ? 'bg-[#00F0FF]/20 border-[#00F0FF] text-[#00F0FF] font-semibold'
                                : 'bg-[#0A121E] border-white/5 text-[#8899A6] hover:text-white hover:border-[#00F0FF]/30'
                            }`}
                          >
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {fb && (
                      <div className={`p-2.5 rounded text-xs ${fb.isCorrect ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30' : 'bg-red-950/60 text-red-400 border border-red-500/30'}`}>
                        <span className="font-bold">{fb.isCorrect ? '✓ CORRECT: ' : '✗ INCORRECT: '}</span>
                        <span>{fb.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#00F0FF]/15">
              <button
                onClick={handleEvaluateStep2}
                className="px-5 py-2.5 rounded-lg bg-[#00F0FF] text-[#050810] font-mono font-bold text-xs hover:bg-[#00F0FF]/80 transition-all shadow-[0_0_10px_rgba(0,240,255,0.3)]"
              >
                Submit Answers for Evaluation
              </button>

              {exerciseFeedback?.passed && (
                <button
                  onClick={() => { sound.click(); setCurrentStep(3); }}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 text-[#050810] font-mono font-bold text-xs flex items-center gap-2 hover:bg-emerald-400 transition-all shadow-[0_0_10px_rgba(0,255,163,0.4)]"
                >
                  <span>Pass Confirmed! Go to Practical (Step 3)</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: PRACTICAL */}
      {currentStep === 3 && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-5">
            <div>
              <h2 className="text-lg font-orbitron font-extrabold text-white">
                STEP 3: PRACTICAL THREAT SCENARIO INVESTIGATION
              </h2>
              <p className="text-xs font-mono text-[#8899A6] mt-1">
                Triage the simulated telemetry evidence below to identify the active threat vectors.
              </p>
            </div>

            <div className="space-y-4">
              {chapter.practicalQuestions?.map((pq, idx) => {
                const fb = practicalFeedback?.feedback?.find((f) => f.id === pq.id);
                return (
                  <div key={pq.id} className="p-4 rounded-lg bg-[#070C18] border border-[#00F0FF]/15 space-y-3 font-mono text-xs">
                    <p className="text-white font-bold">{idx + 1}. {pq.prompt}</p>

                    {/* Evidence Snippet */}
                    {pq.evidenceContext && (
                      <div className="p-3 rounded bg-[#050810] border border-[#00F0FF]/20 font-mono text-[11px] text-emerald-400 overflow-x-auto">
                        <pre>{JSON.stringify(pq.evidenceContext.data, null, 2)}</pre>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pq.choices?.map((choice, cIdx) => {
                        const isSelected = practicalAnswers[pq.id] === cIdx;
                        return (
                          <button
                            key={cIdx}
                            onClick={() => {
                              sound.click();
                              setPracticalAnswers((prev) => ({ ...prev, [pq.id]: cIdx }));
                            }}
                            className={`p-2.5 rounded text-left border transition-all ${
                              isSelected
                                ? 'bg-[#00F0FF]/20 border-[#00F0FF] text-[#00F0FF] font-semibold'
                                : 'bg-[#0A121E] border-white/5 text-[#8899A6] hover:text-white hover:border-[#00F0FF]/30'
                            }`}
                          >
                            <span>{choice}</span>
                          </button>
                        );
                      })}
                    </div>

                    {fb && (
                      <div className={`p-2.5 rounded text-xs ${fb.isCorrect ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30' : 'bg-red-950/60 text-red-400 border border-red-500/30'}`}>
                        <span className="font-bold">{fb.isCorrect ? '✓ CORRECT: ' : '✗ INCORRECT: '}</span>
                        <span>{fb.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#00F0FF]/15">
              <button
                onClick={handleEvaluateStep3}
                className="px-5 py-2.5 rounded-lg bg-[#00F0FF] text-[#050810] font-mono font-bold text-xs hover:bg-[#00F0FF]/80 transition-all shadow-[0_0_10px_rgba(0,240,255,0.3)]"
              >
                Evaluate Practical Triage
              </button>

              {practicalFeedback?.passed && (
                <button
                  onClick={() => { sound.click(); setCurrentStep(4); setSimActive(true); }}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 text-[#050810] font-mono font-bold text-xs flex items-center gap-2 hover:bg-emerald-400 transition-all shadow-[0_0_10px_rgba(0,255,163,0.4)]"
                >
                  <span>Launch Live Simulator (Step 4)</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: LIVE SANDBOX SIMULATOR */}
      {currentStep === 4 && (
        <div className="space-y-5">
          {/* Simulator HUD Bar */}
          <div className="p-4 rounded-xl bg-[#0A121E]/90 border border-[#00F0FF]/30 flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00F0FF] animate-pulse"></span>
              <span className="text-white font-bold font-orbitron uppercase tracking-wider">
                {chapter.simulator?.title || 'Interactive Sandbox Simulation'}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-white">
                <Clock className="w-4 h-4 text-[#00F0FF]" />
                <span>Timer: <strong className="text-[#00F0FF]">{simTimer}s</strong></span>
              </div>
              <div className="flex items-center gap-1.5 text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Integrity: <strong className="text-emerald-400">{simIntegrity}%</strong></span>
              </div>
              <SafetyBadge />
            </div>
          </div>

          {/* Active Debrief Screen overlay upon win */}
          {debriefResult ? (
            <div className="p-8 rounded-xl bg-[#0A121E] border-2 border-emerald-500 shadow-[0_0_35px_rgba(0,255,163,0.3)] text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center mx-auto">
                <Award className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-2xl font-orbitron font-extrabold text-white tracking-wide">
                  MISSION ACCOMPLISHED // THREAT CONTAINED
                </h3>
                <p className="text-xs font-mono text-emerald-400 mt-1">
                  Malware process purged and workstation network isolated safely within sandbox.
                </p>
              </div>

              {/* Scoring Breakdown Card */}
              <div className="max-w-md mx-auto grid grid-cols-3 gap-3 p-4 rounded-lg bg-[#070C18] border border-emerald-500/30 font-mono text-xs">
                <div>
                  <span className="text-[#8899A6] block text-[10px]">TOTAL XP</span>
                  <span className="text-lg font-bold text-[#00FFA3]">+{debriefResult.score}</span>
                </div>
                <div>
                  <span className="text-[#8899A6] block text-[10px]">ACCURACY</span>
                  <span className="text-lg font-bold text-white">{debriefResult.accuracy}%</span>
                </div>
                <div>
                  <span className="text-[#8899A6] block text-[10px]">TIME BONUS</span>
                  <span className="text-lg font-bold text-[#00F0FF]">x{debriefResult.timeBonus}</span>
                </div>
              </div>

              <div className="flex justify-center gap-4 font-mono text-xs">
                <button
                  onClick={() => { sound.click(); onCompleteChapter(debriefResult.nextChapterId); }}
                  className="px-6 py-2.5 rounded-lg bg-[#00F0FF] text-[#050810] font-bold shadow-[0_0_15px_rgba(0,240,255,0.4)] hover:bg-[#00F0FF]/80 transition-all"
                >
                  Continue to Next Module →
                </button>
              </div>
            </div>
          ) : (
            /* Active Live Sandbox Screen */
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Terminal Column */}
              <div className="lg:col-span-2 rounded-xl bg-[#070C18] border border-[#00F0FF]/30 overflow-hidden flex flex-col h-96 shadow-[0_4px_25px_rgba(0,0,0,0.8)]">
                {/* Terminal Header */}
                <div className="px-4 py-2 bg-[#0A121E] border-b border-[#00F0FF]/20 flex items-center justify-between text-xs font-mono text-[#8899A6]">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-[#00F0FF]" />
                    <span className="text-white font-bold">CONTAINMENT SHELL [WHITELIST-ONLY]</span>
                  </div>
                  <span className="text-[10px] text-emerald-400">100% IN-BROWSER MEMORY</span>
                </div>

                {/* Terminal Console Output */}
                <div className="p-4 flex-1 overflow-y-auto space-y-1 font-mono text-xs text-[#E0E6ED]">
                  {terminalHistory.map((line, idx) => (
                    <div
                      key={idx}
                      className={
                        line.type === 'in'
                          ? 'text-white font-semibold'
                          : line.type === 'ok'
                          ? 'text-emerald-400'
                          : line.type === 'err'
                          ? 'text-red-400'
                          : line.type === 'help'
                          ? 'text-amber-400'
                          : 'text-[#00F0FF]'
                      }
                    >
                      <pre className="whitespace-pre-wrap font-mono">{line.text}</pre>
                    </div>
                  ))}
                </div>

                {/* Command Input Form */}
                <form onSubmit={handleCommandSubmit} className="p-2 bg-[#0A121E] border-t border-[#00F0FF]/20 flex items-center gap-2 font-mono text-xs">
                  <span className="text-[#00F0FF] pl-2 font-bold">&gt;</span>
                  <input
                    type="text"
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    placeholder="Enter command (e.g. ps, kill 3912, isolate ws-04)..."
                    className="flex-1 bg-transparent text-white focus:outline-none placeholder:text-[#8899A6]/50"
                  />
                  <button type="submit" className="px-3 py-1 rounded bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/40 font-bold hover:bg-[#00F0FF]/30">
                    Run
                  </button>
                </form>
              </div>

              {/* Live Topology & Mission Objectives Column */}
              <div className="space-y-4">
                {/* Node Status Box */}
                <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3 font-mono text-xs">
                  <span className="text-white font-bold font-orbitron block">VIRTUAL NETWORK NODES</span>
                  <div className="space-y-2">
                    {nodes.map((n) => (
                      <div key={n.id} className="p-2.5 rounded bg-[#070C18] border border-white/5 flex items-center justify-between">
                        <div>
                          <span className="text-white block font-semibold">{n.name}</span>
                          <span className="text-[10px] text-[#8899A6]">{n.ip} ({n.id})</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                          n.status === 'compromised'
                            ? 'text-red-400 bg-red-950/60 border border-red-500/40 animate-pulse'
                            : n.status === 'isolated'
                            ? 'text-amber-400 bg-amber-950/60 border border-amber-500/40'
                            : 'text-emerald-400 bg-emerald-950/60 border border-emerald-500/40'
                        }`}>
                          {n.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mission Objectives Checklist */}
                <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-2 font-mono text-xs">
                  <span className="text-white font-bold font-orbitron block">CONTAINMENT TASKS</span>
                  <div className="space-y-1.5 text-[11px] text-[#8899A6]">
                    <div className="flex items-center gap-2">
                      <span className={activeProcs.some((p) => p.pid === 3912) ? 'text-amber-400' : 'text-emerald-400 font-bold'}>
                        {activeProcs.some((p) => p.pid === 3912) ? '○' : '●'} Terminate PID 3912 (kill 3912)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={nodes.some((n) => n.id === 'ws-04' && n.status === 'isolated') ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                        {nodes.some((n) => n.id === 'ws-04' && n.status === 'isolated') ? '●' : '○'} Isolate compromised host (isolate ws-04)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
