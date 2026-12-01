import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { sound } from '../../utils/sound';
import { useTheme, THEME_ACCENTS } from '../../context/ThemeContext';

export default function SettingsView() {
  const { accent, setAccent } = useTheme();
  const [soundOn, setSoundOn] = useState(sound.isEnabled());
  const [notice, setNotice] = useState('');

  const accents = Object.values(THEME_ACCENTS);

  const handleAccentChange = (id) => {
    sound.click();
    setAccent(id);
    setNotice(`Interface accent switched to ${THEME_ACCENTS[id]?.name || id}.`);
  };

  const handleSoundToggle = (val) => {
    sound.setEnabled(val);
    setSoundOn(val);
    if (val) sound.click();
  };

  const handleResetCache = () => {
    sound.alert();
    setAccent('cyan');
    setNotice('Theme accent reset to Cyber Cyan.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-orbitron font-extrabold text-white">
          SYSTEM PREFERENCES
        </h2>
        <p className="text-xs font-mono text-[#8899A6] mt-1">
          Customize UI accent telemetry, audio feedback, and HUD rendering parameters.
        </p>
      </div>

      {notice && (
        <div role="status" className="p-3 rounded-lg bg-[#0A121E] border border-[#00F0FF]/40 text-[#00F0FF] text-xs font-mono flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/25 space-y-6 font-mono text-xs">
        {/* Accent Color Picker */}
        <div className="space-y-3">
          <label className="text-white font-bold font-orbitron uppercase tracking-wider block">
            Interface Theme Accent
          </label>
          <div className="flex flex-wrap gap-4">
            {accents.map((acc) => {
              const isSelected = accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleAccentChange(acc.id)}
                  style={
                    isSelected
                      ? { borderColor: acc.hex, backgroundColor: `rgba(${acc.rgb}, 0.16)` }
                      : undefined
                  }
                  className={`p-3 rounded-lg border flex items-center gap-3 transition-all ${
                    isSelected
                      ? 'text-white font-bold'
                      : 'border-white/10 bg-[#070C18] text-[#8899A6] hover:text-white'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full" style={{ backgroundColor: acc.hex }}></span>
                  <span>{acc.name}</span>
                  {isSelected && <Check className="w-4 h-4" style={{ color: acc.hex }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio Engine Setting */}
        <div className="pt-4 border-t border-[#00F0FF]/15 flex items-center justify-between">
          <div>
            <span className="text-white block font-semibold">Web Audio Synthetic Effects</span>
            <span className="text-[11px] text-[#8899A6]">Auditory cues for commands, alerts, and completions</span>
          </div>
          <button
            type="button"
            onClick={() => handleSoundToggle(!soundOn)}
            className={`px-3 py-1.5 rounded font-bold transition-all ${
              soundOn
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-white/5 text-[#8899A6] border border-white/10'
            }`}
          >
            {soundOn ? 'ENABLED' : 'MUTED'}
          </button>
        </div>

        {/* Reset Settings */}
        <div className="pt-4 border-t border-[#00F0FF]/15 flex justify-end">
          <button
            type="button"
            onClick={handleResetCache}
            className="px-4 py-2 rounded bg-red-950/40 border border-red-500/40 text-red-400 hover:bg-red-900/50 transition-colors font-bold"
          >
            Reset Simulator Local Cache
          </button>
        </div>
      </div>
    </div>
  );
}
