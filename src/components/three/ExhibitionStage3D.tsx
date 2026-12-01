import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ProjectWithRatings } from '../../types/exhibition.ts';

interface ExhibitionStage3DProps {
  projects: ProjectWithRatings[];
  activeCategory: string;
}

const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createArchitecturalFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b0b0d';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    grad.addColorStop(0.7, 'rgba(11, 11, 13, 0.35)');
    grad.addColorStop(1, 'rgba(11, 11, 13, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKioskScreenTexture(
  project: ProjectWithRatings,
  isHighlighted: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 384, 240);

    // Subtle hairline grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 384; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }

    // Top bar inside kiosk screen
    ctx.fillStyle = isHighlighted ? '#FF3B1D' : '#F4F4F0';
    ctx.fillRect(20, 20, 44, 4);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '600 15px monospace';
    ctx.fillText(project.projectCode, 20, 48);

    ctx.fillStyle = '#6b7280';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(project.category.toUpperCase(), 105, 48);

    // Game Title (clipped neatly)
    ctx.fillStyle = '#F4F4F0';
    ctx.font = '700 28px sans-serif';
    const title = project.title.length > 20 ? `${project.title.slice(0, 19)}…` : project.title;
    ctx.fillText(title, 20, 108);

    // PIC Name
    ctx.fillStyle = '#9ca3af';
    ctx.font = '500 15px sans-serif';
    ctx.fillText(`PIC: ${project.picName}`, 20, 140);

    // Bottom status bar
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(20, 176);
    ctx.lineTo(364, 176);
    ctx.stroke();

    ctx.fillStyle = project.launchUrl ? '#F4F4F0' : '#71717a';
    ctx.font = '600 14px monospace';
    ctx.fillText(
      project.launchUrl ? 'PLAYABLE BUILD READY' : 'ON-SITE DEMO BOOTH',
      20,
      208
    );

    if (project.avgRating !== null) {
      ctx.fillStyle = '#FF3B1D';
      ctx.fillText(`★ ${project.avgRating.toFixed(1)}`, 296, 208);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ExhibitionStage3D({ projects, activeCategory }: ExhibitionStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const [hoveredProject, setHoveredProject] = useState<ProjectWithRatings | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'gallery' | 'station'>('gallery');
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const focusedIndexRef = useRef<number>(0);
  const viewModeRef = useRef<'gallery' | 'station'>('gallery');
  const activeCategoryRef = useRef<string>(activeCategory);
  const projectsRef = useRef<ProjectWithRatings[]>(projects);

  useEffect(() => {
    focusedIndexRef.current = focusedIndex;
  }, [focusedIndex]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    activeCategoryRef.current = activeCategory;
  }, [activeCategory]);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || projects.length === 0) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 580;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0B0D');
    scene.fog = new THREE.FogExp2('#0B0B0D', 0.042);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 4.7, 12.8);
    const currentLook = new THREE.Vector3(0, 1.1, -1.4);
    camera.lookAt(currentLook);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Neutral studio exhibition gallery lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#141417', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.6);
    keyLight.position.set(6, 11, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#d4d4d8', 0.7);
    fillLight.position.set(-8, 5, -6);
    scene.add(fillLight);

    // Architectural exhibition floor
    const floorTex = createArchitecturalFloorTexture();
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.78,
        metalness: 0.25,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    // Modular architectural structural grid & overhead exhibition gantry trusses
    const archGridGroup = new THREE.Group();
    scene.add(archGridGroup);

    const floorDatumGrid = new THREE.GridHelper(38, 38, 0x3f3f46, 0x1e1e24);
    floorDatumGrid.position.y = 0.01;
    archGridGroup.add(floorDatumGrid);

    const trussLineMat = new THREE.LineBasicMaterial({
      color: 0x52525b,
      transparent: true,
      opacity: 0.45,
    });
    const bayBoxGeo = new THREE.BoxGeometry(20, 4.4, 10.6);
    const bayEdges = new THREE.EdgesGeometry(bayBoxGeo);
    bayBoxGeo.dispose();
    const outerStructuralBay = new THREE.LineSegments(bayEdges, trussLineMat);
    outerStructuralBay.position.set(0, 2.2, -2.5);
    archGridGroup.add(outerStructuralBay);

    // Modular overhead wireframe truss ribs spanning the exhibition hall
    const ribGeo = new THREE.BoxGeometry(20, 0.32, 0.32);
    const ribEdges = new THREE.EdgesGeometry(ribGeo);
    ribGeo.dispose();
    for (let zBay = -7.2; zBay <= 2.4; zBay += 2.4) {
      const rib = new THREE.LineSegments(ribEdges, trussLineMat);
      rib.position.set(0, 4.24, zBay);
      archGridGroup.add(rib);
    }

    // Grounded architectural steel structural columns along hall perimeter
    const colGeo = new THREE.BoxGeometry(0.14, 4.4, 0.14);
    const colMat = new THREE.MeshStandardMaterial({
      color: '#1f1f24',
      metalness: 0.85,
      roughness: 0.3,
    });
    [-10, 0, 10].forEach((cx) => {
      [-7.5, 2.5].forEach((cz) => {
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.set(cx, 2.2, cz);
        archGridGroup.add(col);
      });
    });

    // Build real 3D Exhibition Kiosk Stations for every registered game (1..35)
    const kioskMatBase = new THREE.MeshStandardMaterial({
      color: '#17171b',
      metalness: 0.75,
      roughness: 0.35,
    });
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: '#3f3f46',
      metalness: 0.9,
      roughness: 0.2,
    });

    const clickableMeshes: THREE.Mesh[] = [];
    const screenTextures: THREE.CanvasTexture[] = [];
    const stations: {
      group: THREE.Group;
      project: ProjectWithRatings;
      basePos: THREE.Vector3;
      stripMat: THREE.MeshStandardMaterial;
      screenMat: THREE.MeshStandardMaterial;
      wireframeMat: THREE.LineBasicMaterial;
      hitBox: THREE.Mesh;
    }[] = [];

    const wireframeBoxGeo = new THREE.BoxGeometry(1.36, 1.98, 0.82);
    const wireframeBoxEdges = new THREE.EdgesGeometry(wireframeBoxGeo);
    wireframeBoxGeo.dispose();

    // Arrange booths in three clean curved architectural gallery rows so up to 35+ booths sit cleanly
    const total = projects.length;
    const rowSize = Math.max(1, Math.ceil(total / 3));
    const rowRadii = [6.4, 9.2, 12.0];

    projects.forEach((project, idx) => {
      const rowNumber = Math.min(2, Math.floor(idx / rowSize));
      const rowStart = rowNumber * rowSize;
      const rowEnd = rowNumber === 2 ? total : Math.min(total, rowStart + rowSize);
      const rowIdx = idx - rowStart;
      const rowLen = Math.max(1, rowEnd - rowStart);
      const span = Math.min(Math.PI * 0.78, Math.max(0.8, rowLen * 0.145));
      const t = rowLen > 1 ? rowIdx / (rowLen - 1) - 0.5 : 0;
      const angle = t * span;
      const radius = rowRadii[rowNumber];

      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius + 4.6;

      const booth = new THREE.Group();
      booth.position.set(x, 0, z);
      booth.lookAt(0, 0, 6.2);
      scene.add(booth);

      // Part 1: Matte pedestal plinth (grounded at y=0)
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 0.62), kioskMatBase);
      plinth.position.y = 0.44;
      plinth.castShadow = !isSoftwareGl;
      plinth.receiveShadow = !isSoftwareGl;
      booth.add(plinth);

      // Part 2: Brushed aluminum upright stanchion
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.14), aluminumMat);
      stand.position.set(0, 1.12, -0.06);
      booth.add(stand);

      // Part 3: Tilted display housing frame
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.08), kioskMatBase);
      bezel.position.set(0, 1.48, 0.02);
      bezel.rotation.x = -0.18;
      bezel.castShadow = !isSoftwareGl;
      booth.add(bezel);

      // Part 4: Live CanvasTexture game plaque screen
      const screenTex = createKioskScreenTexture(project, project.isFeatured);
      screenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      screenTextures.push(screenTex);

      const screenMat = new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.1,
      });
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.7), screenMat);
      screenMesh.position.set(0, 1.48, 0.065);
      screenMesh.rotation.x = -0.18;
      booth.add(screenMesh);

      // Part 5: Signal indicator bar on plinth front
      const stripMat = new THREE.MeshStandardMaterial({
        color: project.isFeatured ? '#FF3B1D' : '#52525b',
        emissive: project.isFeatured ? '#FF3B1D' : '#18181b',
        emissiveIntensity: project.isFeatured ? 0.9 : 0.2,
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, 0.02), stripMat);
      strip.position.set(0, 0.82, 0.315);
      booth.add(strip);

      // Part 6: Wireframe UI Data-Exhibition Bounding Frame around each kiosk
      const wireframeMat = new THREE.LineBasicMaterial({
        color: 0x3f3f46,
        transparent: true,
        opacity: 0.28,
      });
      const wireframeFrame = new THREE.LineSegments(wireframeBoxEdges, wireframeMat);
      wireframeFrame.position.y = 0.99;
      booth.add(wireframeFrame);

      // Invisible raycast proxy box for fast, reliable picking
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.95, 0.8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 0.98;
      hitBox.userData.stationIndex = idx;
      booth.add(hitBox);
      clickableMeshes.push(hitBox);

      stations.push({
        group: booth,
        project,
        basePos: booth.position.clone(),
        stripMat,
        screenMat,
        wireframeMat,
        hitBox,
      });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(99, 99);
    const pointerParallax = { x: 0, y: 0 };
    let hoveredIdx = -1;
    let lastRaycast = 0;

    const updateMouse = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      pointerParallax.x = mouse.x;
      pointerParallax.y = mouse.y;
    };

    const onPointerMove = (e: PointerEvent) => {
      updateMouse(e.clientX, e.clientY);
      const now = performance.now();
      if (now - lastRaycast < 45) return;
      lastRaycast = now;

      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.stationIndex as number;
        if (idx !== hoveredIdx) {
          hoveredIdx = idx;
          setHoveredProject(stations[idx].project);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        if (hoveredIdx !== -1) {
          hoveredIdx = -1;
          setHoveredProject(null);
        }
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onClick = (e: MouseEvent) => {
      updateMouse(e.clientX, e.clientY);
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.stationIndex as number;
        const target = stations[idx]?.project;
        if (target) {
          navigate(`/project/${target.projectCode}`);
        }
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const activeCat = activeCategoryRef.current;

      stations.forEach((st, idx) => {
        const isHovered = idx === hoveredIdx;
        const isFocused = viewModeRef.current === 'station' && idx === focusedIndexRef.current;
        const matchesCat = activeCat === 'All' || st.project.category === activeCat;

        const targetY = isHovered || isFocused ? 0.16 : matchesCat && activeCat !== 'All' ? 0.08 : 0;
        st.group.position.y = THREE.MathUtils.damp(st.group.position.y, targetY, 7, delta);

        const targetEmissive = isHovered || isFocused ? 1.15 : matchesCat ? 0.78 : 0.22;
        st.screenMat.emissiveIntensity = THREE.MathUtils.damp(
          st.screenMat.emissiveIntensity,
          targetEmissive,
          7,
          delta
        );

        if (isHovered || isFocused || (activeCat !== 'All' && matchesCat)) {
          st.stripMat.color.set('#FF3B1D');
          st.stripMat.emissive.set('#FF3B1D');
          st.stripMat.emissiveIntensity = 1.1;
          st.wireframeMat.color.setHex(0xff3b1d);
          st.wireframeMat.opacity = isHovered || isFocused ? 0.92 : 0.55;
        } else if (st.project.isFeatured) {
          st.stripMat.color.set('#F4F4F0');
          st.stripMat.emissive.set('#F4F4F0');
          st.stripMat.emissiveIntensity = 0.45;
          st.wireframeMat.color.setHex(0x71717a);
          st.wireframeMat.opacity = 0.35;
        } else {
          st.stripMat.color.set('#3f3f46');
          st.stripMat.emissive.set('#18181b');
          st.stripMat.emissiveIntensity = 0.15;
          st.wireframeMat.color.setHex(0x3f3f46);
          st.wireframeMat.opacity = activeCat !== 'All' ? 0.1 : 0.24;
        }
      });

      if (viewModeRef.current === 'station' && stations[focusedIndexRef.current]) {
        const st = stations[focusedIndexRef.current];
        _forwardVec.set(0, 0, 1).applyQuaternion(st.group.quaternion);
        _targetCamPos.copy(st.basePos).addScaledVector(_forwardVec, 2.55);
        _targetCamPos.y = 1.72;
        _targetLook.copy(st.basePos);
        _targetLook.y = 1.38;
      } else {
        _targetCamPos.set(
          pointerParallax.x * 0.9,
          4.55 - pointerParallax.y * 0.35,
          12.2
        );
        _targetLook.set(pointerParallax.x * 0.3, 1.1, -1.4);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, delta);
      currentLook.x = THREE.MathUtils.damp(currentLook.x, _targetLook.x, 4.5, delta);
      currentLook.y = THREE.MathUtils.damp(currentLook.y, _targetLook.y, 4.5, delta);
      currentLook.z = THREE.MathUtils.damp(currentLook.z, _targetLook.z, 4.5, delta);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      screenTextures.forEach((t) => t.dispose());
      floorTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [projects, navigate]);

  const activeBoothProject =
    hoveredProject ?? (viewMode === 'station' ? projects[focusedIndex] ?? null : null);

  return (
    <div className="relative w-full h-full min-h-[560px] bg-[#0B0B0D] overflow-hidden">
      {webglFailed ? (
        <div className="absolute inset-0 bg-[#0E0E11]" />
      ) : (
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />
      )}

      {/* Subtle architectural vignette so left hero copy remains effortlessly readable */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0B0D]/95 via-[#0B0B0D]/45 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B0B0D] to-transparent"
      />

      {/* Active 3D Booth Inspection Readout */}
      {activeBoothProject && (
        <div className="absolute bottom-4 left-4 sm:left-8 z-20 max-w-sm rounded-sm border border-white/15 bg-[#111114]/95 px-4 py-3">
          <div className="flex items-center justify-between gap-4 text-xs font-mono-tabular">
            <span className="text-[#FF3B1D] font-semibold">{activeBoothProject.projectCode}</span>
            <span className="text-neutral-400">{activeBoothProject.category}</span>
          </div>
          <p className="mt-1 font-display text-base font-bold text-white truncate">
            {activeBoothProject.title}
          </p>
          <p className="text-xs text-neutral-400 truncate">
            PIC: {activeBoothProject.picName} · Click booth to open
          </p>
        </div>
      )}

      {/* Collapsible 3D Floor Navigation Dock */}
      <div className="absolute bottom-4 right-4 sm:right-8 z-20 flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => setControlsCollapsed((v) => !v)}
          className="px-3 py-1.5 text-xs font-medium text-neutral-300 bg-[#131316]/95 border border-white/15 rounded-sm hover:border-white/40 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {controlsCollapsed ? 'Show 3D Floor Controls' : 'Hide 3D Floor Controls'}
        </button>

        {!controlsCollapsed && projects.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#131316]/95 border border-white/15 rounded-sm">
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'gallery'
                  ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                  : 'text-neutral-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Gallery Overview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('station')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'station'
                  ? 'bg-[#FF3B1D] text-white'
                  : 'text-neutral-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Inspect Booths
            </button>
            {viewMode === 'station' && (
              <>
                <span aria-hidden="true" className="h-4 w-px bg-white/15 mx-0.5" />
                <button
                  type="button"
                  onClick={() =>
                    setFocusedIndex((i) => (i - 1 + projects.length) % projects.length)
                  }
                  className="px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-200 hover:bg-white/10 rounded-sm cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-1.5 text-xs font-mono-tabular text-neutral-400">
                  {String(focusedIndex + 1).padStart(2, '0')}/{projects.length}
                </span>
                <button
                  type="button"
                  onClick={() => setFocusedIndex((i) => (i + 1) % projects.length)}
                  className="px-2.5 py-1.5 text-xs font-mono-tabular text-neutral-200 hover:bg-white/10 rounded-sm cursor-pointer"
                >
                  Next
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
