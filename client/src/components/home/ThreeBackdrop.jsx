import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function ThreeBackdrop({ isDark = false }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const group = new THREE.Group();
    group.position.set(3.2, 0.6, 0);
    scene.add(group);

    // Subtle spatial wireframe icosahedron
    const icoGeo = new THREE.IcosahedronGeometry(3.1, 1);
    const wireGeo = new THREE.WireframeGeometry(icoGeo);
    const wireMat = new THREE.LineBasicMaterial({
      color: isDark ? 0x52525b : 0x94a3b8,
      transparent: true,
      opacity: isDark ? 0.22 : 0.25,
    });
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    group.add(wireMesh);

    // Accent orbital ring
    const ringGeo = new THREE.TorusGeometry(4.4, 0.015, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff4d00,
      transparent: true,
      opacity: isDark ? 0.26 : 0.22,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.6;
    ringMesh.rotation.y = Math.PI / 6;
    group.add(ringMesh);

    // Secondary orbital ring
    const ring2Geo = new THREE.TorusGeometry(5.3, 0.012, 12, 96);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x3b82f6 : 0x0f172a,
      transparent: true,
      opacity: isDark ? 0.18 : 0.12,
    });
    const ring2Mesh = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2Mesh.rotation.x = -Math.PI / 3;
    ring2Mesh.rotation.y = -Math.PI / 5;
    group.add(ring2Mesh);

    // Sparse floating node particles
    const nodeCount = 60;
    const nodePositions = new Float32Array(nodeCount * 3);
    for (let i = 0; i < nodeCount; i += 1) {
      nodePositions[i * 3] = (Math.random() - 0.5) * 18;
      nodePositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      nodePositions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));
    const nodeMat = new THREE.PointsMaterial({
      color: isDark ? 0xe4e4e7 : 0x334155,
      size: 0.055,
      transparent: true,
      opacity: isDark ? 0.35 : 0.28,
    });
    const nodes = new THREE.Points(nodeGeo, nodeMat);
    scene.add(nodes);

    const pointer = new THREE.Vector2(0, 0);
    const target = new THREE.Vector2(0, 0);

    const onPointerMove = (e) => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      target.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      target.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const resize = () => {
      const { width, height } = mount.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    resize();
    window.addEventListener("resize", resize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      const t = clock.getElapsedTime();
      pointer.lerp(target, 0.04);

      wireMesh.rotation.y = t * 0.08 + pointer.x * 0.22;
      wireMesh.rotation.x = t * 0.05 + pointer.y * 0.16;

      ringMesh.rotation.z = t * 0.12;
      ring2Mesh.rotation.z = -t * 0.08;

      group.position.x = 3.2 + pointer.x * 0.4;
      group.position.y = 0.6 + pointer.y * 0.28;

      nodes.rotation.y = t * 0.015 + pointer.x * 0.04;
      nodes.rotation.x = pointer.y * 0.03;

      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      icoGeo.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [isDark]);

  return (
    <div
      ref={mountRef}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    />
  );
}
