'use client';

import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  MeshTransmissionMaterial,
  useEnvironment,
  OrbitControls,
  useGLTF,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import gsap from 'gsap';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Pause, Play } from 'lucide-react';
import { createCouncilRig, poseCouncilRig, springStep, type CouncilRig } from './councilMechanics';
import { applyCameraRig } from './councilCamera';
import { AGENT_ORDER, NODE_ROLES, getAgentWorldPosition } from './councilGeometry';
import {
  buildIntroTimeline,
  createMotionSnapshot,
  stepCouncilMotion,
  transitionCouncilState,
  type CouncilMotionState,
  type VerificationTrigger,
  type VerifySubStage,
} from './councilTimeline';

export { NODE_ROLES };
export type { CouncilMotionState, VerificationTrigger, VerifySubStage };

const MODEL = '/models/chanakya-council.glb';
const ENV_HDR = '/environments/studio_small_09_1k.hdr';
if (typeof window !== 'undefined') {
  useGLTF.preload(MODEL);
  useEnvironment.preload({ files: ENV_HDR });
}
const CORE_CENTER = new THREE.Vector3(0, 0.411268, -0.041264);
const NODE_PURPOSES: Record<string, string> = {
  KAVACH: 'Guards incoming instructions', DRISHTI: 'Understands buyer intent',
  NITI: 'Chooses the next move', ARTHA: 'Builds viable bundles',
  TARKA: 'Challenges assumptions', SANDHI: 'Plans closing steps', MANTHAN: 'Simulates outcomes',
};
const emptySubscribe = () => () => {};

function webGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function subscribeMotion(cb: () => void): () => void {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new MutationObserver(cb);
  mq.addEventListener('change', cb);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-animation'],
  });
  return () => {
    mq.removeEventListener('change', cb);
    observer.disconnect();
  };
}

function motionDisabled(): boolean {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.animation === 'none' ||
    new URLSearchParams(window.location.search).get('motion') === 'still'
  );
}

function subscribeVisibility(cb: () => void): () => void {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}

function subscribeFinePointer(cb: () => void): () => void {
  const query = window.matchMedia('(hover: hover) and (pointer: fine)');
  query.addEventListener('change', cb);
  return () => query.removeEventListener('change', cb);
}
const hasFinePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
type PointerPose = React.RefObject<{ x: number; y: number }>;

interface NegotiationCoreProps {
  layoutMode?: 'hero' | 'centered';
  selectedAgent?: string;
  hoveredAgent?: string | null;
  verificationTrigger?: VerificationTrigger | null;
  onSelectAgent: (name: string | null) => void;
  onHoverAgent?: (name: string | null) => void;
  onStateChange?: (state: CouncilMotionState) => void;
  onVerifySubStageChange?: (
    stage: VerifySubStage,
    outcome: 'authorized' | 'denied',
    simulated: boolean,
  ) => void;
  onVerifierReady?: () => void;
  scrollProgress?: number;
  enableZoom?: boolean;
  className?: string;
  showLabels?: boolean;
}

/** Repeatable procedural brushed metal microtooling texture. */
function brushedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, 1024, 256);
  let seed = 1741;
  for (let i = 0; i < 18000; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = seed % 1024;
    const y = (seed >>> 11) % 256;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)';
    ctx.fillRect(x, y, 5 + (seed % 60), 0.6);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Seamless optical crystal micro-flute normal map so reflections shift smoothly during 18s rotation. */
