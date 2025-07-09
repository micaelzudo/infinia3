import * as THREE from 'three';
import * as dat from 'dat.gui';
import skyboxFrag from '../../../../src/shaders/skybox.frag?raw';
import skyboxVert from '../../../../src/shaders/skybox.vert?raw';

// Add the following reference at the top of the file to suppress TypeScript errors for raw shader imports
/// <reference types="vite/client" />

// Extend the Window interface to include our custom properties
declare global {
    interface Window {
        sunLight?: THREE.DirectionalLight;
        sunGroup?: THREE.Group;
        shadowCameraHelper?: THREE.CameraHelper;
        toggleTerrainDebug?: () => void;
        terrainMaterial?: THREE.ShaderMaterial;
        updateTerrainLightDirection?: (direction?: THREE.Vector3) => void;
        sunMesh?: THREE.Mesh;
        stats?: {
            begin: () => void;
            end: () => void;
            update: () => void;
            dom: HTMLElement;
        };
    }
}

// Shadow configuration constants
const SHADOW_CONFIG = {
    MAP_SIZE: 4096,
    BIAS: -0.0001,
    NORMAL_BIAS: 0.02,
    RADIUS: 2.0,
    BLUR_SAMPLES: 16
} as const;

import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { setupStats } from '../../world/sceneSetup';
import type { NoiseLayers, Seed } from '../../../types_debug';
import type { TopElementsData } from '../../types/renderingTypes';
import { updateTerrainLightDirection } from './terrain';

// Core state
let containerElement: HTMLDivElement | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let renderer: THREE.WebGLRenderer | null = null;
let orbitControls: OrbitControls | null = null;
// Track if core is initialized
let coreInitialized = false;
let isAnimating = false;
let animationFrameId: number | null = null;
let frameCount = 0;

// Animation hooks
type AnimationHook = () => void;
const preRenderHooks: AnimationHook[] = [];
const postRenderHooks: AnimationHook[] = [];

export function addPreRenderHook(hook: AnimationHook) {
    preRenderHooks.push(hook);
}

export function addPostRenderHook(hook: AnimationHook) {
    postRenderHooks.push(hook);
}

export function removePreRenderHook(hook: AnimationHook) {
    const index = preRenderHooks.indexOf(hook);
    if (index !== -1) {
        preRenderHooks.splice(index, 1);
    }
}

export function removePostRenderHook(hook: AnimationHook) {
    const index = postRenderHooks.indexOf(hook);
    if (index !== -1) {
        postRenderHooks.splice(index, 1);
    }
}

// Parameters needed for regeneration/editing
let currentNoiseLayers: NoiseLayers | null = null;
let currentSeed: Seed | null = null;
let currentCompInfo: { topElements: TopElementsData | null } | null = null;
let currentNoiseScale: number = 1.0;
let currentPlanetOffset: THREE.Vector3 = new THREE.Vector3();

// No constants needed here, removed unused variables

// Animation hooks are now defined at the top of the file

// --- SHADOW CAMERA HELPER (toggleable) ---
let shadowCameraHelper: THREE.CameraHelper | null = null;
let showShadowCameraHelper = false; // Set to true to visualize shadow frustum

// --- SHADOW PIPELINE VERIFICATION ---
function verifyAndFixShadowPipeline() {
    if (renderer) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        console.log('[SHADOW DEBUG] Renderer shadowMap.enabled:', renderer.shadowMap.enabled, 'type:', renderer.shadowMap.type);
    }
    if (window.sunLight) {
        window.sunLight.castShadow = true;
        window.sunLight.shadow.mapSize.width = SHADOW_CONFIG.MAP_SIZE;
        window.sunLight.shadow.mapSize.height = SHADOW_CONFIG.MAP_SIZE;
        window.sunLight.shadow.camera.near = 0.5;
        window.sunLight.shadow.camera.far = 1500;
        window.sunLight.shadow.camera.left = -1000;
        window.sunLight.shadow.camera.right = 1000;
        window.sunLight.shadow.camera.top = 1000;
        window.sunLight.shadow.camera.bottom = -1000;
        window.sunLight.shadow.bias = SHADOW_CONFIG.BIAS;
        window.sunLight.shadow.normalBias = SHADOW_CONFIG.NORMAL_BIAS;
        window.sunLight.shadow.radius = SHADOW_CONFIG.RADIUS;
        window.sunLight.shadow.camera.updateProjectionMatrix();
        window.sunLight.shadow.needsUpdate = true;
        console.log('[SHADOW DEBUG] sunLight.castShadow:', window.sunLight.castShadow, 'shadow:', window.sunLight.shadow);
    }
    // Check terrain mesh
    const terrainMesh = scene?.getObjectByName('terrain_mesh') as THREE.Mesh;
    if (terrainMesh) {
        terrainMesh.castShadow = true;
        terrainMesh.receiveShadow = true;
        console.log('[SHADOW DEBUG] terrain_mesh castShadow:', terrainMesh.castShadow, 'receiveShadow:', terrainMesh.receiveShadow);
    }
}
// Expose for use in terrain.ts
(window as any).verifyAndFixShadowPipeline = verifyAndFixShadowPipeline;

