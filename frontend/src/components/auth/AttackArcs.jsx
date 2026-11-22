import React, { useRef, useMemo, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

// Convert lat/long to 3D sphere coordinate
function latLongToVector3(lat, lon, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Arc curve travelling toward the central shield area
function createArcCurve(p1, target, altitude) {
  const mid = new THREE.Vector3().addVectors(p1, target).multiplyScalar(0.5);
  const midLen = mid.length();
  mid.normalize().multiplyScalar(midLen + altitude);
  return new THREE.QuadraticBezierCurve3(p1, mid, target);
}

const ATTACK_SEEDS = [
  { lat: 55.75, lon: 37.61, alt: 0.55, type: 'RANSOMWARE' },
  { lat: 39.90, lon: 116.40, alt: 0.65, type: 'DDOS' },
  { lat: -23.55, lon: -46.63, alt: 0.50, type: 'WORM' },
  { lat: 35.68, lon: 139.76, alt: 0.70, type: 'BOTNET' },
  { lat: 28.61, lon: 77.20, alt: 0.45, type: 'SQL INJECTION' }
];

function SingleArc({ seed, globeRadius, isTyping, authStatus }) {
  // Destination is near the front center shield (z > 0, x and y near 0)
  const curve = useMemo(() => {
    const start = latLongToVector3(seed.lat, seed.lon, globeRadius);
    const target = new THREE.Vector3(
      (Math.random() - 0.5) * 0.3,
      (Math.random() - 0.5) * 0.3,
      globeRadius * 0.95
    );
    return createArcCurve(start, target, seed.alt);
  }, [seed, globeRadius]);

  const points = useMemo(() => curve.getPoints(40), [curve]);
  const lineGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints(points), [points]);

  const headRef = useRef();
  const progressRef = useRef(Math.random());
  const [blocked, setBlocked] = useState(false);
  const [flash, setFlash] = useState(false);
  const blockedPosRef = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    const speed = (isTyping ? 0.38 : 0.22) * delta;
    progressRef.current += speed;

    if (progressRef.current >= 0.75 && !blocked) {
      setBlocked(true);
      setFlash(true);
      setTimeout(() => setFlash(false), 250);
      if (headRef.current) {
        blockedPosRef.current.copy(headRef.current.position);
      }
    }

    if (progressRef.current >= 1.0) {
      progressRef.current = 0;
      setBlocked(false);
    }

    if (headRef.current) {
      const pos = curve.getPoint(Math.min(progressRef.current, 1.0));
      headRef.current.position.copy(pos);
    }
  });

  const isGreen = authStatus === 'success' || blocked;
  const color = flash ? '#ffffff' : (isGreen ? '#00ff41' : '#ff2e63');

  return (
    <group>
      {/* Arc Line */}
      <line geometry={lineGeo}>
        <lineBasicMaterial
          color={color}
          transparent
          opacity={blocked ? 0.4 : 0.75}
          blending={THREE.AdditiveBlending}
        />
      </line>

      {/* Travelling Head Node */}
      <mesh ref={headRef}>
        <sphereGeometry args={[flash ? 0.08 : 0.045, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>

      {/* "BLOCKED" micro-label when hitting shield area */}
      {blocked && (
        <Html
          position={[blockedPosRef.current.x, blockedPosRef.current.y + 0.15, blockedPosRef.current.z]}
          center
          distanceFactor={5.5}
          pointerEvents="none"
        >
          <div className="px-1.5 py-0.5 rounded bg-[#030806]/90 border border-[#00ff41] text-[#00ff41] font-mono text-[8px] font-bold tracking-wider shadow-[0_0_10px_#00ff41] animate-pulse">
            BLOCKED
          </div>
        </Html>
      )}
    </group>
  );
}

export default function AttackArcs({ globeRadius = 1.7, isTyping = false, authStatus = 'idle' }) {
  return (
    <group>
      {ATTACK_SEEDS.map((seed, idx) => (
        <SingleArc
          key={idx}
          seed={seed}
          globeRadius={globeRadius}
          isTyping={isTyping}
          authStatus={authStatus}
        />
      ))}
    </group>
  );
}
