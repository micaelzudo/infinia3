import * as THREE from 'three';
import Stats from 'stats.js';

export function setupLighting(scene: THREE.Scene): { directionalLight: THREE.DirectionalLight } {
    // Create directional light with shadow casting
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2.0);
    directionalLight.position.set(2000, 2000, 2000);
    directionalLight.castShadow = true;
    // Configure shadow properties for high quality
    directionalLight.shadow.mapSize.width = 4096;
    directionalLight.shadow.mapSize.height = 4096;
    directionalLight.shadow.camera.near = 10;
    directionalLight.shadow.camera.far = 10000;
    directionalLight.shadow.camera.left = -2000;
    directionalLight.shadow.camera.right = 2000;
    directionalLight.shadow.camera.top = 2000;
    directionalLight.shadow.camera.bottom = -2000;
    directionalLight.shadow.bias = -0.0001;
    directionalLight.shadow.normalBias = 0.05;
    directionalLight.shadow.radius = 1;
    // Set target and add to scene
    directionalLight.target.position.set(0, 0, 0);
    scene.add(directionalLight);
    scene.add(directionalLight.target);
    // No MeshBasicMaterial, sunMesh, or helpers are added.
    return { directionalLight };
}

export function setupStats(containerId: string = 'isolated-viewer-container'): Stats {
  const stats = new Stats();
  stats.showPanel(0);
  
  // Position stats for isolated terrain viewer
  const statsDom = stats.dom;
  statsDom.style.cssText = `position: absolute; right: 0; top: 80px; opacity: 0.9; cursor: pointer; display: block; width: 100px; height: 50px; z-index: 99999;`;

  // Add to viewer container instead of body
  document.body.appendChild(statsDom);
  console.log(`Stats Setup Complete. Appended to document.body.`);
  (window as any).stats = stats;

  return stats;
}

export function setupSkybox(scene: THREE.Scene): THREE.Mesh {
    const skyboxPaths = [
        "skybox/front.png",
        "skybox/back.png",
        "skybox/top.png",
        "skybox/bottom.png",
        "skybox/left.png",
        "skybox/right.png",
    ];

    const materialArray = skyboxPaths.map((path) => {
        const texture = new THREE.TextureLoader().load(path);
        return new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.BackSide,
        });
    });
    const skyboxGeom = new THREE.BoxGeometry(10000, 10000, 10000);
    const skybox = new THREE.Mesh(skyboxGeom, materialArray);
    scene.add(skybox);
    console.log("Skybox Setup Complete");
    return skybox;
}