import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyCameraRig } from '@/components/three/councilCamera';
import { AGENT_ORDER } from '@/components/three/councilGeometry';

type Node = { name: string; mesh?: number; translation?: [number, number, number]; children?: number[] };
const data = readFileSync(new URL('../../public/models/chanakya-council.glb', import.meta.url));
const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString()) as { nodes: Node[]; meshes: unknown[] };

describe('Exported Blender council asset', () => {
  it('contains seven unique specialists and separate manufactured assemblies', () => {
    expect(gltf.nodes.filter(n => n.name.startsWith('Node_')).map(n => n.name.slice(5)).sort()).toEqual([...AGENT_ORDER].sort());
    for (const name of ['Base', 'Axle', 'Orbit', 'Meridian', 'Core', 'Engravings']) {
      expect(gltf.nodes.find(n => n.name === name)?.children?.length).toBeGreaterThan(0);
    }
    expect(gltf.nodes.find(n => n.name === 'Broad_titanium_dial')?.mesh).toBeTypeOf('number');
    expect(gltf.nodes.find(n => n.name === 'Tapered_meridian_ribbon')?.mesh).toBeTypeOf('number');
  });
  it('keeps the actual GLB node housings inside desktop and mobile viewports', () => {
    for (const [width,height,hero] of [[1586,992,true],[1586,1024,true],[1920,1080,true],[1440,900,true],[390,400,false],[768,490,false]] as const) {
      const cam = new THREE.PerspectiveCamera(45,width/height,.1,100);
      applyCameraRig(cam,width,height,hero);cam.updateMatrixWorld();
      for (const name of AGENT_ORDER) {
        const n=gltf.nodes.find(n=>n.name==='Node_'+name)!;
        const center=new THREE.Vector3(...n.translation!);
        for (const offset of [[-.28,0,0],[.28,0,0],[0,.28,0],[0,-.35,0]]) {
          const p=center.clone().add(new THREE.Vector3(...offset)).project(cam);
          expect(Math.abs(p.x),`${name} at ${width}px`).toBeLessThan(.99);
          expect(Math.abs(p.y),`${name} at ${height}px`).toBeLessThan(.99);
        }
      }
    }
  });
});