// Resize handler
function handleResize() {
    if (!containerElement || !camera || !renderer) return;
    
    const width = containerElement.clientWidth;
    const height = containerElement.clientHeight;
    
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    
    renderer.setSize(width, height);
}

// Initialize core viewer
export function initCoreViewer(container: HTMLDivElement) {
    if (coreInitialized) {
        console.warn('Core viewer already initialized');
        return;
    }

    if (!container) {
        console.error("IsolatedViewer: Container element is required.");
        throw new Error("Container element is required.");
    }
    containerElement = container;

    // Create scene with black background and no ambient light
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.environment = null;
    scene.fog = null;

    // Define chunk size constants for camera positioning
    const CHUNK_SIZE = 16; // Default chunk size if not defined
    const CHUNK_HEIGHT = 256; // Default chunk height if not defined
    
    // Create camera with extended far plane to see the skybox and sun
    camera = new THREE.PerspectiveCamera(75, containerElement.clientWidth / containerElement.clientHeight, 0.1, 20000);
    
    // Set camera position based on chunk size
    const cameraDistance = Math.max(CHUNK_HEIGHT, CHUNK_SIZE) * 2;
    camera.position.set(
        cameraDistance,
        cameraDistance,
        cameraDistance
    );
    camera.lookAt(0, 0, 0);
    
    // Add camera position helper
    const cameraHelper = new THREE.CameraHelper(camera);
    scene.add(cameraHelper);
    
    // Add coordinate axes at origin for reference
    const originAxesHelper = new THREE.AxesHelper(Math.max(CHUNK_HEIGHT, CHUNK_SIZE) * 1.5);
    scene.add(originAxesHelper);
    
    // Debug: Log camera position and settings
    console.log('Camera position:', camera.position);
    console.log('Camera settings:', {
        fov: camera.fov,
        aspect: camera.aspect,
        near: camera.near,
        far: camera.far
    });
    
    // Sun light will be created later in the initialization
    // This ensures we only have one light source
    window.sunLight = undefined;

    // Shadow map configuration is handled by Three.js renderer

    // Initialize renderer with basic parameters
    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true
    });
    
    // Configure renderer for shadows
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; // High quality soft shadows
    renderer.shadowMap.autoUpdate = true;
    renderer.shadowMap.needsUpdate = true;
    console.log('[SHADOW DEBUG] Renderer shadowMap.autoUpdate:', renderer.shadowMap.autoUpdate);
    
    // Configure renderer for high-quality shadows
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.physicallyCorrectLights = true;
    
    // Set pixel ratio for better quality on high-DPI displays
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    
    // Create debug panel
    const gui = new dat.GUI({ width: 300 });
    const debug = {
        showHelpers: false,
        wireframe: false,
        showTerrainDebug: false,
        lightDirection: { x: 1, y: 1, z: 1 },
        minHeight: 0,
        maxHeight: 100,
        shadowBias: -0.001,
        shadowNormalBias: 0.05,
        shadowRadius: 2.0,
        shadowMapSize: 4096,
        updateLightDirection: function() {
            const dir = new THREE.Vector3(this.lightDirection.x, this.lightDirection.y, this.lightDirection.z).normalize();
            if (window.sunLight) {
                window.sunLight.position.copy(dir.clone().multiplyScalar(100));
                window.sunLight.lookAt(0, 0, 0);
                window.sunLight.shadow.needsUpdate = true;
            }
        },
        updateShadowSettings: function() {
            if (window.sunLight?.shadow) {
                window.sunLight.shadow.bias = this.shadowBias;
                window.sunLight.shadow.normalBias = this.shadowNormalBias;
                window.sunLight.shadow.radius = this.shadowRadius;
                window.sunLight.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
                window.sunLight.shadow.map?.dispose();
                window.sunLight.shadow.map = null as any;
                window.sunLight.shadow.needsUpdate = true;
            }
        },
        toggleHelpers: function() {
            if (this.showHelpers) {
                scene?.add(new THREE.AxesHelper(100));
                scene?.add(new THREE.GridHelper(100, 10));
            } else {
                scene?.children.filter(child => 
                    child instanceof THREE.AxesHelper || 
                    child instanceof THREE.GridHelper
                ).forEach(helper => scene?.remove(helper));
            }
        },
        toggleWireframe: function() {
            scene?.traverse(child => {
                if (child instanceof THREE.Mesh) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(mat => mat.wireframe = this.wireframe);
                    } else {
                        child.material.wireframe = this.wireframe;
                    }
                }
            });
        },
        toggleTerrainDebug: function() {
            if (window.toggleTerrainDebug) {
                window.toggleTerrainDebug(this.showTerrainDebug);
            }
        },
        updateHeightRange: function() {
            if (window.terrainMaterial) {
                window.terrainMaterial.uniforms.minHeight.value = this.minHeight;
                window.terrainMaterial.uniforms.maxHeight.value = this.maxHeight;
                window.terrainMaterial.needsUpdate = true;
            }
        },
        shadowAmplification: 1.0,
        lightAmplification: 1.0
    };

    // Add debug controls
    const helpersFolder = gui.addFolder('Helpers');
    helpersFolder.add(debug, 'showHelpers').name('Show Helpers').onChange(() => debug.toggleHelpers());
    
    const terrainFolder = gui.addFolder('Terrain');
    terrainFolder.add(debug, 'wireframe').name('Wireframe').onChange(() => debug.toggleWireframe());
    terrainFolder.add(debug, 'showTerrainDebug').name('Debug Visualization').onChange(() => debug.toggleTerrainDebug());
    
    const heightFolder = terrainFolder.addFolder('Height Range');
    heightFolder.add(debug, 'minHeight', -100, 100).step(1).name('Min Height').onChange(() => debug.updateHeightRange());
    heightFolder.add(debug, 'maxHeight', 0, 200).step(1).name('Max Height').onChange(() => debug.updateHeightRange());
    
    const lightFolder = gui.addFolder('Light Direction');
    lightFolder.add(debug.lightDirection, 'x', -1, 1).step(0.1).name('X').onChange(() => debug.updateLightDirection());
    lightFolder.add(debug.lightDirection, 'y', 0, 1).step(0.1).name('Y').onChange(() => debug.updateLightDirection());
    lightFolder.add(debug.lightDirection, 'z', -1, 1).step(0.1).name('Z').onChange(() => debug.updateLightDirection());
    
    const shadowFolder = gui.addFolder('Shadow Settings');
    shadowFolder.add(debug, 'shadowBias', -0.01, 0.01).step(0.0001).name('Bias').onChange(() => debug.updateShadowSettings());
    shadowFolder.add(debug, 'shadowNormalBias', 0, 0.2).step(0.001).name('Normal Bias').onChange(() => debug.updateShadowSettings());
    shadowFolder.add(debug, 'shadowRadius', 0, 10).step(0.1).name('Radius').onChange(() => debug.updateShadowSettings());
    shadowFolder.add(debug, 'shadowMapSize', [1024, 2048, 4096, 8192]).name('Map Size').onChange(() => debug.updateShadowSettings());
    
    // Add debug controls for terrain material if available
    if (window.terrainMaterial) {
        const terrainFolder = gui.addFolder('Terrain');
        const terrainMaterial = window.terrainMaterial;
        
        // Add toggle for debug mode if the function exists
        if (window.toggleTerrainDebug) {
            terrainFolder.add({ toggle: () => window.toggleTerrainDebug?.() }, 'toggle')
                .name('Toggle Debug');
        }
        
        // Add material controls
        if (terrainMaterial.uniforms.u_showInternalMaterial) {
            terrainFolder
                .add(terrainMaterial.uniforms.u_showInternalMaterial, 'value')
                .name('Show Internal');
        }
        
        terrainFolder
            .add(terrainMaterial, 'wireframe')
            .name('Wireframe');
            
        // terrainFolder
        //     .add(terrainMaterial, 'flatShading')
        //     .name('Flat Shading');
            
        terrainFolder
            .add(terrainMaterial, 'side', { 
                'Front': THREE.FrontSide, 
                'Back': THREE.BackSide, 
                'Double': THREE.DoubleSide 
            })
            .name('Side')
            .onChange((value: THREE.Side) => {
                terrainMaterial.side = value;
                terrainMaterial.needsUpdate = true;
            });
    }

    const godlikeFolder = gui.addFolder('Godlike Sun/Shadow');
    godlikeFolder.add(debug, 'shadowAmplification', 0, 5).step(0.01).name('Shadow Amplification');
    godlikeFolder.add(debug, 'lightAmplification', 0, 5).step(0.01).name('Light Amplification');
    debug.shadowAmplification = 1.0;
    debug.lightAmplification = 1.0;

    // Initialize values
    debug.updateLightDirection();
    debug.updateShadowSettings();
    debug.toggleHelpers();
    renderer.autoClear = true;
    renderer.autoClearColor = true;
    renderer.autoClearDepth = true;
    renderer.autoClearStencil = false;
    
    // Enable scissor test for potential optimizations
    renderer.setScissorTest(false);
    
    // Log renderer configuration
    const config = {
        width: containerElement.clientWidth,
        height: containerElement.clientHeight,
        pixelRatio: renderer.getPixelRatio(),
        shadowMap: {
            enabled: renderer.shadowMap.enabled,
            type: renderer.shadowMap.type
        },
        toneMapping: 'ACESFilmicToneMapping',
        toneMappingExposure: renderer.toneMappingExposure,
        physicallyCorrectLights: renderer.physicallyCorrectLights
    };
    console.log('Renderer configuration:', config);
    
    // Enable shadow map debugging (uncomment if needed)
    // renderer.shadowMap.debug = { checkVisibility: true };
    
    containerElement.appendChild(renderer.domElement);

    // Initialize stats for the isolated viewer if available
    if (typeof setupStats === 'function') {
        setupStats();
    }

    // Create Sun group and light
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);
    
    // Create sun light if it doesn't exist
    if (!window.sunLight) {
        // Create a bright directional light for the sun
        const sunLight = new THREE.DirectionalLight(0xffffcc, 2.0);
        sunLight.position.set(100, 200, 100);
        sunLight.castShadow = true;
        
        // Configure high-quality shadow properties
        sunLight.shadow.mapSize.width = SHADOW_CONFIG.MAP_SIZE;
        sunLight.shadow.mapSize.height = SHADOW_CONFIG.MAP_SIZE;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 1500;
        sunLight.shadow.camera.left = -1000;
        sunLight.shadow.camera.right = 1000;
        sunLight.shadow.camera.top = 1000;
        sunLight.shadow.camera.bottom = -1000;
        
        // Optimize shadow quality
        sunLight.shadow.bias = SHADOW_CONFIG.BIAS;
        sunLight.shadow.normalBias = SHADOW_CONFIG.NORMAL_BIAS;
        
        // Update the shadow camera projection matrix
        sunLight.shadow.camera.updateProjectionMatrix();
        
        // Enable shadow map auto-update
        sunLight.shadow.needsUpdate = true;
        
        // Store the light in window for debugging and easy access
        window.sunLight = sunLight;
        
        // Add the light to the scene
        scene.add(sunLight);
        // --- Ensure the sun's target is in the scene for shadow direction updates ---
        scene.add(sunLight.target);
        
        // Store references
        window.sunLight = sunLight;
        window.sunGroup = sunGroup;
        
        // Log shadow camera info for debugging
        console.log('Sun light shadow camera:', {
            position: sunLight.position,
            target: sunLight.target.position,
            near: sunLight.shadow.camera.near,
            far: sunLight.shadow.camera.far,
            left: sunLight.shadow.camera.left,
            right: sunLight.shadow.camera.right,
            top: sunLight.shadow.camera.top,
            bottom: sunLight.shadow.camera.bottom,
            mapSize: sunLight.shadow.mapSize,
            bias: sunLight.shadow.bias,
            normalBias: sunLight.shadow.normalBias,
            radius: sunLight.shadow.radius
        });
    }
    
    // Ensure the scene background is black
    if (scene) {
        scene.background = new THREE.Color(0x000000);
    }

    // Initialize orbit controls
    if (camera && renderer) {
        orbitControls = new OrbitControls(camera, renderer.domElement);
        if (orbitControls) {
            orbitControls.enableDamping = true;
            orbitControls.dampingFactor = 0.05;
            orbitControls.screenSpacePanning = false;
            orbitControls.minDistance = 10;
            orbitControls.maxDistance = 500;
            orbitControls.maxPolarAngle = Math.PI / 2;
            orbitControls.target.set(0, 0, 0);
            orbitControls.enablePan = true;
            orbitControls.enableZoom = true;
            orbitControls.enableRotate = true;
            orbitControls.update();
        }
    }

    // Handle Resize
    if (containerElement) {
        const resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(containerElement);
        (containerElement as any).__resizeObserver = resizeObserver;
    }

    // After creating sunLight, add a visible sun mesh
    const sunMeshGeometry = new THREE.SphereGeometry(20, 32, 32);
    const sunMeshMaterial = new THREE.MeshBasicMaterial({ color: window.sunLight!.color.clone(), toneMapped: false });
    const sunMesh = new THREE.Mesh(sunMeshGeometry, sunMeshMaterial);
    sunMesh.name = 'visible_sun_mesh';
    sunMesh.position.copy(window.sunLight!.position);
    sunGroup.add(sunMesh);
    window.sunMesh = sunMesh;

    // After scene is created, replace the skybox with a ShaderMaterial-based skybox
    const skyboxGeometry = new THREE.BoxGeometry(10000, 10000, 10000);
    const skyboxMaterial = new THREE.ShaderMaterial({
        vertexShader: skyboxVert,
        fragmentShader: skyboxFrag,
        uniforms: {
            uTime: { value: 0 },
            sunDirection: { value: new THREE.Vector3(1, 1, 1).normalize() },
            sunColor: { value: new THREE.Color(1, 1, 0.9) },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });
    const skyboxMesh = new THREE.Mesh(skyboxGeometry, skyboxMaterial);
    scene.add(skyboxMesh);
    scene.userData.skybox = skyboxMesh;

    coreInitialized = true;
    verifyAndFixShadowPipeline();
}

