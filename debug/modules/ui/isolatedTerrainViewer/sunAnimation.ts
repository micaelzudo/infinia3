import * as THREE from 'three';
import { updateTerrainLightDirection } from './terrain';

// Sun animation state
let sunGroup: THREE.Group | null = null;
let directionalLight: THREE.DirectionalLight | null = null;
let scene: THREE.Scene | null = null;
let sunAngle = 0;
const SUN_ORBIT_RADIUS = 3000;
const SUN_ORBIT_HEIGHT = 2000;
const SUN_ORBIT_SPEED = 0.001;

export function initSun(sceneRef: THREE.Scene, light: THREE.DirectionalLight, sun: THREE.Group) {
    scene = sceneRef;
    directionalLight = light;
    sunGroup = sun;
    
    // Set up initial sun position
    updateSunPosition();
    
    // Add light target to scene
    const target = new THREE.Object3D();
    target.position.set(0, 0, 0);
    scene.add(target);
    
    if (directionalLight) {
        directionalLight.target = target;
        directionalLight.shadow.camera.updateProjectionMatrix();
    }
    
    return { updateSun };
}

function updateSunPosition() {
    if (!sunGroup || !directionalLight) return;
    
    // Calculate sun position in a circular orbit
    const x = Math.cos(sunAngle) * SUN_ORBIT_RADIUS;
    const y = Math.sin(sunAngle) * SUN_ORBIT_HEIGHT;
    const z = Math.sin(sunAngle) * SUN_ORBIT_RADIUS;
    
    // Update sun group position
    sunGroup.position.set(x, y, z);
    
    // Update directional light position to match sun
    directionalLight.position.copy(sunGroup.position);
    
    // Adjust light intensity based on sun height
    const normalizedHeight = (y + SUN_ORBIT_HEIGHT) / (2 * SUN_ORBIT_HEIGHT);
    directionalLight.intensity = 0.5 + normalizedHeight * 2; // Vary between 0.5 and 2.5
    
    // Update shadow camera to ensure it covers the scene
    const shadowDistance = 5000;
    directionalLight.shadow.camera.left = -shadowDistance;
    directionalLight.shadow.camera.right = shadowDistance;
    directionalLight.shadow.camera.top = shadowDistance;
    directionalLight.shadow.camera.bottom = -shadowDistance;
    directionalLight.shadow.camera.updateProjectionMatrix();
    
    // Update lens flare position if it exists
    if (scene?.userData.lensflare) {
        scene.userData.lensflare.position.copy(sunGroup.position);
    }
    
    // Calculate light direction (from sun to origin)
    const lightDirection = new THREE.Vector3()
        .subVectors(new THREE.Vector3(0, 0, 0), sunGroup.position)
        .normalize();
    
    console.log('Sun position:', sunGroup.position.toArray().map(n => n.toFixed(2)));
    console.log('Light direction:', lightDirection.toArray().map(n => n.toFixed(4)));
    
    // Update terrain material's light direction
    updateTerrainLightDirection(lightDirection);
}

export function updateSun() {
    if (!sunGroup || !directionalLight) return;
    
    // Update sun angle
    sunAngle += SUN_ORBIT_SPEED;
    if (sunAngle > Math.PI * 2) {
        sunAngle -= Math.PI * 2;
    }
    
    updateSunPosition();
}
