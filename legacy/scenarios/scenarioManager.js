/**
 * ==============================================================================
 * SCENARIO MANAGER (scenarios/scenarioManager.js)
 * Factory loader unifying all browser sandbox scenarios.
 * ==============================================================================
 */

import { createTrojan } from './trojan.js';
import { createPhishing } from './phishing.js';
import { createRansomware } from './ransomware.js';
import { createWorm } from './worm.js';
import { createBotnet } from './botnet.js';
import { createIncidentResponse } from './incidentResponse.js';

const SCENARIOS = {
  'trojan-download': createTrojan,
  'phishing-attack': createPhishing,
  'ransomware-outbreak': createRansomware,
  'worm-spread': createWorm,
  'botnet-c2': createBotnet,
  'incident-response': createIncidentResponse,
  'trojan': createTrojan,
  'phishing': createPhishing,
  'ransomware': createRansomware,
  'worm': createWorm,
  'botnet': createBotnet
};

export function getScenario(scenarioId) {
  const factory = SCENARIOS[scenarioId] || SCENARIOS['trojan-download'];
  return factory();
}

export function listAvailableScenarios() {
  return [
    { id: 'trojan-download', name: 'Trojan Dropper Investigation', chapter: 'Chapter 1: What is malware?' },
    { id: 'phishing-attack', name: 'Phishing & Credential Theft Response', chapter: 'Chapter 2: How malware spreads' },
    { id: 'ransomware-outbreak', name: 'Ransomware Outbreak & Recovery', chapter: 'Chapter 3: Ransomware response' },
    { id: 'worm-spread', name: 'Worm Lateral Spread Containment', chapter: 'Trojans, Worms and Botnets' },
    { id: 'botnet-c2', name: 'Botnet C2 Takedown & Sinkholing', chapter: 'Trojans, Worms and Botnets' },
    { id: 'incident-response', name: 'Enterprise Incident Response Operations', chapter: 'Incident Response Basics' }
  ];
}