// Star spectral colors (OBAFGKM)
const STAR_COLORS = [
    0x9bb0ff, // O (blue)
    0xaabfff, // B (blue-white)
    0xcad7ff, // A (white)
    0xf8f7ff, // F (yellow-white)
    0xfff4ea, // G (yellow)
    0xffddb4, // K (orange)
    0xffbd6f  // M (red)
];

export function startAnimation() {
    isAnimating = true;
    if (!scene || !camera || !renderer || !orbitControls) return;

    // Remove all lights except sunLight
    scene.traverse(obj => {
        if ((obj as THREE.Light) && obj !== window.sunLight) {
            if ((obj as THREE.Light).isLight) scene.remove(obj);
        }
    });

    // Remove all ambient/hemisphere lights
    scene.traverse(obj => {
        if ((obj as THREE.Light) && ((obj as THREE.Light).type === 'AmbientLight' || (obj as THREE.Light).type === 'HemisphereLight')) {
            scene.remove(obj);
    }
    });
    
    // Animation loop
    const animate = (time: DOMHighResTimeStamp) => {
        if (!scene || !camera || !renderer || !orbitControls) {
            isAnimating = false;
            return;
        }
        if (!isAnimating) return;
        requestAnimationFrame(animate);
        try {
            orbitControls.update();
            frameCount++;
            const elapsedTime = time * 0.001;
            // Sun animation: move in a circular path
            if (window.sunLight) {
                const rotationSpeed = 0.2;
                const radius = 400;
                const height = 300;
                const angle = (elapsedTime * rotationSpeed) % (Math.PI * 2);
                const sunHeightFactor = Math.sin(angle * 0.7) * 0.5 + 0.5;
                const newX = Math.sin(angle) * radius;
                const newZ = Math.cos(angle) * radius;
                const newY = 50 + (height * sunHeightFactor);
                window.sunLight.position.set(newX, newY, newZ);
                window.sunLight.target.position.set(0, 0, 0);
                window.sunLight.target.updateMatrixWorld();
                // --- Ensure shadow camera updates after sun moves ---
                window.sunLight.shadow.camera.updateProjectionMatrix();
                window.sunLight.shadow.needsUpdate = true;
                renderer.shadowMap.needsUpdate = true; // <--- Force shadow map update every frame
                console.log('[SHADOW DEBUG] Updated sunLight position, target, and shadow camera after sun move.');
                if (window.sunGroup) {
                    window.sunGroup.position.copy(window.sunLight.position);
                }
                // Cycle through star colors based on sun angle
                const colorIdx = Math.floor((angle / (Math.PI * 2)) * STAR_COLORS.length) % STAR_COLORS.length;
                const sunColor = STAR_COLORS[colorIdx];
                window.sunLight.color.setHex(sunColor);
                // Optionally, modulate intensity based on height
                window.sunLight.intensity = 0.5 + sunHeightFactor * 2;
                // --- Ensure terrain shadow/material direction is updated every frame ---
                const sunDirection = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), window.sunLight.position).normalize();
                updateTerrainLightDirection(sunDirection);
                // --- FAKE SHADOW: Update ShaderMaterial uniforms every frame ---
                if (window.terrainMaterial && window.terrainMaterial.uniforms) {
                    window.terrainMaterial.uniforms.sunDirection.value.copy(sunDirection);
                    window.terrainMaterial.uniforms.sunPosition.value.copy(window.sunLight.position);
                    console.log('[FAKE SHADOW DEBUG] Updated uniforms:', {
                        sunDirection: sunDirection.toArray(),
                        sunPosition: window.sunLight.position.toArray()
                    });
                }
                // --- SHADOW UNIFORM UPDATE (robust, explicit log) ---
                if (scene) {
                    const terrainMesh = scene.getObjectByName('terrain_mesh') as THREE.Mesh;
                    if (terrainMesh) {
                        // Main material
                        if (terrainMesh.material && (terrainMesh.material as any).uniforms) {
                            const mat = terrainMesh.material as THREE.ShaderMaterial;
                            mat.uniforms.sunDirection.value.copy(sunDirection);
                            if (mat.uniforms.shadowMatrix)
                                mat.uniforms.shadowMatrix.value.copy(window.sunLight.shadow.matrix);
                            if (mat.uniforms.shadowMap && window.sunLight.shadow.map) {
                                let shadowMapId = 'undefined';
                                if (window.sunLight.shadow.map && (window.sunLight.shadow.map.texture as any)?.id !== undefined) {
                                    shadowMapId = (window.sunLight.shadow.map.texture as any).id;
                                }
                                console.log('[SHADOW DEBUG] Updated terrain material uniforms, uuid:', mat.uuid,
                                    'sunDirection:', mat.uniforms.sunDirection.value.toArray(),
                                    'shadowMatrix:', Array.from(mat.uniforms.shadowMatrix ? mat.uniforms.shadowMatrix.value.elements : []),
                                    'shadowMapId:', shadowMapId);
                            }
                        }
                        // Custom depth material
                        if (terrainMesh.customDepthMaterial && (terrainMesh.customDepthMaterial as any).uniforms) {
                            const depthMat = terrainMesh.customDepthMaterial as THREE.ShaderMaterial;
                            depthMat.uniforms.sunDirection.value.copy(sunDirection);
                            if (depthMat.uniforms.shadowMatrix)
                                depthMat.uniforms.shadowMatrix.value.copy(window.sunLight.shadow.matrix);
                            if (depthMat.uniforms.shadowMap && window.sunLight.shadow.map) {
                                let depthShadowMapId = 'undefined';
                                if (window.sunLight.shadow.map && (window.sunLight.shadow.map.texture as any)?.id !== undefined) {
                                    depthShadowMapId = (window.sunLight.shadow.map.texture as any).id;
                                }
                                console.log('[SHADOW DEBUG] Updated customDepthMaterial uniforms, uuid:', depthMat.uuid,
                                    'sunDirection:', depthMat.uniforms.sunDirection.value.toArray(),
                                    'shadowMatrix:', Array.from(depthMat.uniforms.shadowMatrix ? depthMat.uniforms.shadowMatrix.value.elements : []),
                                    'shadowMapId:', depthShadowMapId);
                            }
                        }
                    }
                }
                if (window.terrainMaterial) {
                    window.terrainMaterial.uniforms.shadowAmplification.value = debug.shadowAmplification;
                    window.terrainMaterial.uniforms.lightAmplification.value = debug.lightAmplification;
                }
            }
            if (window.sunLight && window.sunLight.shadow) {
                // Move the shadow camera to follow the sun
                const shadowCam = window.sunLight.shadow.camera as THREE.OrthographicCamera;
                // Place the shadow camera at the sun's position, looking at the origin
                shadowCam.position.copy(window.sunLight.position);
                shadowCam.lookAt(0, 0, 0);
                // Center the frustum on the origin, but move with the sun's height
                const sunY = window.sunLight.position.y;
                const shadowSize = 800 + (sunY * 0.5);
                    shadowCam.left = -shadowSize;
                    shadowCam.right = shadowSize;
                    shadowCam.top = shadowSize;
                    shadowCam.bottom = -shadowSize;
                shadowCam.near = 0.5;
                shadowCam.far = 2000 + sunY * 2.0;
                    shadowCam.updateProjectionMatrix();
                window.sunLight.shadow.bias = -0.001;
                window.sunLight.shadow.normalBias = 0.02;
                window.sunLight.shadow.radius = 2.0;
                window.sunLight.shadow.mapSize.width = 4096;
                window.sunLight.shadow.mapSize.height = 4096;
                window.sunLight.shadow.autoUpdate = true;
                    window.sunLight.shadow.needsUpdate = true;
                // Add/update CameraHelper for debugging
                if (!window.shadowCameraHelper) {
                    window.shadowCameraHelper = new THREE.CameraHelper(shadowCam);
                    scene.add(window.shadowCameraHelper);
                } else {
                    window.shadowCameraHelper.update();
                }
            }
            // Illuminate the skybox based on sunLight intensity and color
            if (scene && scene.userData.skybox && window.sunLight) {
                const skybox = scene.userData.skybox;
                if (skybox.material && skybox.material.color) {
                    skybox.material.color.copy(window.sunLight.color);
                    skybox.material.color.multiplyScalar(window.sunLight.intensity);
                    skybox.material.needsUpdate = true;
                }
            }
            if (window.sunMesh && window.sunLight) {
                window.sunMesh.position.copy(window.sunLight.position);
                window.sunMesh.material.color.copy(window.sunLight.color);
                window.sunMesh.material.color.multiplyScalar(window.sunLight.intensity);
                window.sunMesh.material.needsUpdate = true;
            }
            // --- GODLIKE: Force all materials and customDepthMaterials to update for shadow sync ---
            if (scene) {
                scene.traverse(obj => {
                    if (obj.material) obj.material.needsUpdate = true;
                    if (obj.customDepthMaterial) obj.customDepthMaterial.needsUpdate = true;
                });
            }
            // --- GODLIKE: Force disposal of all shadow maps for all lights ---
            if (scene) {
                scene.traverse(obj => {
                    if (obj.isLight && obj.castShadow && obj.shadow && obj.shadow.map) {
                        obj.shadow.map.dispose();
                        obj.shadow.map = null;
                        obj.shadow.needsUpdate = true;
                    }
                });
            }
            // --- SHADOW DEBUG LOGS ---
            if (window.sunLight && window.sunLight.shadow) {
                const shadowCam = window.sunLight.shadow.camera;
                const sunPosition = window.sunLight.position.clone();
                const sunDirectionLog = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), sunPosition).normalize();
                const shadowMatrixLog = window.sunLight.shadow.matrix.clone();
                let terrainInFrustum = false;
                if (window.terrainMaterial && scene) {
                    const terrainMesh = scene.getObjectByName('terrain_mesh');
                    if (terrainMesh && shadowCam instanceof THREE.Camera) {
                        const frustum = new THREE.Frustum();
                        shadowCam.updateMatrixWorld();
                        shadowCam.updateProjectionMatrix();
                        const camViewProj = new THREE.Matrix4().multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
                        frustum.setFromProjectionMatrix(camViewProj);
                        terrainInFrustum = frustum.intersectsObject(terrainMesh);
                    }
                }
                console.log('[SHADOW DEBUG] Frame', frameCount, {
                    sunPosition: sunPosition.toArray(),
                    sunDirection: sunDirectionLog.toArray(),
                    shadowCameraPosition: shadowCam.position.toArray(),
                    shadowCameraFrustum: {
                        left: shadowCam.left,
                        right: shadowCam.right,
                        top: shadowCam.top,
                        bottom: shadowCam.bottom,
                        near: shadowCam.near,
                        far: shadowCam.far
                    },
                    shadowMatrix: shadowMatrixLog.elements.slice(0, 16),
                    shadowMapId: window.sunLight.shadow.map ? window.sunLight.shadow.map.id : undefined,
                    terrainInShadowFrustum: terrainInFrustum
                });
            }
            // --- END SHADOW DEBUG LOGS ---
            // --- DEBUG: Force ShaderMaterial on terrain_mesh if not present ---
            if (scene) {
                const terrainMesh = scene.getObjectByName('terrain_mesh');
                if (terrainMesh) {
                    console.log('[DEBUG] terrain_mesh material type:', terrainMesh.material && terrainMesh.material.type);
                    if (terrainMesh.material.type !== 'ShaderMaterial' && window.terrainMaterial) {
                        terrainMesh.material = window.terrainMaterial;
                        terrainMesh.material.needsUpdate = true;
                        console.log('[DEBUG] Forced ShaderMaterial on terrain_mesh');
                    }
                }
            }
            renderer.render(scene, camera);
            // --- SHADOW DEBUG LOGS POST-RENDER ---
            if (window.sunLight && window.sunLight.shadow) {
                console.log('[SHADOW DEBUG] Post-render shadowNeedsUpdate:', window.sunLight.shadow.needsUpdate, 'rendererShadowNeedsUpdate:', renderer.shadowMap.needsUpdate);
        }
            } catch (e) {
            console.error('Animation error:', e);
            }
    };
    requestAnimationFrame(animate);
}

