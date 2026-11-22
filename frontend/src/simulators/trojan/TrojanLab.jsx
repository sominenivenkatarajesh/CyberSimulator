import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Terminal, Code2, FileText, CheckCircle2, ShieldCheck, Activity } from 'lucide-react';
import LabShell from '../../shared/LabShell';
import { useSessionRecorder } from '../../shared/useSessionRecorder';
import { FakeMachine } from './engine/FakeMachine';
import { TerminalEngine } from './engine/TerminalEngine';
import { TROJAN_CHALLENGES } from './challenges/challengeDefs';

import ProcessMonitorPanel from './components/ProcessMonitorPanel';
import SocketTelemetryPanel from './components/SocketTelemetryPanel';
import TerminalTab from './components/TerminalTab';
import EditorTab from './components/EditorTab';
import LogTab from './components/LogTab';
import ObjectivesFooter from './components/ObjectivesFooter';
import { sound } from '../../utils/sound';

export default function TrojanLab({ lab, sessionInfo, onFinish }) {
  const { sessionId, seed = 133742, difficulty = 'medium' } = sessionInfo;

  // Initialize safe in-memory virtual machine
  const machineRef = useRef(new FakeMachine(seed, difficulty));
  const machine = machineRef.current;

  // Initialize fake terminal engine
  const termEngineRef = useRef(new TerminalEngine(machine));
  const termEngine = termEngineRef.current;

  // Game & Timer State
  const initialTime = lab?.timeLimit?.[difficulty] || 300;
  const [timeRemaining, setTimeRemaining] = useState(initialTime);
  const [score, setScore] = useState(difficulty === 'easy' ? 1200 : (difficulty === 'medium' ? 1500 : 2000));
  const [damage, setDamage] = useState(machine.damage);
  const [exfiltratedBytes, setExfiltratedBytes] = useState(machine.exfiltratedBytes);
  const [isPaused, setIsPaused] = useState(false);
  const [hintCount, setHintCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  // Tab State: 'terminal' | 'editor' | 'log'
  const [activeTab, setActiveTab] = useState('terminal');

  // Challenges State
  const [activeChallengeId, setActiveChallengeId] = useState('c1');
  const [completedChallenges, setCompletedChallenges] = useState(new Set());

  // Live Machine Mirrors
  const [processes, setProcesses] = useState([...machine.processes]);
  const [connections, setConnections] = useState([...machine.connections]);
  const [c2Blocked, setC2Blocked] = useState(machine.c2Blocked);
  const [alerts, setAlerts] = useState([...machine.alerts]);

  // Session recorder hook
  const {
    tick,
    recordAttackEvent,
    recordDefenceEvent,
    recordSnapshot,
    flushNow
  } = useSessionRecorder({ sessionId, active: !isPaused });

  const activeChallenge = TROJAN_CHALLENGES.find(c => c.id === activeChallengeId) || TROJAN_CHALLENGES[0];

  // 1. Real-Time Game Loop (1s Tick)
  useEffect(() => {
    if (isPaused) return;

    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          handleEndLab('lost', 'time_expired');
          return 0;
        }
        return prev - 1;
      });

      const elapsed = initialTime - timeRemaining;
      const attackEvents = machine.tick(elapsed);

      // Record any dynamic attack events
      attackEvents.forEach(ev => {
        recordAttackEvent(ev.action, ev.target, ev.detail);
      });

      // Synchronize live machine states
      setProcesses([...machine.processes]);
      setConnections([...machine.connections]);
      setDamage(machine.damage);
      setExfiltratedBytes(machine.exfiltratedBytes);
      setC2Blocked(machine.c2Blocked);
      setAlerts([...machine.alerts]);

      if (machine.mistakesCount > mistakes) {
        setMistakes(machine.mistakesCount);
        setScore(s => Math.max(0, s - 100));
      }

      // Check breach condition
      if (machine.damage >= 100) {
        handleEndLab('lost', 'exfiltration_threshold_breached');
      }

      // Periodic snapshot telemetry
      if (tick > 0 && tick % 5 === 0) {
        recordSnapshot({
          damage: machine.damage,
          score,
          completedCount: completedChallenges.size,
          c2Blocked: machine.c2Blocked
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPaused, timeRemaining, initialTime, machine, mistakes, score, tick, completedChallenges.size]);

  // Handle Lab Completion
  const handleEndLab = useCallback(async (resultStatus, reason = '') => {
    sound.alert();
    await flushNow();

    const duration = initialTime - timeRemaining;
    const completedCount = completedChallenges.size;

    try {
      const res = await fetch(`/api/sessions/${sessionId}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: resultStatus,
          duration,
          objectivesCompleted: completedCount,
          totalObjectives: TROJAN_CHALLENGES.length,
          mistakes,
          hintsUsed: hintCount
        })
      });
      const data = await res.json();
      if (data.success) {
        onFinish({
          sessionId,
          result: data.status,
          score: data.score,
          accuracy: data.accuracy,
          timeTaken: duration,
          reason
        });
      } else {
        onFinish({ sessionId, result: resultStatus, score, accuracy: 90, timeTaken: duration, reason });
      }
    } catch (e) {
      onFinish({ sessionId, result: resultStatus, score, accuracy: 90, timeTaken: duration, reason });
    }
  }, [flushNow, initialTime, timeRemaining, completedChallenges.size, mistakes, hintCount, sessionId, onFinish, score]);

  // Check Challenge Completion Progress
  const checkChallengeProgress = useCallback((challengeId, actionType = 'action') => {
    const ch = TROJAN_CHALLENGES.find(c => c.id === challengeId);
    if (!ch) return;

    let isDone = false;
    if (ch.validate) {
      isDone = ch.validate(machine);
    }

    if (isDone && !completedChallenges.has(challengeId)) {
      sound.success();
      setCompletedChallenges(prev => {
        const next = new Set(prev);
        next.add(challengeId);

        // Unlock next challenge
        const curIdx = TROJAN_CHALLENGES.findIndex(c => c.id === challengeId);
        if (curIdx + 1 < TROJAN_CHALLENGES.length) {
          const nextChallenge = TROJAN_CHALLENGES[curIdx + 1];
          setActiveChallengeId(nextChallenge.id);
          // Auto switch tab if recommended
          if (nextChallenge.mode === 'editor') setActiveTab('editor');
          else if (nextChallenge.mode === 'terminal') setActiveTab('terminal');
        }

        // Win condition: all 6 solved
        if (next.size === TROJAN_CHALLENGES.length) {
          setTimeout(() => handleEndLab('won', 'all_challenges_solved'), 800);
        }

        return next;
      });

      setScore(s => s + ch.points);
      recordDefenceEvent('challenge_completed', [challengeId, ch.title], 'SUCCESS', `Earned +${ch.points} pts`);
    }
  }, [machine, completedChallenges, handleEndLab, recordDefenceEvent]);

  // Handler: Terminal Command Executed
  const handleTerminalCommand = (command, result) => {
    recordDefenceEvent('terminal_command', [command], result.error ? 'ERROR' : 'SUCCESS', result.output?.slice(0, 100));

    // Special check for C1 Triage: if user runs ps / ps aux or identifies dropper
    if (command.startsWith('ps')) {
      machine.evidenceFlags.add('CompressPro_v2.exe');
      checkChallengeProgress('c1', 'terminal_ps');
    }

    // Check C3 persistence removal
    if (command.includes('schtasks /delete') || command.includes('reg delete')) {
      checkChallengeProgress('c3', 'terminal_persistence');
    }

    // Check C4 firewall rule
    if (command.includes('firewall add deny')) {
      checkChallengeProgress('c4', 'terminal_firewall');
    }

    // Sync state
    setProcesses([...machine.processes]);
    setConnections([...machine.connections]);
    setC2Blocked(machine.c2Blocked);
  };

  // Handler: Editor Code Run (Local Test)
  const handleCodeRun = (runResult) => {
    recordDefenceEvent('code_run', [activeChallengeId], runResult.success ? 'SUCCESS' : 'ERROR', `Steps: ${runResult.steps}`);
    setProcesses([...machine.processes]);
    setConnections([...machine.connections]);
    setC2Blocked(machine.c2Blocked);
  };

  // Handler: Code Submission (Graded Test Suite)
  const handleSubmitSolution = ({ challengeId, code, result }) => {
    recordDefenceEvent('submit_solution', [challengeId], result.passed ? 'PASS' : 'FAIL', result.details);

    if (result.passed) {
      checkChallengeProgress(challengeId, 'editor_submit');
    }
  };

  // Handler: Hint Requested
  const handleHintRequested = (cost) => {
    setHintCount(h => h + 1);
    setScore(s => Math.max(0, s - cost));
    recordDefenceEvent('request_hint', [activeChallengeId, cost], 'SUCCESS', `Deducted -${cost} pts`);
  };

  // Build objectives format for LabShell
  const objectivesFormatted = TROJAN_CHALLENGES.map(c => ({
    id: c.id,
    text: `${c.code}: ${c.title} (+${c.points} pts)`,
    completed: completedChallenges.has(c.id)
  }));

  return (
    <LabShell
      labTitle={lab.title}
      difficulty={difficulty}
      timeRemaining={timeRemaining}
      score={score}
      damage={damage}
      damageLabel="Data Exfiltration"
      objectives={objectivesFormatted}
      onHint={() => handleHintRequested(activeChallenge.hints[0].cost)}
      hintCost={activeChallenge.hints[0].cost}
      hintText={activeChallenge.hints[0].text}
      isPaused={isPaused}
      onTogglePause={() => setIsPaused(!isPaused)}
      onQuit={() => handleEndLab('lost', 'learner_quit')}
    >
      <div className="h-full w-full grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Left Column (5 cols): Real-Time Telemetry Panels (Read-Only) */}
        <div className="lg:col-span-5 flex flex-col gap-4 h-full min-h-0">
          <ProcessMonitorPanel
            processes={processes}
            difficulty={difficulty}
          />
          <SocketTelemetryPanel
            connections={connections}
            c2Blocked={c2Blocked}
            exfiltratedBytes={exfiltratedBytes}
          />
        </div>

        {/* Right Column (7 cols): Interactive Workstation Tabs */}
        <div className="lg:col-span-7 flex flex-col gap-3 h-full min-h-0">
          {/* Tab Selector Header */}
          <div className="flex items-center justify-between px-2 bg-[#070C18] border border-[#00e5ff]/20 rounded-xl p-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { sound.click(); setActiveTab('terminal'); }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${
                  activeTab === 'terminal'
                    ? 'bg-[#00e5ff] text-[#050810] shadow-[0_0_12px_rgba(0,229,255,0.4)]'
                    : 'text-[#8899A6] hover:text-white hover:bg-white/5'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>TERMINAL</span>
              </button>

              <button
                onClick={() => { sound.click(); setActiveTab('editor'); }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${
                  activeTab === 'editor'
                    ? 'bg-[#00ff9c] text-[#050810] shadow-[0_0_12px_rgba(0,255,156,0.4)]'
                    : 'text-[#8899A6] hover:text-white hover:bg-white/5'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>SIMSCRIPT EDITOR</span>
              </button>

              <button
                onClick={() => { sound.click(); setActiveTab('log'); }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${
                  activeTab === 'log'
                    ? 'bg-amber-400 text-[#050810] shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                    : 'text-[#8899A6] hover:text-white hover:bg-white/5'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>TELEMETRY LOG</span>
              </button>
            </div>

            {/* Active Challenge Pill */}
            <div className="hidden sm:flex items-center gap-2 pr-2 text-xs font-mono">
              <span className="text-[#8899A6]">ACTIVE MISSION:</span>
              <span className="font-bold text-white">{activeChallenge.code}</span>
            </div>
          </div>

          {/* Active Tab Panel */}
          <div className="flex-1 flex flex-col min-h-0">
            {activeTab === 'terminal' && (
              <TerminalTab
                engine={termEngine}
                onCommandExecuted={handleTerminalCommand}
              />
            )}

            {activeTab === 'editor' && (
              <EditorTab
                activeChallenge={activeChallenge}
                machine={machine}
                onCodeRun={handleCodeRun}
                onSubmitSolution={handleSubmitSolution}
                onHintRequested={handleHintRequested}
              />
            )}

            {activeTab === 'log' && (
              <LogTab
                alerts={alerts}
                c2Blocked={c2Blocked}
                taskExists={machine.taskExists}
              />
            )}
          </div>

          {/* Bottom Objectives Challenge Navigation */}
          <ObjectivesFooter
            challenges={TROJAN_CHALLENGES}
            activeChallengeId={activeChallengeId}
            completedChallenges={completedChallenges}
            onSelectChallenge={(id) => {
              setActiveChallengeId(id);
              const ch = TROJAN_CHALLENGES.find(c => c.id === id);
              if (ch && ch.mode === 'editor') setActiveTab('editor');
              else if (ch && ch.mode === 'terminal') setActiveTab('terminal');
            }}
          />
        </div>
      </div>
    </LabShell>
  );
}
