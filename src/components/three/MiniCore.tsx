'use client';

import React, { useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const emptySubscribe = () => () => {};
function checkWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function MiniShape() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const wireRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.15;
      meshRef.current.rotation.x = Math.sin(t * 0.1) * 0.2;
      meshRef.current.rotation.z = Math.cos(t * 0.08) * 0.1;
    }
    if (wireRef.current) {
      wireRef.current.rotation.y = t * 0.15;
      wireRef.current.rotation.x = Math.sin(t * 0.1) * 0.2;
      wireRef.current.rotation.z = Math.cos(t * 0.08) * 0.1;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshPhysicalMaterial
          color="#152536"
          metalness={0.85}
          roughness={0.25}
          clearcoat={0.7}
          clearcoatRoughness={0.2}
        />
      </mesh>
      <mesh ref={wireRef}>
        <dodecahedronGeometry args={[1.01, 0]} />
        <meshBasicMaterial color="#C9A66B" wireframe transparent opacity={0.3} />
      </mesh>
      <ambientLight intensity={0.2} />
      <directionalLight position={[3, 4, 2]} intensity={0.8} color="#FFF8F0" />
      <directionalLight position={[-2, 1, -3]} intensity={0.25} color="#C9A66B" />
    </group>
  );
}

export default function MiniCore({ className = '' }: { className?: string }) {
  const supported = useSyncExternalStore(emptySubscribe, checkWebGL, () => true);

  if (!supported) return null;

  return (
    <div className={className}>
      <React.Suspense fallback={null}>
        <Canvas
          camera={{ position: [0, 0, 3.5], fov: 40 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          style={{ width: '100%', height: '100%' }}
        >
          <MiniShape />
        </Canvas>
      </React.Suspense>
    </div>
  );
}