export function stopAnimation() {
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    // Clear hooks by removing all elements
    preRenderHooks.splice(0, preRenderHooks.length);
    postRenderHooks.splice(0, postRenderHooks.length);
}

export function cleanupCoreViewer() {
    if (!coreInitialized) return;

    stopAnimation();
        
    if (renderer) {
        renderer.dispose();
        renderer = null;
    }

    if (scene) {
        scene.clear();
        scene = null;
    }

    if (camera) {
        camera = null;
    }

    if (orbitControls) {
        orbitControls.dispose();
        orbitControls = null;
    }

    if (containerElement) {
        if ((containerElement as any).__resizeObserver) {
            (containerElement as any).__resizeObserver.disconnect();
            delete (containerElement as any).__resizeObserver;
        }
        containerElement.innerHTML = '';
        containerElement = null;
    }
    console.log('=========================');
}

// Debug function to log shadow map status
export function debugShadowStatus() {
    if (!window.sunLight) {
        console.error('Sun light not found');
        return;
    }

    const sunLight = window.sunLight;
    console.log('=== Shadow Debug Info ===');
    console.log('Sun Light:', {
        position: sunLight.position,
        intensity: sunLight.intensity,
        color: sunLight.color,
        castShadow: sunLight.castShadow,
        shadow: sunLight.shadow ? {
            mapSize: sunLight.shadow.mapSize,
            radius: sunLight.shadow.radius,
            bias: sunLight.shadow.bias,
            normalBias: sunLight.shadow.normalBias,
            camera: {
                near: sunLight.shadow.camera.near,
                far: sunLight.shadow.camera.far,
                left: sunLight.shadow.camera.left,
                right: sunLight.shadow.camera.right,
                top: sunLight.shadow.camera.top,
                bottom: sunLight.shadow.camera.bottom
            }
        } : 'No shadow',
        target: sunLight.target?.position
    });

    if (renderer) {
        console.log('Renderer Shadow Map:', {
            enabled: renderer.shadowMap.enabled,
            type: renderer.shadowMap.type,
            autoUpdate: renderer.shadowMap.autoUpdate,
            needsUpdate: renderer.shadowMap.needsUpdate
        });
    }

    if (scene) {
        let terrainMesh = null;
        scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.name.includes('terrain')) {
                terrainMesh = obj;
            }
        });

        if (terrainMesh) {
            const terrainMeshObj = terrainMesh as THREE.Mesh;
            const geometry = terrainMeshObj.geometry as THREE.BufferGeometry;
            const material = terrainMeshObj.material as THREE.Material & { defines?: Record<string, any> };
            
            console.log('Terrain mesh properties:', {
                castShadow: terrainMeshObj.castShadow,
                receiveShadow: terrainMeshObj.receiveShadow,
                geometry: {
                    type: geometry.type,
                    boundingBox: geometry.boundingBox,
                    hasNormals: !!(geometry.attributes as any).normal,
                    hasUvs: !!(geometry.attributes as any).uv,
                    vertexCount: geometry.attributes.position?.count || 0
                },
                material: {
                    type: material.type,
                    defines: material.defines ? Object.keys(material.defines) : []
                }
            });
        } else {
            console.error('Terrain mesh not found in scene');
        }
    }
    console.log('=========================');
}

