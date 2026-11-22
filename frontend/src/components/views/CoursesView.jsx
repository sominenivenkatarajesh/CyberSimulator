import React, { useState, useEffect } from 'react';
import { GraduationCap, Clock, Award, ChevronRight, Filter } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function CoursesView({ onSelectCourse }) {
  const [courses, setCourses] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/courses')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.courses) {
          setCourses(data.courses);
        }
      })
      .catch((err) => console.warn('Courses fetch error, using local data:', err))
      .finally(() => setLoading(false));
  }, []);

  const filteredCourses = courses.filter((c) => {
    if (filter === 'ALL') return true;
    return c.level?.toUpperCase() === filter;
  });

  const getLevelBadgeClass = (lvl) => {
    switch (lvl?.toLowerCase()) {
      case 'beginner': return 'text-emerald-400 bg-emerald-950/50 border-emerald-500/30';
      case 'intermediate': return 'text-[#00F0FF] bg-[#00F0FF]/10 border-[#00F0FF]/30';
      case 'advanced': return 'text-red-400 bg-red-950/50 border-red-500/30';
      default: return 'text-amber-400 bg-amber-950/50 border-amber-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Catalog Header & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white tracking-wide">
            CYBER DEFENSE CURRICULUM
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Master tactical malware defense through progressive lessons and live sandbox containment.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0A121E] border border-[#00F0FF]/20 font-mono text-xs">
          {['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((lvl) => (
            <button
              key={lvl}
              onClick={() => { sound.click(); setFilter(lvl); }}
              className={`px-3 py-1.5 rounded-md transition-all ${
                filter === lvl
                  ? 'bg-[#00F0FF] text-[#050810] font-bold shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                  : 'text-[#8899A6] hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((c) => (
          <div
            key={c.slug}
            onClick={() => { sound.click(); onSelectCourse(c.slug); }}
            className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 hover:border-[#00F0FF]/60 hover:shadow-[0_4px_25px_rgba(0,240,255,0.15)] transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              {/* Level Badge & Rank */}
              <div className="flex items-center justify-between mb-3">
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-bold uppercase ${getLevelBadgeClass(c.level)}`}>
                  {c.level}
                </span>
                <span className="text-[11px] font-mono text-[#00FFA3] font-semibold">
                  Course Rank: {c.userRank || '#1'}
                </span>
              </div>

              {/* Title & Description */}
              <h3 className="text-base font-orbitron font-bold text-white group-hover:text-[#00F0FF] transition-colors leading-snug">
                {c.title}
              </h3>
              <p className="text-xs font-mono text-[#8899A6] mt-2 line-clamp-3 leading-relaxed">
                {c.description}
              </p>
            </div>

            {/* Bottom Meta & Progress Ring */}
            <div className="pt-4 mt-4 border-t border-[#00F0FF]/15 flex items-center justify-between font-mono text-xs">
              <div className="space-y-1 text-[#8899A6] text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#00F0FF]" />
                  <span>{c.estimatedMinutes} mins est.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{c.chapterCount} Chapters</span>
                </div>
              </div>

              {/* Progress Ring / Percentage */}
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <span className="text-xs font-bold text-white block">{c.userProgress || 0}%</span>
                  <span className="text-[10px] text-[#8899A6]">Complete</span>
                </div>
                <div className="w-8 h-8 rounded-full bg-[#070C18] border border-[#00F0FF]/40 flex items-center justify-center text-[#00F0FF] group-hover:translate-x-1 transition-transform">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
