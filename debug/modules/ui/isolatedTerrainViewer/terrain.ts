import * as THREE from 'three';
import { generateMesh as generateMeshVertices } from '../../../meshGenerator_debug';
import { generateNoiseMap } from '../../../noiseMapGenerator_debug';
import { disposeNode } from '../../../disposeNode_debug';
import { CHUNK_HEIGHT, CHUNK_SIZE } from '../../../constants_debug';
import type { NoiseLayers, Seed } from '../../../types_debug';
import type { TopElementsData, VisualParams } from '../../types/renderingTypes';
import { createUnifiedPlanetMaterial } from '../../rendering/materials';
import { getScene } from './core';

// Declare window.sunLight for TypeScript
declare global {
    interface Window {
        sunLight?: THREE.DirectionalLight;
        terrainDepthMaterial?: THREE.ShaderMaterial;
        terrainMaterial?: THREE.ShaderMaterial;
    }
}

// Terrain state
let isolatedLoadedChunkData: { [key: string]: any } = {};
let currentGeneratedChunkKeys: string[] = [];
let debugMaterial: THREE.ShaderMaterial | null = null;
let showDebugVisualization = false;
let editBrushMesh: THREE.Mesh | null = null;
let terrainMaterial: THREE.ShaderMaterial | null = null;
let editBrushRadius = 4;
let editBrushStrength = 0.5;
let editBrushShape = 'sphere';
let editBrushVerticality = 20;
let editBrushMode = 'add';

// Constants
const ISOLATED_CHUNK_X = 0;
const ISOLATED_CHUNK_Y = 0;
const ISOLATED_CHUNK_Z = 0;
const ISOLATED_CHUNK_KEY = `${ISOLATED_CHUNK_X},${ISOLATED_CHUNK_Y},${ISOLATED_CHUNK_Z}`;

/// <auto-fixed: linter, types, shadow, sun direction sync>
export function generateTerrain(params: {
    noiseLayers: NoiseLayers;
    seed: Seed;
    compInfo: { topElements: TopElementsData | null };
    noiseScale?: number;
    planetOffset?: THREE.Vector3;
}) {
    const scene = getScene();
    if (!scene) return;

    // Clear existing terrain
    cleanupTerrain();

    // Generate noise map for the chunk
    const noiseMap = generateNoiseMap(
        ISOLATED_CHUNK_X,
        ISOLATED_CHUNK_Y,
        ISOLATED_CHUNK_Z,
        params.noiseLayers,
        params.seed
    );

    if (!noiseMap) {
        console.error('Failed to generate noise map');
        return;
    }

    // Store chunk data
    isolatedLoadedChunkData[ISOLATED_CHUNK_KEY] = {
        noiseMap,
        meshes: [],
        playerEditMask: null
    };

    // Generate mesh
    console.log('Generating terrain mesh...');
    const mesh = generateMeshVertices(
        ISOLATED_CHUNK_X,
        ISOLATED_CHUNK_Y,
        ISOLATED_CHUNK_Z,
        null, // generate
        true, // interpolate (forced)
        null, // noiseMapBelow
        null, // noiseMapAbove
        null, // noiseMapXNeg
        null, // noiseMapXPos
        null, // noiseMapZNeg
        null, // noiseMapZPos
        {} // neighborFlags
    );

    if (mesh) {
        console.log('Mesh generated successfully:', {
            vertices: mesh.attributes.position?.count || 0,
            faces: mesh.index?.count ? mesh.index.count / 3 : 0,
            hasNormals: !!mesh.attributes.normal,
            hasUVs: !!mesh.attributes.uv
        });
        // Use the provided composition data or fall back to a default if not available
        const composition = params.compInfo?.topElements || {
            symbols: ['DEFAULT'],
            names: ['Default Material'],
            colors: [new THREE.Color(0x8888ff)], // Default bluish color
            weights: [1.0],
            visualParams: [{
                metallic: 0.1,
                roughness: 0.7,
                patternIntensity: 0.2
            } as VisualParams]
        };

        // Use a unified shader material for smooth shading and dynamic sun direction
        // const unifiedMaterial = createUnifiedPlanetMaterial(composition);
        // terrainMaterial = unifiedMaterial;
        // window.terrainMaterial = unifiedMaterial;
        // console.log('[SHADOW DEBUG] Created unified terrain material:', unifiedMaterial);
        // Create the mesh with the unified shader material
        // console.log('[SHADOW DEBUG] Creating terrain mesh object...');
        // const meshObject = new THREE.Mesh(mesh, unifiedMaterial);

        // --- USE MeshStandardMaterial for official Three.js shadow system ---
        const standardMaterial = new THREE.MeshStandardMaterial({
            color: 0x8888ff,
            roughness: 0.7,
            metalness: 0.1
        });
        terrainMaterial = standardMaterial as any;
        (window as any).terrainMaterial = standardMaterial;
        console.log('[SHADOW DEBUG] Using MeshStandardMaterial for terrain shadow test:', standardMaterial);
        const meshObject = new THREE.Mesh(mesh, standardMaterial);
        meshObject.position.set(0, 0, 0);
        meshObject.castShadow = true;
        meshObject.receiveShadow = true;
        meshObject.frustumCulled = false;
        meshObject.name = 'terrain_mesh';
        // Ensure geometry has normals for proper shadow mapping
        if (!meshObject.geometry.attributes.normal) {
            meshObject.geometry.computeVertexNormals();
        }
        // Add the mesh to the scene
        scene.add(meshObject);
        
        // Store the mesh reference for later cleanup
        if (!isolatedLoadedChunkData[ISOLATED_CHUNK_KEY]) {
            isolatedLoadedChunkData[ISOLATED_CHUNK_KEY] = { meshes: [] };
        }
        isolatedLoadedChunkData[ISOLATED_CHUNK_KEY].meshes.push(meshObject);
        currentGeneratedChunkKeys.push(ISOLATED_CHUNK_KEY);
        
        // Verify and update shadow settings
        verifyAndUpdateShadowSettings(meshObject);
        
        // Log detailed debug information
        console.log('Terrain mesh created with shadow settings:', {
            castShadow: meshObject.castShadow,
            receiveShadow: meshObject.receiveShadow,
            vertexCount: meshObject.geometry?.attributes.position?.count || 0,
            hasNormals: !!meshObject.geometry?.attributes.normal,
            material: {
                type: meshObject.material.type,
                side: meshObject.material.side,
                shadowSide: meshObject.material['shadowSide'], // Using bracket notation to avoid TypeScript error
                wireframe: meshObject.material.wireframe
            }
        });
        
        // Add a small delay to ensure everything is properly initialized
        setTimeout(() => {
            console.log('Terrain mesh after initialization:', {
                inScene: scene.children.includes(meshObject),
                castShadow: meshObject.castShadow,
                receiveShadow: meshObject.receiveShadow
            });
        }, 1000);
    }
}