// Getters for core components
export function getScene() { return scene; }
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }
export function getOrbitControls() { return orbitControls; }
export function getContainer() { return containerElement; }
export function isCoreInitialized() { return coreInitialized; }

// Toggle shadow camera helper for debugging
export function toggleShadowCameraHelper(show: boolean = true) {
    if (!window.sunLight) return;
    
    // Remove existing helper if any
    if (window.shadowCameraHelper) {
        scene?.remove(window.shadowCameraHelper);
        window.shadowCameraHelper.dispose();
        delete window.shadowCameraHelper;
    }
    
    if (show) {
        // Create a new helper for the shadow camera
        window.shadowCameraHelper = new THREE.CameraHelper(window.sunLight.shadow.camera);
        window.shadowCameraHelper.visible = true;
        scene?.add(window.shadowCameraHelper);
    }
}

// Setters for generation parameters
export function setGenerationParams(params: {
    noiseLayers: NoiseLayers;
    seed: Seed;
    compInfo: { topElements: TopElementsData | null };
    noiseScale?: number;
    planetOffset?: THREE.Vector3;
}) {
    currentNoiseLayers = params.noiseLayers;
    currentSeed = params.seed;
    currentCompInfo = params.compInfo;
    currentNoiseScale = params.noiseScale ?? 1.0;
    currentPlanetOffset = params.planetOffset ?? new THREE.Vector3();
}

// Getters for generation parameters
export function getCurrentNoiseLayers() {
    return currentNoiseLayers;
}

export function getCurrentSeed() {
    return currentSeed;
}

export function getCurrentCompInfo() {
    return currentCompInfo;
}

export function getCurrentNoiseScale() {
    return currentNoiseScale;
}

export function getCurrentPlanetOffset() {
    return currentPlanetOffset || new THREE.Vector3();
}

// Remove all helpers and sun visual meshes from the scene and sunGroup
if (scene) {
    scene.traverse((obj: THREE.Object3D) => {
        if (obj instanceof THREE.DirectionalLightHelper || obj instanceof THREE.CameraHelper || (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial)) {
            scene.remove(obj);
        }
    });
}
if (window.sunGroup) {
    window.sunGroup.traverse((obj: THREE.Object3D) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
            window.sunGroup?.remove(obj);
        }
    });
}