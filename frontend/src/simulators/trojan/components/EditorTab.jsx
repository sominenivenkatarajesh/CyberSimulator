import React, { useState, useEffect } from 'react';
import { Play, CheckCircle2, XCircle, RotateCcw, AlertTriangle, Lightbulb, Terminal, HelpCircle } from 'lucide-react';
import { runSimScript } from '../interpreter/interpreter';
import { sound } from '../../../utils/sound';

export default function EditorTab({
  activeChallenge,
  machine,
  onCodeRun,
  onSubmitSolution,
  onHintRequested
}) {
  const [code, setCode] = useState(activeChallenge?.starterCode || '');
  const [stdout, setStdout] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showHintModal, setShowHintModal] = useState(false);

  // Update starter code when challenge changes
  useEffect(() => {
    if (activeChallenge && activeChallenge.starterCode) {
      setCode(activeChallenge.starterCode);
      setStdout('');
      setErrorMsg(null);
      setEvalResult(null);
    }
  }, [activeChallenge?.id]);

  // Handle Run (local test run against live machine)
  const handleRun = () => {
    sound.click();
    setIsRunning(true);
    setErrorMsg(null);
    setEvalResult(null);

    try {
      const res = runSimScript(code, machine);
      if (res.success) {
        sound.success();
        setStdout(res.stdout || '(Script executed successfully with no output)');
      } else {
        sound.alert();
        setErrorMsg(res.error);
        setStdout(res.stdout || '');
      }

      if (onCodeRun) {
        onCodeRun({
          code,
          success: res.success,
          stdout: res.stdout,
          error: res.error,
          steps: res.steps
        });
      }
    } catch (e) {
      sound.alert();
      setErrorMsg(e.message);
    } finally {
      setIsRunning(false);
    }
  };

  // Handle Submit (evaluated against hidden test suites)
  const handleSubmit = () => {
    sound.click();
    setIsRunning(true);
    setErrorMsg(null);

    try {
      let submissionResult = null;
      if (activeChallenge.evaluateSubmission) {
        submissionResult = activeChallenge.evaluateSubmission(code, machine);
      } else if (activeChallenge.validate) {
        const passed = activeChallenge.validate(machine);
        submissionResult = {
          passed,
          details: passed ? 'All verification checks passed.' : 'Objectives not fully met.'
        };
      }

      setEvalResult(submissionResult);
      if (submissionResult.passed) {
        sound.success();
      } else {
        sound.alert();
      }

      if (onSubmitSolution) {
        onSubmitSolution({
          challengeId: activeChallenge.id,
          code,
          result: submissionResult
        });
      }
    } catch (e) {
      sound.alert();
      setErrorMsg(e.message);
    } finally {
      setIsRunning(false);
    }
  };

  const handleResetCode = () => {
    if (activeChallenge?.starterCode) {
      sound.click();
      setCode(activeChallenge.starterCode);
      setErrorMsg(null);
      setStdout('');
      setEvalResult(null);
    }
  };

  // Split lines for line numbers
  const lines = code.split('\n');

  return (
    <div className="flex-1 rounded-xl bg-[#050810] border border-[#00e5ff]/20 flex flex-col justify-between overflow-hidden shadow-2xl font-mono text-xs min-h-0">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-2.5 bg-[#070C18] border-b border-[#00e5ff]/15 gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/40">
            {activeChallenge.code}
          </span>
          <span className="font-orbitron font-bold text-xs text-white truncate">
            {activeChallenge.title}
          </span>
          <span className="text-[10px] text-amber-400 font-bold shrink-0">
            +{activeChallenge.points} PTS
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowHintModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 border border-amber-400/30 text-[10px] font-bold transition-all"
          >
            <Lightbulb className="w-3 h-3" />
            <span>HINTS</span>
          </button>

          <button
            onClick={handleResetCode}
            className="p-1 rounded text-[#8899A6] hover:text-white transition-colors"
            title="Reset Starter Code"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            data-testid="editor-run-btn"
            disabled={isRunning}
            onClick={handleRun}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#00e5ff]/20 hover:bg-[#00e5ff] text-[#00e5ff] hover:text-[#050810] font-bold text-[10px] border border-[#00e5ff]/40 transition-all active:scale-95"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>RUN CODE</span>
          </button>

          <button
            data-testid="editor-submit-btn"
            disabled={isRunning}
            onClick={handleSubmit}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] font-bold text-[10px] font-orbitron transition-all active:scale-95 shadow-[0_0_15px_rgba(0,255,156,0.3)]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>SUBMIT</span>
          </button>
        </div>
      </div>

      {/* Editor & Console Split */}
      <div className="flex-1 grid grid-rows-2 min-h-0 overflow-hidden">
        {/* Upper Half: Code Editor with Line Numbers */}
        <div className="relative flex min-h-0 bg-[#070C18]/60 overflow-hidden border-b border-[#00e5ff]/15">
          {/* Line Numbers Gutter */}
          <div className="w-10 bg-[#050810] text-[#8899A6]/50 select-none py-3 text-right pr-2.5 text-[11px] font-mono border-r border-white/5 overflow-hidden">
            {lines.map((_, i) => (
              <div key={i} className="leading-5">{i + 1}</div>
            ))}
          </div>

          {/* Code Textarea */}
          <textarea
            data-testid="editor-textarea"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="flex-1 p-3 bg-transparent text-emerald-300 font-mono text-xs leading-5 resize-none focus:outline-none selection:bg-[#00e5ff] selection:text-[#050810] overflow-y-auto whitespace-pre"
          />
        </div>

        {/* Lower Half: Output Console & Test Results */}
        <div className="flex flex-col min-h-0 bg-[#050810]">
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#070C18] border-b border-white/5 shrink-0 text-[10px]">
            <span className="font-bold text-[#8899A6] flex items-center gap-1.5">
              <Terminal className="w-3 h-3 text-[#00e5ff]" />
              EXECUTION CONSOLE & EVALUATION
            </span>
            {evalResult && (
              <span className={`font-bold uppercase ${evalResult.passed ? 'text-[#00ff9c]' : 'text-red-400'}`}>
                {evalResult.passed ? '✓ CHALLENGE PASSED' : '✗ EVALUATION FAILED'}
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs font-mono">
            {/* Error Message if any */}
            {errorMsg && (
              <div className="p-2.5 rounded bg-red-950/30 border border-red-500/50 text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="leading-snug">{errorMsg}</div>
              </div>
            )}

            {/* Test Cases Results Breakdown */}
            {evalResult && evalResult.results && (
              <div className="space-y-1.5 pb-2 border-b border-white/10">
                <span className="text-[10px] text-[#8899A6] font-bold uppercase block">TEST SUITE RESULTS:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {evalResult.results.map((r, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded border text-xs flex items-center justify-between ${
                        r.passed ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300' : 'bg-red-950/20 border-red-500/40 text-red-300'
                      }`}
                    >
                      <span>Seed #{r.seed}</span>
                      <span>{r.passed ? '✓ PASS' : '✗ FAIL'}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-amber-300 pt-1">{evalResult.details}</p>
              </div>
            )}

            {/* Standard Output Stream */}
            <div>
              <span className="text-[10px] text-[#8899A6] block mb-1">STDOUT:</span>
              <pre className="whitespace-pre-wrap break-all text-[#E0E6ED] leading-relaxed">
                {stdout || (errorMsg ? '' : '(No output generated)')}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Hint Modal Overlay */}
      {showHintModal && (
        <div className="absolute inset-0 bg-[#050810]/90 backdrop-blur-sm z-30 p-6 flex flex-col justify-between">
          <div className="space-y-4 max-w-lg mx-auto w-full">
            <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/20">
              <span className="font-orbitron font-bold text-sm text-white flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                INTELLIGENCE HINTS — {activeChallenge.code}
              </span>
              <button
                onClick={() => setShowHintModal(false)}
                className="text-xs text-[#8899A6] hover:text-white"
              >
                ✕ CLOSE
              </button>
            </div>

            <div className="space-y-3">
              {activeChallenge.hints.map((h, i) => (
                <div key={i} className="p-3 rounded-xl bg-[#070C18] border border-white/10 space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-amber-400">Tier {h.tier}: {h.label}</span>
                    <span className="text-[10px] text-red-400 font-bold">-{h.cost} PTS</span>
                  </div>
                  <p className="text-xs text-[#E0E6ED] leading-relaxed">{h.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="max-w-lg mx-auto w-full pt-4 border-t border-white/10 flex justify-end">
            <button
              onClick={() => {
                if (onHintRequested) onHintRequested(activeChallenge.hints[0].cost);
                setShowHintModal(false);
              }}
              className="px-4 py-1.5 rounded-lg bg-[#00e5ff]/20 hover:bg-[#00e5ff] text-[#00e5ff] hover:text-[#050810] font-bold text-xs transition-all"
            >
              GOT IT
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
