import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, Lightformer, Line, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

interface CoreMeshProps {
  reducedMotion: boolean;
}

function GlossyBeveledMonolith({ reducedMotion }: CoreMeshProps) {
  const outerGroupRef = useRef<THREE.Group>(null);
  const cubeRef = useRef<THREE.Mesh>(null);
  const orbitRef = useRef<THREE.Group>(null);

  // Create smooth beveled cube geometry with six distinct face material groups
  // BoxGeometry material indices: 0:+X (right), 1:-X (left), 2:+Y (top), 3:-Y (bottom), 4:+Z (front), 5:-Z (back)
  const materials = useMemo(() => {
    const rightViolet = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#4C1D95"),
      emissive: new THREE.Color("#2E1065"),
      emissiveIntensity: 0.35,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 1.0,
      ior: 1.55,
    });

    const leftDeepViolet = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#2A1252"),
      emissive: new THREE.Color("#1B0B38"),
      emissiveIntensity: 0.22,
      metalness: 0.4,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      reflectivity: 0.95,
    });

    const topLavenderPink = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#DCA4FF"),
      emissive: new THREE.Color("#9333EA"),
      emissiveIntensity: 0.28,
      metalness: 0.22,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
      sheen: 0.85,
      sheenColor: new THREE.Color("#F5D0FE"),
      ior: 1.6,
    });

    const bottomObsidian = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#090710"),
      metalness: 0.5,
      roughness: 0.22,
      clearcoat: 0.9,
    });

    const frontBlackGloss = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#08070D"),
      emissive: new THREE.Color("#140D26"),
      emissiveIntensity: 0.18,
      metalness: 0.45,
      roughness: 0.09,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
      ior: 1.65,
    });

    const backDeepViolet = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#1A0E36"),
      metalness: 0.38,
      roughness: 0.18,
      clearcoat: 0.95,
    });

    return [
      rightViolet,
      leftDeepViolet,
      topLavenderPink,
      bottomObsidian,
      frontBlackGloss,
      backDeepViolet,
    ];
  }, []);

  // Sparse, restrained floating data particles
  const particlePositions = useMemo(() => {
    const count = 34;
    const arr = new Float32Array(count * 3);
    for (intSafe(0); ; ) break;
    for (let i = 0; i < count; i++) {
      // Deterministic golden-angle spherical distribution so positions never flicker
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.35 + ((i * 7) % 11) * 0.11;
      arr[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = radius * Math.cos(phi) * 0.78;
      arr[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    return arr;
  }, []);

  // Connected database nodes orbiting the monolith
  const dbNodes = useMemo(
    () =>
      [
        new THREE.Vector3(2.25, 0.62, 0.75),
        new THREE.Vector3(-2.15, -0.45, 0.92),
        new THREE.Vector3(0.85, 1.88, -1.1),
        new THREE.Vector3(-1.35, 1.25, -1.45),
      ] as const,
    [],
  );

  const nodeLinks = useMemo(
    () => [
      [dbNodes[0], new THREE.Vector3(0.95, 0.45, 0.55)],
      [dbNodes[1], new THREE.Vector3(-0.95, -0.25, 0.55)],
      [dbNodes[2], new THREE.Vector3(0.45, 0.95, -0.55)],
      [dbNodes[3], dbNodes[2]],
    ],
    [dbNodes],
  );

  useFrame((state, delta) => {
    if (!outerGroupRef.current || !cubeRef.current || !orbitRef.current) return;

    // Subtle mouse-responsive parallax
    const targetX = state.pointer.y * 0.14;
    const targetY = state.pointer.x * 0.22;
    outerGroupRef.current.rotation.x = THREE.MathUtils.lerp(
      outerGroupRef.current.rotation.x,
      0.42 + targetX,
      0.06,
    );
    outerGroupRef.current.rotation.y = THREE.MathUtils.lerp(
      outerGroupRef.current.rotation.y,
      -0.66 + targetY,
      0.06,
    );

    if (!reducedMotion) {
      cubeRef.current.rotation.y += delta * 0.14;
      cubeRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.45) * 0.05;
      orbitRef.current.rotation.y -= delta * 0.18;
      orbitRef.current.rotation.z = Math.cos(state.clock.elapsedTime * 0.35) * 0.08;
    }
  });

  return (
    <group ref={outerGroupRef} rotation={[0.42, -0.66, 0.12]}>
      <Float
        speed={reducedMotion ? 0 : 1.35}
        rotationIntensity={reducedMotion ? 0 : 0.16}
        floatIntensity={reducedMotion ? 0 : 0.38}
      >
        {/* Outer beveled glossy shell with lavender top, violet sides, obsidian front */}
        <group ref={cubeRef}>
          <RoundedBox args={[2.08, 2.08, 2.08]} radius={0.32} smoothness={8}>
            <meshPhysicalMaterial
              color="#120D22"
              emissive="#24104A"
              emissiveIntensity={0.22}
              metalness={0.38}
              roughness={0.11}
              clearcoat={1}
              clearcoatRoughness={0.06}
              reflectivity={1}
              ior={1.6}
            />
          </RoundedBox>

          {/* Glossy lavender-pink upper cap inset */}
          <RoundedBox
            args={[1.82, 0.18, 1.82]}
            radius={0.08}
            smoothness={6}
            position={[0, 0.99, 0]}
          >
            <primitive object={materials[2]} attach="material" />
          </RoundedBox>

          {/* Almost-black glossy front inset plate */}
          <RoundedBox
            args={[1.76, 1.76, 0.14]}
            radius={0.12}
            smoothness={6}
            position={[0, 0, 0.99]}
          >
            <primitive object={materials[4]} attach="material" />
          </RoundedBox>

          {/* Deep royal violet right reflective plate */}
          <RoundedBox
            args={[0.14, 1.76, 1.76]}
            radius={0.12}
            smoothness={6}
            position={[0.99, 0, 0]}
          >
            <primitive object={materials[0]} attach="material" />
          </RoundedBox>

          {/* Deep violet left reflective plate */}
          <RoundedBox
            args={[0.14, 1.76, 1.76]}
            radius={0.12}
            smoothness={6}
            position={[-0.99, 0, 0]}
          >
            <primitive object={materials[1]} attach="material" />
          </RoundedBox>

          {/* Subtle glowing inner intelligence seam */}
          <RoundedBox args={[1.92, 1.92, 1.92]} radius={0.24} smoothness={5}>
            <meshStandardMaterial
              color="#8B5CF6"
              emissive="#A78BFA"
              emissiveIntensity={0.42}
              roughness={0.25}
              metalness={0.5}
            />
          </RoundedBox>
        </group>
      </Float>

      {/* Orbital data ring, connected DB nodes, and fine particles */}
      <group ref={orbitRef}>
        <mesh rotation={[Math.PI / 2.25, 0.18, 0]}>
          <torusGeometry args={[2.55, 0.009, 16, 120]} />
          <meshBasicMaterial color="#A78BFA" transparent opacity={0.32} />
        </mesh>

        <mesh rotation={[Math.PI / 1.75, -0.42, 0.25]}>
          <torusGeometry args={[2.95, 0.006, 12, 100]} />
          <meshBasicMaterial color="#E9A5FF" transparent opacity={0.16} />
        </mesh>

        {dbNodes.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[idx === 0 ? 0.065 : 0.05, 16, 16]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#E9A5FF" : "#A78BFA"}
              emissive={idx % 2 === 0 ? "#E9A5FF" : "#8B5CF6"}
              emissiveIntensity={1.4}
            />
          </mesh>
        ))}

        {nodeLinks.map(([a, b], idx) => (
          <Line
            key={idx}
            points={[a, b]}
            color="#A78BFA"
            lineWidth={0.9}
            transparent
            opacity={0.28}
          />
        ))}

        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particlePositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color="#E9A5FF"
            size={0.032}
            transparent
            opacity={0.55}
            sizeAttenuation
          />
        </points>
      </group>
    </group>
  );
}

