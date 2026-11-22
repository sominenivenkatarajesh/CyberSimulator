import React, { useState, useEffect, useRef } from 'react';
import { Terminal, ShieldAlert } from 'lucide-react';

const INITIAL_LOGS = [
  { id: 1, time: '12:04:11', text: 'Blocked 185.22.x.x (SYN flood)', level: 'success' },
  { id: 2, time: '12:04:13', text: 'Quarantined invoice_viewer.exe (Trojan.Dropper)', level: 'warning' },
  { id: 3, time: '12:04:15', text: 'Worm contained on WS-03 (Host auto-isolated)', level: 'success' },
  { id: 4, time: '12:04:18', text: 'Malicious payload dropped from 94.102.x.x [SHIELD DEFLECTION]', level: 'info' },
  { id: 5, time: '12:04:20', text: 'Zero-day behavioral anomaly mitigated by firewall', level: 'success' }
];

const RANDOM_POOL = [
  { text: 'DNS exfiltration attempt thwarted from subnet 10.0.4.x', level: 'info' },
  { text: 'Heuristic analyzer: Ransomware canary file triggered & protected', level: 'warning' },
  { text: 'Blocked 203.0.113.88 (Credential stuffing botnet)', level: 'success' },
  { text: 'Lateral movement halted on WS-05: Port 445 blocked', level: 'success' },
  { text: 'Suspicious PowerShell execution restricted by kernel hook', level: 'warning' },
  { text: 'Reverse shell callback severed on outbound 4444', level: 'success' },
  { text: 'Encrypted telemetry ping verified with command center', level: 'info' }
];

export default function LogFeed({ alertEvent }) {
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const feedEndRef = useRef(null);

  // Auto-scroll when new log arrives
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Periodic random live log stream (purely fake visual simulation)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      const randomEntry = RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)];
      setLogs(prev => [
        ...prev.slice(-9),
        { id: Date.now() + Math.random(), time: timeStr, text: randomEntry.text, level: randomEntry.level }
      ]);
    }, 3800);

    return () => clearInterval(timer);
  }, []);

  // Flash critical intrusion alert when login attempt fails
  useEffect(() => {
    if (alertEvent && alertEvent.type === 'auth_failed') {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      setLogs(prev => [
        ...prev.slice(-9),
        {
          id: Date.now(),
          time: timeStr,
          text: `[ALERT] INTRUSION ATTEMPT LOGGED: Invalid Credentials for ${alertEvent.username || 'unknown'}`,
          level: 'critical'
        }
      ]);
    }
  }, [alertEvent]);

  return (
    <div
      className="w-full bg-[#050810]/85 border-t border-[#00e5ff]/20 backdrop-blur-md px-4 py-2 font-mono text-[11px] select-none"
      aria-hidden="true"
    >
      <div className="flex items-center gap-2 text-[#00e5ff] text-[10px] font-orbitron font-bold tracking-wider mb-1">
        <Terminal className="w-3 h-3 text-[#00e5ff]" />
        <span>LIVE TELEMETRY LOG</span>
        <span className="w-1.5 h-1.5 rounded-full bg-[#00ff9c] animate-ping ml-auto"></span>
      </div>

      <div className="h-14 overflow-y-auto space-y-0.5 scrollbar-none pr-1">
        {logs.map(log => {
          let colorClass = 'text-[#00e5ff]';
          if (log.level === 'critical') colorClass = 'text-[#ff2e63] font-bold bg-[#ff2e63]/10 px-1 rounded';
          else if (log.level === 'warning') colorClass = 'text-yellow-400';
          else if (log.level === 'success') colorClass = 'text-[#00ff9c]';

          return (
            <div key={log.id} className="flex items-center gap-2 truncate leading-tight">
              <span className="text-[#8899A6] text-[10px] shrink-0">[{log.time}]</span>
              {log.level === 'critical' && <ShieldAlert className="w-3 h-3 text-[#ff2e63] shrink-0 inline" />}
              <span className={`${colorClass} truncate`}>{log.text}</span>
            </div>
          );
        })}
        <div ref={feedEndRef} />
      </div>
    </div>
  );
}
