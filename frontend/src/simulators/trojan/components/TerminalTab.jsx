import React, { useState, useRef, useEffect } from 'react';
import { Terminal, CornerDownLeft, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { sound } from '../../../utils/sound';

const AUTOCOMPLETE_COMMANDS = [
  'help', 'man', 'ps', 'ps aux', 'top', 'kill', 'netstat -an', 'ss -tpn', 'lsof -i',
  'ls', 'cat', 'head', 'tail', 'grep', 'find', 'strings', 'sha256sum',
  'schtasks /query', 'schtasks /delete /tn', 'reg query', 'reg delete',
  'wmic startup list', 'quarantine', 'firewall list', 'firewall add deny out',
  'dns lookup', 'whois', 'history', 'clear'
];

export default function TerminalTab({ engine, onCommandExecuted }) {
  const [inputVal, setInputVal] = useState('');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [outputLines, setOutputLines] = useState([
    { text: '================================================================================', type: 'system' },
    { text: '  WS-ENG-04 SECURE INCIDENT TERMINAL (POWERSHELL / BASH EMULATOR)', type: 'system' },
    { text: '  Type "help" for a list of tactical forensic and containment commands.', type: 'system' },
    { text: '  Full pipeline redirection supported: netstat -an | grep 8443 | wc -l', type: 'system' },
    { text: '================================================================================', type: 'system' }
  ]);

  const terminalEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputLines]);

  const handleKeyDown = (e) => {
    // 1. History Navigation (Up / Down)
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (engine.history.length === 0) return;
      const nextIdx = historyIndex === -1 ? engine.history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInputVal(engine.history[nextIdx] || '');
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= engine.history.length) {
        setHistoryIndex(-1);
        setInputVal('');
      } else {
        setHistoryIndex(nextIdx);
        setInputVal(engine.history[nextIdx] || '');
      }
      return;
    }

    // 2. Tab Completion
    if (e.key === 'Tab') {
      e.preventDefault();
      const current = inputVal.trim();
      if (!current) return;
      const match = AUTOCOMPLETE_COMMANDS.find(c => c.startsWith(current));
      if (match) {
        setInputVal(match + ' ');
      }
      return;
    }

    // 3. Enter (Execute command)
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = inputVal;
      setInputVal('');
      setHistoryIndex(-1);
      sound.click();

      // Append prompt line
      const promptLine = { text: `analyst@WS-ENG-04:~$ ${cmd}`, type: 'prompt' };

      const res = engine.execute(cmd);
      if (res.clear) {
        setOutputLines([]);
        return;
      }

      const newLines = [promptLine];
      if (res.output) {
        const outType = res.error ? 'error' : 'normal';
        newLines.push({ text: res.output, type: outType });
      }

      setOutputLines(prev => [...prev, ...newLines]);

      if (onCommandExecuted) {
        onCommandExecuted(cmd, res);
      }
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="flex-1 rounded-xl bg-[#050810] border border-[#00e5ff]/20 flex flex-col justify-between overflow-hidden shadow-2xl font-mono text-xs select-text min-h-0"
    >
      {/* Terminal Title Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#070C18] border-b border-[#00e5ff]/15 shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[#00ff9c]" />
          <span className="text-[11px] font-orbitron font-bold text-white tracking-wider">
            ANALYST SHELL — WS-ENG-04
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-[#8899A6]">
          <span>TAB: AUTOCOMPLETE</span>
          <span>UP/DOWN: HISTORY</span>
          <button
            onClick={(e) => { e.stopPropagation(); setOutputLines([]); }}
            className="hover:text-red-400 transition-colors"
            title="Clear Console"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Output Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5 leading-relaxed selection:bg-[#00e5ff] selection:text-[#050810]">
        {outputLines.map((line, idx) => (
          <div
            key={idx}
            className={`whitespace-pre-wrap break-all ${
              line.type === 'prompt'
                ? 'text-[#00e5ff] font-bold'
                : line.type === 'error'
                ? 'text-red-400 font-bold bg-red-950/20 p-1 rounded border border-red-500/20'
                : line.type === 'system'
                ? 'text-[#8899A6]'
                : 'text-[#E0E6ED]'
            }`}
          >
            {line.text}
          </div>
        ))}
        <div ref={terminalEndRef} />
      </div>

      {/* Command Input Bar */}
      <div className="p-3 bg-[#070C18] border-t border-[#00e5ff]/15 flex items-center gap-2 shrink-0">
        <span className="text-[#00ff9c] font-bold shrink-0">analyst@WS-ENG-04:~$</span>
        <input
          ref={inputRef}
          data-testid="terminal-input"
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus
          spellCheck={false}
          className="flex-1 bg-transparent text-white font-mono text-xs focus:outline-none caret-[#00e5ff]"
          placeholder="Type a command (e.g. ps aux, netstat -an | grep 8443, help)..."
        />
        <button
          data-testid="terminal-enter-btn"
          onClick={() => {
            const e = { key: 'Enter', preventDefault: () => {} };
            handleKeyDown(e);
          }}
          className="px-2.5 py-1 rounded bg-[#00e5ff]/20 hover:bg-[#00e5ff] text-[#00e5ff] hover:text-[#050810] font-bold text-[10px] transition-all shrink-0"
        >
          <CornerDownLeft className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