function intSafe(v: number): number {
  return v;
}

export default function IntelligenceCoreScene({
  reducedMotion = false,
}: {
  reducedMotion?: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.15, 6.2], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.45} color="#C4B5FD" />
      {/* Overhead lavender-pink key light */}
      <directionalLight position={[2.5, 5.5, 3.5]} intensity={2.6} color="#F5D0FE" />
      {/* Royal purple rim kicker */}
      <pointLight position={[4.2, 0.8, -2.5]} intensity={14} distance={12} color="#8B5CF6" />
      {/* Deep violet under-fill */}
      <pointLight position={[-3.8, -2.4, 2.2]} intensity={8} distance={10} color="#5B21B6" />
      {/* Crisp front specular edge highlight */}
      <spotLight
        position={[-1.8, 3.8, 4.8]}
        angle={0.45}
        penumbra={0.9}
        intensity={10}
        color="#E9A5FF"
      />

      {/* Procedural studio reflections — zero external HDR download */}
      <Environment resolution={128}>
        <Lightformer
          intensity={3.2}
          color="#F5D0FE"
          position={[0, 4, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 3, 1]}
        />
        <Lightformer
          intensity={2.4}
          color="#8B5CF6"
          position={[4, 0, -2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[5, 4, 1]}
        />
        <Lightformer
          intensity={1.5}
          color="#5B21B6"
          position={[-4, -2, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[4, 3, 1]}
        />
      </Environment>

      <GlossyBeveledMonolith reducedMotion={reducedMotion} />
    </Canvas>
  );
}
