import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldAlert,
  Crosshair,
  ShieldCheck,
  Clock,
  Search,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Play,
  CheckCircle2,
  Lock,
  HelpCircle,
  XCircle,
  BarChart3,
  Award,
  Loader2,
} from 'lucide-react';
import SafetyBadge from '../SafetyBadge';
import { CourseThumbnail } from '../shared/CourseArtwork';
import { sound } from '../../utils/sound';
import { peekCache, revalidateCache, invalidateCache } from '../../utils/apiCache';
import { useSessionRecorder } from '../../shared/useSessionRecorder';
import CourseLeaderboardPanel from './CourseLeaderboardPanel';

function authHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

function formatTimer(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const LEVELS = [
  { id: 'beginner', title: 'Beginner', desc: 'Foundational recognition, threat indicators, and basic triage.' },
  { id: 'intermediate', title: 'Intermediate', desc: 'Applied SIEM/EDR telemetry, protocol logs, and containment drills.' },
  { id: 'advanced', title: 'Advanced', desc: 'Enterprise evasion hunting, forensics, and Tier-0 recovery decisions.' },
];

const MODES = [
  { id: 'attack', title: 'Attack Mode', desc: 'Recognize offensive mechanisms, staging telemetry, and kill-chain steps.' },
  { id: 'defense', title: 'Defense Mode', desc: 'Triage alerts, contain endpoints, verify logs, and validate hardening.' },
];

export default function DetectionLabView() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const qCourse = (searchParams.get('course') || '').trim().toLowerCase();
  const qLevel = (searchParams.get('level') || '').trim().toLowerCase();
  const qMode = (searchParams.get('mode') || '').trim().toLowerCase();

  const cachedCourses = peekCache('detection_lab:courses', { ttlMs: 60000 })?.data;
  const [courses, setCourses] = useState(() => cachedCourses || []);
  const [coursesLoading, setCoursesLoading] = useState(() => !cachedCourses);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [selectedCourseId, setSelectedCourseId] = useState(() => qCourse || null);
  const [selectedLevel, setSelectedLevel] = useState(() =>
    ['beginner', 'intermediate', 'advanced'].includes(qLevel) ? qLevel : null
  );
  const [selectedMode, setSelectedMode] = useState(() =>
    ['attack', 'defense'].includes(qMode) ? qMode : null
  );
  const [questionCount, setQuestionCount] = useState(10);

  const [poolInfo, setPoolInfo] = useState(null);
  const [poolChecking, setPoolChecking] = useState(false);
  const [examError, setExamError] = useState('');
  const [startingExam, setStartingExam] = useState(false);

  // Active timed exam state (Stage 2)
  const [activeExam, setActiveExam] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examFinished, setExamFinished] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examResult, setExamResult] = useState(null);
  const [showAllReview, setShowAllReview] = useState(false);
  const [lbRefreshKey, setLbRefreshKey] = useState(0);
  const answersRef = useRef({});
  const submittedAttemptRef = useRef(null);
  const examStartMsRef = useRef(0);

  const flushDetectionEvents = useCallback(async (payload) => {
    if (!activeExam?.attemptId) return;
    const res = await fetch(`/api/detection-lab/attempts/${encodeURIComponent(activeExam.attemptId)}/events`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  }, [activeExam?.attemptId]);

  const { recordDefenceEvent, flushNow } = useSessionRecorder({
    sessionId: activeExam?.attemptId || null,
    onFlush: flushDetectionEvents,
    active: Boolean(activeExam && !examFinished),
  });

  // Load course catalog + per-combo question counts
  useEffect(() => {
    let active = true;
    revalidateCache(
      'detection_lab:courses',
      async () => {
        const res = await fetch('/api/detection-lab/courses', {
          headers: authHeaders(),
          credentials: 'include',
        });
        const data = await res.json();
        return res.ok && data.success ? (data.courses || []) : null;
      },
      { ttlMs: 60000 }
    )
      .then(({ data }) => {
        if (active && Array.isArray(data)) setCourses(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCoursesLoading(false);
      });
    return () => { active = false; };
  }, []);

  // Sync URL selection params cleanly
  useEffect(() => {
    if (qCourse) setSelectedCourseId(qCourse === 'ransomware-defense' ? 'ransomware' : qCourse);
    if (['beginner', 'intermediate', 'advanced'].includes(qLevel)) setSelectedLevel(qLevel);
    if (['attack', 'defense'].includes(qMode)) setSelectedMode(qMode);
  }, [qCourse, qLevel, qMode]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.slug === selectedCourseId || c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  // Check question pool sufficiency whenever (course, level, mode, questionCount) is chosen
  useEffect(() => {
    let active = true;
    if (!selectedCourseId || !selectedLevel || !selectedMode) {
      setPoolInfo(null);
      return () => { active = false; };
    }
    setPoolChecking(true);
    setExamError('');
    const qs = new URLSearchParams({
      course: selectedCourseId,
      level: selectedLevel,
      mode: selectedMode,
      count: String(questionCount),
    });
    fetch(`/api/detection-lab/pool-check?${qs.toString()}`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success) setPoolInfo(data);
        else if (active) setPoolInfo({ sufficient: false, availableCount: 0, requiredCount: questionCount, message: data.error || 'Not enough questions available yet for this combination.' });
      })
      .catch(() => {
        if (active) setPoolInfo(null);
      })
      .finally(() => {
        if (active) setPoolChecking(false);
      });
    return () => { active = false; };
  }, [selectedCourseId, selectedLevel, selectedMode, questionCount]);

  const submitExamToServer = useCallback(async (finalAnswers, timedOut = false) => {
    if (!activeExam?.attemptId || submittedAttemptRef.current === activeExam.attemptId) return;
    submittedAttemptRef.current = activeExam.attemptId;
    setExamFinished(true);
    setSubmittingExam(true);
    setExamError('');
    try {
      await flushNow();
      const res = await fetch('/api/detection-lab/submit', {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          attemptId: activeExam.attemptId,
          answers: finalAnswers || {},
          timedOut,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setExamError(data.error || 'Failed to grade exam on server.');
        return;
      }
      setExamResult(data);
      invalidateCache('overview:');
      invalidateCache('reports:');
      invalidateCache('detection_lab:');
      invalidateCache('dl-attempts:');
      invalidateCache('dl-badges:');
      invalidateCache('dl-lb:');
      setLbRefreshKey((k) => k + 1);
      if (data.attempt?.passed) sound.success();
      else sound.alert();
    } catch {
      setExamError('Network error submitting exam results.');
    } finally {
      setSubmittingExam(false);
    }
  }, [activeExam, flushNow]);

  // Live countdown timer during active exam
  useEffect(() => {
    if (!activeExam || examFinished) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          submitExamToServer(answersRef.current, true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeExam, examFinished, submitExamToServer]);

  const updateUrlSelection = useCallback((courseId, level, mode) => {
    const next = {};
    if (courseId) next.course = courseId;
    if (level) next.level = level;
    if (mode) next.mode = mode;
    setSearchParams(next, { replace: true });
  }, [setSearchParams]);

  const handleSelectCourse = (slug) => {
    sound.click();
    setSelectedCourseId(slug);
    setSelectedLevel(null);
    setSelectedMode(null);
    setPoolInfo(null);
    setExamError('');
    updateUrlSelection(slug, null, null);
  };

  const handleSelectLevel = (lvl) => {
    sound.click();
    setSelectedLevel(lvl);
    setSelectedMode(null);
    setPoolInfo(null);
    setExamError('');
    updateUrlSelection(selectedCourseId, lvl, null);
  };

  const handleSelectMode = (md) => {
    sound.click();
    setSelectedMode(md);
    setExamError('');
    updateUrlSelection(selectedCourseId, selectedLevel, md);
  };

  const handleResetSelection = () => {
    sound.click();
    setSelectedCourseId(null);
    setSelectedLevel(null);
    setSelectedMode(null);
    setPoolInfo(null);
    setExamError('');
    updateUrlSelection(null, null, null);
  };

  const handleStartExam = async () => {
    if (!selectedCourseId || !selectedLevel || !selectedMode || !poolInfo?.sufficient) return;
    sound.click();
    setStartingExam(true);
    setExamError('');
    try {
      const res = await fetch('/api/detection-lab/start', {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          courseId: selectedCourseId,
          level: selectedLevel,
          mode: selectedMode,
          questionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setExamError(data.message || data.error || 'Unable to start Detection Lab exam.');
        return;
      }
      setActiveExam(data);
      setCurrentIdx(0);
      setSelectedOption('');
      setAnswers({});
      answersRef.current = {};
      submittedAttemptRef.current = null;
      setExamResult(null);
      setShowAllReview(false);
      setSecondsLeft(data.timeLimitSeconds || questionCount * 60);
      setExamFinished(false);
      examStartMsRef.current = Date.now();
    } catch {
      setExamError('Network error starting exam. Please retry.');
    } finally {
      setStartingExam(false);
    }
  };

  // Record initial exam start event when activeExam mounts
  useEffect(() => {
    if (activeExam?.attemptId && !examFinished) {
      recordDefenceEvent(
        'exam_started',
        [activeExam.courseId, activeExam.level, activeExam.mode],
        `pool_unseen=${activeExam.selectionAudit?.unseenSelectedCount ?? activeExam.questionCount}`,
        'session_open'
      );
    }
  }, [activeExam?.attemptId]);

  const handleAdvanceQuestion = () => {
    if (!activeExam || !selectedOption) return;
    sound.click();
    const currQ = activeExam.questions[currentIdx];
    const nextAnswers = { ...answers, [currQ.id]: selectedOption };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    recordDefenceEvent('answer_locked', [currQ.id], `idx=${currentIdx + 1}`, 'question_locked');
    setSelectedOption('');
    if (currentIdx + 1 >= activeExam.questions.length) {
      submitExamToServer(nextAnswers, false);
    } else {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleExitExam = () => {
    sound.click();
    setActiveExam(null);
    setCurrentIdx(0);
    setSelectedOption('');
    setAnswers({});
    answersRef.current = {};
    submittedAttemptRef.current = null;
    setExamResult(null);
    setExamFinished(false);
  };

  const filteredCourses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return courses.filter((c) => {
      const catOk = categoryFilter === 'ALL' || c.category === categoryFilter;
      const qOk = !q || `${c.title} ${c.description} ${c.category}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [courses, searchTerm, categoryFilter]);

  // =========================================================================
  // ACTIVE EXAM VIEW (Timed, 1 question at a time, no going back)
  // =========================================================================
  if (activeExam) {
    const totalQ = activeExam.questions?.length || 0;
    const currQ = activeExam.questions?.[currentIdx];
    const isLast = currentIdx + 1 >= totalQ;
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - examStartMsRef.current) / 1000));

    if (examFinished) {
      const att = examResult?.attempt;
      const reviewItems = examResult?.review || [];
      const wrongItems = reviewItems.filter((r) => !r.isCorrect);
      const displayedReview = showAllReview ? reviewItems : wrongItems;

      return (
        <div className="max-w-4xl mx-auto space-y-6 font-mono">
          {submittingExam ? (
            <div className="rounded-xl border border-[#00e5ff]/30 bg-[#0A121E]/90 p-10 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#00e5ff] animate-spin mx-auto" />
              <div className="text-sm font-orbitron font-bold text-white">SCORING EXAM SERVER-SIDE...</div>
              <p className="text-xs text-[#8899A6]">Verifying answers against authoritative Detection Lab bank.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className={`rounded-xl border p-6 space-y-5 bg-[#0A121E]/90 ${
                att?.passed ? 'border-[#00ff9c]/40' : 'border-amber-400/40'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl border ${
                      att?.passed
                        ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]'
                        : 'bg-amber-400/10 border-amber-400/40 text-amber-300'
                    }`}>
                      {att?.passed ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-orbitron font-bold text-white">
                          {att?.passed ? 'EXAM PASSED' : 'EXAM COMPLETED — REVIEW NEEDED'}
                        </h2>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase ${
                          att?.passed
                            ? 'bg-[#00ff9c]/15 border-[#00ff9c]/40 text-[#00ff9c]'
                            : 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                        }`}>
                          {att?.passed ? `PASS (≥${att?.passThreshold || 70}%)` : `BELOW ${att?.passThreshold || 70}%`}
                        </span>
                      </div>
                      <p className="text-xs text-[#8899A6] mt-0.5">
                        {activeExam.courseTitle} · {activeExam.level.toUpperCase()} · {activeExam.mode.toUpperCase()} MODE
                        {att?.timedOut ? ' · Auto-submitted on timer expiry' : ''}
                      </p>
                    </div>
                  </div>
                </div>

                {examError && (
                  <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-300">
                    {examError}
                  </div>
                )}

                {att && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3.5 rounded-lg bg-[#050810] border border-white/10">
                        <div className="text-[#8899A6] text-[10px] uppercase">Server Score</div>
                        <div className="text-xl font-orbitron font-bold text-[#00e5ff] mt-0.5">
                          {att.correctCount}/{att.totalCount}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#050810] border border-white/10">
                        <div className="text-[#8899A6] text-[10px] uppercase">Accuracy</div>
                        <div className={`text-xl font-orbitron font-bold mt-0.5 ${att.passed ? 'text-[#00ff9c]' : 'text-amber-300'}`}>
                          {att.score}%
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#050810] border border-white/10">
                        <div className="text-[#8899A6] text-[10px] uppercase">Time Taken</div>
                        <div className="text-xl font-orbitron font-bold text-white mt-0.5">
                          {formatTimer(att.timeSeconds)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#050810] border border-white/10">
                        <div className="text-[#8899A6] text-[10px] uppercase">Wrong Answers</div>
                        <div className="text-xl font-orbitron font-bold text-rose-400 mt-0.5">
                          {wrongItems.length}
                        </div>
                      </div>
                    </div>

                    {examResult?.standing?.rank && (
                      <div className="px-4 py-2.5 rounded-lg bg-[#050810] border border-[#00F0FF]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#CBD5E1]">
                          Course Standing ({activeExam.courseTitle} · {activeExam.level} · {activeExam.mode}):
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-orbitron font-bold text-white">
                            Rank #{examResult.standing.rank} of {examResult.standing.totalParticipants}
                          </span>
                          {examResult.standing.badgeLabel && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                examResult.standing.tier === 'top10'
                                  ? 'bg-[#00ff9c]/20 text-[#00ff9c]'
                                  : 'bg-purple-500/20 text-purple-300'
                              }`}
                            >
                              {examResult.standing.badgeLabel} Badge
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleStartExam}
                    className="px-4 py-2 rounded-lg bg-[#00ff9c] text-[#050810] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Retake Exam (Fresh Questions)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/leaderboard?tab=detection')}
                    className="px-4 py-2 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#00e5ff] hover:text-[#050810] transition"
                  >
                    <BarChart3 className="w-3.5 h-3.5" /> View in Reports
                  </button>
                  <button
                    type="button"
                    onClick={handleExitExam}
                    className="px-4 py-2 rounded-lg border border-white/15 bg-[#070C18] text-xs text-[#CBD5E1] hover:text-white transition"
                  >
                    Change Course / Level / Mode
                  </button>
                </div>
              </div>

              {/* Post-exam Explanations Review */}
              {reviewItems.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-[#0A121E]/85 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <h3 className="text-sm font-orbitron font-bold text-white uppercase">
                      {wrongItems.length === 0 && !showAllReview
                        ? 'Perfect Score — Zero Wrong Answers'
                        : showAllReview
                          ? `All Questions & Explanations (${reviewItems.length})`
                          : `Incorrect Answers & Explanations (${wrongItems.length})`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAllReview((v) => !v)}
                      className="px-3 py-1 rounded-lg border border-white/15 text-xs text-[#00e5ff] hover:bg-white/5"
                    >
                      {showAllReview ? `Show Wrong Only (${wrongItems.length})` : `Show All Questions (${reviewItems.length})`}
                    </button>
                  </div>

                  {displayedReview.length === 0 ? (
                    <div className="p-6 text-center rounded-lg bg-[#050810] border border-[#00ff9c]/25 text-xs text-[#00ff9c]">
                      100% accuracy! Click "Show All Questions" above if you want to review explanations.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {displayedReview.map((item, idx) => (
                        <div
                          key={item.id}
                          className={`p-4 rounded-xl border text-xs space-y-2 ${
                            item.isCorrect
                              ? 'bg-emerald-950/15 border-emerald-500/30'
                              : 'bg-rose-950/15 border-rose-500/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-semibold text-white leading-relaxed">
                              {idx + 1}. {item.prompt}
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 inline-flex items-center gap-1 ${
                              item.isCorrect ? 'bg-[#00ff9c]/15 text-[#00ff9c]' : 'bg-rose-500/20 text-rose-300'
                            }`}>
                              {item.isCorrect ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                              {item.isCorrect ? 'CORRECT' : 'WRONG'}
                            </span>
                          </div>
                          <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                            <div className="p-2 rounded bg-[#050810] border border-white/5">
                              <span className="text-[#8899A6]">Your Answer: </span>
                              <span className={item.isCorrect ? 'text-[#00ff9c] font-bold' : 'text-rose-300 font-bold'}>
                                {item.userAnswer || '(Timed out / unanswered)'}
                              </span>
                            </div>
                            <div className="p-2 rounded bg-[#050810] border border-white/5">
                              <span className="text-[#8899A6]">Correct Answer: </span>
                              <span className="text-[#00ff9c] font-bold">{item.correctAnswer}</span>
                            </div>
                          </div>
                          <div className="p-2.5 rounded bg-[#050810]/80 border-l-2 border-[#00e5ff] text-[11px] text-[#CBD5E1] leading-relaxed">
                            <strong className="text-[#00e5ff]">Explanation: </strong>
                            {item.explanation}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <CourseLeaderboardPanel
                courseId={activeExam.courseId}
                level={activeExam.level}
                mode={activeExam.mode}
                refreshKey={lbRefreshKey}
              />
            </div>
          )}
        </div>
      );
    }

    const typeBadge =
      currQ?.type === 'safe_or_malicious'
        ? 'SAFE / MALICIOUS TRIAGE'
        : currQ?.type === 'identify_indicator'
          ? 'INDICATOR IDENTIFICATION'
          : 'INCIDENT SCENARIO';

    return (
      <div className="max-w-4xl mx-auto space-y-5 font-mono">
        <div className="rounded-xl border border-[#00e5ff]/30 bg-[#0A121E]/90 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-orbitron font-bold text-white">{activeExam.courseTitle}</span>
              <span className="px-2 py-0.5 rounded bg-[#00e5ff]/15 text-[#00e5ff] uppercase font-bold">
                {activeExam.level}
              </span>
              <span className={`px-2 py-0.5 rounded uppercase font-bold ${
                activeExam.mode === 'attack' ? 'bg-red-500/15 text-red-400' : 'bg-[#00ff9c]/15 text-[#00ff9c]'
              }`}>
                {activeExam.mode} mode
              </span>
            </div>
            <div className="text-[11px] text-[#8899A6]">
              Timed exam mode — answers lock on advance (no going back)
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div
              data-testid="exam-countdown"
              className={`px-3.5 py-1.5 rounded-lg border text-sm font-orbitron font-bold inline-flex items-center gap-2 tabular-nums ${
                secondsLeft <= 60
                  ? 'bg-red-950/50 border-red-500/60 text-red-400 animate-pulse'
                  : 'bg-[#050810] border-[#00e5ff]/35 text-[#00e5ff]'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={handleExitExam}
              className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#8899A6] hover:text-white"
            >
              Quit
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#00F0FF]/25 bg-[#0A121E]/85 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-white font-bold">
                Question {currentIdx + 1} of {totalQ}
              </span>
              <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/30 text-purple-300 text-[10px]">
                {typeBadge}
              </span>
            </div>
            {currQ?.topic && <span className="text-[11px] text-[#8899A6]">Topic: {currQ.topic}</span>}
          </div>

          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9c] transition-all duration-300"
              style={{ width: `${Math.round(((currentIdx + 1) / Math.max(1, totalQ)) * 100)}%` }}
            />
          </div>

          <p className="text-sm text-white font-semibold leading-relaxed whitespace-pre-line">
            {currQ?.prompt}
          </p>

          <div className={`grid gap-3 text-xs ${currQ?.options?.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            {(currQ?.options || []).map((opt, idx) => {
              const chosen = selectedOption === opt;
              return (
                <button
                  key={`${currQ.id}-${idx}`}
                  type="button"
                  onClick={() => { sound.click(); setSelectedOption(opt); }}
                  className={`p-3.5 rounded-lg border text-left transition-all flex items-start gap-3 ${
                    chosen
                      ? 'bg-[#00e5ff]/15 border-[#00e5ff] text-white font-semibold shadow-[0_0_12px_rgba(0,229,255,0.2)]'
                      : 'bg-[#070C18] border-white/10 text-[#CBD5E1] hover:border-[#00e5ff]/45 hover:text-white'
                  }`}
                >
                  <span className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 text-[10px] font-bold ${
                    chosen ? 'bg-[#00e5ff] border-[#00e5ff] text-[#050810]' : 'border-white/20 text-[#8899A6]'
                  }`}>
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
            <span className="text-[11px] text-[#8899A6]">
              Locked progression · explanations unlock after submission
            </span>
            <button
              type="button"
              disabled={!selectedOption}
              onClick={handleAdvanceQuestion}
              className="px-5 py-2.5 rounded-lg bg-[#00e5ff] text-[#050810] font-bold inline-flex items-center gap-2 hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none transition"
            >
              <span>{isLast ? 'Submit Exam' : 'Lock Answer & Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ENTRY FLOW VIEW (Course -> Level -> Mode -> Pool Check -> Start Exam)
  // =========================================================================
  return (
    <div className="space-y-6 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white tracking-wide">
            DETECTION &amp; TRIAGE LAB
          </h2>
          <p className="text-xs text-[#8899A6] mt-1">
            Course-scoped timed pattern-recognition exams. Pick a course, skill level, and mode to enter.
          </p>
        </div>
        <SafetyBadge />
      </div>

      {/* Selected breadcrumb / quick change bar */}
      {selectedCourse && (
        <div className="rounded-xl border border-[#00e5ff]/30 bg-[#0B1221] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-orbitron font-bold text-white text-sm">{selectedCourse.title}</span>
            {selectedCourse.category && (
              <span className="px-2 py-0.5 rounded bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] text-[10px] uppercase font-bold">
                {selectedCourse.category}
              </span>
            )}
            {selectedLevel && (
              <span className="px-2 py-0.5 rounded bg-white/10 text-white uppercase font-bold text-[10px]">
                Level: {selectedLevel}
              </span>
            )}
            {selectedMode && (
              <span className={`px-2 py-0.5 rounded uppercase font-bold text-[10px] ${
                selectedMode === 'attack' ? 'bg-red-500/15 text-red-400' : 'bg-[#00ff9c]/15 text-[#00ff9c]'
              }`}>
                Mode: {selectedMode}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleResetSelection}
            className="px-3 py-1.5 rounded-lg border border-white/15 text-[#8899A6] hover:text-white inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Change course
          </button>
        </div>
      )}

      {/* STEP 1: COURSE SELECTOR GRID (when no course picked yet) */}
      {!selectedCourse && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#00F0FF]/20 bg-[#0A121E]/80 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search 40 courses for Detection Lab..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'Malware', 'Network', 'Web App', 'Identity & Social', 'Enterprise'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => { sound.click(); setCategoryFilter(cat); }}
                  className={`px-3 py-1.5 rounded-lg border transition ${
                    categoryFilter === cat
                      ? 'bg-[#00FFA3]/15 border-[#00FFA3]/50 text-[#00FFA3] font-bold'
                      : 'bg-[#070C18] border-white/10 text-[#8899A6] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {coursesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-52 rounded-xl bg-[#0A121E]/60 border border-white/10" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCourses.map((c) => {
                const hasQuestions = (c.totalQuestions || 0) > 0;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => handleSelectCourse(c.slug)}
                    className="text-left p-5 rounded-xl bg-[#0A121E]/85 border border-[#00F0FF]/20 hover:border-[#00F0FF]/60 hover:shadow-[0_4px_25px_rgba(0,240,255,0.12)] transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <CourseThumbnail category={c.category} title={c.title} />
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#00e5ff] uppercase font-bold">
                          {c.level}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                          hasQuestions
                            ? 'bg-[#00ff9c]/10 border-[#00ff9c]/35 text-[#00ff9c]'
                            : 'bg-white/5 border-white/10 text-[#8899A6]'
                        }`}>
                          {c.totalQuestions || 0} Exam Qs
                        </span>
                      </div>
                      <h3 className="text-base font-orbitron font-bold text-white group-hover:text-[#00F0FF] transition-colors">
                        {c.title}
                      </h3>
                      <p className="text-xs text-[#8899A6] mt-1.5 line-clamp-2 leading-relaxed">
                        {c.description}
                      </p>
                    </div>
                    <div className="pt-3 mt-4 border-t border-white/10 flex items-center justify-between text-xs text-[#00e5ff] font-bold">
                      <span>Select Course</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: SKILL LEVEL SELECTOR */}
      {selectedCourse && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#00e5ff] uppercase tracking-wider">
              Step 2 — Select Skill Level
            </h3>
            <button
              type="button"
              onClick={handleResetSelection}
              className="text-xs text-[#8899A6] hover:text-white inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> All Courses
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {LEVELS.map((lvl) => {
              const atkCount = selectedCourse.comboCounts?.[`${lvl.id}:attack`] || 0;
              const defCount = selectedCourse.comboCounts?.[`${lvl.id}:defense`] || 0;
              const isSelected = selectedLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => handleSelectLevel(lvl.id)}
                  className={`text-left rounded-xl border p-5 transition space-y-2.5 bg-[#0B1221] ${
                    isSelected
                      ? 'border-[#00e5ff] bg-[#00e5ff]/10 shadow-[0_0_18px_rgba(0,229,255,0.15)]'
                      : 'border-white/10 hover:border-[#00e5ff]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-white">{lvl.title}</span>
                    <span className="text-[11px] text-[#00ff9c] font-semibold">
                      {atkCount + defCount} Qs
                    </span>
                  </div>
                  <p className="text-xs text-[#8899A6] leading-relaxed">{lvl.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: ATTACK / DEFENSE MODE SELECTOR */}
      {selectedCourse && selectedLevel && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-[#00e5ff] uppercase tracking-wider">
            Step 3 — Select Exam Mode ({selectedLevel})
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {MODES.map((md) => {
              const count = selectedCourse.comboCounts?.[`${selectedLevel}:${md.id}`] || 0;
              const isSelected = selectedMode === md.id;
              const Icon = md.id === 'attack' ? Crosshair : ShieldCheck;
              return (
                <button
                  key={md.id}
                  type="button"
                  onClick={() => handleSelectMode(md.id)}
                  className={`text-left rounded-xl border p-5 transition space-y-2.5 bg-[#0B1221] ${
                    isSelected
                      ? (md.id === 'attack' ? 'border-red-400 bg-red-500/10' : 'border-[#00ff9c] bg-[#00ff9c]/10')
                      : (md.id === 'attack' ? 'border-red-500/30 hover:border-red-400' : 'border-[#00ff9c]/30 hover:border-[#00ff9c]')
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-5 h-5 ${md.id === 'attack' ? 'text-red-400' : 'text-[#00ff9c]'}`} />
                      <span className="text-base font-bold text-white">{md.title}</span>
                    </div>
                    <span className="text-xs font-bold text-[#00e5ff]">{count} Qs in pool</span>
                  </div>
                  <p className="text-xs text-[#8899A6] leading-relaxed">{md.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 4: POOL CHECK & START EXAM PANEL */}
      {selectedCourse && selectedLevel && selectedMode && (
        <div className="rounded-xl border border-[#00e5ff]/30 bg-[#0A121E]/90 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-orbitron font-bold text-white uppercase">
                Exam Briefing &amp; Readiness Check
              </h3>
              <p className="text-xs text-[#8899A6] mt-1">
                Timed one-question-at-a-time assessment · No backtracking · Explanations shown after submission.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#8899A6]">Questions:</span>
              {[5, 10, 15, 20, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => { sound.click(); setQuestionCount(n); }}
                  className={`px-2.5 py-1 rounded border transition ${
                    questionCount === n
                      ? 'bg-[#00e5ff] border-[#00e5ff] text-[#050810] font-bold'
                      : 'bg-[#050810] border-white/15 text-[#8899A6] hover:text-white'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {poolChecking ? (
            <div className="p-4 rounded-lg bg-[#050810] border border-white/10 text-xs text-[#00e5ff]">
              Checking question pool for {selectedCourse.title} ({selectedLevel} · {selectedMode})...
            </div>
          ) : poolInfo && !poolInfo.sufficient ? (
            <div className="p-4 rounded-lg bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-3">
              <Lock className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="font-bold">Not enough questions available yet for this combination.</div>
                <div className="text-amber-300/80 mt-0.5">
                  Pool size: {poolInfo.availableCount} available / {poolInfo.requiredCount} required for this exam configuration.
                </div>
              </div>
            </div>
          ) : poolInfo?.sufficient ? (
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="text-[#8899A6] text-[10px] uppercase">Question Pool</div>
                <div className="text-sm font-bold text-[#00ff9c] mt-0.5">{poolInfo.availableCount} verified items</div>
              </div>
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="text-[#8899A6] text-[10px] uppercase">Exam Length &amp; Timer</div>
                <div className="text-sm font-bold text-white mt-0.5">{questionCount} Qs · {formatTimer(questionCount * 60)}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#050810] border border-white/10">
                <div className="text-[#8899A6] text-[10px] uppercase">Exam Mode</div>
                <div className="text-sm font-bold text-[#00e5ff] mt-0.5">No Going Back</div>
              </div>
            </div>
          ) : null}

          {examError && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{examError}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!poolInfo?.sufficient || poolChecking || startingExam}
              onClick={handleStartExam}
              className="px-6 py-2.5 rounded-lg bg-[#00ff9c] text-[#050810] font-bold text-xs inline-flex items-center gap-2 hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none transition shadow-[0_0_18px_rgba(0,255,156,0.25)]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{startingExam ? 'Preparing Exam...' : 'Start Exam'}</span>
            </button>
          </div>
        </div>
      )}

      {selectedCourse && selectedLevel && selectedMode && (
        <CourseLeaderboardPanel
          courseId={selectedCourseId}
          level={selectedLevel}
          mode={selectedMode}
          refreshKey={lbRefreshKey}
        />
      )}
    </div>
  );
}
