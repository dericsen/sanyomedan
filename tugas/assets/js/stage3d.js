import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function detectSoftwareWebGL() {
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

function createArchitecturalFloorTexture() {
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

function createKioskScreenTexture(project, isHighlighted) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 384, 240);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 384; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }

    ctx.fillStyle = isHighlighted ? '#FF3B1D' : '#F4F4F0';
    ctx.fillRect(20, 20, 44, 4);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '600 15px monospace';
    ctx.fillText(project.projectCode, 20, 48);

    ctx.fillStyle = '#6b7280';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(String(project.category || '').toUpperCase(), 105, 48);

    ctx.fillStyle = '#F4F4F0';
    ctx.font = '700 28px sans-serif';
    const title = project.title.length > 20 ? `${project.title.slice(0, 19)}…` : project.title;
    ctx.fillText(title, 20, 108);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '500 15px sans-serif';
    ctx.fillText(`PIC: ${project.picName}`, 20, 140);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(20, 176);
    ctx.lineTo(364, 176);
    ctx.stroke();

    ctx.fillStyle = project.launchUrl ? '#F4F4F0' : '#71717a';
    ctx.font = '600 14px monospace';
    ctx.fillText(project.launchUrl ? 'PLAYABLE BUILD READY' : 'ON-SITE DEMO BOOTH', 20, 208);

    if (project.avgRating !== null && project.avgRating !== undefined) {
      ctx.fillStyle = '#FF3B1D';
      ctx.fillText(`★ ${Number(project.avgRating).toFixed(1)}`, 296, 208);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Mounts the interactive desktop 3D exhibition hall floor (43 kiosks in 3 curved gallery arcs).
 */
export function mountExhibitionStage3D(container, projects, callbacks) {
  if (!container || !projects || projects.length === 0) {
    return { dispose() {}, setCategory() {}, setViewMode() {}, setFocusedIndex() {} };
  }

  const isSoftwareGl = detectSoftwareWebGL();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    callbacks.onWebglFail?.();
    return { dispose() {}, setCategory() {}, setViewMode() {}, setFocusedIndex() {} };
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

  scene.add(new THREE.HemisphereLight('#ffffff', '#141417', 0.65));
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

  const archGridGroup = new THREE.Group();
  scene.add(archGridGroup);

  const floorDatumGrid = new THREE.GridHelper(38, 38, 0x3f3f46, 0x1e1e24);
  floorDatumGrid.position.y = 0.01;
  archGridGroup.add(floorDatumGrid);

  const trussLineMat = new THREE.LineBasicMaterial({ color: 0x52525b, transparent: true, opacity: 0.45 });
  const bayBoxGeo = new THREE.BoxGeometry(20, 4.4, 10.6);
  const bayEdges = new THREE.EdgesGeometry(bayBoxGeo);
  bayBoxGeo.dispose();
  const outerStructuralBay = new THREE.LineSegments(bayEdges, trussLineMat);
  outerStructuralBay.position.set(0, 2.2, -2.5);
  archGridGroup.add(outerStructuralBay);

  const ribGeo = new THREE.BoxGeometry(20, 0.32, 0.32);
  const ribEdges = new THREE.EdgesGeometry(ribGeo);
  ribGeo.dispose();
  for (let zBay = -7.2; zBay <= 2.4; zBay += 2.4) {
    const rib = new THREE.LineSegments(ribEdges, trussLineMat);
    rib.position.set(0, 4.24, zBay);
    archGridGroup.add(rib);
  }

  const colGeo = new THREE.BoxGeometry(0.14, 4.4, 0.14);
  const colMat = new THREE.MeshStandardMaterial({ color: '#1f1f24', metalness: 0.85, roughness: 0.3 });
  [-10, 0, 10].forEach((cx) => {
    [-7.5, 2.5].forEach((cz) => {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 2.2, cz);
      archGridGroup.add(col);
    });
  });

  const kioskMatBase = new THREE.MeshStandardMaterial({ color: '#17171b', metalness: 0.75, roughness: 0.35 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: '#3f3f46', metalness: 0.9, roughness: 0.2 });

  const clickableMeshes = [];
  const screenTextures = [];
  const stations = [];

  const wireframeBoxGeo = new THREE.BoxGeometry(1.36, 1.98, 0.82);
  const wireframeBoxEdges = new THREE.EdgesGeometry(wireframeBoxGeo);
  wireframeBoxGeo.dispose();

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

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 0.62), kioskMatBase);
    plinth.position.y = 0.44;
    plinth.castShadow = !isSoftwareGl;
    plinth.receiveShadow = !isSoftwareGl;
    booth.add(plinth);

    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.14), aluminumMat);
    stand.position.set(0, 1.12, -0.06);
    booth.add(stand);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.08), kioskMatBase);
    bezel.position.set(0, 1.48, 0.02);
    bezel.rotation.x = -0.18;
    bezel.castShadow = !isSoftwareGl;
    booth.add(bezel);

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

    const stripMat = new THREE.MeshStandardMaterial({
      color: project.isFeatured ? '#FF3B1D' : '#52525b',
      emissive: project.isFeatured ? '#FF3B1D' : '#18181b',
      emissiveIntensity: project.isFeatured ? 0.9 : 0.2,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, 0.02), stripMat);
    strip.position.set(0, 0.82, 0.315);
    booth.add(strip);

    const wireframeMat = new THREE.LineBasicMaterial({ color: 0x3f3f46, transparent: true, opacity: 0.28 });
    const wireframeFrame = new THREE.LineSegments(wireframeBoxEdges, wireframeMat);
    wireframeFrame.position.y = 0.99;
    booth.add(wireframeFrame);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.95, 0.8), new THREE.MeshBasicMaterial({ visible: false }));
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
    });
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let activeCategory = 'All';
  let viewMode = 'gallery';
  let focusedIndex = 0;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2(99, 99);
  const pointerParallax = { x: 0, y: 0 };
  const targetCamPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const forwardVec = new THREE.Vector3();
  let hoveredIdx = -1;
  let lastRaycast = 0;

  const updateMouse = (clientX, clientY) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    pointerParallax.x = mouse.x;
    pointerParallax.y = mouse.y;
  };

  const onPointerMove = (e) => {
    updateMouse(e.clientX, e.clientY);
    const now = performance.now();
    if (now - lastRaycast < 45) return;
    lastRaycast = now;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(clickableMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.stationIndex;
      if (idx !== hoveredIdx) {
        hoveredIdx = idx;
        callbacks.onHoverChange?.(stations[idx].project);
      }
      renderer.domElement.style.cursor = 'pointer';
    } else {
      if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        callbacks.onHoverChange?.(null);
      }
      renderer.domElement.style.cursor = 'default';
    }
  };

  const onClick = (e) => {
    updateMouse(e.clientX, e.clientY);
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(clickableMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.stationIndex;
      const target = stations[idx]?.project;
      if (target) {
        callbacks.onNavigate?.(target);
      }
    }
  };

  const onContextLost = (e) => {
    e.preventDefault();
    callbacks.onWebglFail?.();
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

  const afterDraw = (cb) => {
    const gl = renderer.getContext();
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

    stations.forEach((st, idx) => {
      const isHovered = idx === hoveredIdx;
      const isFocused = viewMode === 'station' && idx === focusedIndex;
      const matchesCat = activeCategory === 'All' || st.project.category === activeCategory;

      const targetY = isHovered || isFocused ? 0.16 : matchesCat && activeCategory !== 'All' ? 0.08 : 0;
      st.group.position.y = THREE.MathUtils.damp(st.group.position.y, targetY, 7, delta);

      const targetEmissive = isHovered || isFocused ? 1.15 : matchesCat ? 0.78 : 0.22;
      st.screenMat.emissiveIntensity = THREE.MathUtils.damp(st.screenMat.emissiveIntensity, targetEmissive, 7, delta);

      if (isHovered || isFocused || (activeCategory !== 'All' && matchesCat)) {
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
        st.wireframeMat.opacity = activeCategory !== 'All' ? 0.1 : 0.24;
      }
    });

    if (viewMode === 'station' && stations[focusedIndex]) {
      const st = stations[focusedIndex];
      forwardVec.set(0, 0, 1).applyQuaternion(st.group.quaternion);
      targetCamPos.copy(st.basePos).addScaledVector(forwardVec, 2.55);
      targetCamPos.y = 1.72;
      targetLook.copy(st.basePos);
      targetLook.y = 1.38;
    } else {
      targetCamPos.set(pointerParallax.x * 0.9, 4.55 - pointerParallax.y * 0.35, 12.2);
      targetLook.set(pointerParallax.x * 0.3, 1.1, -1.4);
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 4.5, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 4.5, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 4.5, delta);
    currentLook.x = THREE.MathUtils.damp(currentLook.x, targetLook.x, 4.5, delta);
    currentLook.y = THREE.MathUtils.damp(currentLook.y, targetLook.y, 4.5, delta);
    currentLook.z = THREE.MathUtils.damp(currentLook.z, targetLook.z, 4.5, delta);
    camera.lookAt(currentLook);

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  tick();

  return {
    setCategory(cat) {
      activeCategory = cat || 'All';
    },
    setViewMode(mode) {
      viewMode = mode === 'station' ? 'station' : 'gallery';
    },
    setFocusedIndex(idx) {
      focusedIndex = Math.max(0, Math.min(stations.length - 1, idx));
    },
    dispose() {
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
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      screenTextures.forEach((t) => t.dispose());
      floorTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

function drawGameBoothScreen(ctx, project, t) {
  const w = 512;
  const h = 320;
  ctx.fillStyle = '#0e0e11';
  ctx.fillRect(0, 0, w, h);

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

  ctx.save();
  const id = Number(project.excelId) || 0;
  if (id === 3 || id === 10 || id === 20 || id === 25 || id === 34) {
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
    for (let i = 0; i < 5; i++) {
      const progress = (i / 5 + t * 0.22) % 1;
      const r = 18 + progress * 105;
      ctx.strokeStyle = i === 0 ? '#FF3B1D' : `rgba(244,244,240,${(1 - progress) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(256, 175, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (id === 8 || id === 11 || id === 19 || id === 22) {
    for (let i = 0; i < 16; i++) {
      const barH = 18 + Math.abs(Math.sin(t * 3 + i * 0.55)) * 74;
      ctx.fillStyle = barH > 72 ? '#FF3B1D' : 'rgba(244,244,240,0.45)';
      ctx.fillRect(104 + i * 19, 224 - barH, 10, barH);
    }
  } else if (id === 2 || id === 7 || id === 18 || id === 24 || id === 29 || id === 30 || id === 31) {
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

  ctx.fillStyle = '#131316';
  ctx.fillRect(0, 0, w, 74);
  ctx.fillStyle = '#FF3B1D';
  ctx.fillRect(24, 22, 36, 4);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 14px monospace';
  ctx.fillText(`${project.projectCode}  ·  ${String(project.category || '').toUpperCase()}`, 72, 29);

  ctx.fillStyle = '#F4F4F0';
  ctx.font = '700 26px sans-serif';
  const title = project.title.length > 26 ? `${project.title.slice(0, 25)}…` : project.title;
  ctx.fillText(title, 24, 62);

  ctx.fillStyle = '#131316';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '500 13px monospace';
  ctx.fillText(`INPUT: ${project.inputMode}`, 24, h - 16);
  ctx.fillStyle = project.launchUrl ? '#F4F4F0' : '#71717a';
  ctx.fillText(project.launchUrl ? 'LIVE WEB BUILD' : 'ON-SITE BUILD', w - 135, h - 16);
}

/**
 * Mounts the 7-part interactive 3D project booth kiosk with OrbitControls.
 */
export function mountProjectArtifact3D(container, project, onWebglFail) {
  if (!container || !project) return { dispose() {} };

  const isSoftwareGl = detectSoftwareWebGL();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    onWebglFail?.();
    return { dispose() {} };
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

  scene.add(new THREE.HemisphereLight('#ffffff', '#18181b', 0.7));
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(4, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#e4e4e7', 0.85);
  rim.position.set(-4, 3, -4);
  scene.add(rim);

  const booth = new THREE.Group();
  scene.add(booth);

  const matteCarbonMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.55, roughness: 0.45 });
  const brushedAluminumMat = new THREE.MeshStandardMaterial({ color: '#52525b', metalness: 0.9, roughness: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#FF3B1D', emissive: '#FF3B1D', emissiveIntensity: 0.85, roughness: 0.3 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 1.15), matteCarbonMat);
  plinth.position.y = 0.45;
  booth.add(plinth);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.05, 1.18), brushedAluminumMat);
  deck.position.y = 0.92;
  booth.add(deck);

  const badgeBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.035, 0.03), accentMat);
  badgeBar.position.set(0, 0.84, 0.58);
  booth.add(badgeBar);

  [-0.55, 0.55].forEach((xPos) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), brushedAluminumMat);
    post.position.set(xPos, 1.25, -0.25);
    booth.add(post);
  });

  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.2, 0.09), matteCarbonMat);
  monitorFrame.position.set(0, 1.62, -0.18);
  monitorFrame.rotation.x = -0.12;
  booth.add(monitorFrame);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 320;
  const screenCtx = screenCanvas.getContext('2d');
  if (screenCtx) drawGameBoothScreen(screenCtx, project, 0);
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

  const floorDatum = new THREE.GridHelper(6, 12, 0x3f3f46, 0x18181d);
  floorDatum.position.y = 0.01;
  scene.add(floorDatum);

  const bayGeo = new THREE.BoxGeometry(2.65, 2.55, 1.65);
  const bayEdges = new THREE.EdgesGeometry(bayGeo);
  bayGeo.dispose();
  const structuralBay = new THREE.LineSegments(
    bayEdges,
    new THREE.LineBasicMaterial({ color: 0x52525b, transparent: true, opacity: 0.45 })
  );
  structuralBay.position.y = 1.28;
  scene.add(structuralBay);

  const uiFrameGeo = new THREE.BoxGeometry(2.14, 1.38, 0.16);
  const uiFrameEdges = new THREE.EdgesGeometry(uiFrameGeo);
  uiFrameGeo.dispose();
  const uiWireFrame = new THREE.LineSegments(
    uiFrameEdges,
    new THREE.LineBasicMaterial({ color: 0xff3b1d, transparent: true, opacity: 0.55 })
  );
  uiWireFrame.position.set(0, 1.62, -0.15);
  uiWireFrame.rotation.x = -0.12;
  booth.add(uiWireFrame);

  const lowerMode = String(project.inputMode || '').toLowerCase();
  if (lowerMode.includes('webcam')) {
    const camBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.1), brushedAluminumMat);
    camBar.position.set(0, 2.26, -0.16);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12), accentMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 2.26, -0.1);
    booth.add(camBar, lens);
  } else if (lowerMode.includes('microphone')) {
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 8), brushedAluminumMat);
    micBase.position.set(0, 0.96, 0.25);
    const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), matteCarbonMat);
    micStem.position.set(0, 1.09, 0.25);
    const micHead = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 8), accentMat);
    micHead.position.set(0, 1.25, 0.25);
    booth.add(micBase, micStem, micHead);
  } else {
    const deckPad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.36), matteCarbonMat);
    deckPad.position.set(0, 0.97, 0.24);
    const keyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.22), brushedAluminumMat);
    keyStrip.position.set(0, 1.0, 0.24);
    const actionKey = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.12), accentMat);
    actionKey.position.set(0.36, 1.015, 0.24);
    booth.add(deckPad, keyStrip, actionKey);
  }

  const onContextLost = (e) => {
    e.preventDefault();
    onWebglFail?.();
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

  const afterDraw = (cb) => {
    const gl = renderer.getContext();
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

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      screenTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
