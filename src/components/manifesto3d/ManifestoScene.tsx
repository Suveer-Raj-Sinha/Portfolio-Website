import { useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type MotionState = {
  scroll: number;
};

/** Fresnel atmospheric rim shell giving the hollow spheres a warm horizon glow. */
function AtmosphericHalo({
  radius,
  lightDir,
  accentColor,
  intensity = 1.65,
}: {
  radius: number;
  lightDir: [number, number, number];
  accentColor: string;
  intensity?: number;
}) {
  const material = useMemo(() => {
    const base = new THREE.Color(accentColor);
    const edge = base.clone().multiplyScalar(0.85);
    const core = base.clone().lerp(new THREE.Color('#fff4e0'), 0.65);

    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uLightDir: { value: new THREE.Vector3(...lightDir).normalize() },
        uCore: { value: core },
        uEdge: { value: edge },
        uIntensity: { value: intensity },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uLightDir;
        uniform vec3 uCore;
        uniform vec3 uEdge;
        uniform float uIntensity;
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;

        void main() {
          float ndotv = abs(dot(normalize(vNormalWorld), normalize(vViewDir)));
          float fresnel = pow(1.0 - ndotv, 4.2);
          float dirMask = smoothstep(-0.35, 0.85, dot(normalize(vNormalWorld), uLightDir));
          float glow = fresnel * (0.35 + 0.65 * dirMask);

          vec3 col = mix(uEdge, uCore, smoothstep(0.4, 0.95, glow));
          gl_FragColor = vec4(col * glow * uIntensity, glow * 0.85);
        }
      `,
    });
  }, [lightDir, accentColor, intensity]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material}>
      <sphereGeometry args={[radius, 64, 64]} />
    </mesh>
  );
}

/**
 * Hollow geometric geodesic sphere:
 * - Outer & inner icosahedral lattice cages (see-through wireframe + glowing vertex nodes)
 * - Tilted orbital rings & drifting geometric shards
 * - Translucent Fresnel atmosphere shell
 */
function HollowGeometricSphere({
  radius,
  detail,
  lightDir,
  accentColor,
  ringCount = 2,
}: {
  radius: number;
  detail: number;
  lightDir: [number, number, number];
  accentColor: string;
  ringCount?: number;
}) {
  const palette = useMemo(() => {
    const base = new THREE.Color(accentColor);
    return {
      outerWire: base.clone().lerp(new THREE.Color('#ffffff'), 0.2).getStyle(),
      innerWire: base.clone().multiplyScalar(0.65).getStyle(),
      node: base.clone().lerp(new THREE.Color('#fff5e6'), 0.7).getStyle(),
      ring: base.clone().lerp(new THREE.Color('#ffffff'), 0.25).getStyle(),
      emissive: base.clone().multiplyScalar(0.45).getStyle(),
    };
  }, [accentColor]);

  const { outerEdges, innerEdges, nodePositions, debris } = useMemo(() => {
    const outerGeo = new THREE.IcosahedronGeometry(radius, detail);
    const innerGeo = new THREE.IcosahedronGeometry(radius * 0.72, Math.max(1, detail - 1));

    const oEdges = new THREE.EdgesGeometry(outerGeo);
    const iEdges = new THREE.EdgesGeometry(innerGeo);

    const posAttr = outerGeo.attributes.position;
    const seen = new Set<string>();
    const verts: number[] = [];
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
      if (!seen.has(key)) {
        seen.add(key);
        verts.push(x, y, z);
      }
    }

    const shards = Array.from({ length: 14 }, (_, idx) => {
      const angle = (idx / 14) * Math.PI * 2;
      const dist = radius * (1.08 + (idx % 3) * 0.09);
      return {
        pos: [
          Math.cos(angle) * dist,
          Math.sin(angle * 1.7) * radius * 0.45,
          Math.sin(angle) * dist,
        ] as [number, number, number],
        scale: 0.04 + (idx % 4) * 0.025,
        rot: [idx * 0.7, idx * 1.1, idx * 0.4] as [number, number, number],
      };
    });

    outerGeo.dispose();
    innerGeo.dispose();

    return {
      outerEdges: oEdges,
      innerEdges: iEdges,
      nodePositions: new Float32Array(verts),
      debris: shards,
    };
  }, [radius, detail]);

  useEffect(
    () => () => {
      outerEdges.dispose();
      innerEdges.dispose();
    },
    [outerEdges, innerEdges],
  );

  return (
    <group>
      {/* Outer hollow geometric wireframe */}
      <lineSegments geometry={outerEdges}>
        <lineBasicMaterial color={palette.outerWire} transparent opacity={0.34} depthWrite={false} />
      </lineSegments>

      {/* Secondary inner lattice inside the hollow core */}
      <lineSegments geometry={innerEdges} rotation={[0.45, 0.3, 0.2]}>
        <lineBasicMaterial color={palette.innerWire} transparent opacity={0.22} depthWrite={false} />
      </lineSegments>

      {/* Subtle vertex intersection points */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[nodePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.055}
          color={palette.node}
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Thin orbital rings */}
      {Array.from({ length: ringCount }).map((_, i) => (
        <mesh key={i} rotation={[1.25 + i * 0.22, -0.35 + i * 0.4, 0.2]}>
          <torusGeometry args={[radius * (1.14 + i * 0.14), 0.009, 8, 180]} />
          <meshBasicMaterial color={palette.ring} transparent opacity={0.28 - i * 0.08} depthWrite={false} />
        </mesh>
      ))}

      {/* Orbiting angular geometric shards */}
      {debris.map((d, i) => (
        <mesh key={i} position={d.pos} rotation={d.rot} scale={d.scale}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            color="#1a120d"
            roughness={0.75}
            metalness={0.3}
            emissive={palette.emissive}
            emissiveIntensity={0.4}
          />
        </mesh>
      ))}

      {/* Translucent atmospheric glow rim */}
      <AtmosphericHalo radius={radius * 1.01} lightDir={lightDir} accentColor={accentColor} />
    </group>
  );
}

/** Controls scroll-driven translation, rotation, and subtle pointer parallax for both corner spheres. */
function CornerSphereRig({
  motion,
  reducedMotion,
  lowQuality,
  accentColor,
}: {
  motion: MutableRefObject<MotionState>;
  reducedMotion: boolean;
  lowQuality: boolean;
  accentColor: string;
}) {
  const topRightRef = useRef<THREE.Group>(null);
  const bottomLeftRef = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const eased = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reducedMotion]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const s = motion.current.scroll;

    eased.current.x = THREE.MathUtils.damp(eased.current.x, pointer.current.x, 2.4, d);
    eased.current.y = THREE.MathUtils.damp(eased.current.y, pointer.current.y, 2.4, d);

    const idle = reducedMotion ? 0 : t;

    // Top-right cut-off sphere: drifts downward & rotates on scroll
    if (topRightRef.current) {
      topRightRef.current.position.set(
        5.4 - s * 1.35 + eased.current.x * 0.25,
        3.65 - s * 2.1 + eased.current.y * 0.2,
        -1.2 + s * 0.8,
      );
      topRightRef.current.rotation.set(
        0.25 + s * 0.9 + idle * 0.03,
        -0.4 + s * 1.4 + idle * 0.05,
        0.15,
      );
    }

    // Bottom-left cut-off sphere: rises & counter-rotates on scroll
    if (bottomLeftRef.current) {
      bottomLeftRef.current.position.set(
        -5.3 + s * 1.4 - eased.current.x * 0.2,
        -3.75 + s * 2.2 - eased.current.y * 0.18,
        -1.8 + s * 0.6,
      );
      bottomLeftRef.current.rotation.set(
        -0.3 - s * 0.85 - idle * 0.025,
        0.6 - s * 1.2 - idle * 0.04,
        -0.2,
      );
    }
  });

  const detail = lowQuality ? 2 : 3;

  return (
    <>
      <group ref={topRightRef} position={[5.4, 3.65, -1.2]}>
        <HollowGeometricSphere
          radius={4.35}
          detail={detail}
          lightDir={[-0.75, -0.55, 0.35]}
          accentColor={accentColor}
          ringCount={2}
        />
      </group>

      <group ref={bottomLeftRef} position={[-5.3, -3.75, -1.8]}>
        <HollowGeometricSphere
          radius={4.05}
          detail={detail}
          lightDir={[0.7, 0.65, 0.3]}
          accentColor={accentColor}
          ringCount={1}
        />
      </group>
    </>
  );
}

/** Atmospheric drifting ember dust suspended in the fog. */
function AtmosphericDust({
  count,
  reducedMotion,
  accentColor,
}: {
  count: number;
  reducedMotion: boolean;
  accentColor: string;
}) {
  const ref = useRef<THREE.Points>(null);
  const dustColor = useMemo(
    () => new THREE.Color(accentColor).lerp(new THREE.Color('#ffffff'), 0.3).getStyle(),
    [accentColor],
  );
  const { positions, speeds } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 18;
      p[i * 3 + 1] = (Math.random() - 0.5) * 11;
      p[i * 3 + 2] = -6 + Math.random() * 9;
      s[i] = 0.08 + Math.random() * 0.18;
    }
    return { positions: p, speeds: s };
  }, [count]);

  useFrame((_, dt) => {
    if (reducedMotion || !ref.current) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) + speeds[i] * d;
      if (y > 5.5) y = -5.5;
      attr.setY(i, y);
      attr.setX(i, attr.getX(i) + Math.sin(y * 1.4 + i) * 0.05 * d);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        color={dustColor}
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function ScrollSync({
  motion,
  trigger,
  reducedMotion,
}: {
  motion: MutableRefObject<MotionState>;
  trigger?: HTMLElement | null;
  reducedMotion: boolean;
}) {
  const dom = useThree((s) => s.gl.domElement);

  useEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.to(motion.current, {
        scroll: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: trigger ?? dom,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.75,
        },
      });
    });
    return () => ctx.revert();
  }, [motion, trigger, dom, reducedMotion]);

  return null;
}

type Props = {
  active: boolean;
  isMobile: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
  scrollTrigger?: HTMLElement | null;
  accentColor?: string;
  onReady?: () => void;
};

export default function ManifestoScene({
  active,
  isMobile,
  lowPower,
  reducedMotion,
  scrollTrigger,
  accentColor = '#ff7a1c',
  onReady,
}: Props) {
  const motion = useRef<MotionState>({ scroll: 0 });
  const [perf, setPerf] = useState<'high' | 'low'>('high');

  const lowQuality = isMobile || lowPower || perf === 'low';
  const post = !lowQuality;

  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={isMobile ? [1, 1.5] : post ? [1, 1.75] : [1, 1]}
      camera={{ fov: 38, near: 0.1, far: 80, position: [0, 0, 12] }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor('#050302');
        onReady?.();
      }}
    >
      <PerformanceMonitor bounds={() => [38, 120]} onDecline={() => setPerf('low')} />

      {/* Atmospheric background & exponential fog */}
      <color attach="background" args={['#050302']} />
      <fogExp2 attach="fog" args={['#120804', 0.055]} />

      {/* Atmospheric corner lighting */}
      <ambientLight intensity={0.14} color="#3d1d0e" />
      <pointLight position={[4.5, 3.2, 1.5]} intensity={24} distance={18} decay={2} color={accentColor} />
      <pointLight position={[-4.5, -3.2, 1.5]} intensity={18} distance={18} decay={2} color={accentColor} />
      <directionalLight position={[0, 6, -5]} intensity={1.2} color={accentColor} />

      <ScrollSync motion={motion} trigger={scrollTrigger} reducedMotion={reducedMotion} />
      <CornerSphereRig
        motion={motion}
        reducedMotion={reducedMotion}
        lowQuality={lowQuality}
        accentColor={accentColor}
      />
      <AtmosphericDust
        count={lowQuality ? 45 : 110}
        reducedMotion={reducedMotion}
        accentColor={accentColor}
      />

      {post && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.85} luminanceThreshold={0.7} luminanceSmoothing={0.28} mipmapBlur radius={0.72} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.25} darkness={0.68} />
        </EffectComposer>
      )}
    </Canvas>
  );
}