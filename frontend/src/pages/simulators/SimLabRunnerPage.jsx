import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LAB_REGISTRY } from '../../simulators/labRegistry';
import LabBriefing from '../../simulators/shared/LabBriefing';
import LabProvisioning from '../../simulators/shared/LabProvisioning';
import PlaceholderLab from '../../simulators/placeholder/PlaceholderLab';
import TrojanLab from '../../simulators/trojan/TrojanLab';
import LabDebrief from '../../simulators/shared/LabDebrief';
import RatingSection from '../../components/shared/RatingSection';

export default function SimLabRunnerPage({ initialStage = 'briefing' }) {
  const { id } = useParams();
  const navigate = useNavigate();

  // Normalize lab key
  const labId = id ? id.toLowerCase() : 'trojan';
  const lab = LAB_REGISTRY[labId] || LAB_REGISTRY['trojan'];

  const [stage, setStage] = useState(initialStage); // 'briefing' | 'provisioning' | 'lab' | 'debrief'
  const [difficulty, setDifficulty] = useState('medium');
  const [sessionInfo, setSessionInfo] = useState({
    sessionId: null,
    seed: null,
    difficulty: 'medium'
  });
  const [debriefData, setDebriefData] = useState({
    result: 'won',
    score: 1500,
    timeTaken: 120,
    accuracy: 95,
    events: []
  });

  // Reset stage when lab ID changes
  useEffect(() => {
    setStage(initialStage);
  }, [id, initialStage]);

  // Handler: Start Lab from Briefing
  const handleStartLab = (selectedDifficulty) => {
    setDifficulty(selectedDifficulty);
    setStage('provisioning');
  };

  // Handler: Provisioning completed
  const handleProvisioned = (info) => {
    setSessionInfo(info);
    setStage('lab');
  };

  // Handler: Lab Finished (Win / Loss)
  const handleLabFinish = async (resultSummary) => {
    let finalEvents = [];
    if (resultSummary.sessionId || sessionInfo.sessionId) {
      const activeSessionId = resultSummary.sessionId || sessionInfo.sessionId;
      try {
        const res = await fetch(`/api/sessions/${activeSessionId}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.events)) {
          finalEvents = data.events;
        }
      } catch (err) {
        console.warn('Failed to retrieve full event stream:', err);
      }
    }

    setDebriefData({
      result: resultSummary.result || 'won',
      score: resultSummary.score ?? 1500,
      timeTaken: resultSummary.timeTaken ?? 120,
      accuracy: resultSummary.accuracy ?? 90,
      events: finalEvents
    });
    setStage('debrief');
  };

  // Next lab progression helper
  const handleNextLab = () => {
    const labKeys = Object.keys(LAB_REGISTRY);
    const currentIndex = labKeys.indexOf(lab.id);
    const nextLabId = labKeys[(currentIndex + 1) % labKeys.length];
    navigate(`/simulators/${nextLabId}`);
  };

  // Render current stage
  if (stage === 'provisioning') {
    return (
      <LabProvisioning
        lab={lab}
        difficulty={difficulty}
        onProvisioned={handleProvisioned}
      />
    );
  }

  if (stage === 'lab') {
    if (lab.id === 'trojan') {
      return (
        <TrojanLab
          lab={lab}
          sessionInfo={sessionInfo}
          onFinish={handleLabFinish}
        />
      );
    }
    return (
      <PlaceholderLab
        lab={lab}
        sessionInfo={sessionInfo}
        onFinish={handleLabFinish}
      />
    );
  }

  if (stage === 'debrief') {
    return (
      <div className="min-h-screen bg-[#050810] space-y-6 pb-10">
        <LabDebrief
          lab={lab}
          result={debriefData.result}
          score={debriefData.score}
          timeTaken={debriefData.timeTaken}
          accuracy={debriefData.accuracy}
          events={debriefData.events}
          onPlayAgain={() => setStage('briefing')}
          onNextLab={handleNextLab}
          onBackToCatalog={() => navigate('/simulators')}
        />
        <div className="max-w-4xl mx-auto px-6">
          <RatingSection targetType="simulator" targetId={lab.id} title="Simulator Ratings & Reviews" />
        </div>
      </div>
    );
  }

  // Default: Briefing
  return (
    <div className="min-h-screen bg-[#050810] space-y-6 pb-10">
      <LabBriefing
        lab={lab}
        onStartLab={handleStartLab}
        onBack={() => navigate('/simulators')}
      />
      <div className="max-w-4xl mx-auto px-6">
        <RatingSection targetType="simulator" targetId={lab.id} title="Simulator Ratings & Reviews" />
      </div>
    </div>
  );
}
