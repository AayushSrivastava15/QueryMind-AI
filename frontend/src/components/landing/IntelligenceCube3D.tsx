import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const FULL_ROTATION_SECONDS = 40;
const INITIAL_Y_ANGLE = Math.PI / 4;

type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth < 768) return 'mobile';
  if (window.innerWidth < 1024) return 'tablet';
  return 'desktop';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useViewportTier(): ViewportTier {
  const [tier, setTier] = useState<ViewportTier>(getViewportTier);

  useEffect(() => {
    const check = () => setTier(getViewportTier());
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return tier;
}

function createCanvasTexture(
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    draw(ctx, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function drawFaceBezel(
  ctx: CanvasRenderingContext2D,
  s: number,
  tint = 'rgba(232, 240, 255, 0.28)'
) {
  const pad = 64;
  const radius = 58;
  const w = s - pad * 2;
  const h = s - pad * 2;

  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pad + radius, pad);
  ctx.lineTo(pad + w - radius, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + radius);
  ctx.lineTo(pad + w, pad + h - radius);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - radius, pad + h);
  ctx.lineTo(pad + radius, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - radius);
  ctx.lineTo(pad, pad + radius);
  ctx.quadraticCurveTo(pad, pad, pad + radius, pad);
  ctx.closePath();
  ctx.stroke();

  // Subtle corner silver highlights
  const tick = 28;
  ctx.strokeStyle = 'rgba(246, 250, 255, 0.56)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pad + radius, pad);
  ctx.lineTo(pad + radius + tick, pad);
  ctx.moveTo(pad, pad + radius);
  ctx.lineTo(pad, pad + radius + tick);

  ctx.moveTo(pad + w - radius - tick, pad);
  ctx.lineTo(pad + w - radius, pad);
  ctx.moveTo(pad + w, pad + radius);
  ctx.lineTo(pad + w, pad + radius + tick);

  ctx.moveTo(pad + radius, pad + h);
  ctx.lineTo(pad + radius + tick, pad + h);
  ctx.moveTo(pad, pad + h - radius - tick);
  ctx.lineTo(pad, pad + h - radius);

  ctx.moveTo(pad + w - radius - tick, pad + h);
  ctx.lineTo(pad + w - radius, pad + h);
  ctx.moveTo(pad + w, pad + h - radius - tick);
  ctx.lineTo(pad + w, pad + h - radius);
  ctx.stroke();
  ctx.restore();
}

function createQueryMindFaceTexture(): THREE.CanvasTexture {
  return createCanvasTexture((ctx, s) => {
    const bg = ctx.createRadialGradient(s * 0.5, s * 0.48, 28, s * 0.5, s * 0.5, s * 0.48);
    bg.addColorStop(0, 'rgba(244, 248, 255, 0.22)');
    bg.addColorStop(0.65, 'rgba(196, 214, 244, 0.06)');
    bg.addColorStop(1, 'rgba(220, 230, 255, 0.0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    drawFaceBezel(ctx, s, 'rgba(235, 242, 255, 0.3)');

    // Crisp white isometric cube emblem centered above wordmark
    const cx = s * 0.5;
    const cy = s * 0.36;
    const r = 148;
    const pts = (angleDeg: number, rad = r): [number, number] => {
      const a = (angleDeg * Math.PI) / 180;
      return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
    };

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 24;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(235, 244, 255, 0.8)';
    ctx.shadowBlur = 28;

    ctx.beginPath();
    const pTop = pts(-90);
    const pTR = pts(-30);
    const pBR = pts(30);
    const pBot = pts(90);
    const pBL = pts(150);
    const pTL = pts(210);
    ctx.moveTo(pTop[0], pTop[1]);
    ctx.lineTo(pTR[0], pTR[1]);
    ctx.lineTo(pBR[0], pBR[1]);
    ctx.lineTo(pBot[0], pBot[1]);
    ctx.lineTo(pBL[0], pBL[1]);
    ctx.lineTo(pTL[0], pTL[1]);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pTL[0], pTL[1]);
    ctx.lineTo(cx, cy);
    ctx.lineTo(pTR[0], pTR[1]);
    ctx.moveTo(cx, cy);
    ctx.lineTo(pBot[0], pBot[1]);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(235, 244, 255, 0.65)';
    ctx.shadowBlur = 22;
    ctx.font = '600 108px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('QueryMind AI', cx, s * 0.69);
    ctx.restore();
  });
}

function createOracleFaceTexture(): THREE.CanvasTexture {
  return createCanvasTexture((ctx, s) => {
    const sheen = ctx.createRadialGradient(s * 0.5, s * 0.5, 36, s * 0.5, s * 0.5, s * 0.48);
    sheen.addColorStop(0, 'rgba(242, 59, 48, 0.22)');
    sheen.addColorStop(0.55, 'rgba(220, 232, 255, 0.04)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, s, s);

    drawFaceBezel(ctx, s, 'rgba(232, 240, 255, 0.26)');

    // Clean bright ORACLE wordmark matching reference
    ctx.save();
    ctx.fillStyle = '#F23B30';
    ctx.shadowColor = 'rgba(242, 59, 48, 0.72)';
    ctx.shadowBlur = 32;
    ctx.font = '700 154px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const word = 'ORACLE';
    const spacing = 16;
    const widths = [...word].map((ch) => ctx.measureText(ch).width);
    const totalWidth = widths.reduce((a, b) => a + b, 0) + spacing * (word.length - 1);
    let cursorX = (s - totalWidth) / 2;
    for (let i = 0; i < word.length; i += 1) {
      const ch = word[i];
      ctx.fillText(ch, cursorX + widths[i] / 2, s * 0.5);
      cursorX += widths[i] + spacing;
    }
    ctx.restore();
  });
}

function createPostgresFaceTexture(): THREE.CanvasTexture {
  return createCanvasTexture((ctx, s) => {
    const sheen = ctx.createRadialGradient(s * 0.5, s * 0.44, 36, s * 0.5, s * 0.5, s * 0.48);
    sheen.addColorStop(0, 'rgba(98, 174, 232, 0.26)');
    sheen.addColorStop(0.55, 'rgba(220, 232, 255, 0.04)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, s, s);

    drawFaceBezel(ctx, s, 'rgba(232, 240, 255, 0.26)');

    // Crisp PostgreSQL elephant emblem cleanly centered above wordmark
    ctx.save();
    ctx.translate(s * 0.5 - 178, s * 0.14);
    ctx.scale(5.55, 5.55);
    ctx.shadowColor = 'rgba(116, 192, 248, 0.72)';
    ctx.shadowBlur = 26;

    const body = new Path2D(
      'M32 10c-9.8 0-17.6 5.3-18.8 14.3-.9 6.6 2.1 12.6 5.8 15.8 1.5 1.3 2.3 3.2 2.2 5.2l-.3 5.2c-.1 2.1 1.5 3.8 3.6 3.8 2 0 3.7-1.6 3.7-3.6l.1-5.6c0-.8.7-1.5 1.5-1.4 1.3.1 2.7.2 4.1.1 2.7 4.7 6.8 9.2 11.4 8.2 3.1-.7 4.5-3.4 4.1-6.5-.5-3.4-2.8-5.1-3.4-8.1-.5-2.6 1.2-4.6 3.1-7.4 2.4-3.5 3.3-8.6 1.6-13.5C48.7 13.7 41.3 10 32 10z'
    );
    ctx.fillStyle = '#3F82B8';
    ctx.fill(body);
    ctx.strokeStyle = '#9ED2F7';
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke(body);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#F4F9FE';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M23.5 18.2c-3.8 1.5-6.2 5.6-5.8 10.7.4 5 3.6 8.3 6.8 9.7'));
    ctx.stroke(new Path2D('M40.5 18.2c3.8 1.5 6.4 5.4 5.9 10.5-.4 4.3-2.6 7.5-5.6 9.1'));
    ctx.stroke(new Path2D('M26.5 23.5c3.5-1.2 7.5-1.2 11 0'));
    ctx.stroke(new Path2D('M32 23.2v18.2c0 2.5 1.3 4.8 3.2 6.3'));

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(26.5, 27.2, 2.0, 0, Math.PI * 2);
    ctx.arc(37.5, 27.2, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(200, 228, 255, 0.56)';
    ctx.shadowBlur = 20;
    ctx.font = '600 112px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PostgreSQL', s * 0.5, s * 0.69);
    ctx.restore();
  });
}

function createBottomGridTexture(): THREE.CanvasTexture {
  return createCanvasTexture((ctx, s) => {
    drawFaceBezel(ctx, s, 'rgba(232, 240, 255, 0.22)');
    ctx.strokeStyle = 'rgba(232, 240, 255, 0.14)';
    ctx.lineWidth = 2;
    const step = 128;
    for (let i = step; i < s; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 92);
      ctx.lineTo(i, s - 92);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(92, i);
      ctx.lineTo(s - 92, i);
      ctx.stroke();
    }
  });
}

function createBottomFlareTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 4, half, half, half * 0.72);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.18, 'rgba(235, 244, 255, 0.52)');
    grad.addColorStop(0.42, 'rgba(210, 226, 255, 0.36)');
    grad.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function CameraRig({ tier }: { tier: ViewportTier }) {
  const { camera } = useThree();

  useEffect(() => {
    const camY = 3.25;
    const camZ = tier === 'mobile' ? 7.6 : 6.7;
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, tier]);

  return null;
}

interface SceneProps {
  reducedMotion: boolean;
  tier: ViewportTier;
}

function CubeScene({ reducedMotion, tier }: SceneProps) {
  const cubeRef = useRef<THREE.Group>(null);
  const internalLightRef = useRef<THREE.PointLight>(null);

  const sceneScale = tier === 'desktop' ? 1.0 : tier === 'tablet' ? 0.72 : 0.88;

  const textures = useMemo(() => {
    return {
      queryMind: createQueryMindFaceTexture(),
      oracle: createOracleFaceTexture(),
      postgres: createPostgresFaceTexture(),
      bottomGrid: createBottomGridTexture(),
      flare: createBottomFlareTexture(),
    };
  }, []);

  const particleGeometry = useMemo(() => {
    const count = tier === 'mobile' ? 12 : 24;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 2.85 + (i % 3) * 0.28;
      const height = Math.sin(i * 2.3) * 0.52;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = height;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [tier]);

  useEffect(() => {
    return () => {
      textures.queryMind.dispose();
      textures.oracle.dispose();
      textures.postgres.dispose();
      textures.bottomGrid.dispose();
      textures.flare.dispose();
      particleGeometry.dispose();
    };
  }, [textures, particleGeometry]);

  const elapsedRef = useRef(0);

  useFrame((_state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    elapsedRef.current += clampedDelta;

    if (cubeRef.current) {
      if (reducedMotion) {
        cubeRef.current.rotation.set(0, INITIAL_Y_ANGLE, 0);
      } else {
        // Pure smooth linear continuous Y-axis rotation (40s per revolution)
        cubeRef.current.rotation.y += clampedDelta * ((Math.PI * 2) / FULL_ROTATION_SECONDS);
        cubeRef.current.rotation.x = 0;
        cubeRef.current.rotation.z = 0;
      }
      cubeRef.current.position.set(0, 0, 0);
    }

    if (internalLightRef.current && !reducedMotion) {
      internalLightRef.current.intensity = 3.2 + Math.sin(elapsedRef.current * 1.1) * 0.3;
    }
  });

  const faceOffset = 1.088;
  const faceSize = 1.82;
  const ringRadius = 2.62;

  return (
    <>
      <CameraRig tier={tier} />

      {/* Bright studio silver & rim lighting */}
      <ambientLight intensity={0.48} color="#E6EEFF" />
      <directionalLight position={[5.2, 7.2, 6.2]} intensity={2.4} color="#FFFFFF" />
      <directionalLight position={[-6.2, 3.0, -3.5]} intensity={1.75} color="#D8E6FF" />
      <directionalLight position={[0, 4.0, -6.5]} intensity={2.1} color="#F2F6FF" />

      {/* Procedural offline studio silver softboxes */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#FFFFFF"
          scale={[10, 4.8, 1]}
          position={[0, 6.8, 1.8]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#E6EEFF"
          scale={[4.8, 8.5, 1]}
          position={[-6.2, 2.0, 2.4]}
          rotation={[0, Math.PI / 2.6, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#D8E4F8"
          scale={[4.8, 8.0, 1]}
          position={[6.2, 2.0, 2.2]}
          rotation={[0, -Math.PI / 2.6, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#FFFFFF"
          scale={[9, 3.4, 1]}
          position={[0, 4.8, 6.2]}
          rotation={[-Math.PI / 6, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.8}
          color="#E0EBFF"
          scale={8.5}
          position={[0, -4.6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Single parent group positioned at exact world origin (0, 0, 0) */}
      <group name="hero-scene-root" position={[0, 0, 0]} scale={sceneScale}>
        {/* Rotating true-cube child group centered strictly at (0, 0, 0) */}
        <group
          ref={cubeRef}
          name="intelligence-cube"
          position={[0, 0, 0]}
          rotation={[0, INITIAL_Y_ANGLE, 0]}
        >
          {/* Bright soft white internal illumination */}
          <pointLight
            ref={internalLightRef}
            position={[0, 0, 0]}
            intensity={3.2}
            distance={6.5}
            decay={2}
            color="#FFFFFF"
          />

          {/* Layer 1: Inner luminous white core */}
          <RoundedBox args={[1.16, 1.16, 1.16]} radius={0.07} smoothness={4}>
            <meshStandardMaterial
              color="#EEF4FF"
              emissive="#FFFFFF"
              emissiveIntensity={0.65}
              roughness={0.3}
              metalness={0.15}
              transparent
              opacity={0.45}
            />
          </RoundedBox>

          {/* Layer 2: Mid brushed silver-slate core */}
          <RoundedBox args={[1.54, 1.54, 1.54]} radius={0.09} smoothness={5}>
            <meshStandardMaterial
              color="#1A212E"
              metalness={0.85}
              roughness={0.24}
              emissive="#2D3A52"
              emissiveIntensity={0.75}
              depthWrite
            />
            <Edges scale={1.005} threshold={15} color="#DCE8FF" />
          </RoundedBox>

          {/* Layer 3: Outer frosted smoked-glass shell with luminous silver-white edges */}
          <RoundedBox args={[2.16, 2.16, 2.16]} radius={0.14} smoothness={8}>
            <meshPhysicalMaterial
              color="#232A38"
              metalness={0.22}
              roughness={0.16}
              clearcoat={1}
              clearcoatRoughness={0.08}
              reflectivity={1}
              ior={1.5}
              specularIntensity={1.3}
              specularColor="#FFFFFF"
              transparent
              opacity={0.74}
              envMapIntensity={2.6}
            />
            <Edges scale={1.004} threshold={15} color="#F4F8FF" />
            <Edges scale={1.012} threshold={15} color="#C8DCFF" />
          </RoundedBox>

          {/* Top face (+Y): QueryMind AI identity oriented toward isometric camera */}
          <mesh position={[0, faceOffset, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 4]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.queryMind}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Bottom face (-Y): Subtle silver etched grid */}
          <mesh position={[0, -faceOffset, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.bottomGrid}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Front-left (-X) & opposite (+X): Oracle */}
          <mesh position={[-faceOffset, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.oracle}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[faceOffset, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.oracle}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Front-right (+Z) & opposite (-Z): PostgreSQL */}
          <mesh position={[0, 0, faceOffset]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.postgres}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, -faceOffset]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[faceSize, faceSize]} />
            <meshBasicMaterial
              map={textures.postgres}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Single crisp symmetrical orbital ring with 2 glowing orbital nodes */}
        <group name="orbital-rings" position={[0, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[ringRadius, 0.011, 16, 160]} />
            <meshStandardMaterial
              color="#E8F0FF"
              metalness={0.92}
              roughness={0.14}
              emissive="#B8CCF0"
              emissiveIntensity={0.45}
              transparent
              opacity={0.55}
              depthTest
              depthWrite
            />
          </mesh>
          <mesh position={[-ringRadius, 0, 0]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshBasicMaterial color="#F5F8FF" />
          </mesh>
          <mesh position={[ringRadius, 0, 0]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshBasicMaterial color="#F5F8FF" />
          </mesh>
        </group>

        {/* Subtle ambient particles */}
        <points name="ambient-particles" geometry={particleGeometry}>
          <pointsMaterial
            color="#E4EEFF"
            size={tier === 'mobile' ? 0.048 : 0.04}
            sizeAttenuation
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </points>

        {/* Signature bright crystalline white flare at bottom vertex */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.62, 0]}>
          <planeGeometry args={[5.8, 5.8]} />
          <meshBasicMaterial
            map={textures.flare}
            transparent
            opacity={0.95}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </>
  );
}

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Gracefully show smoked-glass fallback asset when WebGL fails.
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGL(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  if (!('WebGLRenderingContext' in window) || /jsdom/i.test(navigator.userAgent)) return false;
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function IntelligenceCube3D() {
  const reducedMotion = usePrefersReducedMotion();
  const tier = useViewportTier();
  const [webglAvailable] = useState(detectWebGL);

  const fallback = (
    <div className="relative flex h-full w-full items-center justify-center">
      <img
        src="/assets/smoked-glass-cube.jpg"
        alt="QueryMind AI intelligence cube"
        className="max-h-[92%] w-auto object-contain opacity-90"
        style={{
          maskImage: 'radial-gradient(circle at center, black 56%, transparent 82%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black 56%, transparent 82%)',
        }}
      />
    </div>
  );

  if (!webglAvailable) {
    return fallback;
  }

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div
        className="h-full w-full"
        role="img"
        aria-label="Interactive 3D QueryMind AI smoked-glass metallic cube featuring Oracle and PostgreSQL faces"
      >
        <Canvas
          dpr={tier === 'mobile' ? [1, 1.5] : [1, 2]}
          camera={{ position: [0, 3.25, tier === 'mobile' ? 7.6 : 6.7], fov: 32 }}
          gl={{
            antialias: true,
            alpha: true,
            premultipliedAlpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.18,
          }}
          onCreated={({ gl, camera }) => {
            gl.setClearColor(0x000000, 0);
            camera.lookAt(0, 0, 0);
          }}
          style={{ background: 'transparent' }}
        >
          <CubeScene reducedMotion={reducedMotion} tier={tier} />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
