import * as THREE from 'three';
import { loadShaderFile } from '../terrain/terrainshaderloader';
// @ts-ignore
import { planetTypes } from '../../terrainGenerationUtils/planettypes.js';
// @ts-ignore
import { periodicTableElements } from '../../terrainGenerationUtils/elements.js';

// --- UI Entry Point ---
export function createDebugPreviewUI() {
  // Remove any existing modal
  let modal = document.getElementById('unified-shader-preview-modal');
  if (modal) modal.remove();
  // Modal container
  modal = document.createElement('div');
  modal.id = 'unified-shader-preview-modal';
  modal.style.position = 'fixed';
  modal.style.left = '50%';
  modal.style.top = '50%';
  modal.style.transform = 'translate(-50%, -50%)';
  modal.style.width = '80vw';
  modal.style.height = '90vh';
  modal.style.background = 'rgba(20,22,30,0.98)';
  modal.style.zIndex = '30000';
  modal.style.display = 'flex';
  modal.style.flexDirection = 'column';
  modal.style.alignItems = 'center';
  modal.style.justifyContent = 'flex-start';
  modal.style.padding = '32px 40px 24px 40px';
  modal.style.borderRadius = '24px';
  modal.style.boxShadow = '0 8px 48px 0 rgba(0,0,0,0.28)';
  modal.style.overflow = 'hidden';

  // Header
  const header = document.createElement('h2');
  header.innerText = 'Unified Element Shader Preview';
  header.style.color = '#fff';
  header.style.margin = '0 0 18px 0';
  header.style.fontSize = '2.2em';
  modal.appendChild(header);

  // --- Redesigned Element selection UI ---
  const elementSection = document.createElement('div');
  elementSection.style.width = '100%';
  elementSection.style.maxWidth = 'none';
  elementSection.style.background = 'rgba(30,32,44,0.98)';
  elementSection.style.borderRadius = '16px';
  elementSection.style.boxShadow = '0 2px 16px 0 rgba(0,0,0,0.18)';
  elementSection.style.padding = '24px 32px 18px 32px';
  elementSection.style.margin = '0 0 24px 0';
  elementSection.style.display = 'flex';
  elementSection.style.flexDirection = 'column';
  elementSection.style.alignItems = 'flex-start';
  elementSection.style.overflow = 'visible';

  const elementHeader = document.createElement('div');
  elementHeader.innerText = 'Select Elements:';
  elementHeader.style.fontWeight = 'bold';
  elementHeader.style.fontSize = '1.3em';
  elementHeader.style.color = '#b3e0ff';
  elementHeader.style.marginBottom = '16px';
  elementSection.appendChild(elementHeader);

  const elementList = document.createElement('div');
  elementList.style.display = 'grid';
  elementList.style.gridTemplateColumns = 'repeat(auto-fit, minmax(210px, 1fr))';
  elementList.style.gap = '28px 32px';
  elementList.style.maxHeight = '38vh';
  elementList.style.overflowY = 'auto';
  elementList.style.width = '100%';
  elementList.style.background = 'none';
  elementList.style.padding = '0';
  elementList.style.margin = '0';

  // Get all unique element symbols from the full periodic table
  const allElements = periodicTableElements.map((e: any): string => e['Sym.']);
  const checkboxes: Record<string, HTMLInputElement> = {};
  // --- Swatch overlay modal for enlarged preview ---
  let swatchOverlay: HTMLDivElement | null = null;
  let swatchOverlayRenderer: THREE.WebGLRenderer | null = null;
  let swatchOverlayAnimId: number | null = null;
  let swatchOverlayMesh: THREE.Mesh | null = null;
  let swatchOverlayMaterial: THREE.ShaderMaterial | null = null;
  let swatchOverlayScene: THREE.Scene | null = null;
  let swatchOverlayCamera: THREE.PerspectiveCamera | null = null;
  let swatchOverlaySymbol: string | null = null;
  function showSwatchOverlay(symbol: string, frag: string) {
    // Clean up any previous overlay
    if (swatchOverlay) {
      swatchOverlay.remove();
      swatchOverlay = null;
    }
    if (swatchOverlayRenderer) {
      swatchOverlayRenderer.dispose();
      swatchOverlayRenderer = null;
    }
    if (swatchOverlayAnimId) {
      cancelAnimationFrame(swatchOverlayAnimId);
      swatchOverlayAnimId = null;
    }
    swatchOverlay = document.createElement('div');
    swatchOverlay.style.position = 'fixed';
    swatchOverlay.style.left = '0';
    swatchOverlay.style.top = '0';
    swatchOverlay.style.width = '100vw';
    swatchOverlay.style.height = '100vh';
    swatchOverlay.style.background = 'rgba(10,12,20,0.85)';
    swatchOverlay.style.zIndex = '40000';
    swatchOverlay.style.display = 'flex';
    swatchOverlay.style.alignItems = 'center';
    swatchOverlay.style.justifyContent = 'center';
    swatchOverlay.style.transition = 'opacity 0.15s';
    swatchOverlay.style.opacity = '1';
    swatchOverlay.style.cursor = 'pointer';
    // Add explicit close button to overlay
    const closeBtn = document.createElement('button');
    closeBtn.innerText = 'Close';
    closeBtn.style.position = 'absolute';
    closeBtn.style.top = '24px';
    closeBtn.style.right = '36px';
    closeBtn.style.fontSize = '1.1em';
    closeBtn.style.padding = '6px 18px';
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.zIndex = '10';
    closeBtn.style.background = 'rgba(30,32,44,0.98)';
    closeBtn.style.color = '#fff';
    closeBtn.style.border = '1.5px solid #444';
    closeBtn.style.borderRadius = '8px';
    closeBtn.style.boxShadow = '0 1px 8px 0 rgba(0,0,0,0.10)';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (swatchOverlay) swatchOverlay.style.opacity = '0';
      setTimeout(() => { if (swatchOverlay) swatchOverlay.remove(); swatchOverlay = null; }, 150);
    });
    // Large preview area
    const previewArea = document.createElement('div');
    previewArea.style.width = 'min(600px, 50vw)';
    previewArea.style.height = 'min(600px, 50vw)';
    previewArea.style.maxWidth = '50vw';
    previewArea.style.maxHeight = '50vw';
    previewArea.style.background = '#181a22';
    previewArea.style.borderRadius = '24px';
    previewArea.style.boxShadow = '0 4px 32px 0 rgba(0,0,0,0.28)';
    previewArea.style.display = 'flex';
    previewArea.style.alignItems = 'center';
    previewArea.style.justifyContent = 'center';
    previewArea.style.position = 'relative';
    swatchOverlay.appendChild(previewArea);
    swatchOverlay.appendChild(closeBtn);
    document.body.appendChild(swatchOverlay);
    // Setup Three.js preview
    swatchOverlayScene = new THREE.Scene();
    swatchOverlayCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
    swatchOverlayCamera.position.set(0, 0, 2.5);
    swatchOverlayScene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const light = new THREE.DirectionalLight(0xffffff, 0.7);
    light.position.set(2, 2, 2);
    swatchOverlayScene.add(light);
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    try {
      swatchOverlayMaterial = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0.0 } },
        vertexShader: `
          varying vec3 vWorldPosition;
          varying vec3 vNormal;
          varying vec3 vViewDirection;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            vNormal = normalize(normalMatrix * normal);
            vViewDirection = normalize(cameraPosition - worldPosition.xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: frag,
      });
    } catch (e) {
      logSwatchShaderError(symbol + ' (overlay)', e, frag);
    }
    // Only create mesh if swatchOverlayMaterial is valid
    swatchOverlayMesh = new THREE.Mesh(geometry, swatchOverlayMaterial || undefined);
    swatchOverlayScene.add(swatchOverlayMesh);
    swatchOverlayRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    swatchOverlayRenderer.setClearColor(0x222233, 0);
    swatchOverlayRenderer.setSize(previewArea.clientWidth, previewArea.clientHeight);
    swatchOverlayRenderer.domElement.style.width = '100%';
    swatchOverlayRenderer.domElement.style.height = '100%';
    previewArea.appendChild(swatchOverlayRenderer.domElement);
    function animate() {
      swatchOverlayAnimId = requestAnimationFrame(animate);
      if (swatchOverlayMesh) {
        swatchOverlayMesh.rotation.x += 0.01;
        swatchOverlayMesh.rotation.y += 0.015;
      }
      if (swatchOverlayMaterial) swatchOverlayMaterial.uniforms.time.value = performance.now() * 0.001;
      swatchOverlayRenderer!.render(swatchOverlayScene!, swatchOverlayCamera!);
    }
    animate();
    swatchOverlaySymbol = symbol;
    logSwatchShaderSource(symbol + ' (overlay)', frag);
  }

  // --- Failed swatch tracking ---
  const failedSwatches = new Set<string>();
  let failedSwatchList: HTMLDivElement | null = null;
  function updateFailedSwatchList() {
    if (!failedSwatchList) return;
    failedSwatchList.innerHTML = '';
    if (failedSwatches.size === 0) {
      failedSwatchList.style.display = 'none';
      return;
    }
    failedSwatchList.style.display = 'block';
    const title = document.createElement('div');
    title.innerText = 'Failed to load swatches:';
    title.style.color = '#f77';
    title.style.fontWeight = 'bold';
    title.style.margin = '8px 0 2px 0';
    failedSwatchList.appendChild(title);
    failedSwatches.forEach(sym => {
      if (!failedSwatchList) return;
      const item = document.createElement('div');
      item.innerText = sym;
      item.style.color = '#fbb';
      item.style.fontFamily = 'monospace';
      failedSwatchList.appendChild(item);
    });
  }

  allElements.forEach((symbol: string, i: number) => {
    const label = document.createElement('label');
    label.style.display = 'flex';
    label.style.alignItems = 'center';
    label.style.background = 'rgba(40,44,60,0.92)';
    label.style.borderRadius = '8px';
    label.style.padding = '4px 8px 4px 4px';
    label.style.cursor = 'pointer';
    label.style.gap = '7px';
    label.style.fontSize = '1em';
    label.style.color = '#e0e6f0';
    label.style.transition = 'background 0.2s';
    label.onmouseenter = () => label.style.background = 'rgba(60,80,120,0.92)';
    label.onmouseleave = () => label.style.background = 'rgba(40,44,60,0.92)';

    // Swatch container for 3D preview
    const swatchContainer = document.createElement('span');
    swatchContainer.style.display = 'inline-block';
    swatchContainer.style.width = '80px';
    swatchContainer.style.height = '80px';
    swatchContainer.style.borderRadius = '16px';
    swatchContainer.style.marginRight = '16px';
    swatchContainer.style.border = '3px solid #222';
    swatchContainer.style.background = '#222';
    swatchContainer.style.position = 'relative';
    swatchContainer.style.overflow = 'hidden';
    label.appendChild(swatchContainer);

    // Loading spinner
    const spinner = document.createElement('div');
    spinner.style.position = 'absolute';
    spinner.style.top = '50%';
    spinner.style.left = '50%';
    spinner.style.transform = 'translate(-50%,-50%)';
    spinner.style.width = '36px';
    spinner.style.height = '36px';
    spinner.style.border = '2px solid #888';
    spinner.style.borderTop = '2px solid #333';
    spinner.style.borderRadius = '50%';
    spinner.style.animation = 'spin 1s linear infinite';
    spinner.style.display = 'none';
    swatchContainer.appendChild(spinner);
    // Add keyframes for spinner
    if (!document.getElementById('shader-preview-spinner-style')) {
      const style = document.createElement('style');
      style.id = 'shader-preview-spinner-style';
      style.innerHTML = '@keyframes spin { 0%{transform:translate(-50%,-50%) rotate(0deg);} 100%{transform:translate(-50%,-50%) rotate(360deg);} }';
      document.head.appendChild(style);
    }

    // Checkbox
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.value = symbol;
    cb.style.accentColor = '#888';
    cb.style.margin = '0 3px 0 0';
    checkboxes[symbol] = cb;
    label.appendChild(cb);

    // Lookup full name and atomic number
    let fullName = 'Unknown';
    let atomicNumber = '-';
    const elemInfo = periodicTableElements.find((e: any) => e['Sym.'] === symbol);
    if (elemInfo) {
      fullName = elemInfo['Element'] || 'Unknown';
      atomicNumber = elemInfo['Z'] ? String(elemInfo['Z']) : '-';
    }
    // Symbol text
    const symbolSpan = document.createElement('span');
    symbolSpan.innerText = symbol;
    symbolSpan.style.fontWeight = 'bold';
    symbolSpan.style.letterSpacing = '0.5px';
    symbolSpan.style.fontSize = '1.5em';
    label.appendChild(symbolSpan);
    // Name and index below
    const infoDiv = document.createElement('div');
    infoDiv.style.display = 'flex';
    infoDiv.style.flexDirection = 'column';
    infoDiv.style.alignItems = 'flex-start';
    infoDiv.style.marginLeft = '8px';
    infoDiv.style.lineHeight = '1.1';
    // Full name
    const nameSpan = document.createElement('span');
    nameSpan.innerText = fullName;
    nameSpan.style.fontSize = '1.1em';
    nameSpan.style.color = '#b3e0ff';
    // Index
    const indexSpan = document.createElement('span');
    indexSpan.innerText = `#${atomicNumber}`;
    indexSpan.style.fontSize = '1em';
    indexSpan.style.color = '#aaa';
    infoDiv.appendChild(nameSpan);
    infoDiv.appendChild(indexSpan);
    label.appendChild(infoDiv);

    // 3D preview logic
    let swatchRenderer: THREE.WebGLRenderer | null = null;
    let swatchAnimId: number | null = null;
    let swatchMesh: THREE.Mesh | null = null;
    let swatchScene: THREE.Scene | null = null;
    let swatchCamera: THREE.PerspectiveCamera | null = null;
    let swatchMaterial: THREE.ShaderMaterial | null = null;
    let lastSymbol = '';
    let lastFrag = '';
    let isHovered = false;
    // Static placeholder
    const placeholder = document.createElement('div');
    placeholder.style.width = '80px';
    placeholder.style.height = '80px';
    placeholder.style.display = 'flex';
    placeholder.style.alignItems = 'center';
    placeholder.style.justifyContent = 'center';
    placeholder.style.background = '#222';
    placeholder.style.color = '#888';
    placeholder.style.fontSize = '0.95em';
    placeholder.style.borderRadius = '16px';
    placeholder.style.border = '3px solid #222';
    placeholder.innerText = 'Hover\nto preview';
    swatchContainer.appendChild(placeholder);

    async function load3DPreview() {
      // Clean up old renderer
      if (swatchRenderer) {
        swatchRenderer.dispose();
        if (swatchRenderer.domElement.parentElement) swatchRenderer.domElement.parentElement.removeChild(swatchRenderer.domElement);
        swatchRenderer = null;
      }
      if (swatchAnimId) {
        cancelAnimationFrame(swatchAnimId);
        swatchAnimId = null;
      }
      // Remove placeholder
      if (placeholder.parentElement) placeholder.parentElement.removeChild(placeholder);
      spinner.style.display = 'block';
      // Load shader
      let frag = '';
      let failed = false;
      try {
        frag = await loadShaderFile(symbol);
        if (!frag || !frag.includes('void main')) throw new Error('No main() in shader');
        failedSwatches.delete(symbol);
        // Reset swatch style if previously failed
        swatchContainer.style.background = '#222';
        swatchContainer.style.border = '3px solid #222';
      } catch (e) {
        frag = '';
        failed = true;
        failedSwatches.add(symbol);
        logSwatchShaderError(symbol, e, frag);
        // Mark swatch as failed visually
        swatchContainer.style.background = '#a22';
        swatchContainer.style.border = '3px solid #f33';
      }
      updateFailedSwatchList();
      lastFrag = frag;
      // Minimal vertex shader
      const vert = `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec3 vViewDirection;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          vNormal = normalize(normalMatrix * normal);
          vViewDirection = normalize(cameraPosition - worldPosition.xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `;
      // Fallback fragment shader if load fails
      if (!frag || !frag.includes('void main')) {
        frag = `
          precision highp float;
          varying vec3 vWorldPosition;
          varying vec3 vNormal;
          varying vec3 vViewDirection;
          uniform float time;
          void main() {
            gl_FragColor = vec4(0.5,0.5,0.5,1.0);
          }
        `;
      }
      // Setup scene
      swatchScene = new THREE.Scene();
      swatchCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
      swatchCamera.position.set(0, 0, 2.5);
      swatchScene.add(new THREE.AmbientLight(0xffffff, 0.8));
      const light = new THREE.DirectionalLight(0xffffff, 0.7);
      light.position.set(2, 2, 2);
      swatchScene.add(light);
      // Box geometry
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      try {
        swatchMaterial = new THREE.ShaderMaterial({
          uniforms: { time: { value: 0.0 } },
          vertexShader: vert,
          fragmentShader: frag,
        });
      } catch (e) {
        logSwatchShaderError(symbol, e, frag);
      }
      // Only create mesh if material is valid
      swatchMesh = new THREE.Mesh(geometry, swatchMaterial || undefined);
      swatchScene.add(swatchMesh);
      // Renderer
      swatchRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      swatchRenderer.setClearColor(0x222233, 0);
      swatchRenderer.setSize(80, 80);
      swatchRenderer.domElement.style.width = '80px';
      swatchRenderer.domElement.style.height = '80px';
      swatchRenderer.domElement.style.display = 'block';
      swatchContainer.appendChild(swatchRenderer.domElement);
      // Animate
      function animateSwatch() {
        swatchAnimId = requestAnimationFrame(animateSwatch);
        if (swatchMesh) {
          if (isHovered) {
            swatchMesh.rotation.x += 0.01;
            swatchMesh.rotation.y += 0.015;
          }
        }
        if (swatchMaterial) swatchMaterial.uniforms.time.value = performance.now() * 0.001;
        swatchRenderer!.render(swatchScene!, swatchCamera!);
      }
      animateSwatch();
      spinner.style.display = 'none';
      logSwatchShaderSource(symbol, frag);
    }
    function unload3DPreview() {
      if (swatchRenderer) {
        swatchRenderer.dispose();
        if (swatchRenderer.domElement.parentElement) swatchRenderer.domElement.parentElement.removeChild(swatchRenderer.domElement);
        swatchRenderer = null;
      }
      if (swatchAnimId) {
        cancelAnimationFrame(swatchAnimId);
        swatchAnimId = null;
      }
      // Restore placeholder if not present
      if (!placeholder.parentElement) swatchContainer.appendChild(placeholder);
    }
    // Only rotate mesh on hover
    swatchContainer.addEventListener('mouseenter', () => {
      isHovered = true;
      load3DPreview();
    });
    swatchContainer.addEventListener('mouseleave', () => {
      isHovered = false;
      unload3DPreview();
    });
    // Swatch click for enlarged preview (stable, explicit close)
    swatchContainer.addEventListener('click', () => {
      if (lastFrag) showSwatchOverlay(symbol, lastFrag);
    });
    // Initial load
    // Show placeholder by default

    elementList.appendChild(label);
  });
  // --- Failed swatch list UI ---
  failedSwatchList = document.createElement('div');
  failedSwatchList.style.margin = '10px 0 0 0';
  failedSwatchList.style.fontSize = '1em';
  failedSwatchList.style.color = '#f77';
  failedSwatchList.style.display = 'none';
  if (failedSwatchList) elementSection.appendChild(failedSwatchList);
  elementSection.appendChild(elementList);
  modal.appendChild(elementSection);

  // --- Shader Logging UI ---
  const shaderLogSection = document.createElement('div');
  shaderLogSection.style.width = '100%';
  shaderLogSection.style.margin = '18px 0 0 0';
  shaderLogSection.style.background = 'rgba(30,32,44,0.98)';
  shaderLogSection.style.borderRadius = '12px';
  shaderLogSection.style.boxShadow = '0 1px 8px 0 rgba(0,0,0,0.10)';
  shaderLogSection.style.padding = '12px 18px 12px 18px';
  shaderLogSection.style.display = 'flex';
  shaderLogSection.style.flexDirection = 'column';
  shaderLogSection.style.alignItems = 'flex-start';
  shaderLogSection.style.gap = '8px';

  const shaderLogHeader = document.createElement('div');
  shaderLogHeader.innerText = 'Shader Logging:';
  shaderLogHeader.style.fontWeight = 'bold';
  shaderLogHeader.style.fontSize = '1.1em';
  shaderLogHeader.style.color = '#b3e0ff';
  shaderLogSection.appendChild(shaderLogHeader);

  // --- Log copy controls ---
  const logControls = document.createElement('div');
  logControls.style.display = 'flex';
  logControls.style.alignItems = 'center';
  logControls.style.gap = '18px';
  logControls.style.margin = '4px 0 0 0';

  // Number input for message count
  const msgCountLabel = document.createElement('label');
  msgCountLabel.innerText = 'Messages:';
  msgCountLabel.style.color = '#b3e0ff';
  msgCountLabel.style.fontSize = '1em';
  msgCountLabel.style.marginRight = '4px';
  const msgCountInput = document.createElement('input');
  msgCountInput.type = 'number';
  msgCountInput.min = '1';
  msgCountInput.max = '40';
  msgCountInput.value = '40';
  msgCountInput.style.width = '48px';
  msgCountInput.style.marginRight = '8px';
  msgCountInput.style.fontSize = '1em';
  msgCountInput.style.background = '#222';
  msgCountInput.style.color = '#fff';
  msgCountInput.style.border = '1px solid #444';
  msgCountInput.style.borderRadius = '4px';
  msgCountInput.style.padding = '2px 4px';
  logControls.appendChild(msgCountLabel);
  logControls.appendChild(msgCountInput);

  // Range input for percentage
  const percentLabel = document.createElement('label');
  percentLabel.innerText = 'Percent:';
  percentLabel.style.color = '#b3e0ff';
  percentLabel.style.fontSize = '1em';
  percentLabel.style.marginLeft = '8px';
  percentLabel.style.marginRight = '4px';
  const percentInput = document.createElement('input');
  percentInput.type = 'range';
  percentInput.min = '1';
  percentInput.max = '100';
  percentInput.value = '100';
  percentInput.style.width = '90px';
  percentInput.style.marginRight = '8px';
  logControls.appendChild(percentLabel);
  logControls.appendChild(percentInput);
  const percentValue = document.createElement('span');
  percentValue.innerText = '100%';
  percentValue.style.color = '#b3e0ff';
  percentValue.style.fontSize = '1em';
  logControls.appendChild(percentValue);
  percentInput.oninput = () => {
    percentValue.innerText = percentInput.value + '%';
  };
  shaderLogSection.appendChild(logControls);

  const shaderLogArea = document.createElement('pre');
  shaderLogArea.style.width = '100%';
  shaderLogArea.style.maxHeight = '120px';
  shaderLogArea.style.overflowY = 'auto';
  shaderLogArea.style.background = '#181a22';
  shaderLogArea.style.color = '#fbb';
  shaderLogArea.style.fontSize = '0.98em';
  shaderLogArea.style.fontFamily = 'monospace';
  shaderLogArea.style.padding = '8px 12px';
  shaderLogArea.style.borderRadius = '8px';
  shaderLogArea.style.margin = '0';
  shaderLogArea.style.whiteSpace = 'pre-wrap';
  shaderLogArea.innerText = '';
  shaderLogSection.appendChild(shaderLogArea);

  elementSection.appendChild(shaderLogSection);

  // --- Shader log relay logic ---
  let shaderLogBuffer: string[] = [];
  function logShaderError(msg: string) {
    shaderLogBuffer.push(msg);
    if (shaderLogBuffer.length > 40) shaderLogBuffer = shaderLogBuffer.slice(-40);
    shaderLogArea.innerText = shaderLogBuffer.join('\n');
    shaderLogArea.scrollTop = shaderLogArea.scrollHeight;
  }

  // Patch THREE.WebGLShader and ShaderMaterial to relay errors
  if (!(window as any).__shaderLogPatched) {
    (window as any).__shaderLogPatched = true;
    const origOnError = THREE.WebGLShader && (THREE.WebGLShader as any).prototype && (THREE.WebGLShader as any).prototype.onError;
    const origShaderMaterial = THREE.ShaderMaterial;
    // Patch ShaderMaterial to catch errors (use Object.defineProperty to avoid read-only error)
    Object.defineProperty(THREE, 'ShaderMaterial', {
      configurable: true,
      writable: true,
      value: class extends origShaderMaterial {
        constructor(...args: any[]) {
          super(...args);
          try {
            // Try to force compilation to catch errors
            if (typeof (this as any).onBeforeCompile === 'function') {
              (this as any).onBeforeCompile({});
            }
          } catch (e: any) {
            logShaderError('[ShaderMaterial] ' + (e?.message || e));
          }
        }
      }
    });
    // Patch WebGLShader error logging
    const origConsoleError = console.error;
    console.error = function(...args: any[]) {
      if (args && args.length && typeof args[0] === 'string' && args[0].includes('WebGL:')) {
        logShaderError('[WebGL] ' + args.join(' '));
      }
      origConsoleError.apply(console, args);
    };
  }

  // Also log errors from swatch/overlay preview creation
  function logSwatchShaderError(symbol: string, error: any, frag: string) {
    logShaderError(`[Swatch: ${symbol}] ${error?.message || error}`);
    if (frag) logShaderError(`[Swatch: ${symbol}] Shader source:\n${frag}`);
  }
  function logSwatchShaderSource(symbol: string, frag: string) {
    logShaderError(`[Swatch: ${symbol}] Compiling shader source:\n${frag}`);
  }

  // Load button
  const loadBtn = document.createElement('button');
  loadBtn.innerText = 'Load Preview';
  loadBtn.style.fontSize = '1.2em';
  loadBtn.style.margin = '8px 0 12px 0';
  loadBtn.style.padding = '8px 24px';
  loadBtn.style.cursor = 'pointer';
  modal.appendChild(loadBtn);

  // Status area
  const status = document.createElement('div');
  status.id = 'unified-shader-status';
  status.style.color = '#fff';
  status.style.fontFamily = 'monospace';
  status.style.margin = '8px 0 12px 0';
  modal.appendChild(status);

  // Canvas area (hidden until loaded)
    const canvasContainer = document.createElement('div');
  canvasContainer.id = 'unified-shader-canvas-container';
  canvasContainer.style.width = 'calc(100% - 32px)';
  canvasContainer.style.height = '38vh';
  canvasContainer.style.background = '#181a22';
  canvasContainer.style.border = '1.5px solid #333';
  canvasContainer.style.margin = '0 0 32px 0';
  canvasContainer.style.display = 'none';
  canvasContainer.style.borderRadius = '16px';
  canvasContainer.style.boxShadow = '0 2px 16px 0 rgba(0,0,0,0.18)';
    canvasContainer.style.overflow = 'hidden';
  modal.appendChild(canvasContainer);

  // Close button
  const close = document.createElement('button');
  close.innerText = 'Close';
  close.style.position = 'absolute';
  close.style.top = '16px';
  close.style.right = '32px';
  close.style.fontSize = '1.1em';
  close.style.padding = '4px 16px';
  close.style.cursor = 'pointer';
  close.onclick = () => modal.remove();
  modal.appendChild(close);

  document.body.appendChild(modal);

  // --- Load Preview Handler ---
  loadBtn.onclick = async () => {
    const selected = allElements.filter((e: string) => checkboxes[e].checked);
    if (selected.length === 0) {
      status.innerText = 'Select at least one element.';
      return; 
    }
    
    // Update button state
    loadBtn.disabled = true;
    loadBtn.innerText = 'Loading...';
    loadBtn.style.opacity = '0.6';
    
    try {
      status.innerText = '[UNIFIED_PREVIEW] Loading shaders for: ' + selected.join(', ');
      canvasContainer.style.display = 'block';
      await buildUnifiedPreview(selected, canvasContainer, status);
      
      // Success state
      loadBtn.innerText = 'Reload Preview';
      loadBtn.style.background = '#4a7c59';
    } catch (error) {
      console.error('Error building unified preview:', error);
      status.innerText = '[UNIFIED_PREVIEW] Error: ' + (error as Error).message;
      
      // Error state
      loadBtn.innerText = 'Retry Load';
      loadBtn.style.background = '#7c4a4a';
    } finally {
      loadBtn.disabled = false;
      loadBtn.style.opacity = '1';
    }
  };

  // Create percentage controls UI immediately when elements are selected
  const controlsContainer = document.createElement('div');
  controlsContainer.id = 'unified-controls-container';
  controlsContainer.style.cssText = `
    background: #2a2d3a;
    border: 1px solid #444;
    border-radius: 8px;
    padding: 16px;
    margin: 16px 0;
    display: none;
    flex-direction: column;
    gap: 12px;
  `;
  
  const controlsTitle = document.createElement('h3');
  controlsTitle.textContent = 'Element Mixing Percentages';
  controlsTitle.style.cssText = `
    color: #fff;
    margin: 0 0 12px 0;
    font-size: 14px;
    font-weight: bold;
  `;
  controlsContainer.appendChild(controlsTitle);

  // Create percentage sliders for each element
  const elementPercentages: { [key: string]: number } = {};
  const percentageSliders: { [key: string]: HTMLInputElement } = {};
  const percentageLabels: { [key: string]: HTMLSpanElement } = {};

  // Function to update controls visibility and create sliders
  function updateControlsVisibility() {
    const selected = allElements.filter((e: string) => checkboxes[e].checked);
    if (selected.length > 0) {
      controlsContainer.style.display = 'flex';
      
      // Clear existing controls
      while (controlsContainer.children.length > 1) {
        controlsContainer.removeChild(controlsContainer.lastChild!);
      }
      
      // Create controls for selected elements
      selected.forEach((symbol: string, index: number) => {
        const elementContainer = document.createElement('div');
        elementContainer.style.cssText = `
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px;
          background: #1e2128;
          border-radius: 6px;
          margin-bottom: 4px;
        `;

        const elementLabel = document.createElement('span');
        elementLabel.textContent = symbol;
        elementLabel.style.cssText = `
          color: #fff;
          font-weight: bold;
          min-width: 30px;
          font-size: 12px;
        `;

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '0';
        slider.max = '100';
        slider.value = index === 0 ? '100' : '0'; // First element gets 100%, others 0%
        slider.style.cssText = `
          flex: 1;
          height: 6px;
          background: #444;
          border-radius: 3px;
          outline: none;
          cursor: pointer;
          -webkit-appearance: none;
        `;
        
        // Add custom slider styling
        slider.addEventListener('input', () => {
          const value = parseFloat(slider.value);
          const percentage = (value / 100) * 100;
          slider.style.background = `linear-gradient(to right, #4a7c59 0%, #4a7c59 ${percentage}%, #444 ${percentage}%, #444 100%)`;
        });
        
        // Initialize slider background
        slider.dispatchEvent(new Event('input'));
        
        slider.setAttribute('data-element', symbol); // Add data attribute for easy lookup

        const percentageLabel = document.createElement('span');
        percentageLabel.textContent = slider.value + '%';
        percentageLabel.style.cssText = `
          color: #fff;
          font-size: 12px;
          min-width: 40px;
          text-align: right;
        `;

        elementContainer.appendChild(elementLabel);
        elementContainer.appendChild(slider);
        elementContainer.appendChild(percentageLabel);
        controlsContainer.appendChild(elementContainer);

        // Store references
        elementPercentages[symbol] = parseFloat(slider.value);
        percentageSliders[symbol] = slider;
        percentageLabels[symbol] = percentageLabel;

        // Enhanced update handler with validation
        slider.oninput = () => {
          const newValue = parseFloat(slider.value);
          elementPercentages[symbol] = newValue;
          percentageLabels[symbol].textContent = newValue + '%';
          
          // Update element label color based on activity
          if (newValue > 0) {
            elementLabel.style.color = '#4a7c59'; // Green for active
            elementLabel.style.fontWeight = 'bold';
          } else {
            elementLabel.style.color = '#888'; // Gray for inactive
            elementLabel.style.fontWeight = 'normal';
          }
          
          // Update total and validate
          updateTotalPercentage();
          
          // Update shader if available
          if ((window as any).currentUnifiedShader) {
            (window as any).updateUnifiedShader();
          }
        };
        
        // Initialize element label color
        slider.dispatchEvent(new Event('input'));
      });

      // Add total percentage display and balance button at the bottom
      // Remove any existing total/balance controls
      const oldTotal = document.getElementById('total-percentage-display');
      if (oldTotal) oldTotal.remove();
      const oldBalance = document.getElementById('balance-to-100-btn');
      if (oldBalance) oldBalance.remove();

      // Total percentage display
      const totalDisplay = document.createElement('div');
      totalDisplay.id = 'total-percentage-display';
      totalDisplay.style.cssText = `
        color: #fff;
        font-size: 12px;
        margin-top: 12px;
        margin-bottom: 4px;
        padding: 4px 8px;
        background: #1e2128;
        border-radius: 4px;
        text-align: center;
      `;
      totalDisplay.textContent = 'Total: 100%';
      controlsContainer.appendChild(totalDisplay);

      // Balance button
      const balanceButton = document.createElement('button');
      balanceButton.id = 'balance-to-100-btn';
      balanceButton.textContent = 'Balance to 100%';
      balanceButton.style.cssText = `
        background: #4a5568;
        color: #fff;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        font-size: 11px;
        cursor: pointer;
        margin-bottom: 8px;
        margin-top: 2px;
        width: 100%;
      `;
      balanceButton.onclick = () => {
        const selected = allElements.filter((e: string) => checkboxes[e].checked);
        if (selected.length > 0) {
          const equalPercentage = 100 / selected.length;
          selected.forEach((symbol: string) => {
            const slider = document.querySelector(`input[type="range"][data-element="${symbol}"]`) as HTMLInputElement;
            if (slider) {
              slider.value = equalPercentage.toString();
              elementPercentages[symbol] = equalPercentage;
              percentageLabels[symbol].textContent = equalPercentage.toFixed(1) + '%';
            }
          });
          updateTotalPercentage();
          if ((window as any).currentUnifiedShader) {
            (window as any).updateUnifiedShader();
          }
        }
      };
      controlsContainer.appendChild(balanceButton);

      // Initial total update
      updateTotalPercentage();
    } else {
      controlsContainer.style.display = 'none';
    }
  }
  
  // Function to update total percentage display
  function updateTotalPercentage() {
    const selected = allElements.filter((e: string) => checkboxes[e].checked);
    const totalDisplay = document.getElementById('total-percentage-display');
    
    if (totalDisplay && selected.length > 0) {
      const total = selected.reduce((sum: number, symbol: string) => {
        const slider = document.querySelector(`input[type="range"][data-element="${symbol}"]`) as HTMLInputElement;
        return sum + (slider ? parseFloat(slider.value) : 0);
      }, 0);
      
      totalDisplay.textContent = `Total: ${total.toFixed(1)}%`;
      
      // Color coding for total
      if (Math.abs(total - 100) < 0.1) {
        totalDisplay.style.color = '#7f7'; // Green for 100%
        totalDisplay.style.background = '#1a2a1a';
      } else if (total > 100) {
        totalDisplay.style.color = '#f77'; // Red for over 100%
        totalDisplay.style.background = '#2a1a1a';
      } else {
        totalDisplay.style.color = '#ff7'; // Yellow for under 100%
        totalDisplay.style.background = '#2a2a1a';
      }
    }
  }

  // Add controls to modal
  modal.appendChild(controlsContainer);

  // --- Insert total percentage and balance button below error log, above Copy Log ---
  // Find the error log area (assume it's a <pre> or .shader-log-area)
  const logArea = modal.querySelector('pre, .shader-log-area');
  // Find the Copy Log button
  const copyLogBtn = Array.from(modal.querySelectorAll('button')).find(btn => btn.textContent && btn.textContent.toLowerCase().includes('copy log'));

  // Remove any existing total/balance controls
  const oldTotal = document.getElementById('total-percentage-display');
  if (oldTotal && oldTotal.parentElement) oldTotal.parentElement.removeChild(oldTotal);
  const oldBalance = document.getElementById('balance-to-100-btn');
  if (oldBalance && oldBalance.parentElement) oldBalance.parentElement.removeChild(oldBalance);

  // Create total percentage display
  const totalDisplay = document.createElement('div');
  totalDisplay.id = 'total-percentage-display';
  totalDisplay.style.cssText = `
    color: #fff;
    font-size: 12px;
    margin-top: 12px;
    margin-bottom: 4px;
    padding: 4px 8px;
    background: #1e2128;
    border-radius: 4px;
    text-align: center;
  `;
  totalDisplay.textContent = 'Total: 100%';

  // Create balance button
  const balanceButton = document.createElement('button');
  balanceButton.id = 'balance-to-100-btn';
  balanceButton.textContent = 'Balance to 100%';
  balanceButton.style.cssText = `
    background: #4a5568;
    color: #fff;
    border: none;
    padding: 6px 12px;
    border-radius: 4px;
    font-size: 11px;
    cursor: pointer;
    margin-bottom: 8px;
    margin-top: 2px;
    width: 100%;
  `;
  balanceButton.onclick = () => {
    const selected = allElements.filter((e: string) => checkboxes[e].checked);
    if (selected.length > 0) {
      const equalPercentage = 100 / selected.length;
      selected.forEach((symbol: string) => {
        const slider = document.querySelector(`input[type="range"][data-element="${symbol}"]`) as HTMLInputElement;
        if (slider) {
          slider.value = equalPercentage.toString();
          elementPercentages[symbol] = equalPercentage;
          percentageLabels[symbol].textContent = equalPercentage.toFixed(1) + '%';
          slider.dispatchEvent(new Event('input'));
        }
      });
      updateTotalPercentage();
      if ((window as any).currentUnifiedShader) {
        (window as any).updateUnifiedShader();
      }
    }
  };

  // Insert after log area, before Copy Log button
  if (logArea && copyLogBtn && copyLogBtn.parentElement === modal) {
    modal.insertBefore(totalDisplay, copyLogBtn);
    modal.insertBefore(balanceButton, copyLogBtn);
  } else if (logArea && logArea.parentElement === modal) {
    modal.insertBefore(totalDisplay, logArea.nextSibling);
    modal.insertBefore(balanceButton, logArea.nextSibling);
  } else {
    // fallback: append to modal
    modal.appendChild(totalDisplay);
    modal.appendChild(balanceButton);
  }

  // Initial total update
  updateTotalPercentage();

  // Update controls when checkboxes change
  allElements.forEach((symbol: string) => {
    checkboxes[symbol].onchange = updateControlsVisibility;
  });

  // Initial update
  updateControlsVisibility();

  // Global reference for shader updates
  (window as any).currentUnifiedShader = null;
  (window as any).updateUnifiedShader = null;
}

