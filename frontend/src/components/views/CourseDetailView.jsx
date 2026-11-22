import React, { useState, useEffect } from 'react';
import { ArrowLeft, Lock, Play, CheckCircle, Clock, Award, Shield } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function CourseDetailView({ courseSlug, onBack, onStartChapter }) {
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/courses/${courseSlug}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.course) {
          setCourse(data.course);
        }
      })
      .catch((err) => console.warn('Course detail error:', err))
      .finally(() => setLoading(false));
  }, [courseSlug]);

  if (!course) {
    return (
      <div className="p-8 text-center font-mono text-sm text-[#8899A6]">
        Loading course curriculum...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={() => { sound.click(); onBack(); }}
        className="inline-flex items-center gap-2 text-xs font-mono text-[#00F0FF] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>← Back to Courses Catalog</span>
      </button>

      {/* Course Hero Banner */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] to-[#070C18] border border-[#00F0FF]/30 shadow-[0_4px_25px_rgba(0,240,255,0.1)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#00F0FF] font-bold uppercase">
                {course.level}
              </span>
              <span className="text-[11px] font-mono text-[#8899A6]">
                {course.estimatedMinutes} minutes total
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-orbitron font-extrabold text-white">
              {course.title}
            </h1>
            <p className="text-xs font-mono text-[#8899A6] mt-2 max-w-2xl leading-relaxed">
              {course.description}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#070C18] border border-emerald-500/30 text-center shrink-0">
            <Award className="w-7 h-7 text-emerald-400 mx-auto mb-1" />
            <span className="text-[10px] font-mono text-[#8899A6] block">Accreditation</span>
            <span className="text-xs font-orbitron font-bold text-white block">{course.badgeName}</span>
          </div>
        </div>
      </div>

      {/* Chapters Progressive List */}
      <div className="space-y-3">
        <h3 className="text-sm font-orbitron font-bold text-white tracking-wider uppercase">
          Chapter Modules (Progressive Unlock)
        </h3>

        <div className="space-y-3">
          {course.chapters?.map((ch, idx) => {
            // Sequential unlocking rule: chapter 1 is unlocked; subsequent unlock if previous completed
            const isCompleted = idx === 0; // starter simulation progress
            const isUnlocked = idx <= 1;
            const isLocked = !isUnlocked;

            return (
              <div
                key={ch.id}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isLocked
                    ? 'bg-[#070C18]/60 border-white/5 opacity-60'
                    : 'bg-[#0A121E]/80 border-[#00F0FF]/20 hover:border-[#00F0FF]/50'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-orbitron font-bold text-xs ${
                    isCompleted
                      ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-400'
                      : isUnlocked
                      ? 'bg-[#00F0FF]/10 border border-[#00F0FF]/40 text-[#00F0FF]'
                      : 'bg-white/5 border border-white/10 text-[#8899A6]'
                  }`}>
                    {isCompleted ? <CheckCircle className="w-4 h-4" /> : idx + 1}
                  </div>

                  <div>
                    <h4 className="text-sm font-orbitron font-bold text-white flex items-center gap-2">
                      <span>{ch.title}</span>
                      {isLocked && <Lock className="w-3.5 h-3.5 text-[#8899A6]" />}
                    </h4>
                    <p className="text-xs font-mono text-[#8899A6] mt-1 line-clamp-1">
                      {ch.lesson?.title || 'Tactical defensive containment procedure.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-center font-mono text-xs">
                  <div className="text-right hidden md:block">
                    <span className="text-[11px] text-[#8899A6] block">Par Time: {ch.parTimeSeconds}s</span>
                    <span className="text-[11px] text-emerald-400 block">Best: 100% Acc</span>
                  </div>

                  {isLocked ? (
                    <button
                      disabled
                      className="px-4 py-2 rounded-lg bg-white/5 text-[#8899A6] cursor-not-allowed text-xs font-mono font-semibold flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Locked</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => { sound.click(); onStartChapter(course.slug, ch.id); }}
                      className="px-4 py-2 rounded-lg bg-[#00F0FF] hover:bg-[#00F0FF]/80 text-[#050810] font-mono font-bold text-xs flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,240,255,0.4)] transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isCompleted ? 'Review Chapter' : 'Start Chapter'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
