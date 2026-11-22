import React, { useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import AttackArcs from './AttackArcs.jsx';
import { Shield, Lock } from 'lucide-react';

// Dotted Globe Mesh with ~1800 glowing green vertices
function DottedGlobe({ radius = 2.0 }) {
  const pointsRef = useRef();

  const { positions, colors } = useMemo(() => {
    const count = 1800;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);

    const greenBase = new THREE.Color('#00ff41');
    const greenBright = new THREE.Color('#22ff6a');
    const greenDark = new THREE.Color('#043d1a');

    for (let i = 0; i < count; i++) {
      // Fibonacci sphere distribution for uniform spherical dispersion
      const phi = Math.acos(1 - 2 * (i + 0.5) / count);
      const theta = Math.PI * (1 + 5 ** 0.5) * i;

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const c = Math.random() > 0.8 ? greenBright : (Math.random() > 0.3 ? greenBase : greenDark);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }

    return { positions: pos, colors: cols };
  }, [radius]);

  useFrame((state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group>
      {/* Point Cloud */}
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={positions.length / 3}
            array={positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={colors.length / 3}
            array={colors}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.038}
          vertexColors
          transparent
          opacity={0.88}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Wireframe Core Sphere */}
      <mesh>
        <sphereGeometry args={[radius * 0.98, 24, 24]} />
        <meshBasicMaterial
          color="#042a14"
          wireframe
          transparent
          opacity={0.25}
        />
      </mesh>

      {/* Atmospheric Glow Mesh with Additive Blending */}
      <mesh>
        <sphereGeometry args={[radius * 1.14, 32, 32]} />
        <meshBasicMaterial
          color="#00ff41"
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

// Orbiting Rings with Satellite Nodes
function OrbitRings({ radius = 2.0 }) {
  const ring1 = useRef();
  const ring2 = useRef();

  useFrame((state, delta) => {
    if (ring1.current) ring1.current.rotation.z += delta * 0.16;
    if (ring2.current) ring2.current.rotation.x += delta * 0.14;
  });

  return (
    <group>
      {/* Equatorial Orbit Ring */}
      <group ref={ring1} rotation={[0.4, 0.2, 0]}>
        <mesh>
          <ringGeometry args={[radius * 1.38, radius * 1.39, 64]} />
          <meshBasicMaterial
            color="#00ff41"
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        {/* Satellite Node 1 */}
        <mesh position={[radius * 1.385, 0, 0]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>

      {/* Polar Orbit Ring */}
      <group ref={ring2} rotation={[1.1, -0.5, 0]}>
        <mesh>
          <ringGeometry args={[radius * 1.55, radius * 1.56, 64]} />
          <meshBasicMaterial
            color="#22ff6a"
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        {/* Satellite Node 2 */}
        <mesh position={[0, radius * 1.555, 0]}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshBasicMaterial color="#00ff41" />
        </mesh>
      </group>
    </group>
  );
}

// 3D Glowing Shield Floating in front of Globe
function FloatingShield({ isPasswordFocused, isTyping, authStatus }) {
  const shieldGroup = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (shieldGroup.current) {
      // Gentle floating bob
      shieldGroup.current.position.y = Math.sin(t * 1.8) * 0.08;
      shieldGroup.current.position.z = 2.5 + Math.cos(t * 1.4) * 0.04;
      shieldGroup.current.rotation.y = Math.sin(t * 0.9) * 0.08;
    }
  });

  const isRedFlash = authStatus === 'failed';
  const glowColor = isRedFlash ? '#ff2e63' : (isPasswordFocused ? '#22ff6a' : '#00ff41');

  return (
    <group ref={shieldGroup} position={[0, 0, 2.5]}>
      <Html center transform distanceFactor={4.2} pointerEvents="none">
        <div className="relative select-none flex flex-col items-center">
          {/* Pulsing Outer Halo */}
          <div
            className={`w-28 h-32 rounded-[40%] flex items-center justify-center transition-all duration-300 ${
              isRedFlash
                ? 'bg-[#ff2e63]/25 shadow-[0_0_40px_#ff2e63]'
                : (isPasswordFocused
                  ? 'bg-[#00ff41]/25 shadow-[0_0_50px_#00ff41]'
                  : 'bg-[#00ff41]/15 shadow-[0_0_30px_rgba(0,255,65,0.4)]')
            }`}
          >
            {/* Hexagonal Shield Plate */}
            <div className="relative w-20 h-24 bg-[#030806]/90 border-2 border-[#00ff41] rounded-2xl flex flex-col items-center justify-center shadow-inner backdrop-blur-md">
              <Shield className={`w-10 h-10 ${isRedFlash ? 'text-[#ff2e63]' : 'text-[#00ff41]'} animate-pulse`} />
              <Lock className="w-4 h-4 text-white absolute bottom-5" />
            </div>
          </div>

          {/* Defense Badge */}
          <div className="mt-2 px-2.5 py-0.5 rounded bg-[#030806]/90 border border-[#00ff41]/40 text-[#00ff41] font-mono text-[9px] tracking-widest whitespace-nowrap shadow-[0_0_10px_rgba(0,255,65,0.3)]">
            {isPasswordFocused ? 'ENCRYPTED' : (isRedFlash ? 'BREACH ALERT' : 'ACTIVE SHIELD')}
          </div>
        </div>
      </Html>
    </group>
  );
}

// 3D Glass Floating Ribbon "Learn • Simulate • Defend"
function FloatingRibbon() {
  const ribbonRef = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (ribbonRef.current) {
      ribbonRef.current.position.y = -1.7 + Math.sin(t * 1.5) * 0.05;
      ribbonRef.current.rotation.x = -0.15 + Math.cos(t * 1.1) * 0.03;
      ribbonRef.current.rotation.y = 0.2 + Math.sin(t * 0.8) * 0.04;
    }
  });

  return (
    <group ref={ribbonRef} position={[-0.3, -1.7, 1.4]} rotation={[-0.15, 0.2, 0.05]}>
      <Html center transform distanceFactor={3.8} pointerEvents="none">
        <div className="px-5 py-2 rounded-xl bg-[#030806]/85 border border-[#00ff41]/40 backdrop-blur-md shadow-[0_0_25px_rgba(0,255,65,0.25)] flex items-center gap-3 font-mono text-[11px] whitespace-nowrap">
          <div className="flex gap-1 items-end h-3">
            <span className="w-1 bg-[#00ff41] h-3 animate-pulse"></span>
            <span className="w-1 bg-[#00ff41] h-2 animate-pulse delay-75"></span>
            <span className="w-1 bg-[#00ff41] h-3.5 animate-pulse delay-150"></span>
          </div>
          <span className="font-orbitron font-bold tracking-wider text-white">
            Learn <span className="text-[#00ff41]">•</span> Simulate <span className="text-[#00ff41]">•</span> Defend
          </span>
        </div>
      </Html>
    </group>
  );
}