// --- Build the preview for the selected elements ---
async function buildUnifiedPreview(symbols: string[], canvasContainer: HTMLElement, status: HTMLElement) {
  // Remove any old canvas
  while (canvasContainer.firstChild) canvasContainer.removeChild(canvasContainer.firstChild);
  status.innerText = '[UNIFIED_PREVIEW] Loading element shaders...';
  
  // Load shaders with better error handling
  const results = await loadAllElementShaders(symbols);
  const successCount = results.filter(r => r.success).length;
  status.innerHTML = results.map((r) => `${r.symbol}: <span style="color:${r.success ? '#7f7' : '#f77'}">${r.success ? 'OK' : 'FAIL'}</span>`).join(' | ');
  
  if (successCount === 0) {
    status.innerText = '[UNIFIED_PREVIEW] Error: Failed to load any element shaders. Using fallback materials.';
  } else {
    status.innerText = `[UNIFIED_PREVIEW] Loaded ${successCount}/${symbols.length} element shaders successfully.`;
  }

  // Get current percentages from controls with validation
  const elementPercentages: { [key: string]: number } = {};
  let totalPercentage = 0;
  
  symbols.forEach((symbol, index) => {
    const slider = document.querySelector(`input[type="range"][data-element="${symbol}"]`) as HTMLInputElement;
    const percentage = slider ? parseFloat(slider.value) : (index === 0 ? 100 : 0);
    elementPercentages[symbol] = percentage;
    totalPercentage += percentage;
  });

  // Normalize percentages to ensure they sum to 100%
  if (totalPercentage > 0) {
    symbols.forEach(symbol => {
      elementPercentages[symbol] = (elementPercentages[symbol] / totalPercentage) * 100;
    });
  } else {
    // Fallback: equal distribution
    symbols.forEach((symbol, index) => {
      elementPercentages[symbol] = 100 / symbols.length;
    });
  }

  // Build enhanced shader with percentage mixing
  const funcCodes = results.map((r) => r.funcCode || `vec4 get${r.symbol}Color(vec3 vWorldPosition, vec3 vNormal, vec3 vViewDirection, float time) { return vec4(1.0,0.0,1.0,1.0); }`);
  const utilityFunctions = results.map((r) => r.utilityFunctions);
  
  // Create renderer and scene
  const width = canvasContainer.clientWidth;
  const height = canvasContainer.clientHeight;
  
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x222233, 1);
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasContainer.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
  camera.position.set(0, 0, 24);

  // Enhanced lighting setup
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(1, 2, 2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  scene.add(dirLight);
  
  const ambientLight = new THREE.AmbientLight(0x8888aa, 0.7);
  scene.add(ambientLight);

  // Create TorusKnot with better parameters for element visualization
  const geometry = new THREE.TorusKnotGeometry(8, 2.5, 256, 32);
  
  // Create material with enhanced percentage uniforms
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0.0 },
      elementPercentages: { value: new Float32Array(symbols.map(s => elementPercentages[s] || 0)) },
      numElements: { value: symbols.length },
      noiseScale: { value: 0.15 }, // Slightly higher for better element distribution
      planetOffset: { value: new THREE.Vector3(Math.random() * 1000, Math.random() * 1000, Math.random() * 1000) },
      lightDirection: { value: new THREE.Vector3(1, 2, 2).normalize() },
      ambientIntensity: { value: 0.3 },
      diffuseIntensity: { value: 0.7 },
      specularIntensity: { value: 0.5 },
      shininess: { value: 32.0 },
    },
    vertexShader: buildEnhancedVertexShader(),
    fragmentShader: buildEnhancedFragmentShader(symbols, funcCodes, utilityFunctions),
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Enhanced update function for real-time percentage changes
  function updateUnifiedShader() {
    const newPercentages = symbols.map(s => {
      const slider = document.querySelector(`input[type="range"][data-element="${s}"]`) as HTMLInputElement;
      return slider ? parseFloat(slider.value) : 0;
    });
    
    // Normalize percentages
    const total = newPercentages.reduce((sum, val) => sum + val, 0);
    if (total > 0) {
      const normalizedPercentages = newPercentages.map(p => (p / total) * 100);
      material.uniforms.elementPercentages.value = new Float32Array(normalizedPercentages);
    } else {
      // Equal distribution if all are zero
      const equalPercentages = newPercentages.map(() => 100 / symbols.length);
      material.uniforms.elementPercentages.value = new Float32Array(equalPercentages);
    }
    
    // Update status with current percentages
    const percentageText = symbols.map((s, i) => `${s}: ${material.uniforms.elementPercentages.value[i].toFixed(1)}%`).join(' | ');
    status.innerText = `[UNIFIED_PREVIEW] Active percentages: ${percentageText}`;
  }

  // Store global references
  (window as any).currentUnifiedShader = material;
  (window as any).updateUnifiedShader = updateUnifiedShader;

  // Enhanced animation with better rotation and effects
  function animate() {
    requestAnimationFrame(animate);
    
    // Smooth rotation
    mesh.rotation.x += 0.003;
    mesh.rotation.y += 0.007;
    mesh.rotation.z += 0.001;
    
    // Update time uniform
    material.uniforms.time.value = performance.now() * 0.001;
    
    // Update light direction for dynamic lighting
    const time = performance.now() * 0.0005;
    const lightDir = new THREE.Vector3(
      Math.sin(time) * 0.5 + 0.5,
      Math.cos(time * 0.7) * 0.3 + 0.7,
      Math.sin(time * 0.3) * 0.5 + 0.5
    ).normalize();
    material.uniforms.lightDirection.value.copy(lightDir);
    
    renderer.render(scene, camera);
  }
  animate();
  
  // Initial percentage display
  updateUnifiedShader();
  
  status.innerText += '\n[UNIFIED_PREVIEW] Enhanced torus knot loaded with real-time percentage mixing.';
}