export function updateBrushVisualizer(position: THREE.Vector3) {
    const scene = getScene();
    if (!scene) return;

    // Remove existing brush mesh
    if (editBrushMesh) {
        scene.remove(editBrushMesh);
        editBrushMesh.geometry.dispose();
        (editBrushMesh.material as THREE.Material).dispose();
    }

    // Create new brush mesh
    let geometry: THREE.BufferGeometry;
    switch (editBrushShape) {
        case 'sphere':
            geometry = new THREE.SphereGeometry(editBrushRadius, 32, 32);
            break;
        case 'cube':
            geometry = new THREE.BoxGeometry(
                editBrushRadius * 2,
                editBrushRadius * 2 * editBrushVerticality,
                editBrushRadius * 2
            );
            break;
        case 'cylinder':
            geometry = new THREE.CylinderGeometry(
                editBrushRadius,
                editBrushRadius,
                editBrushRadius * 2 * editBrushVerticality,
                32
            );
            break;
        default:
            geometry = new THREE.SphereGeometry(editBrushRadius, 32, 32);
    }

    const material = new THREE.MeshBasicMaterial({
        color: editBrushMode === 'add' ? 0x00ff00 : 0xff0000,
        wireframe: true,
        transparent: true,
        opacity: 0.5
    });

    editBrushMesh = new THREE.Mesh(geometry, material);
    editBrushMesh.position.copy(position);
    scene.add(editBrushMesh);
}

// Toggle terrain debug visualization
function toggleTerrainDebug(enable: boolean) {
    showDebugVisualization = enable;
    const scene = getScene();
    if (!scene) return;
    // Do not override the terrain material with debug material
    // Only the main terrain material should be used
}