// Camera controller with mouse parallax
function SceneController({ mousePos, isPasswordFocused, authStatus }) {
  useFrame((state, delta) => {
    // Zoom toward globe on successful authentication
    if (authStatus === 'success') {
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, 2.2, delta * 3.0);
    } else {
      // Normal drift + mouse parallax
      const targetX = (mousePos.current.x * 0.6);
      const targetY = (mousePos.current.y * 0.6);
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetX, delta * 2.0);
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, delta * 2.0);
      state.camera.lookAt(0, 0, 0);
    }
  });

  return null;
}

export default function GlobeScene({
  isTyping = false,
  isPasswordFocused = false,
  authStatus = 'idle',
  mousePos = { current: { x: 0, y: 0 } }
}) {
  return (
    <div className="w-full h-full relative" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 5.2], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          <SceneController
            mousePos={mousePos}
            isPasswordFocused={isPasswordFocused}
            authStatus={authStatus}
          />
          <ambientLight intensity={0.4} />
          <pointLight position={[10, 10, 10]} color="#00ff41" intensity={1.5} />

          <group position={[-0.1, 0.1, 0]}>
            <DottedGlobe radius={2.0} />
            <OrbitRings radius={2.0} />
            <AttackArcs globeRadius={2.0} isTyping={isTyping} authStatus={authStatus} />
            <FloatingShield
              isPasswordFocused={isPasswordFocused}
              isTyping={isTyping}
              authStatus={authStatus}
            />
            <FloatingRibbon />
          </group>
        </Suspense>
      </Canvas>
    </div>
  );
}
