import { useRef, useState, useMemo, useCallback, createRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import { Physics, RigidBody, BallCollider, CuboidCollider, useRopeJoint, useSphericalJoint } from '@react-three/rapier';
import * as THREE from 'three';

const CARD_W = 1.15;
const CARD_H = 1.55;
const CARD_D = 0.05;

const SEG_COUNT = 10;
const SEG_LEN = 0.5;
const ANCHOR_Y = 6.2;

const BAND_WIDTH = 0.13;
const BAND_SAMPLES = 48;

/* One flexible link of the strap. Kept as its own component so the joint hook
   can be called at the top level while the chain length stays configurable. */
function RopeLink({ prev, self, position }) {
  useRopeJoint(prev, self, [[0, 0, 0], [0, 0, 0], SEG_LEN]);
  return (
    <RigidBody
      ref={self}
      position={position}
      colliders={false}
      canSleep={false}
      angularDamping={1.4}
      linearDamping={0.9}
    >
      <BallCollider args={[0.04]} />
    </RigidBody>
  );
}

function BandAndCard() {
  const fixed = useRef();
  const card = useRef();
  const bandMesh = useRef();

  const links = useRef(Array.from({ length: SEG_COUNT }, () => createRef())).current;
  const lastLink = links[links.length - 1];

  const [flipped, setFlipped] = useState(false);
  const [dragged, setDragged] = useState(null);

  useSphericalJoint(lastLink, card, [
    [0, 0, 0],
    [0, CARD_H / 2 + 0.12, 0],
  ]);

  const curve = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(
      Array.from({ length: SEG_COUNT + 1 }, () => new THREE.Vector3())
    );
    c.curveType = 'chordal';
    return c;
  }, []);

  const vec = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const tangent = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  const viewAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const euler = useMemo(() => new THREE.Euler(), []);

  /* Ribbon geometry: a quad strip of BAND_SAMPLES cross-sections. Positions are
     rewritten every frame from the simulated rope so the band twists with it. */
  const bandGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const positions = new Float32Array(BAND_SAMPLES * 2 * 3);
    const uvs = new Float32Array(BAND_SAMPLES * 2 * 2);
    const indices = [];
    for (let i = 0; i < BAND_SAMPLES; i++) {
      const t = i / (BAND_SAMPLES - 1);
      uvs[i * 4] = 0;
      uvs[i * 4 + 1] = t;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = t;
      if (i < BAND_SAMPLES - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(indices);
    return g;
  }, []);

  const handlePointerDown = useCallback(
    (e) => {
      e.stopPropagation();
      e.target.setPointerCapture(e.pointerId);
      if (!card.current) return;
      setDragged(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation())));
    },
    [vec]
  );

  const handlePointerUp = useCallback((e) => {
    e.target.releasePointerCapture(e.pointerId);
    setDragged(null);
  }, []);

  const handleClick = useCallback((e) => {
    e.stopPropagation();
    setFlipped((f) => !f);
  }, []);

  useFrame((state) => {
    if (dragged && card.current) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
      dir.copy(vec).sub(state.camera.position).normalize();
      vec.add(dir.multiplyScalar(state.camera.position.length()));
      card.current.wakeUp();
      links.forEach((l) => l.current?.wakeUp());
      card.current.setNextKinematicTranslation({
        x: vec.x - dragged.x,
        y: vec.y - dragged.y,
        z: vec.z - dragged.z,
      });
    }

    if (!fixed.current || !card.current || links.some((l) => !l.current)) return;

    curve.points[0].copy(fixed.current.translation());
    links.forEach((l, i) => curve.points[i + 1].copy(l.current.translation()));

    const pts = curve.getPoints(BAND_SAMPLES - 1);
    const pos = bandGeometry.attributes.position;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      tangent.subVectors(next, prev).normalize();
      side.crossVectors(tangent, viewAxis).normalize().multiplyScalar(BAND_WIDTH / 2);
      pos.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z);
      pos.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z);
    }
    pos.needsUpdate = true;
    bandGeometry.computeVertexNormals();
    bandGeometry.computeBoundingSphere();

    /* Self-righting: drive real yaw toward 0 so the front face settles toward
       the camera instead of resting backwards. */
    const r = card.current.rotation();
    quat.set(r.x, r.y, r.z, r.w);
    euler.setFromQuaternion(quat, 'YXZ');
    const angvel = card.current.angvel();
    card.current.setAngvel({
      x: angvel.x,
      y: angvel.y - euler.y * 0.6,
      z: angvel.z,
    });
  });

  return (
    <>
      <RigidBody ref={fixed} type="fixed" position={[0, ANCHOR_Y, 0]} colliders={false} />

      {links.map((self, i) => (
        <RopeLink
          key={i}
          prev={i === 0 ? fixed : links[i - 1]}
          self={self}
          position={[0.02 * (i % 2 ? 1 : -1), ANCHOR_Y - 0.14 * (i + 1), 0]}
        />
      ))}

      <RigidBody
        ref={card}
        position={[0, ANCHOR_Y - 0.14 * (SEG_COUNT + 1) - CARD_H / 2, 0]}
        colliders={false}
        canSleep={false}
        angularDamping={1.6}
        linearDamping={0.8}
        type={dragged ? 'kinematicPosition' : 'dynamic'}
      >
        <CuboidCollider args={[CARD_W / 2, CARD_H / 2, CARD_D / 2]} />

        <group
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onClick={handleClick}
        >
          {/* metal clip where the strap meets the card */}
          <mesh position={[0, CARD_H / 2 + 0.06, 0]}>
            <boxGeometry args={[0.16, 0.1, 0.035]} />
            <meshStandardMaterial color="#9a9a9a" metalness={0.9} roughness={0.25} />
          </mesh>
          <mesh position={[0, CARD_H / 2 - 0.02, 0]}>
            <boxGeometry args={[0.09, 0.08, 0.05]} />
            <meshStandardMaterial color="#6f6f6f" metalness={0.85} roughness={0.35} />
          </mesh>

          <group rotation-y={flipped ? Math.PI : 0}>
            <RoundedBox args={[CARD_W, CARD_H, CARD_D]} radius={0.06} smoothness={4}>
              <meshStandardMaterial color="#0D0D0D" roughness={0.35} metalness={0.15} />
            </RoundedBox>

            <lineSegments position={[0, 0, CARD_D / 2 + 0.002]}>
              <edgesGeometry args={[new THREE.BoxGeometry(CARD_W - 0.1, CARD_H - 0.1, 0.001)]} />
              <lineBasicMaterial color="#2A2A2A" />
            </lineSegments>

            <Text
              position={[0, 0.3, CARD_D / 2 + 0.01]}
              fontSize={0.175}
              color="#FFFFFF"
              anchorX="center"
              anchorY="middle"
              maxWidth={CARD_W - 0.14}
              textAlign="center"
              lineHeight={1.05}
              letterSpacing={0.02}
            >
              EL FUTURO ES HOY.
            </Text>
            <mesh position={[0, -0.06, CARD_D / 2 + 0.008]}>
              <planeGeometry args={[0.34, 0.012]} />
              <meshBasicMaterial color="#FFC800" />
            </mesh>
            <Text
              position={[0, -0.26, CARD_D / 2 + 0.01]}
              fontSize={0.082}
              color="#FFC800"
              anchorX="center"
              anchorY="middle"
              maxWidth={CARD_W - 0.15}
              textAlign="center"
              letterSpacing={0.04}
            >
              EMPEZÁ A CONSTRUIR.
            </Text>
            <Text
              position={[0, -CARD_H / 2 + 0.16, CARD_D / 2 + 0.01]}
              fontSize={0.045}
              color="#555555"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.08}
            >
              GUILLERMO RAMÍREZ
            </Text>

            <Text
              position={[0, 0.15, -(CARD_D / 2 + 0.01)]}
              fontSize={0.42}
              color="#FFFFFF"
              anchorX="center"
              anchorY="middle"
              rotation-y={Math.PI}
              letterSpacing={0.1}
            >
              GR
            </Text>
            <Text
              position={[0, -0.28, -(CARD_D / 2 + 0.01)]}
              fontSize={0.055}
              color="#FFC800"
              anchorX="center"
              anchorY="middle"
              rotation-y={Math.PI}
              letterSpacing={0.1}
            >
              X MENOS MÁS PRENDAS
            </Text>
          </group>
        </group>
      </RigidBody>

      <mesh ref={bandMesh} geometry={bandGeometry}>
        <meshStandardMaterial
          color="#FFC800"
          side={THREE.DoubleSide}
          roughness={0.75}
          metalness={0.05}
        />
      </mesh>
    </>
  );
}