function crystalNormalTexture(): THREE.DataTexture {
  const width = 512;
  const height = 256;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const poleMask = Math.pow(Math.sin(Math.PI * v), 2);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const dx = Math.sin(u * Math.PI * 2 * 8) * poleMask * 0.04;
      const dy = Math.sin(v * Math.PI * 6 + u * Math.PI * 2 * 3) * poleMask * 0.015;
      const nz = Math.sqrt(Math.max(0.01, 1 - dx * dx - dy * dy));
      const idx = (y * width + x) * 4;
      data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function ReflectionFloor() {
  const contactMask=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const context=canvas.getContext('2d')!;
    const gradient=context.createRadialGradient(128,128,60,128,128,128);
    gradient.addColorStop(0,'white');gradient.addColorStop(1,'black');
    context.fillStyle=gradient;context.fillRect(0,0,256,256);
    return new THREE.CanvasTexture(canvas);
  },[]);
  const reflector = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(22,22), {
      textureWidth:512,textureHeight:512,clipBias:0.003,
      shader:{
        name:'SoftStudioReflection',
        uniforms:{color:{value:new THREE.Color()},tDiffuse:{value:null},textureMatrix:{value:new THREE.Matrix4()}},
        vertexShader:`uniform mat4 textureMatrix;varying vec4 vReflection;varying vec2 vUv;
        void main(){vUv=uv;vReflection=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform sampler2D tDiffuse;varying vec4 vReflection;varying vec2 vUv;
        void main(){
          vec2 uv=vReflection.xy/vReflection.w;
          vec3 light=max(texture2D(tDiffuse,uv).rgb-vec3(.025),vec3(0.));
          vec2 p=(vUv-.5)*22.;float fade=exp(-p.x*p.x*.12-p.y*p.y*.18);
          float pool=exp(-pow(p.x+.5,2.)*.35-pow(p.y+2.,2.)*.15);
          float grain=fract(sin(dot(vUv,vec2(12983.1,7331.3)))*43758.5453);
          vec3 floorLight=vec3(.08,.060,.041)*pool*(.9+grain*.2);
          gl_FragColor=vec4(light*.35+floorLight,fade*.55);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
      }
    });
    const blurA=new THREE.WebGLRenderTarget(256,256,{type:THREE.HalfFloatType});
    const blurB=blurA.clone();
    const blurMaterial=new THREE.ShaderMaterial({
      uniforms:{inputMap:{value:r.getRenderTarget().texture},direction:{value:new THREE.Vector2()}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`uniform sampler2D inputMap;uniform vec2 direction;varying vec2 vUv;
      void main(){vec4 sum=vec4(0.);float total=0.;for(int i=-10;i<=10;i++){
        float w=exp(-float(i*i)/22.);sum+=texture2D(inputMap,vUv+direction*float(i))*w;total+=w;
      }gl_FragColor=sum/total;}`,
      depthTest:false,depthWrite:false,
    });
    const blurScene=new THREE.Scene();const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),blurMaterial);quad.frustumCulled=false;blurScene.add(quad);
    const blurCamera=new THREE.Camera();
    const renderReflection=r.onBeforeRender.bind(r);
    r.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{
      const glass=scene.getObjectByName('TransmissiveOpticalCore');const visible=glass?.visible;
      if(glass)glass.visible=false;
      renderReflection(renderer,scene,camera,geometry,material,group);
      if(glass)glass.visible=visible!;
      const previousTarget=renderer.getRenderTarget();
      blurMaterial.uniforms.inputMap.value=r.getRenderTarget().texture;
      blurMaterial.uniforms.direction.value.set(1/512,0);
      renderer.setRenderTarget(blurA);renderer.render(blurScene,blurCamera);
      blurMaterial.uniforms.inputMap.value=blurA.texture;
      blurMaterial.uniforms.direction.value.set(0,2/256);
      renderer.setRenderTarget(blurB);renderer.render(blurScene,blurCamera);
      renderer.setRenderTarget(previousTarget);
      (r.material as THREE.ShaderMaterial).uniforms.tDiffuse.value=blurB.texture;
    };
    r.userData.disposeBlur=()=>{blurA.dispose();blurB.dispose();blurMaterial.dispose();quad.geometry.dispose();};
    r.rotation.x=-Math.PI/2;r.position.y=-1.576;
    const material=r.material as THREE.ShaderMaterial;
    material.transparent=true;material.blending=THREE.AdditiveBlending;material.depthWrite=false;
    return r;
  },[]);
  useEffect(()=>()=>{reflector.geometry.dispose();(reflector.material as THREE.Material).dispose();reflector.getRenderTarget().dispose();reflector.userData.disposeBlur();},[reflector]);
  useEffect(()=>()=>contactMask.dispose(),[contactMask]);
  return <>
    <primitive object={reflector} />
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-1.575,0]}>
      <planeGeometry args={[5.4,5.4]} />
      <meshBasicMaterial color="#000000" alphaMap={contactMask} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  </>;
}

function Studio({environment}: {environment: THREE.Texture}) {
  const background = useMemo(() => {
    const canvas = document.createElement('canvas');canvas.width=1024;canvas.height=768;
    const c=canvas.getContext('2d')!;
    c.fillStyle='#071116';c.fillRect(0,0,1024,768);
    const glow=c.createRadialGradient(670,350,20,670,350,600);
    glow.addColorStop(0,'#1d2b33');glow.addColorStop(.5,'#111e25');glow.addColorStop(1,'#071116');
    c.fillStyle=glow;c.fillRect(0,0,1024,768);
    const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
  }, []);
  useEffect(() => () => background.dispose(), [background]);
  return (
    <>
      <primitive attach="background" object={background} />
      <Environment resolution={512} frames={2} environmentIntensity={0.8}>
        <Environment map={environment} background backgroundIntensity={0.08} />
        <Lightformer form="rect" intensity={8} color="#fff5e5" position={[-4,5,6]} scale={[3,4,1]} target={[0,0,0]} />
        <Lightformer form="rect" intensity={1.8} color="#f2e5d3" position={[1,6,-1]} scale={[5,2,1]} target={[0,0,0]} />
        <Lightformer form="rect" intensity={0.7} color="#a7b8c5" position={[5,1,2]} scale={[1,4,1]} target={[0,0,0]} />
        <Lightformer form="rect" intensity={2.2} color="#ecd3a6" position={[1,-3,4]} scale={[4,1,1]} target={[0,0,0]} />
        <Lightformer form="rect" intensity={6} color="#d6dce3" position={[-4,-1,8]} scale={[5,2,1]} target={[0,0,0]} />
      </Environment>
      <ambientLight intensity={0.28} color="#cfdce6" />
      <directionalLight
        position={[-3.2, 6.2, 5.2]}
        intensity={0.8}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.1}
        shadow-camera-far={20}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[3.4, 3.2, -3.5]} intensity={0.45} color="#e8c694" />
      <pointLight position={[-1.4, -0.6, 3.8]} intensity={2.5} distance={8.5} color="#efd9b4" />
    </>
  );
}


function CameraRig({ hero, enableZoom, pointer, paused, active, reduced, selectedAgent, orbitPhaseRef }: {
  hero: boolean; enableZoom: boolean; pointer: PointerPose; paused: boolean; active: boolean; reduced: boolean;
  selectedAgent?: string; orbitPhaseRef: React.RefObject<number>;
}) {
  const { camera, size, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const horizontal = useRef({ position: 0, velocity: 0 });
  const vertical = useRef({ position: 0, velocity: 0 });
  const skipFrame = useRef(true);
  const autoFocusTarget = useRef<THREE.Vector3 | null>(null);
  const autoFocusCam = useRef<THREE.Vector3 | null>(null);

  useLayoutEffect(() => {
    applyCameraRig(camera as THREE.PerspectiveCamera, size.width, size.height, hero);
    invalidate();
  }, [camera, size.width, size.height, hero, invalidate]);

  useEffect(() => {
    if (!enableZoom) return;
    if (!selectedAgent) {
      autoFocusTarget.current = new THREE.Vector3(0, 0, 0);
      autoFocusCam.current = new THREE.Vector3(0, 3.2, 31.84);
      invalidate();
      return;
    }
    const worldPos = getAgentWorldPosition(selectedAgent, orbitPhaseRef.current ?? 0);
    const radial = new THREE.Vector3(worldPos.x, 0, worldPos.z);
    if (radial.lengthSq() < 0.01) radial.set(0.3, 0, 1);
    radial.normalize();
    const camDist = 29.5;
    autoFocusTarget.current = worldPos.clone().multiplyScalar(0.28);
    autoFocusCam.current = new THREE.Vector3(
      radial.x * camDist * 0.65 + (worldPos.x >= 0 ? 5 : -5),
      Math.max(2.6, worldPos.y + 4.2),
      Math.max(18, radial.z * camDist * 0.72 + 12),
    );
    invalidate();
  }, [selectedAgent, enableZoom, orbitPhaseRef, invalidate]);

  useEffect(() => { skipFrame.current = true; }, [active, paused]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (enableZoom && controlsRef.current && autoFocusCam.current && autoFocusTarget.current) {
      const alpha = reduced ? 1 : 1 - Math.exp(-dt * 5.2);
      camera.position.lerp(autoFocusCam.current, alpha);
      controlsRef.current.target.lerp(autoFocusTarget.current, alpha);
      controlsRef.current.update();
      if (
        camera.position.distanceToSquared(autoFocusCam.current) < 0.005 &&
        controlsRef.current.target.distanceToSquared(autoFocusTarget.current) < 0.002
      ) {
        autoFocusCam.current = null;
        autoFocusTarget.current = null;
      } else if (paused || reduced) {
        invalidate();
      }
      return;
    }
    if (!active || paused || enableZoom) return;
    if (skipFrame.current) { skipFrame.current = false; return; }
    springStep(horizontal.current, reduced ? 0 : pointer.current.x * 0.03, dt);
    springStep(vertical.current, reduced ? 0 : pointer.current.y * 0.018, dt);
    const yaw = horizontal.current.position;
    const pitch = 0.1 + vertical.current.position;
    camera.position.set(32 * Math.sin(yaw) * Math.cos(pitch), 32 * Math.sin(pitch), 32 * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }, -1);

  return enableZoom ? (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableZoom
      enableDamping
      dampingFactor={0.07}
      minDistance={19}
      maxDistance={40}
      minPolarAngle={0.55}
      maxPolarAngle={1.68}
      onStart={() => {
        autoFocusCam.current = null;
        autoFocusTarget.current = null;
      }}
      onChange={() => invalidate()}
    />
  ) : null;
}

interface InstrumentHandles {
  scene: THREE.Group;
  optical: THREE.Mesh;
  glassMatrix: THREE.Matrix4;
  rig: CouncilRig;
  signal: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  nodes: THREE.Object3D[];
  nodeMaterials: THREE.MeshPhysicalMaterial[][];
  engravings: THREE.Object3D;
  etchingMaterials: THREE.MeshPhysicalMaterial[];
  connections: (THREE.Mesh | undefined)[];
  materials: Map<string, THREE.MeshPhysicalMaterial>;
  baseGroups: {
    base: THREE.Object3D;
    axle: THREE.Object3D;
    orbit: THREE.Object3D;
    meridian: THREE.Object3D;
  };
}

function buildInstrument(
  source: THREE.Group,
  texture: THREE.CanvasTexture,
  environment: THREE.Texture,
): InstrumentHandles {
  const scene = source.clone(true);
  const materials = new Map<string, THREE.MeshPhysicalMaterial>();

  const configured = (original: THREE.Material) => {
    const name = original.name;
    if (materials.has(name)) return materials.get(name)!;
    const m = new THREE.MeshPhysicalMaterial();
    m.name = name;
    const config: Record<string, { color: string; metalness: number; roughness: number }> = {
      Titanium: { color: '#545b63', metalness: 0.88, roughness: 0.34 },
      Pedestal: { color: '#394048', metalness: 0.86, roughness: 0.28 },
      Champagne: { color: '#d4b884', metalness: 0.92, roughness: 0.24 },
      Polished_edge: { color: '#e1c99b', metalness: 0.96, roughness: 0.19 },
      Ceramic: { color: '#141a20', metalness: 0.18, roughness: 0.34 },
      Etching: { color: '#dfc088', metalness: 0.55, roughness: 0.35 },
      Silver: { color: '#9ba1a6', metalness: 0.91, roughness: 0.22 },
    };
    m.setValues(config[name] || { color: '#cab286', metalness: 0.82, roughness: 0.24 });
    m.envMap=environment;
    m.envMapRotation.set(0,-0.65,-0.2);
    m.envMapIntensity = name === 'Titanium' ? 0.5 : name === 'Ceramic' ? 0.52 : 0.42;
    if (['Champagne', 'Titanium', 'Pedestal'].includes(name)) {
      m.bumpMap = texture;
      m.bumpScale = name === 'Champagne' ? 0.0007 : 0.00025;
      // Brushing affects normals; keep the authored roughness independent of the bump value.
      m.anisotropy = 0.12;
    }
    if (name === 'Pedestal') {m.envMap=null;m.roughness=0.26;}
    if (name === 'Ceramic') {
      m.clearcoat = 0.18;
      m.clearcoatRoughness = 0.44;
    }
    if (name === 'Etching') {
      m.emissive = new THREE.Color('#dfc088');
      m.emissiveIntensity = 0.65;
    }
    m.userData.restEnvironmentIntensity = m.envMapIntensity;
    materials.set(name, m);
    return m;
  };

  scene.traverse((ob) => {
    if (ob instanceof THREE.Mesh) {
      ob.material = configured(ob.material as THREE.Material);
      ob.castShadow = true;
      ob.receiveShadow = true;
    }
  });
  scene.updateMatrixWorld(true);

  const optical = scene.getObjectByName('Optical_core') as THREE.Mesh;
  const glassMatrix = optical.matrixWorld.clone();
  optical.visible = false;

  const nodes = AGENT_ORDER.map((name) => scene.getObjectByName('Node_' + name)!);
  const nodeMaterials = nodes.map((node) => {
    const ms: THREE.MeshPhysicalMaterial[] = [];
    node.traverse((ob) => {
      if (ob instanceof THREE.Mesh) {
        ob.material = (ob.material as THREE.MeshPhysicalMaterial).clone();
        ms.push(ob.material as THREE.MeshPhysicalMaterial);
      }
    });
    return ms;
  });

  const engravings = scene.getObjectByName('Engravings')!;
  const etchingMaterials: THREE.MeshPhysicalMaterial[] = [];
  engravings.position.copy(CORE_CENTER);
  engravings.traverse((ob) => {
    if (ob instanceof THREE.Mesh) {
      ob.geometry = ob.geometry
        .clone()
        .translate(-CORE_CENTER.x, -CORE_CENTER.y, -CORE_CENTER.z);
      const mat = (ob.material as THREE.MeshPhysicalMaterial).clone();
      ob.material = mat;
      etchingMaterials.push(mat);
    }
  });

  const connections = AGENT_ORDER.map(
    (name) => scene.getObjectByName('Connection_' + name) as THREE.Mesh | undefined,
  );
  connections.forEach((ob) => {
    if (ob) ob.material = (ob.material as THREE.MeshPhysicalMaterial).clone();
  });

  const rig = createCouncilRig(scene);
  const signal = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: '#d9b987', transparent: true, opacity: 0, depthWrite: false }));
  signal.name = 'Selected_agent_signal'; signal.visible = false; scene.add(signal);

  return {
    rig,
    signal,
    scene,
    optical,
    glassMatrix,
    nodes,
    nodeMaterials,
    engravings,
    etchingMaterials,
    connections,
    materials,
    baseGroups: {
      base: scene.getObjectByName('Base')!,
      axle: scene.getObjectByName('Axle')!,
      orbit: scene.getObjectByName('Orbit')!,
      meridian: scene.getObjectByName('Meridian')!,
    },
  };
}

function stepInstrumentScene(
  h: InstrumentHandles,
  state: ReturnType<typeof createMotionSnapshot>,
  camera: THREE.Camera,
  size: { width: number; height: number },
  position: THREE.Vector3,
  towardCamera: THREE.Vector3,
  colors: { gold: THREE.Color; teal: THREE.Color; denied: THREE.Color; etchGold: THREE.Color },
  coreLight: THREE.PointLight | null,
  transmission: { opacity?: number } | null,
  updateLabel: (i: number, x: number, y: number, appear: number, zIndex: number, depthFade: number) => void,
  dt: number,
  reduced: boolean,
): void {
  // Rotate outer carriage (28s), golden meridian gimbal (20s), and optical crystal + engravings (18s).
  poseCouncilRig(h.rig, state.mainRingAngle, state.gimbalAngle, state.coreAngle);
  h.engravings.rotation.y = state.coreAngle;
  const reveal = 0.16 + state.sceneReveal * 0.84;
  for (const material of h.materials.values()) material.envMapIntensity = material.userData.restEnvironmentIntensity * reveal;
  const alpha = 1 - Math.exp(-dt * 10);
  const link = state.signalAgent ? h.rig.signals.get(state.signalAgent) : undefined;
  const u = state.signalElapsed / 1.35;
  const pulse = link && !reduced && u >= 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
  h.signal.visible = pulse > 0.001;
  if (link && pulse > 0) {
    h.signal.position.lerpVectors(link.b, link.a, u);
    h.signal.material.opacity = pulse * 0.85;
  }

  const isVerifyAuth = state.verifySubStage === 'authorized';
  const isVerifyDenied = state.verifySubStage === 'denied';
  const isVerifySignalOrEval =
    state.verifySubStage === 'signal' || state.verifySubStage === 'evaluate';

  const etchCol = isVerifyAuth
    ? colors.teal
    : isVerifyDenied
      ? colors.denied
      : colors.etchGold;
  const etchBoost = isVerifyAuth
    ? 0.95 * state.verifyAuthorizedBlend
    : isVerifySignalOrEval
      ? 0.4 + state.verifyCoreGlow * 0.6
      : 0.22 * state.coreWarmth;
  for (const mat of h.etchingMaterials) {
    mat.emissive.lerp(etchCol, alpha);
    mat.emissiveIntensity = etchBoost;
  }

  if (coreLight) {
    const targetLightColor = isVerifyAuth
      ? colors.teal
      : isVerifyDenied
        ? colors.denied
        : colors.gold;
    coreLight.color.lerp(targetLightColor, alpha);
    coreLight.intensity =
      (2.8 + (isVerifySignalOrEval ? state.verifyCoreGlow * 3.5 : 0) + (isVerifyAuth ? 2.8 : 0)) *
      state.coreWarmth;
  }

  if (transmission) {
    transmission.opacity = state.coreReveal;
  }

  for (let i = 0; i < 7; i++) {
    const name = AGENT_ORDER[i];
    const node = h.nodes[i];
    const appear = state.nodeAppears[i];
    node.visible = appear > 0.01;


    const w = state.inspectWeights[i];
    const isVerifyTarget =
      state.state === 'VERIFY' &&
      (!state.verifyTargetAgent || state.verifyTargetAgent === name);
    const nodeGlowColor =
      isVerifyTarget && isVerifyAuth
        ? colors.teal
        : isVerifyTarget && isVerifyDenied
          ? colors.denied
          : colors.gold;

    const verifyPulse =
      isVerifyTarget && state.verifySubStage === 'signal'
        ? 0.65
        : isVerifyTarget && isVerifyAuth
          ? 0.55 * state.verifyAuthorizedBlend
          : 0;

    for (const mat of h.nodeMaterials[i]) {
      mat.emissive.lerp(nodeGlowColor, alpha);
      mat.envMapIntensity = mat.userData.restEnvironmentIntensity * reveal;
      mat.emissiveIntensity = (w + verifyPulse + state.introHighlight[i]) * (mat.name === 'Ceramic' ? 0.07 : 0.42);
    }

    const line = h.connections[i];
    if (line) {
      const mat = line.material as THREE.MeshPhysicalMaterial;
      mat.emissive.lerp(nodeGlowColor, alpha);
      mat.emissiveIntensity = (state.signalAgent === name ? pulse * 0.4 : 0) + verifyPulse * 0.45;
    }

    node.updateWorldMatrix(true, false);
    position.set(0, 0.055, 0);
    node.localToWorld(position);
    const worldZ = position.z;
    towardCamera.subVectors(camera.position, position).normalize().multiplyScalar(0.2);
    position.add(towardCamera);
    position.project(camera);
    const zIndex = 2 + Math.round((worldZ + 3.2) * 2);
    const depthFade = THREE.MathUtils.clamp(0.88 + (worldZ + 2.8) / 20, 0.88, 1);
    updateLabel(
      i,
      (position.x * 0.5 + 0.5) * size.width,
      (-position.y * 0.5 + 0.5) * size.height,
      appear,
      zIndex,
      depthFade,
    );
  }
}

function Instrument({
  reduced,
  active,
  paused,
  pointer,
  lowQuality,
  finePointer,
  onReady,
  ...props
}: NegotiationCoreProps & {
  onUpdateLabel: (i: number, x: number, y: number, appear: number, zIndex: number, depthFade: number) => void;
  onReportFps: (fps: number, phases: string) => void;
  onReady: () => void;
  reduced: boolean;
  active: boolean;
  paused: boolean;
  pointer: PointerPose;
  lowQuality: boolean;
  finePointer: boolean;
}) {
  const { scene: source } = useGLTF(MODEL);
  const environment = useEnvironment({ files: '/environments/studio_small_09_1k.hdr' });
  const opticalEnvironment = useMemo(() => {
    // Preserve crisp translucent quartz optics without collapsing internal reflections to dark brown.
    const texture = environment.clone();
    const sourceImg = environment.image as { data: Uint16Array | Float32Array; width: number; height: number };
    const data = sourceImg.data.slice();
    for (let i = 0; i < data.length; i++) {
      if (i % 4 === 3) continue;
      data[i] = environment.type === THREE.HalfFloatType
        ? THREE.DataUtils.toHalfFloat(THREE.DataUtils.fromHalfFloat(data[i]) * 0.24)
        : data[i] * 0.24;
    }
    texture.source = new THREE.TextureSource({ ...sourceImg, data });
    texture.needsUpdate = true;
    return texture;
  }, [environment]);
  const { camera, size, scene: renderScene, invalidate } = useThree();
  const opticalRotor = useRef<THREE.Group>(null);
  const orbitPhaseRef = useRef(0);
  const skipFrame = useRef(true);
  const lastStepMs = useRef<number | null>(null);
  const callbacksRef = useRef(props);
  const snapRef = useRef(createMotionSnapshot(reduced));
  const motionRef = useRef<ReturnType<typeof buildIntroTimeline> | null>(null);
  const triggerRef = useRef(0);
  const sampleRef = useRef({ time: 0, frames: 0 });
  const transmissionRef = useRef<React.ComponentRef<typeof MeshTransmissionMaterial>>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);
  const introLightRef = useRef<THREE.PointLight>(null);

  const texture = useMemo(() => brushedTexture(), []);
  const crystalNormal = useMemo(() => crystalNormalTexture(), []);
  const crystalNormalScale = useMemo(() => new THREE.Vector2(0.016, 0.016), []);
  const position = useMemo(() => new THREE.Vector3(), []);
  const towardCamera = useMemo(() => new THREE.Vector3(), []);
  const focused = props.hoveredAgent || props.selectedAgent;

  const instrument = useMemo(() => buildInstrument(source, texture, environment), [source, texture, environment]);
  const instRef = useRef<InstrumentHandles>(instrument);
  const cameraRef = useRef<THREE.Camera>(camera);

  const colors = useMemo(
    () => ({
      gold: new THREE.Color('#d9b987'),
      teal: new THREE.Color('#3bae9b'),
      denied: new THREE.Color('#d9666b'),
      etchGold: new THREE.Color('#dfc088'),
    }),
    [],
  );

  useEffect(() => {
    callbacksRef.current = props;
  });

  useEffect(() => {
    onReady();
  }, [onReady]);

  useEffect(() => {
    instRef.current = instrument;
    cameraRef.current = camera;
  }, [instrument, camera]);

  useEffect(() => {
    return () => {
      texture.dispose();
      crystalNormal.dispose();
      opticalEnvironment.dispose();
      instrument.rig.ownedGeometries.forEach(geometry => geometry.dispose());
      instrument.signal.geometry.dispose();instrument.signal.material.dispose();
      instrument.materials.forEach((m) => m.dispose());
      instrument.nodeMaterials.forEach((list) => list.forEach((m) => m.dispose()));
      instrument.etchingMaterials.forEach((m) => m.dispose());
      instrument.connections.forEach((c) => {
        if (c && c.material instanceof THREE.Material) c.material.dispose();
      });
    };
  }, [texture, crystalNormal, opticalEnvironment, instrument]);

  useEffect(() => {
    gsap.ticker.lagSmoothing(0);
    snapRef.current = createMotionSnapshot(reduced);
    if (reduced) {
      callbacksRef.current.onStateChange?.('IDLE');
      callbacksRef.current.onVerifierReady?.();
      return;
    }
    gsap.ticker.lagSmoothing(0);
    const tl = buildIntroTimeline(snapRef.current, {
      onComplete: () => {
        transitionCouncilState(snapRef.current, 'IDLE', {
          onStateChange: (s) => callbacksRef.current.onStateChange?.(s),
        });
        callbacksRef.current.onVerifierReady?.();
      },
    });
    motionRef.current = tl;
    callbacksRef.current.onStateChange?.('INTRO');
    tl.play(0);
    return () => {
      tl.kill();
      motionRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    skipFrame.current = true;
    lastStepMs.current = null;
    if (paused && snapRef.current.state === 'INTRO') {
      motionRef.current?.progress(1);
      snapRef.current.sceneReveal = 1;
      snapRef.current.coreWarmth = 1;
      snapRef.current.introPulseProgress = 1;
      transitionCouncilState(snapRef.current, focused ? 'INSPECT' : 'IDLE', {
        onStateChange: (s) => callbacksRef.current.onStateChange?.(s),
      });
    }
    if (active && !paused) motionRef.current?.resume();
    else motionRef.current?.pause();
    invalidate();
  }, [active, paused, focused, invalidate]);

  useEffect(() => {
    if (props.selectedAgent) {
      snapRef.current.signalAgent = props.selectedAgent;
      snapRef.current.signalElapsed = reduced ? 2 : 0;
      invalidate();
    } else {
      snapRef.current.signalAgent = undefined;
    }
  }, [props.selectedAgent, reduced, invalidate]);

  useEffect(() => {
    const event = props.verificationTrigger;
    if (!event || event.id === triggerRef.current) return;
    triggerRef.current = event.id;
    if (snapRef.current.state === 'INTRO') {
      motionRef.current?.progress(1);
      Object.assign(snapRef.current, createMotionSnapshot(true));
    }
    snapRef.current.verifyOutcome = event.outcome;
    snapRef.current.verifyTargetAgent = event.agent;
    snapRef.current.verifySimulated = event.simulated;
    transitionCouncilState(snapRef.current, 'VERIFY', {
      onStateChange: (s) => callbacksRef.current.onStateChange?.(s),
      onVerifySubStageChange: (s, o, d) =>
        callbacksRef.current.onVerifySubStageChange?.(s, o, d),
    });
  }, [props.verificationTrigger]);

  useFrame((frame, delta) => {
    if (!active) {
      lastStepMs.current = null;
      return;
    }
    const now = performance.now();
    const dt = skipFrame.current
      ? 0
      : paused || reduced
        ? Math.min(delta, 0.05)
        : lastStepMs.current === null
          ? Math.min(delta, 0.05)
          : Math.min((now - lastStepMs.current) / 1000, 1.5);
    lastStepMs.current = paused || reduced ? null : now;
    skipFrame.current = false;
    const state = snapRef.current;
    // An explicit map keeps front and back optical exposure independently controllable.
    const glass=transmissionRef.current;
    if(glass && renderScene.environment && glass.envMap!==renderScene.environment){
      glass.envMap=renderScene.environment;glass.needsUpdate=true;
    }

    stepCouncilMotion(
      state,
      { dt, reducedMotion: reduced, inspectedAgent: focused, paused },
      {
        onStateChange: (s) => callbacksRef.current.onStateChange?.(s),
        onVerifySubStageChange: (s, o, d) =>
          callbacksRef.current.onVerifySubStageChange?.(s, o, d),
      },
    );

    if (opticalRotor.current) opticalRotor.current.rotation.y = state.coreAngle;
    orbitPhaseRef.current = state.mainRingAngle;
    if (introLightRef.current) {
      const sweep = state.introPulseProgress;
      introLightRef.current.intensity = state.state === 'INTRO' ? Math.sin(Math.PI * sweep) * 2 : 0;
      introLightRef.current.position.set(-3 + sweep * 6, 2.3, 2.6);
    }
    frame.scene.environmentIntensity = 0.8 * (0.16 + 0.84 * state.sceneReveal);
    // Demand rendering still resolves short interaction transitions while continuous motion is stopped.
    if ((paused || reduced) && (state.state === 'VERIFY' && !paused || state.inspectWeights.some((w, i) => Math.abs(w - (AGENT_ORDER[i] === focused ? 1 : 0)) > 0.002))) invalidate();
    sampleRef.current.frames++;
    sampleRef.current.time += delta;
    if (sampleRef.current.time >= 0.25) {
      callbacksRef.current.onReportFps(Math.round(sampleRef.current.frames / sampleRef.current.time), JSON.stringify([state.mainRingAngle, state.gimbalAngle, state.coreAngle]));
      sampleRef.current = { time: 0, frames: 0 };
    }

    stepInstrumentScene(
      instRef.current,
      state,
      cameraRef.current,
      size,
      position,
      towardCamera,
      colors,
      coreLightRef.current,
      transmissionRef.current,
      callbacksRef.current.onUpdateLabel,
      paused ? 1 / 60 : dt,
      reduced,
    );
  });

  return (
    <>
      <CameraRig
        hero={props.layoutMode === 'hero'}
        enableZoom={Boolean(props.enableZoom)}
        pointer={pointer}
        paused={paused}
        active={active}
        reduced={reduced}
        selectedAgent={props.selectedAgent}
        orbitPhaseRef={orbitPhaseRef}
      />
      <Studio environment={environment} />
      <pointLight ref={introLightRef} color="#f0d9b5" intensity={0} distance={8} decay={2} />
      <primitive
        object={instrument.scene}
        dispose={null}
        onPointerOver={(e: { stopPropagation: () => void; object: THREE.Object3D; pointerType?: string }) => {
          if (!finePointer || e.pointerType === 'touch') return;
          let o: THREE.Object3D | null = e.object;
          while (o && !o.name.startsWith('Node_')) o = o.parent;
          if (o) {
            e.stopPropagation();
            props.onHoverAgent?.(o.name.slice(5));
          }
        }}
        onPointerOut={() => props.onHoverAgent?.(null)}
        onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
          let object: THREE.Object3D | null = e.object;
          while (object && !object.name.startsWith('Node_')) object = object.parent;
          if (object) { e.stopPropagation(); const name = object.name.slice(5); props.onSelectAgent(props.selectedAgent === name ? null : name); }
        }}
      />
      <group ref={opticalRotor} position={CORE_CENTER}>
      <mesh name="TransmissiveOpticalCore" geometry={instrument.optical.geometry} matrix={instrument.glassMatrix.clone().premultiply(new THREE.Matrix4().makeTranslation(-CORE_CENTER.x, -CORE_CENTER.y, -CORE_CENTER.z))} matrixAutoUpdate={false}>
        <MeshTransmissionMaterial
          ref={transmissionRef} background={opticalEnvironment} transmission={1}
          thickness={0.34} backside backsideThickness={0.04}
          samples={1} resolution={lowQuality ? 512 : size.width < 768 ? 512 : 1024} backsideResolution={lowQuality || size.width < 768 ? 256 : 512}
          color="#f6f2ea" roughness={0.02} ior={1.45}
          normalMap={crystalNormal} normalScale={crystalNormalScale}
          attenuationColor="#e5dbc9" attenuationDistance={6.5}
          envMapIntensity={1.45} backsideEnvMapIntensity={0.28}
          anisotropicBlur={0} chromaticAberration={0} distortion={0} temporalDistortion={0}
          clearcoat={0.65} clearcoatRoughness={0.05} transparent opacity={1}
        />
      </mesh>
      </group>
      {/* Internal warm optical amber caustic inside lower chalice focus */}
      <pointLight
        ref={coreLightRef}
        position={[CORE_CENTER.x + 0.06, CORE_CENTER.y - 0.34, CORE_CENTER.z + 0.14]}
        color="#ebd09e"
        intensity={4.2}
        distance={5.2}
        decay={2}
      />
      <ReflectionFloor />
    </>
  );
}

function OrbitalFallbackSvg({
  selectedAgent,
  onSelectAgent,
  reason,
}: {
  selectedAgent?: string;
  onSelectAgent: (name: string | null) => void;
  reason: string;
}) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#071117] text-center select-none">
      <svg viewBox="0 0 360 220" className="w-full max-w-[340px] h-auto" aria-hidden="true">
        <ellipse cx="180" cy="112" rx="145" ry="62" stroke="#D2B687" strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
        <ellipse cx="180" cy="108" rx="92" ry="48" transform="rotate(-24 180 108)" stroke="#3BAE9B" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
        <circle cx="180" cy="110" r="34" fill="#132632" stroke="#D2B687" strokeWidth="1.5" />
        <text x="180" y="114" textAnchor="middle" fill="#D2B687" fontSize="12" fontFamily="ui-monospace, monospace">
          CORE
        </text>
        {AGENT_ORDER.map((name, i) => {
          const angle = -Math.PI / 2 + (i * Math.PI * 2) / AGENT_ORDER.length;
          const x = 180 + Math.cos(angle) * 145;
          const y = 112 + Math.sin(angle) * 62;
          const active = selectedAgent === name;
          return (
            <g key={name}>
              <line x1="180" y1="110" x2={x} y2={y} stroke="#D2B687" strokeOpacity="0.28" />
              <circle cx={x} cy={y} r={active ? 11 : 8} fill={active ? '#D2B687' : '#101E28'} stroke="#D2B687" strokeWidth="1.5" />
            </g>
          );
        })}
      </svg>
      <p className="text-xs font-mono text-[#A8B1B7] mt-2">{reason}</p>
      <div className="flex flex-wrap justify-center gap-1.5 mt-3">
        {AGENT_ORDER.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onSelectAgent(selectedAgent === name ? null : name)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
              selectedAgent === name
                ? 'bg-[#D2B687] text-[#060F14] border-[#D2B687] font-semibold'
                : 'bg-[#0D1B24] text-[#CBD2D5] border-white/15 hover:border-[#D2B687]/50'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function NegotiationCore(props: NegotiationCoreProps) {
  const container = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [lowQuality, setLowQuality] = useState(false);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const slowFrames = useRef(0);
  const finePointer = useSyncExternalStore(subscribeFinePointer, hasFinePointer, () => false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.01 });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const labelsMap = useRef<(HTMLButtonElement | null)[]>([]);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const supported = useSyncExternalStore(emptySubscribe, webGLAvailable, () => true);
  const reduced = useSyncExternalStore(subscribeMotion, motionDisabled, () => false);
  const active = useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
  const focus = props.hoveredAgent ?? hovered;

  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      setReady(true);
    };
    el.addEventListener('webglcontextlost', onLost);
    el.addEventListener('webglcontextrestored', onRestored);
    return () => {
      el.removeEventListener('webglcontextlost', onLost);
      el.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [ready]);

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const updateLabel = (i: number, x: number, y: number, appear: number, zIndex: number, depthFade: number) => {
    const label = labelsMap.current[i];
    if (!label) return;
    label.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    label.style.opacity = String(appear * depthFade);
    label.style.zIndex = String(zIndex);
    label.style.visibility = appear > 0.01 ? 'visible' : 'hidden';
  };

  const reportFps = (fps: number, phases: string) => {
    if (canvasElRef.current) {
      canvasElRef.current.dataset.renderFps = String(fps);
      canvasElRef.current.dataset.motionPhases = phases;
      if (!paused && !reduced && active && inView) {
        slowFrames.current = fps < 42 ? slowFrames.current + 1 : 0;
        if (slowFrames.current >= 3 && !lowQuality) setLowQuality(true);
      }
    }
  };

  const canRender3D = supported && !renderError && !contextLost;

  return (
    <div ref={container} className={`relative ${props.className || ''}`} data-layout={props.layoutMode} data-motion={reduced ? 'reduced' : paused ? 'paused' : 'running'} data-rendering={active && inView ? 'active' : 'suspended'} data-quality={lowQuality ? 'adaptive' : 'full'}
      onPointerMove={(event) => {
        if (!finePointer || event.pointerType === 'touch' || reduced || paused) return;
        const rect = event.currentTarget.getBoundingClientRect();
        pointer.current.x = THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
        pointer.current.y = THREE.MathUtils.clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
      }}
      onPointerLeave={() => { pointer.current.x = 0; pointer.current.y = 0; }}>

      {canRender3D ? (
        <WebGLErrorBoundary onError={() => setRenderError(true)}>
          <Canvas
            style={{ width: '100%', height: '100%', display: 'block' }}
            shadows={{ type: THREE.PCFShadowMap }}
            dpr={lowQuality ? 1 : [1, 1.5]}
            frameloop={!active || !inView ? 'never' : paused || reduced ? 'demand' : 'always'}
            camera={{ near: 0.1, far: 100, position: [0, 3.2, 31.84], fov: 12 }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.18,
            }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x081218, 1);
              canvasElRef.current = gl.domElement;
            }}
          >
            <Suspense fallback={null}>
              <Instrument
                {...props}
                hoveredAgent={focus}
                onHoverAgent={(name) => {
                  setHovered(name);
                  props.onHoverAgent?.(name);
                }}
                onUpdateLabel={updateLabel}
                onReportFps={reportFps}
                onReady={handleReady}
                reduced={reduced}
                active={active && inView}
                paused={paused}
                pointer={pointer}
                lowQuality={lowQuality}
                finePointer={finePointer}
              />
            </Suspense>
          </Canvas>
          {!ready && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 flex flex-col items-center justify-center bg-[#071117]/90 pointer-events-none z-10 gap-2"
            >
              <div className="w-7 h-7 rounded-full border-2 border-[#D2B687]/30 border-t-[#D2B687] animate-spin" />
              <span className="text-[11px] font-mono text-[#A8B1B7] tracking-widest uppercase">
                Initializing 3D Council...
              </span>
            </div>
          )}
        </WebGLErrorBoundary>
      ) : (
        <OrbitalFallbackSvg
          selectedAgent={props.selectedAgent}
          onSelectAgent={props.onSelectAgent}
          reason={
            contextLost
              ? 'GPU context temporarily paused — interactive schematic active.'
              : 'Interactive WebGL unavailable — explore the seven council specialists below.'
          }
        />
      )}
      {canRender3D && (
        <button
          className="council-motion-control"
          type="button"
          aria-label={reduced ? 'Reduced motion enabled' : paused ? 'Resume animation' : 'Pause animation'}
          aria-pressed={paused}
          disabled={reduced}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          {reduced ? 'Reduced motion' : paused ? 'Resume motion' : 'Pause motion'}
        </button>
      )}
      {canRender3D && (
        <div className="council-node-labels" aria-label="Interactive council specialists">
          {AGENT_ORDER.map((name, i) => (
            <button
              key={name}
              ref={(el) => {
                labelsMap.current[i] = el;
              }}
              type="button"
              aria-label={`${name} — ${NODE_ROLES[name]}`}
              aria-pressed={props.selectedAgent === name}
              className={`council-node-label ${focus === name || props.selectedAgent === name ? 'is-active' : ''}`}
              onClick={() => props.onSelectAgent(props.selectedAgent === name ? null : name)}
              onMouseEnter={() => {
                if (!finePointer) return;
                setHovered(name);
                props.onHoverAgent?.(name);
              }}
              onMouseLeave={() => {
                setHovered(null);
                props.onHoverAgent?.(null);
              }}
              onFocus={() => {
                if (!finePointer) return;
                setHovered(name);
                props.onHoverAgent?.(name);
              }}
              onBlur={() => {
                setHovered(null);
                props.onHoverAgent?.(null);
              }}
            >
              {name}
              {(focus === name || props.selectedAgent === name || (props.showLabels && props.layoutMode !== 'centered')) && (
                <span role={focus === name || props.selectedAgent === name ? 'tooltip' : undefined}>
                  {focus === name || props.selectedAgent === name ? NODE_PURPOSES[name] : NODE_ROLES[name]}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
