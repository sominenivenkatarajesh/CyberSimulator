import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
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

// Generate quadratic/cubic arc curve points above sphere
function createArcCurve(p1, p2, altitude) {
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const midLen = mid.length();
  mid.normalize().multiplyScalar(midLen + altitude);
  return new THREE.QuadraticBezierCurve3(p1, mid, p2);
}

const ATTACK_ROUTES = [
  { from: [55.75, 37.61], to: [40.71, -74.00], alt: 0.7, type: 'RANSOMWARE' },
  { from: [39.90, 116.40], to: [51.50, -0.12], alt: 0.9, type: 'DDOS' },
  { from: [-23.55, -46.63], to: [52.52, 13.40], alt: 0.8, type: 'WORM' },
  { from: [35.68, 139.76], to: [37.77, -122.41], alt: 1.0, type: 'TROJAN' },
  { from: [28.61, 77.20], to: [48.85, 2.35], alt: 0.75, type: 'BOTNET' }
];

function SingleArc({ route, globeRadius, isTyping, authStatus, onBlocked }) {
  const curve = useMemo(() => {
    const start = latLongToVector3(route.from[0], route.from[1], globeRadius);
    const end = latLongToVector3(route.to[0], route.to[1], globeRadius);
    return createArcCurve(start, end, route.alt);
  }, [route, globeRadius]);

  const points = useMemo(() => curve.getPoints(50), [curve]);
  const lineGeo = useMemo(() => new THREE.BufferGeometry().setFromPoints(points), [points]);

  const headRef = useRef();
  const progressRef = useRef(Math.random());
  const isBlockedRef = useRef(false);

  useFrame((state, delta) => {
    const speed = (isTyping ? 0.35 : 0.18) * delta;
    progressRef.current += speed;

    if (progressRef.current > 0.6 && !isBlockedRef.current) {
      isBlockedRef.current = true;
      if (onBlocked) onBlocked(route.type);
    }

    if (progressRef.current >= 1) {
      progressRef.current = 0;
      isBlockedRef.current = false;
    }

    if (headRef.current) {
      const pos = curve.getPoint(progressRef.current);
      headRef.current.position.copy(pos);
    }
  });

  const isGreen = authStatus === 'success' || isBlockedRef.current;
  const color = isGreen ? '#00ff41' : '#ff2e63';

  return (
    <group>
      {/* Flight Path Arc */}
      <line geometry={lineGeo}>
        <lineBasicMaterial
          color={color}
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
        />
      </line>

      {/* Projectile Head */}
      <mesh ref={headRef}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

export default function AttackArcs({ globeRadius = 2.0, isTyping = false, authStatus = 'idle' }) {
  return (
    <group>
      {ATTACK_ROUTES.map((route, idx) => (
        <SingleArc
          key={idx}
          route={route}
          globeRadius={globeRadius}
          isTyping={isTyping}
          authStatus={authStatus}
        />
      ))}
    </group>
  );
}