export default function IdBadge3D() {
  const [closed, setClosed] = useState(false);
  const [closing, setClosing] = useState(false);

  const handleClose = useCallback((e) => {
    e.stopPropagation();
    setClosing(true);
    setTimeout(() => setClosed(true), 250);
  }, []);

  if (closed) return null;

  return (
    <div
      className="hero-3d-badge-container"
      style={{
        position: 'absolute',
        top: '-22vh',
        right: '4vw',
        width: '38vw',
        height: '115vh',
        zIndex: 20,
        pointerEvents: 'none',
        opacity: closing ? 0 : 1,
        transform: closing ? 'translateY(-16px)' : 'translateY(0)',
        transition: 'opacity 0.25s ease, transform 0.25s ease',
      }}
    >
      <button
        type="button"
        onClick={handleClose}
        aria-label="Cerrar tarjeta"
        style={{
          position: 'absolute',
          top: '24vh',
          right: '1vw',
          zIndex: 21,
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.25)',
          background: 'rgba(0,0,0,0.4)',
          color: '#fff',
          fontSize: '14px',
          lineHeight: 1,
          cursor: 'pointer',
          pointerEvents: 'auto',
        }}
      >
        ×
      </button>

      <Canvas
        camera={{ position: [0, 2.6, 7.5], fov: 45 }}
        style={{ background: 'transparent', pointerEvents: 'auto' }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 5, 5]} intensity={1.2} />
        <directionalLight position={[-3, -2, 2]} intensity={0.4} color="#FFC800" />
        <Physics gravity={[0, -9.8, 0]}>
          <BandAndCard />
        </Physics>
      </Canvas>
    </div>
  );
}
