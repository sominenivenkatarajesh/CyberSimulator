import React, { useRef, useMemo, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import AttackArcs from './AttackArcs.jsx';

// Generate circular particle texture so dots are smooth circles, not squares
function createCircleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.3, '#22ff6a');
  gradient.addColorStop(0.7, '#00ff41');
  gradient.addColorStop(1, 'rgba(0, 255, 65, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

// 1800 Fibonacci Dots Sphere with back-facing dimmer dots
function DottedGlobe({ radius = 1.7 }) {
  const pointsGroupRef = useRef();

  const circleTexture = useMemo(() => createCircleTexture(), []);

  const { positions, colors } = useMemo(() => {
    const count = 1800;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);

    const greenBase = new THREE.Color('#00ff41');
    const greenBright = new THREE.Color('#22ff6a');
    const greenDark = new THREE.Color('#064e24');

    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - 2 * (i + 0.5) / count);
      const theta = Math.PI * (1 + 5 ** 0.5) * i;

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const c = Math.random() > 0.75 ? greenBright : (Math.random() > 0.3 ? greenBase : greenDark);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }

    return { positions: pos, colors: cols };
  }, [radius]);

  // Custom Shader to ensure circular dots and back-facing depth dimming
  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: circleTexture }
      },
      vertexShader: `
        attribute vec3 color;
        varying vec3 vColor;
        varying float vDepth;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vDepth = mvPosition.z;
          gl_PointSize = 22.0 * (1.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying vec3 vColor;
        varying float vDepth;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.05) discard;
          // Back-facing dots are dimmer
          float depthFactor = smoothstep(-2.8, -1.0, vDepth) * 0.65 + 0.35;
          gl_FragColor = vec4(vColor, tex.a * depthFactor * 0.95);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }, [circleTexture]);

  useFrame((state, delta) => {
    if (pointsGroupRef.current) {
      pointsGroupRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group ref={pointsGroupRef} rotation={[0.22, 0, 0.08]}>
      {/* 1800 Circular Dots */}
      <points material={shaderMaterial}>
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
      </points>

      {/* Faint Latitude and Longitude Wire Grid */}
      <mesh>
        <sphereGeometry args={[radius * 0.99, 18, 18]} />
        <meshBasicMaterial
          color="#00ff41"
          wireframe
          transparent
          opacity={0.12}
        />
      </mesh>

      {/* Soft Green Atmosphere Glow Ring just outside sphere (radius 1.12x) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 1.01, radius * 1.12, 64]} />
        <meshBasicMaterial
          color="#00ff41"
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

// Two thin orbit rings (tilted ellipses) with one small satellite dot on each
function OrbitRings({ radius = 1.7 }) {
  const ring1Ref = useRef();
  const ring2Ref = useRef();

  useFrame((state, delta) => {
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.22;
    if (ring2Ref.current) ring2Ref.current.rotation.z -= delta * 0.18;
  });

  return (
    <group>
      {/* Orbit Ring 1 (Tilted Ellipse) */}
      <group rotation={[0.5, 0.3, 0]}>
        <mesh>
          <ringGeometry args={[radius * 1.24, radius * 1.25, 64]} />
          <meshBasicMaterial
            color="#00ff41"
            transparent
            opacity={0.32}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        {/* Satellite 1 */}
        <group ref={ring1Ref}>
          <mesh position={[radius * 1.245, 0, 0]}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>

      {/* Orbit Ring 2 (Opposite Tilt) */}
      <group rotation={[-0.6, -0.4, 0]}>
        <mesh>
          <ringGeometry args={[radius * 1.34, radius * 1.35, 64]} />
          <meshBasicMaterial
            color="#22ff6a"
            transparent
            opacity={0.25}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        {/* Satellite 2 */}
        <group ref={ring2Ref}>
          <mesh position={[0, radius * 1.345, 0]}>
            <sphereGeometry args={[0.04, 12, 12]} />
            <meshBasicMaterial color="#00ff41" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// Small Crisp Shield with Lock (64px) at sphere centre, pulsing halo, NO rounded-square frame
function CentreShield({ isPasswordFocused, authStatus }) {
  const isRed = authStatus === 'failed';

  return (
    <Html center distanceFactor={4.6} pointerEvents="none">
      <div className="relative flex items-center justify-center select-none">
        {/* Pulsing Halo */}
        <div
          className={`absolute w-20 h-20 rounded-full blur-md transition-all duration-300 animate-pulse ${
            isRed
              ? 'bg-[#ff2e63]/30 shadow-[0_0_30px_#ff2e63]'
              : (isPasswordFocused ? 'bg-[#22ff6a]/35 shadow-[0_0_35px_#22ff6a]' : 'bg-[#00ff41]/25 shadow-[0_0_25px_#00ff41]')
          }`}
        />

        {/* Crisp SVG Shield with Lock (Exact 64px width) */}
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          className="relative z-10 drop-shadow-[0_0_12px_#00ff41] transition-transform duration-200"
        >
          {/* Outer Shield Path */}
          <path
            d="M32 6 L52 14 V28 C52 42 43 52 32 58 C21 52 12 42 12 28 V14 Z"
            fill="rgba(4, 18, 11, 0.88)"
            stroke={isRed ? '#ff2e63' : '#00ff41'}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Inner Accent Line */}
          <path
            d="M32 11 L47 17 V28 C47 39 40 47 32 52 C24 47 17 39 17 28 V17 Z"
            fill="none"
            stroke={isRed ? '#ff2e63' : '#00ff41'}
            strokeWidth="1.0"
            strokeOpacity="0.4"
          />

          {/* Lock Body */}
          <rect
            x="24"
            y="29"
            width="16"
            height="13"
            rx="2.5"
            fill={isRed ? '#ff2e63' : '#00ff41'}
          />

          {/* Lock Shackle */}
          <path
            d="M27 29 V23 C27 20.2 29.2 18 32 18 C34.8 18 37 20.2 37 23 V29"
            stroke={isRed ? '#ff2e63' : '#00ff41'}
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />

          {/* Keyhole */}
          <circle cx="32" cy="35" r="1.6" fill="#04120b" />
          <path d="M31.2 35.5 L31.4 39 H32.6 L32.8 35.5 Z" fill="#04120b" />
        </svg>
      </div>
    </Html>
  );
}

export default function GlobeScene({
  isTyping = false,
  isPasswordFocused = false,
  authStatus = 'idle'
}) {
  const containerRef = useRef(null);
  const [dim, setDim] = useState({ width: 340, height: 340 });

  // ResizeObserver to size canvas perfectly (width = height, capped DPR 2)
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          const side = Math.min(width, height);
          setDim({ width: side, height: side });
        }
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative flex items-center justify-center overflow-visible"
      aria-hidden="true"
    >
      <div style={{ width: dim.width, height: dim.height }} className="relative">
        <Canvas
          camera={{ position: [0, 0, 4.8], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          dpr={[1, Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)]}
        >
          <Suspense fallback={null}>
            <ambientLight intensity={0.5} />
            <pointLight position={[5, 5, 5]} color="#00ff41" intensity={1.8} />

            <group position={[0, 0, 0]}>
              <DottedGlobe radius={1.7} />
              <OrbitRings radius={1.7} />
              <AttackArcs globeRadius={1.7} isTyping={isTyping} authStatus={authStatus} />
              <CentreShield isPasswordFocused={isPasswordFocused} authStatus={authStatus} />
            </group>
          </Suspense>
        </Canvas>
      </div>
    </div>
  );
}