// --- Enhanced vertex shader with displacement ---
function buildEnhancedVertexShader(): string {
  return `
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec3 vViewDirection;
    varying vec3 vOriginalPosition;
    
    uniform float time;
    uniform float noiseScale;
    uniform vec3 planetOffset;
    
    // Noise functions for displacement
    float hash(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yzx + 19.19);
      return fract((p.x + p.y) * p.z);
    }
    
    float noise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y),
      f.z
      );
    }
    
    float fbm(vec3 p) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;
      for (int i = 0; i < 3; ++i) {
        value += amplitude * noise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }
    
    void main() {
      vOriginalPosition = position;
      
      // Calculate displacement based on world position
      vec3 worldPos = (modelMatrix * vec4(position, 1.0)).xyz;
      vec3 noiseInput = worldPos * noiseScale + planetOffset;
      float displacement = fbm(noiseInput) * 0.5;
      
      // Apply displacement along normal
      vec3 displacedPosition = position + normal * displacement;
      
      vWorldPosition = (modelMatrix * vec4(displacedPosition, 1.0)).xyz;
      vNormal = normalize(normalMatrix * normal);
      vViewDirection = normalize(cameraPosition - vWorldPosition);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPosition, 1.0);
    }
  `;
}

// --- Enhanced fragment shader with percentage mixing ---
function buildEnhancedFragmentShader(symbols: string[], funcCodes: string[], utilityFunctions: string[][]): string {
  const utilSet = new Set<string>();
  for (const arr of utilityFunctions) {
    for (const fn of arr) {
      utilSet.add(fn.trim());
    }
  }

  return `
    precision highp float;
    
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec3 vViewDirection;
    varying vec3 vOriginalPosition;
    
    uniform float time;
    uniform float elementPercentages[${symbols.length}];
    uniform int numElements;
    uniform float noiseScale;
    uniform vec3 planetOffset;
    uniform vec3 lightDirection;
    uniform float ambientIntensity;
    uniform float diffuseIntensity;
    uniform float specularIntensity;
    uniform float shininess;
    
    // Enhanced noise functions for element selection
    float hash(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yzx + 19.19);
      return fract((p.x + p.y) * p.z);
    }
    
    float noise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y),
      f.z
      );
    }
    
    float fbm(vec3 p, int octaves) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;
      for (int i = 0; i < octaves; ++i) {
        value += amplitude * noise(p * frequency + planetOffset);
        frequency *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }
    
    // Enhanced element selection based on noise and percentages
    int selectElementIndex(vec3 pos) {
      float noiseVal = fbm(pos * noiseScale, 4);
      noiseVal = noiseVal * 0.5 + 0.5;
      noiseVal = clamp(noiseVal, 0.0, 1.0);
      
      float cumulativeWeight = 0.0;
      float totalWeight = 0.0;
      
      // Calculate total weight
      for (int i = 0; i < ${symbols.length}; i++) {
        totalWeight += elementPercentages[i];
      }
      
      if (totalWeight <= 0.0) return 0;
      
      // Normalize noise value by total weight
      float normalizedNoise = noiseVal * totalWeight;
      
      // Find which element this noise value corresponds to
      for (int i = 0; i < ${symbols.length}; i++) {
        cumulativeWeight += elementPercentages[i];
        if (normalizedNoise <= cumulativeWeight + 0.001) {
          return i;
        }
      }
      
      // Fallback to last element with weight
      for (int i = ${symbols.length} - 1; i >= 0; --i) {
        if (elementPercentages[i] > 0.0) return i;
      }
      
      return 0;
    }
    
    // Enhanced lighting calculation
    vec3 calculateLighting(vec3 normal, vec3 viewDir, vec3 baseColor) {
      vec3 lightDir = normalize(lightDirection);
      
      // Ambient lighting
      vec3 ambient = baseColor * ambientIntensity;
      
      // Diffuse lighting
      float NdotL = max(dot(normal, lightDir), 0.0);
      vec3 diffuse = baseColor * NdotL * diffuseIntensity;
      
      // Specular lighting (Blinn-Phong)
      vec3 halfDir = normalize(lightDir + viewDir);
      float NdotH = max(dot(normal, halfDir), 0.0);
      float specular = pow(NdotH, shininess) * specularIntensity;
      
      // Fresnel effect for edge glow
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
      vec3 fresnelColor = mix(baseColor, vec3(1.0), 0.3) * fresnel * 0.5;
      
      return ambient + diffuse + specular + fresnelColor;
    }
    
    ${Array.from(utilSet).join('\n\n')}
    ${funcCodes.join('\n\n')}
    
    void main() {
      int selectedIndex = selectElementIndex(vWorldPosition);
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewDirection);
      
      vec4 finalColor = vec4(1.0, 0.0, 1.0, 1.0); // Fallback color
      
      // Apply selected element shader with error handling
      ${symbols.map((s: string, i: number) => `if (selectedIndex == ${i}) {
        try {
          finalColor = get${s}Color(vWorldPosition, normal, viewDir, time);
        } catch {
          finalColor = vec4(1.0, 0.0, 1.0, 1.0); // Fallback for shader errors
        }
      }`).join(' else ')}
      
      // Apply enhanced lighting
      vec3 litColor = calculateLighting(normal, viewDir, finalColor.rgb);
      
      // Add subtle rim lighting for better definition
      float rim = 1.0 - max(dot(normal, viewDir), 0.0);
      rim = pow(rim, 2.0) * 0.3;
      litColor += finalColor.rgb * rim;
      
      // Ensure minimum brightness
      litColor = max(litColor, finalColor.rgb * 0.2);
      
      // Apply HDR-like tone mapping
      litColor = litColor / (litColor + vec3(1.0));
      litColor = pow(litColor, vec3(1.0/2.2)); // Gamma correction
      
      gl_FragColor = vec4(litColor, finalColor.a);
    }
  `;
}

