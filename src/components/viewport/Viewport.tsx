'use client';

import { Suspense, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, OrbitControls, TransformControls } from '@react-three/drei';
import * as THREE from 'three';
import { Rig, jointObjects } from './Rig';
import { useStudioStore } from '@/store/useStudioStore';
import type { JointId } from '@/utils/rig/rig';

function ClearController({ transparent, background }: { transparent: boolean; background: string }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.setClearColor(background, transparent ? 0 : 1);
    scene.background = transparent ? null : new THREE.Color(background);
    scene.fog = transparent ? null : new THREE.Fog(background, 9, 22);
  }, [background, gl, scene, transparent]);
  return null;
}

const LIGHTING: Record<string, { background: string; ambient: number; key: number; rim: number }> = {
  dramatic: { background: '#101722', ambient: 0.65, key: 2.7, rim: 3.4 },
  daylight: { background: '#18232c', ambient: 1.1, key: 2.1, rim: 1.2 },
  cyber: { background: '#090e19', ambient: 0.35, key: 1.4, rim: 4.5 },
};

export function Viewport({ onCanvasReady }: { onCanvasReady: (canvas: HTMLCanvasElement) => void }) {
  const [activeObject, setActiveObject] = useState<THREE.Group | undefined>();
  const selectedJoint = useStudioStore((state) => state.selectedJoint);
  const tool = useStudioStore((state) => state.tool);
  const orbitEnabled = useStudioStore((state) => state.orbitEnabled);
  const setOrbitEnabled = useStudioStore((state) => state.setOrbitEnabled);
  const setPose = useStudioStore((state) => state.setPose);
  const commitHistory = useStudioStore((state) => state.commitHistory);
  const autoKey = useStudioStore((state) => state.autoKey);
  const aspect = useStudioStore((state) => state.aspect);
  const cameraFov = useStudioStore((state) => state.cameraFov);
  const lighting = useStudioStore((state) => state.lighting);
  const preview = useStudioStore((state) => state.preview);
  const exportTransparent = useStudioStore((state) => state.exportTransparent);
  const light = LIGHTING[lighting] ?? LIGHTING.dramatic;

  useEffect(() => { setActiveObject(jointObjects.get(selectedJoint)); }, [selectedJoint]);
  useEffect(() => {
    const update = () => setActiveObject(jointObjects.get(selectedJoint));
    const timer = window.setTimeout(update, 30);
    return () => window.clearTimeout(timer);
  }, [selectedJoint]);

  const frameStyle: CSSProperties = aspect === '9:16'
    ? { width: 'auto', height: 'min(100%, 74vh)', aspectRatio: '9 / 16', maxWidth: '100%' }
    : aspect === '1:1'
      ? { width: 'auto', height: 'min(100%, 74vh)', aspectRatio: '1 / 1', maxWidth: '100%' }
      : { width: 'min(100%, calc(74vh * 16 / 9))', height: 'auto', aspectRatio: '16 / 9', maxHeight: '100%' };

  return (
    <div className="viewport-frame" style={frameStyle}>
      <Canvas
        shadows
        dpr={[1, 1.8]}
        camera={{ position: [3.7, 2.8, 5.4], fov: cameraFov, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        onCreated={({gl}) => { gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.setClearColor(light.background, exportTransparent ? 0 : 1); onCanvasReady(gl.domElement); }}
      >
        <ClearController transparent={exportTransparent} background={light.background} />
        <ambientLight intensity={light.ambient} />
        <spotLight position={[4, 7, 5]} angle={0.42} penumbra={0.78} intensity={light.key} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.00015} />
        <directionalLight position={[-4, 4, -3]} intensity={light.rim} color={lighting === 'cyber' ? '#h8a7dff' : '#b9dcff'} />
        <pointLight position={[0, 2.8, -2]} intensity={lighting === 'dramatic' ? 1.1 : 0.55} color="#a3c4ff" />
        <Rig />
        <ContactShadows position={[0, 0.025, 0]} opacity={0.45} scale={5.5} blur={2.4} far={3} resolution={512} />
        <Suspense fallback={null}><Environment preset="studio" resolution={256} /></Suspense>
        {!preview && <Grid position={[0, 0.012, 0]} args={[16, 16]} cellSize={0.25} cellThickness={0.45} cellColor="#3a4a5c" sectionSize={1} sectionThickness={0.8} sectionColor="#596c81" fadeDistance={12} infiniteGrid />}
        {activeObject && !preview && (
          <TransformControls
            object={activeObject}
            mode={tool}
            size={0.8}
            onMouseDown={() => { commitHistory(); setOrbitEnabled(false); }}
            onMouseUp={() => {
              const object = jointObjects.get(selectedJoint);
              if (object) setPose(selectedJoint as JointId, { position: [object.position.x, object.position.y, object.position.z], rotation: [object.rotation.x, object.rotation.y, object.rotation.z] });
              setOrbitEnabled(true); if (autoKey) useStudioStore.getState().addKeyframe(selectedJoint);
            }}
            onObjectChange={() => {
              const object = jointObjects.get(selectedJoint);
              if (object) setPose(selectedJoint as JointId, { position: [object.position.x, object.position.y, object.position.z], rotation: [object.rotation.x, object.rotation.y, object.rotation.z] });
            }}
          />
        )}
        <OrbitControls makeDefault enabled={orbitEnabled} target={[0, 1.1, 0]} minDistance={2.3} maxDistance={11} maxPolarAngle={Math.PI * 0.48} enableDamping dampingFactor={0.08} />
      </Canvas>
      <div className="viewport-corner-label"><span className="live-dot" /> LIVE VIEWPORT <span className="corner-separator">/</span> PERSPECTIVE</div>
      <div className="viewport-axis"><span>X</span><span>Y</span><span>Z</span></div>
    </div>
  );
}
