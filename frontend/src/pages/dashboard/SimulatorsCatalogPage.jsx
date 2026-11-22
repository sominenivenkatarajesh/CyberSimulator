import React from 'react';
import { useNavigate } from 'react-router-dom';
import SimulationsView from '../../components/views/SimulationsView';

export default function SimulatorsCatalogPage() {
  const navigate = useNavigate();

  return (
    <SimulationsView
      onLaunchScenario={(scenarioKey) => {
        navigate(`/simulators/${scenarioKey}`);
      }}
    />
  );
}