export function cleanupTerrain() {
    const scene = getScene();
    if (!scene) return;

    // Remove all chunk meshes
    currentGeneratedChunkKeys.forEach(key => {
        const chunkData = isolatedLoadedChunkData[key];
        if (chunkData?.meshes) {
            chunkData.meshes.forEach((mesh: THREE.Mesh) => {
                scene.remove(mesh);
                if (mesh.userData.originalMaterial) {
                    // Clean up original material if it exists
                    if (Array.isArray(mesh.userData.originalMaterial)) {
                        mesh.userData.originalMaterial.forEach((m: THREE.Material) => m.dispose());
                    } else {
                        (mesh.userData.originalMaterial as THREE.Material).dispose();
                    }
                }
                disposeNode(scene, mesh); // Only pass scene, mesh
            });
            chunkData.meshes = [];
        }
    });

    // Clear the loaded chunk data
    isolatedLoadedChunkData = {};
    currentGeneratedChunkKeys = [];
    
    // Reset debug state
    showDebugVisualization = false;

    // Remove edit brush if it exists
    if (editBrushMesh) {
        scene.remove(editBrushMesh);
        disposeNode(scene, editBrushMesh); // Only pass scene, mesh
        editBrushMesh = null;
    }
}

export function setBrushRadius(radius: number) {
    editBrushRadius = radius;
}

export function setBrushStrength(strength: number) {
    editBrushStrength = strength;
}

export function setBrushShape(shape: 'sphere' | 'cube' | 'cylinder') {
    editBrushShape = shape;
}

export function setBrushVerticality(verticality: number) {
    editBrushVerticality = verticality;
}

export function setBrushMode(mode: 'add' | 'remove') {
    editBrushMode = mode;
}

// Getters
export function getBrushRadius() { return editBrushRadius; }
export function getBrushStrength() { return editBrushStrength; }
export function getBrushShape() { return editBrushShape; }
export function getBrushVerticality() { return editBrushVerticality; }
export function getBrushMode() { return editBrushMode; }
export function getLoadedChunkData() { return isolatedLoadedChunkData; }
export function getGeneratedChunkKeys() { return currentGeneratedChunkKeys; }

/// <auto-fixed: linter, types, shadow, sun direction sync>
export function updateTerrainLightDirection(direction?: THREE.Vector3) {
    // Use window.terrainMaterial if available, otherwise local terrainMaterial
    const mat = window.terrainMaterial || terrainMaterial;
    if (!mat || !window.sunLight) return;
    // Compute the light direction
    let lightDirection: THREE.Vector3;
    if (direction) {
        lightDirection = direction.clone().normalize();
    } else {
        lightDirection = new THREE.Vector3();
        window.sunLight.getWorldDirection(lightDirection);
        lightDirection.normalize();
    }
    // Update the light direction uniform if it exists
    if (mat.uniforms && mat.uniforms.sunDirection) {
        mat.uniforms.sunDirection.value.copy(lightDirection);
        mat.uniformsNeedUpdate = true;
        console.log('[SHADOW DEBUG] Updated sunDirection uniform on main material:', lightDirection.toArray());
    }
    // Also update the custom depth material if present
    if (window.terrainDepthMaterial && window.terrainDepthMaterial.uniforms && window.terrainDepthMaterial.uniforms.sunDirection) {
        window.terrainDepthMaterial.uniforms.sunDirection.value.copy(lightDirection);
        window.terrainDepthMaterial.uniformsNeedUpdate = true;
        console.log('[SHADOW DEBUG] Updated sunDirection uniform on depth material:', lightDirection.toArray());
    }
}

/**
 * Verifies and updates shadow settings for the terrain
 */
export function verifyAndUpdateShadowSettings(mesh: THREE.Mesh) {
    if (!mesh) return;
    
    // Ensure the mesh has the correct shadow settings
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    // Log current shadow settings for debugging
    let materialType = undefined;
    let materialDefines = undefined;
    if (!Array.isArray(mesh.material)) {
        materialType = mesh.material.type;
        materialDefines = mesh.material.defines ? Object.keys(mesh.material.defines) : [];
    }
    console.log('Terrain Shadow Settings:', {
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        material: {
            type: materialType,
            defines: materialDefines
        },
        geometry: {
            hasNormals: !!mesh.geometry.attributes.normal,
            hasTangents: !!mesh.geometry.attributes.tangent,
            boundingBox: mesh.geometry.boundingBox,
            boundingSphere: mesh.geometry.boundingSphere
        }
    });
    
    // Force shadow map update
    if (window.sunLight?.shadow) {
        window.sunLight.shadow.needsUpdate = true;
        window.sunLight.shadow.camera.updateProjectionMatrix();
    }
}