// --- Utility extraction and shader build functions ---
function extractUtilityFunctions(shaderCode: string): string[] {
  const functionRegex = /float\s+([a-zA-Z0-9_]+)\s*\([^)]*\)\s*\{[\s\S]*?\n\}/g;
  const functions: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = functionRegex.exec(shaderCode)) !== null) {
    if (!/void\s+main\s*\(/.test(match[0])) {
      functions.push(match[0]);
    }
  }
  const otherFnRegex = /(vec[234]|int|bool)\s+([a-zA-Z0-9_]+)\s*\([^)]*\)\s*\{[\s\S]*?\n\}/g;
  while ((match = otherFnRegex.exec(shaderCode)) !== null) {
    if (!/void\s+main\s*\(/.test(match[0])) {
      functions.push(match[0]);
    }
  }
  return functions;
}
function extractMainAsFunction(shaderCode: string, funcName: string): string {
  const mainStart = shaderCode.indexOf('void main()');
  if (mainStart === -1) return '';
  const braceOpen = shaderCode.indexOf('{', mainStart);
  let braceCount = 1, i = braceOpen + 1;
  while (i < shaderCode.length && braceCount > 0) {
    if (shaderCode[i] === '{') braceCount++;
    if (shaderCode[i] === '}') braceCount--;
    i++;
  }
  const mainBody = shaderCode.substring(braceOpen + 1, i - 1).trim();
  const returnBody = mainBody.replace(/gl_FragColor\s*=\s*/g, 'return ');
  return `vec4 ${funcName}(vec3 vWorldPosition, vec3 vNormal, vec3 vViewDirection, float time) {\n${returnBody}\n}`;
}
async function loadAllElementShaders(symbols: string[]): Promise<{symbol: string, success: boolean, funcCode: string, utilityFunctions: string[]}[]> {
  const results: {symbol: string, success: boolean, funcCode: string, utilityFunctions: string[]}[] = [];
  for (const symbol of symbols) {
    try {
      const code = await loadShaderFile(`${symbol}.frag`);
      const funcName = `get${symbol}Color`;
      const funcCode = extractMainAsFunction(code, funcName);
      const utilityFunctions = extractUtilityFunctions(code);
      if (funcCode) {
        results.push({ symbol, success: true, funcCode, utilityFunctions });
    } else {
        results.push({ symbol, success: false, funcCode: '', utilityFunctions: [] });
      }
    } catch (e) {
      results.push({ symbol, success: false, funcCode: '', utilityFunctions: [] });
    }
  }
  return results;
}
function buildUnifiedFragmentShader(symbols: string[], funcCodes: string[], utilityFunctions: string[][]): string {
  const utilSet = new Set<string>();
  for (const arr of utilityFunctions) {
    for (const fn of arr) {
      utilSet.add(fn.trim());
    }
  }
  return `
    precision highp float;
    #define NUM_ELEMENTS ${symbols.length}
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec3 vViewDirection;
    uniform float time;
    uniform int elementIndex;
    ${Array.from(utilSet).join('\n\n')}
    ${funcCodes.join('\n\n')}
    void main() {
      int idx = elementIndex;
      vec4 color = vec4(1.0, 0.0, 1.0, 1.0);
      ${symbols.map((s: string, i: number) => `if (idx == ${i}) color = get${s}Color(vWorldPosition, vNormal, vViewDirection, time);`).join(' else ')}
      gl_FragColor = color;
    }
  `;
}
function buildVertexShader(): string {
  return `
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec3 vViewDirection;
    void main() {
      vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      vNormal = normalize(normalMatrix * normal);
      vViewDirection = normalize(cameraPosition - vWorldPosition);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
}
