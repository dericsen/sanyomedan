import { useEffect, useRef, useState } from 'react';
import { Box, Layers } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GameProject } from '../../types/exhibition.ts';
import { useIsDesktop } from '../../hooks/useIsDesktop.ts';
import { GameVisualPlate } from '../GameVisualPlate.tsx';

interface ProjectArtifact3DProps {
  project: Pick<
    GameProject,
    'projectCode' | 'title' | 'category' | 'inputMode' | 'excelId' | 'picName' | 'launchUrl'
  >;
}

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

function drawGameBoothScreen(
  ctx: CanvasRenderingContext2D,
  project: ProjectArtifact3DProps['project'],
  t: number
) {
  const w = 512;
  const h = 320;
  ctx.fillStyle = '#0e0e11';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Animated game-correlated visual schematic in center
  ctx.save();
  const id = project.excelId;
  if (id === 3 || id === 10 || id === 20 || id === 25 || id === 34) {
    // Radar / Control Tower / Pitch Sweep
    ctx.strokeStyle = 'rgba(244,244,240,0.28)';
    [40, 72, 104].forEach((r) => {
      ctx.beginPath();
      ctx.arc(256, 175, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.strokeStyle = '#FF3B1D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(256, 175);
    ctx.lineTo(256 + Math.cos(t * 1.4) * 104, 175 + Math.sin(t * 1.4) * 104);
    ctx.stroke();
  } else if (id === 4 || id === 1 || id === 23 || id === 28 || id === 35) {
    // 360 Tunnel rings / Arcade / Hoop
    for (let i = 0; i < 5; i++) {
      const progress = ((i / 5) + t * 0.22) % 1;
      const r = 18 + progress * 105;
      ctx.strokeStyle = i === 0 ? '#FF3B1D' : `rgba(244,244,240,${(1 - progress) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(256, 175, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (id === 8 || id === 11 || id === 19 || id === 22) {
    // Voice / Motion / Gyro waveform
    for (let i = 0; i < 16; i++) {
      const barH = 18 + Math.abs(Math.sin(t * 3 + i * 0.55)) * 74;
      ctx.fillStyle = barH > 72 ? '#FF3B1D' : 'rgba(244,244,240,0.45)';
      ctx.fillRect(104 + i * 19, 224 - barH, 10, barH);
    }
  } else if (id === 2 || id === 7 || id === 18 || id === 24 || id === 29 || id === 30 || id === 31) {
    // Puzzle Grid / Deck / Stack / Merge Blocks
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        const active = (c + r + Math.floor(t)) % 4 === 0;
        ctx.strokeStyle = active ? '#FF3B1D' : 'rgba(244,244,240,0.28)';
        ctx.fillStyle = active ? 'rgba(255,59,29,0.18)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(142 + c * 46, 106 + r * 46, 38, 38);
        ctx.strokeRect(142 + c * 46, 106 + r * 46, 38, 38);
      }
    }
  } else {
    // Tactical Arena / Stealth Sweep
    ctx.strokeStyle = 'rgba(244,244,240,0.35)';
    ctx.strokeRect(116, 98, 280, 148);
    const px = 256 + Math.cos(t * 1.1) * 78;
    const py = 172 + Math.sin(t * 1.5) * 38;
    ctx.fillStyle = '#FF3B1D';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,59,29,0.5)';
    ctx.beginPath();
    ctx.arc(px, py, 22 + Math.sin(t * 3) * 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Header metadata on screen
  ctx.fillStyle = '#131316';
  ctx.fillRect(0, 0, w, 74);
  ctx.fillStyle = '#FF3B1D';
  ctx.fillRect(24, 22, 36, 4);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 14px monospace';
  ctx.fillText(`${project.projectCode}  ·  ${project.category.toUpperCase()}`, 72, 29);

  ctx.fillStyle = '#F4F4F0';
  ctx.font = '700 26px sans-serif';
  const title = project.title.length > 26 ? `${project.title.slice(0, 25)}…` : project.title;
  ctx.fillText(title, 24, 62);

  // Bottom bar
  ctx.fillStyle = '#131316';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '500 13px monospace';
  ctx.fillText(`INPUT: ${project.inputMode}`, 24, h - 16);
  ctx.fillStyle = project.launchUrl ? '#F4F4F0' : '#71717a';
  ctx.fillText(project.launchUrl ? 'LIVE WEB BUILD' : 'ON-SITE BUILD', w - 135, h - 16);
}

export function ProjectArtifact3D({ project }: ProjectArtifact3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isDesktop = useIsDesktop();
  const [mobile3DEnabled, setMobile3DEnabled] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const shouldRender3D = isDesktop || mobile3DEnabled;

  useEffect(() => {
    if (!shouldRender3D) return;
    const container = mountRef.current;
    if (!container) return;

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
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 340;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E0E11');
    scene.fog = new THREE.FogExp2('#0E0E11', 0.05);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(1.5, 2.05, 3.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.05, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight('#ffffff', '#18181b', 0.7);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffffff', 1.6);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#e4e4e7', 0.85);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    // 7-Part Exhibition Game Booth Station correlated with THIS project
    const booth = new THREE.Group();
    scene.add(booth);

    const matteCarbonMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.55,
      roughness: 0.45,
    });
    const brushedAluminumMat = new THREE.MeshStandardMaterial({
      color: '#52525b',
      metalness: 0.9,
      roughness: 0.22,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: '#FF3B1D',
      emissive: '#FF3B1D',
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    // 1. Base plinth (grounded at y=0)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 1.15), matteCarbonMat);
    plinth.position.y = 0.45;
    booth.add(plinth);

    // 2. Top brushed metal deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.05, 1.18), brushedAluminumMat);
    deck.position.y = 0.92;
    booth.add(deck);

    // 3. Signal Vermilion booth status bar
    const badgeBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.035, 0.03), accentMat);
    badgeBar.position.set(0, 0.84, 0.58);
    booth.add(badgeBar);

    // 4. Dual structural monitor risers
    [-0.55, 0.55].forEach((xPos) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), brushedAluminumMat);
      post.position.set(xPos, 1.25, -0.25);
      booth.add(post);
    });

    // 5. Display Monitor Housing
    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.2, 0.09), matteCarbonMat);
    monitorFrame.position.set(0, 1.62, -0.18);
    monitorFrame.rotation.x = -0.12;
    booth.add(monitorFrame);

    // 6. Live Animated CanvasTexture Display Screen for THIS game
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 320;
    const screenCtx = screenCanvas.getContext('2d');
    if (screenCtx) {
      drawGameBoothScreen(screenCtx, project, 0);
    }
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.78, 1.1),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
    screenMesh.position.set(0, 1.62, -0.125);
    screenMesh.rotation.x = -0.12;
    booth.add(screenMesh);

    // Modular architectural floor datum grid & structural wireframe bay
    const floorDatum = new THREE.GridHelper(6, 12, 0x3f3f46, 0x18181d);
    floorDatum.position.y = 0.01;
    scene.add(floorDatum);

    const bayGeo = new THREE.BoxGeometry(2.65, 2.55, 1.65);
    const bayEdges = new THREE.EdgesGeometry(bayGeo);
    bayGeo.dispose();
    const bayWireMat = new THREE.LineBasicMaterial({
      color: 0x52525b,
      transparent: true,
      opacity: 0.45,
    });
    const structuralBay = new THREE.LineSegments(bayEdges, bayWireMat);
    structuralBay.position.y = 1.28;
    scene.add(structuralBay);

    // Wireframe UI calibration frame around the display monitor
    const uiFrameGeo = new THREE.BoxGeometry(2.14, 1.38, 0.16);
    const uiFrameEdges = new THREE.EdgesGeometry(uiFrameGeo);
    uiFrameGeo.dispose();
    const uiWireMat = new THREE.LineBasicMaterial({
      color: 0xff3b1d,
      transparent: true,
      opacity: 0.55,
    });
    const uiWireFrame = new THREE.LineSegments(uiFrameEdges, uiWireMat);
    uiWireFrame.position.set(0, 1.62, -0.15);
    uiWireFrame.rotation.x = -0.12;
    booth.add(uiWireFrame);

    // 7. Physical Controller Hardware on Desk matched to project.inputMode
    const lowerMode = project.inputMode.toLowerCase();
    if (lowerMode.includes('webcam')) {
      // Optical sensor bar atop monitor
      const camBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.1), brushedAluminumMat);
      camBar.position.set(0, 2.26, -0.16);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12), accentMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 2.26, -0.1);
      booth.add(camBar, lens);
    } else if (lowerMode.includes('microphone')) {
      // Faceted architectural condenser microphone prop (zero spheres)
      const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 8), brushedAluminumMat);
      micBase.position.set(0, 0.96, 0.25);
      const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), matteCarbonMat);
      micStem.position.set(0, 1.09, 0.25);
      const micHead = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 8), accentMat);
      micHead.position.set(0, 1.25, 0.25);
      booth.add(micBase, micStem, micHead);
    } else {
      // Mechanical keyboard / arcade control deck
      const deckPad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.36), matteCarbonMat);
      deckPad.position.set(0, 0.97, 0.24);
      const keyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.22), brushedAluminumMat);
      keyStrip.position.set(0, 1.0, 0.24);
      const actionKey = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.12), accentMat);
      actionKey.position.set(0.36, 1.015, 0.24);
      booth.add(deckPad, keyStrip, actionKey);
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let elapsed = 0;
    let lastDraw = 0;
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
      if (!prefersReduced) {
        elapsed += delta;
        if (screenCtx && elapsed - lastDraw > 0.08) {
          lastDraw = elapsed;
          drawGameBoothScreen(screenCtx, project, elapsed);
          screenTex.needsUpdate = true;
        }
      }

      controls.update();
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();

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
      screenTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [project, shouldRender3D]);

  if (!shouldRender3D) {
    return (
      <div className="relative w-full h-[210px] rounded-sm overflow-hidden border border-white/10 bg-[#0E0E11]">
        <GameVisualPlate project={project} />
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono-tabular">
          <span className="px-2 py-0.5 rounded-sm bg-[#0B0B0D]/90 border border-white/10 text-[#FF3B1D] font-semibold">
            {project.projectCode}
          </span>
          <span className="px-2 py-0.5 rounded-sm bg-[#0B0B0D]/90 border border-white/10 text-neutral-300">
            {project.inputMode}
          </span>
        </div>
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <span className="pointer-events-none px-2.5 py-1 rounded-sm bg-[#0B0B0D]/90 border border-white/10 text-[11px] font-mono-tabular text-neutral-400 truncate">
            {project.category}
          </span>
          <button
            type="button"
            onClick={() => setMobile3DEnabled(true)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#131316]/95 border border-white/20 text-[11px] font-semibold text-[#F4F4F0] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Box className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
            3D Booth View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[300px] sm:h-[360px] rounded-sm overflow-hidden border border-white/10 bg-[#0E0E11]">
      {webglFailed ? (
        <GameVisualPlate project={project} />
      ) : (
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-sm bg-[#0B0B0D]/90 border border-white/10 text-[11px] font-mono-tabular text-neutral-400">
        3D Exhibition Kiosk · Drag to orbit
      </div>
      {!isDesktop && (
        <button
          type="button"
          onClick={() => setMobile3DEnabled(false)}
          className="absolute top-3 right-3 min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#0B0B0D]/90 border border-white/20 text-[11px] font-semibold text-neutral-200 cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
          2D Card
        </button>
      )}
    </div>
  );
}
