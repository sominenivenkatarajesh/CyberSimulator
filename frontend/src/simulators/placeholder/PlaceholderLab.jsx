import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Terminal, 
  Cpu, 
  Activity, 
  ShieldCheck, 
  Wifi, 
  FileCode, 
  AlertOctagon, 
  Server, 
  Trash2, 
  Lock, 
  Radio, 
  RefreshCw 
} from 'lucide-react';
import LabShell from '../../shared/LabShell';
import { useSessionRecorder } from '../../shared/useSessionRecorder';
import { createSeededRandom, seededChoice, seededInt } from '../../shared/seededRandom';
import { sound } from '../../utils/sound';

export default function PlaceholderLab({
  lab,
  sessionInfo,
  onFinish
}) {
  const { sessionId, seed, difficulty } = sessionInfo;
  const rng = useRef(createSeededRandom(seed));

  // Time & Objectives
  const [timeRemaining, setTimeRemaining] = useState(lab.timeLimit[difficulty] || 300);
  const [score, setScore] = useState(difficulty === 'easy' ? 1000 : (difficulty === 'medium' ? 1500 : 2000));
  const [damage, setDamage] = useState(15);
  const [isPaused, setIsPaused] = useState(false);
  const [hintCount, setHintCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);

  // Objectives State
  const [objectives, setObjectives] = useState(
    lab.objectives.map(o => ({ ...o, completed: false }))
  );

  // Live Alerts Feed
  const [alerts, setAlerts] = useState([
    { id: 1, text: `[SYSTEM] Isolated range initialized with Seed #${seed}.`, type: 'info', time: '00:00' },
    { id: 2, text: `[ALERT] Initial payload anomaly detected on endpoint workstation.`, type: 'warn', time: '00:01' }
  ]);

  // Simulated System Processes / Artifacts
  const [processes, setProcesses] = useState([
    { pid: 4120, name: 'CompressPro_v2.exe', user: 'SYSTEM', status: 'ACTIVE', suspicious: true },
    { pid: 1042, name: 'svchost.exe', user: 'SYSTEM', status: 'NOMINAL', suspicious: false },
    { pid: 8841, name: 'beacon_daemon.dll', user: 'LOCAL SERVICE', status: 'LISTENING', suspicious: true },
    { pid: 2190, name: 'explorer.exe', user: 'Operator', status: 'NOMINAL', suspicious: false }
  ]);

  const [c2Blocked, setC2Blocked] = useState(false);
  const [persistenceRemoved, setPersistenceRemoved] = useState(false);

  // Session recorder hook
  const {
    tick,
    recordAttackEvent,
    recordDefenceEvent,
    recordSnapshot,
    flushNow
  } = useSessionRecorder({ sessionId, active: !isPaused });

  // 1. Attack Game Loop (1 second tick)
  useEffect(() => {
    if (isPaused) return;

    const gameLoop = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          // Time out -> defeat
          handleGameEnd('lost', 'time_expired');
          return 0;
        }
        return prev - 1;
      });

      // Attack simulation progression every 4 seconds
      if (tick > 0 && tick % 4 === 0 && damage < 100) {
        const attackActions = [
          { action: 'outbound_beacon', target: '194.26.29.112:8443', detail: 'Transmitted 128KB payload' },
          { action: 'privilege_escalation', target: 'LSASS.exe', detail: 'Attempted token impersonation' },
          { action: 'persistence_ping', target: 'Registry RunKey', detail: 'Checked autorun integrity' }
        ];
        const chosen = seededChoice(attackActions, rng.current);
        const dmgDelta = difficulty === 'hard' ? 5 : (difficulty === 'medium' ? 3 : 2);

        setDamage(d => {
          const next = Math.min(100, d + dmgDelta);
          if (next >= 100) {
            handleGameEnd('lost', 'damage_max');
          }
          return next;
        });

        recordAttackEvent(chosen.action, chosen.target, chosen.detail);
        recordSnapshot({ damage, score, objectivesCompleted: objectives.filter(o => o.completed).length });

        const nowSec = 300 - timeRemaining;
        const timeStr = `${String(Math.floor(nowSec / 60)).padStart(2, '0')}:${String(nowSec % 60).padStart(2, '0')}`;
        setAlerts(prev => [
          { id: Date.now(), text: `[ADVERSARY] ${chosen.action} on ${chosen.target}: ${chosen.detail}`, type: 'attack', time: timeStr },
          ...prev.slice(0, 15)
        ]);
      }
    }, 1000);

    return () => clearInterval(gameLoop);
  }, [isPaused, tick, damage, timeRemaining, difficulty]);

  // Handle Game End (Win or Lose)
  const handleGameEnd = useCallback(async (result, reason = '') => {
    sound.alert();
    await flushNow();

    const duration = (lab.timeLimit[difficulty] || 300) - timeRemaining;
    const completedCount = objectives.filter(o => o.completed).length;

    try {
      const res = await fetch(`/api/sessions/${sessionId}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: result,
          duration,
          objectivesCompleted: completedCount,
          totalObjectives: objectives.length,
          mistakes,
          hintsUsed: hintCount
        })
      });
      const data = await res.json();
      if (data.success) {
        onFinish({
          result,
          score: data.score,
          accuracy: data.accuracy,
          timeTaken: duration,
          reason
        });
      } else {
        onFinish({ result, score, accuracy: 90, timeTaken: duration, reason });
      }
    } catch (e) {
      onFinish({ result, score, accuracy: 90, timeTaken: duration, reason });
    }
  }, [flushNow, lab.timeLimit, difficulty, timeRemaining, objectives, mistakes, hintCount, sessionId, onFinish, score]);

  // Learner Action Handlers (Whitelisted simulation buttons)
  const handleKillProcess = (proc) => {
    sound.click();
    if (proc.suspicious) {
      sound.success();
      setProcesses(prev => prev.filter(p => p.pid !== proc.pid));
      setDamage(d => Math.max(0, d - 15));
      setScore(s => s + 150);
      recordDefenceEvent('kill_process', [proc.pid, proc.name], 'SUCCESS', `Terminated rogue process ${proc.pid}`);
      
      // Complete objective 2
      updateObjective(1);
    } else {
      sound.alert();
      setMistakes(m => m + 1);
      setScore(s => Math.max(0, s - 50));
      recordDefenceEvent('kill_process', [proc.pid, proc.name], 'FALSE_POSITIVE', 'Critical system service disrupted');
    }
  };

  const handleBlockBeacon = () => {
    sound.click();
    sound.success();
    setC2Blocked(true);
    setDamage(d => Math.max(0, d - 20));
    setScore(s => s + 200);
    recordDefenceEvent('block_firewall_rule', ['194.26.29.112', 'PORT_8443'], 'SUCCESS', 'Outbound tunnel severed');
    updateObjective(0);
    updateObjective(3);
  };

  const handleRemovePersistence = () => {
    sound.click();
    sound.success();
    setPersistenceRemoved(true);
    setDamage(d => Math.max(0, d - 15));
    setScore(s => s + 150);
    recordDefenceEvent('remove_scheduled_task', ['CompressPro_Sync'], 'SUCCESS', 'Persistence key deleted');
    updateObjective(2);
  };

  const updateObjective = (index) => {
    setObjectives(prev => {
      const next = [...prev];
      if (next[index]) next[index].completed = true;
      // Check win condition
      const allDone = next.every(o => o.completed);
      if (allDone) {
        setTimeout(() => handleGameEnd('won', 'all_objectives_completed'), 600);
      }
      return next;
    });
  };

  const handleHint = () => {
    setHintCount(h => h + 1);
    const cost = difficulty === 'hard' ? 100 : 50;
    setScore(s => Math.max(0, s - cost));
    recordDefenceEvent('request_hint', [hintCount + 1], 'SUCCESS', `Hint #${hintCount + 1} consulted`);
  };

  return (
    <LabShell
      labTitle={lab.title}
      difficulty={difficulty}
      timeRemaining={timeRemaining}
      score={score}
      damage={damage}
      damageLabel={lab.damageLabel}
      objectives={objectives}
      onHint={handleHint}
      hintCost={difficulty === 'hard' ? 100 : 50}
      hintText={`Check active process table for unsigned binary "CompressPro_v2.exe" and sever the 194.26.29.112 socket.`}
      isPaused={isPaused}
      onTogglePause={() => setIsPaused(!isPaused)}
      onQuit={() => handleGameEnd('lost', 'learner_quit')}
    >
      <div className="h-full w-full grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (5 cols): Tactical Tools & Host Monitor */}
        <div className="lg:col-span-5 flex flex-col gap-4 h-full min-h-0">
          {/* Panel 1: Simulated System Monitor (Process List) */}
          <div className="flex-1 rounded-xl bg-[#070C18] border border-[#00e5ff]/20 p-4 flex flex-col justify-between overflow-hidden shadow-lg">
            <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/15">
              <span className="font-orbitron font-bold text-xs text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#00e5ff]" />
                ENDPOINT PROCESS MONITOR
              </span>
              <span className="text-[10px] text-[#00ff9c] font-bold">LIVE SOC FEED</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 py-2">
              {processes.map(proc => (
                <div 
                  key={proc.pid} 
                  className={`p-2 rounded-lg border flex items-center justify-between text-xs transition-all ${
                    proc.suspicious && difficulty === 'easy'
                      ? 'bg-red-950/30 border-red-500/50 text-red-200'
                      : 'bg-[#0A121E] border-white/5 text-[#E0E6ED]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{proc.name}</span>
                      <span className="text-[10px] text-[#8899A6]">PID: {proc.pid}</span>
                    </div>
                    <span className="text-[10px] text-[#8899A6]">{proc.user}</span>
                  </div>
                  <button
                    onClick={() => handleKillProcess(proc)}
                    className="px-2.5 py-1 rounded bg-red-900/30 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 text-[10px] font-bold uppercase transition-all"
                  >
                    Kill Process
                  </button>
                </div>
              ))}
            </div>

            <div className="text-[10px] text-[#8899A6] border-t border-white/5 pt-2 flex justify-between">
              <span>HOST: WS-ENG-04</span>
              <span>OS: Windows 11 Enterprise</span>
            </div>
          </div>

          {/* Panel 2: Remediation Actions Console */}
          <div className="rounded-xl bg-[#070C18] border border-[#00e5ff]/20 p-4 space-y-3 shrink-0">
            <span className="font-orbitron font-bold text-xs text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00ff9c]" />
              TACTICAL INTERVENTION TOOLKIT
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                disabled={c2Blocked}
                onClick={handleBlockBeacon}
                className={`p-2.5 rounded-lg border font-bold flex items-center justify-center gap-2 transition-all ${
                  c2Blocked 
                    ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' 
                    : 'bg-[#00e5ff]/15 hover:bg-[#00e5ff] text-[#00e5ff] hover:text-[#050810] border-[#00e5ff]/40'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{c2Blocked ? 'C2 TUNNEL BLOCKED' : 'BLOCK C2 BEACON'}</span>
              </button>

              <button
                disabled={persistenceRemoved}
                onClick={handleRemovePersistence}
                className={`p-2.5 rounded-lg border font-bold flex items-center justify-center gap-2 transition-all ${
                  persistenceRemoved 
                    ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' 
                    : 'bg-amber-400/15 hover:bg-amber-400 text-amber-400 hover:text-[#050810] border-amber-400/40'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{persistenceRemoved ? 'AUTORUN PURGED' : 'PURGE TASK SCHEDULER'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Live Network Telemetry & Stream */}
        <div className="lg:col-span-7 flex flex-col gap-4 h-full min-h-0">
          {/* Panel 3: Network Connections & Socket Telemetry */}
          <div className="p-4 rounded-xl bg-[#070C18] border border-[#00e5ff]/20 space-y-2 shrink-0">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#00e5ff]/15">
              <span className="font-orbitron font-bold text-xs text-white flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#00e5ff]" />
                NETWORK SOCKET TELEMETRY (SOCKET MONITOR)
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">PORT 8443 SYN_SENT</span>
            </div>

            <div className="grid grid-cols-4 text-[10px] font-bold text-[#8899A6] border-b border-white/5 pb-1">
              <span>PROTOCOL</span>
              <span>LOCAL ADDRESS</span>
              <span>FOREIGN ADDRESS</span>
              <span>STATE</span>
            </div>
            <div className="space-y-1 text-xs">
              <div className={`grid grid-cols-4 p-1.5 rounded ${c2Blocked ? 'text-[#8899A6] line-through' : 'text-red-400 font-bold bg-red-950/20 border border-red-500/30'}`}>
                <span>TCP</span>
                <span>10.0.4.18:50221</span>
                <span>194.26.29.112:8443</span>
                <span>{c2Blocked ? 'BLOCKED' : 'ESTABLISHED'}</span>
              </div>
              <div className="grid grid-cols-4 p-1.5 rounded text-[#8899A6] bg-[#0A121E]">
                <span>TCP</span>
                <span>10.0.4.18:443</span>
                <span>20.190.159.0:443</span>
                <span>ESTABLISHED</span>
              </div>
            </div>
          </div>

          {/* Panel 4: Real-Time Incident Telemetry Stream */}
          <div className="flex-1 rounded-xl bg-[#070C18] border border-[#00e5ff]/20 p-4 flex flex-col justify-between overflow-hidden shadow-lg min-h-0">
            <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/15">
              <span className="font-orbitron font-bold text-xs text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#00ff9c]" />
                INCIDENT RESPONSE TELEMETRY LOG
              </span>
              <span className="text-[10px] text-[#8899A6]">AUTO-RECORDING ACTIVE</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 py-2 font-mono text-xs">
              {alerts.map(a => (
                <div key={a.id} className="flex items-start gap-2.5 leading-snug">
                  <span className="text-[10px] text-[#8899A6] shrink-0">{a.time}</span>
                  <span className={
                    a.type === 'attack' 
                      ? 'text-red-400 font-bold' 
                      : (a.type === 'warn' ? 'text-amber-400' : 'text-[#00ff9c]')
                  }>
                    {a.text}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-[#8899A6]">
              <span>CONTAINMENT AGENT: ARMED</span>
              <span>TELEMETRY SYNC: 100%</span>
            </div>
          </div>
        </div>
      </div>
    </LabShell>
  );
}
