import * as THREE from "three";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils";
import { CHUNK_HEIGHT, CHUNK_SIZE } from "./constants_debug";
import { Generate, NoiseMap, PlayerEditMask } from "./types_debug";
import { generateNoiseMap } from './noiseMapGenerator_debug';
import { edgeCorners, edges, table } from "./triangulation_debug";
import { logThrottled } from './logThrottler';
import {
  getNoiseValue,
  setNoiseValue,
  getEditMaskValue,
  setEditMaskValue,
  dumpNoiseMapDimensions,
  dumpEditMaskDimensions
} from "./directAccess_debug";

// Declare global type for boundary vertex cache
declare global {
  interface Window {
    __boundaryVertexCoordinates: Map<string, THREE.Vector3>;
  }
}

// Add extra options for boundary neighbor presence
type NeighborPresence = {
  neighborXPosExists?: boolean,
  neighborYPosExists?: boolean,
  neighborZPosExists?: boolean,
  neighborXNegExists?: boolean,
  neighborYNegExists?: boolean,
  neighborZNegExists?: boolean,
  playerEditMaskXNeg?: PlayerEditMask | null,
  playerEditMaskXPos?: PlayerEditMask | null,
  playerEditMaskYNeg?: PlayerEditMask | null,
  playerEditMaskYPos?: PlayerEditMask | null,
  playerEditMaskZNeg?: PlayerEditMask | null,
  playerEditMaskZPos?: PlayerEditMask | null,
  noiseMapXNeg?: NoiseMap | null,
  noiseMapXPos?: NoiseMap | null,
  noiseMapYNeg?: NoiseMap | null,
  noiseMapYPos?: NoiseMap | null,
  noiseMapZNeg?: NoiseMap | null,
  noiseMapZPos?: NoiseMap | null,
};

// CRITICAL: Use fixed surface level like reference implementation - matches reference exactly
const SURFACE_LEVEL = -1.0;

// Enhanced to more reliably get noise values at chunk boundaries using neighbor chunks
function getNoise(
    x: number, y: number, z: number,
    currentMap: NoiseMap,
    neighbors: { [key: string]: NoiseMap | null | undefined } // Use more flexible type from reference
): number | null {
    // Ensure consistent extrapolation at boundaries
    
    // Y-axis boundaries
    if (y < 0) {
        if (!neighbors.below) {
            // FIXED: Instead of a simple offset, use a smooth transition function based on distance
            // This avoids sharp edges at chunk boundaries
            if (currentMap[0] && currentMap[0][z] && typeof currentMap[0][z][x] !== 'undefined') {
                const topValue = currentMap[0][z][x];
                const distanceBelow = -y; // How far below we are (positive number)
                // Apply smooth transition: value decreases with greater distance below
                return topValue - 0.3 * Math.pow(distanceBelow, 0.75);
            }
            return null;
        }
        return neighbors.below[y + CHUNK_HEIGHT][z][x];
    } 
    else if (y >= CHUNK_HEIGHT) {
        if (!neighbors.above) {
            // FIXED: Use consistent transition function for top edges too
            if (currentMap[CHUNK_HEIGHT-1] && currentMap[CHUNK_HEIGHT-1][z] && typeof currentMap[CHUNK_HEIGHT-1][z][x] !== 'undefined') {
                const bottomValue = currentMap[CHUNK_HEIGHT-1][z][x];
                const distanceAbove = y - (CHUNK_HEIGHT-1); // How far above we are
                // Apply smooth transition: value decreases with greater distance above
                return bottomValue - 0.3 * Math.pow(distanceAbove, 0.75);
            }
            return null;
        }
        return neighbors.above[y - CHUNK_HEIGHT][z][x];
    }
    
    // Z-axis boundaries
    if (z < 0) {
        if (!neighbors.zNeg) {
            // FIXED: More sophisticated extrapolation from current map edge
            if (currentMap[y] && currentMap[y][0] && typeof currentMap[y][0][x] !== 'undefined') {
                // Check if we have more depth information to create a gradient
                if (currentMap[y][1] && typeof currentMap[y][1][x] !== 'undefined') {
                    // Create gradient based on first two Z values
                    const firstValue = currentMap[y][0][x];
                    const secondValue = currentMap[y][1][x];
                    const slope = firstValue - secondValue;
                    return firstValue + slope * (-z);
                }
                // If no gradient, use constant extrapolation
                return currentMap[y][0][x];
            }
            return null;
        }
        return neighbors.zNeg[y][z + CHUNK_SIZE][x];
    }
    else if (z >= CHUNK_SIZE) {
        if (!neighbors.zPos) {
            // FIXED: More sophisticated extrapolation from current map edge
            if (currentMap[y] && currentMap[y][CHUNK_SIZE-1] && typeof currentMap[y][CHUNK_SIZE-1][x] !== 'undefined') {
                // Check if we have more depth information to create a gradient
                if (currentMap[y][CHUNK_SIZE-2] && typeof currentMap[y][CHUNK_SIZE-2][x] !== 'undefined') {
                    // Create gradient based on last two Z values
                    const lastValue = currentMap[y][CHUNK_SIZE-1][x];
                    const secondLastValue = currentMap[y][CHUNK_SIZE-2][x];
                    const slope = lastValue - secondLastValue;
                    return lastValue + slope * (z - (CHUNK_SIZE-1));
                }
                // If no gradient, use constant extrapolation
                return currentMap[y][CHUNK_SIZE-1][x];
            }
            return null;
        }
        return neighbors.zPos[y][z - CHUNK_SIZE][x];
    }
    
    // X-axis boundaries - same pattern as Z-axis
    if (x < 0) {
        if (!neighbors.xNeg) {
            // FIXED: More sophisticated extrapolation from current map edge
            if (currentMap[y] && currentMap[y][z] && typeof currentMap[y][z][0] !== 'undefined') {
                // Check if we have more depth information to create a gradient
                if (currentMap[y][z][1] && typeof currentMap[y][z][1] !== 'undefined') {
                    // Create gradient based on first two X values
                    const firstValue = currentMap[y][z][0];
                    const secondValue = currentMap[y][z][1];
                    const slope = firstValue - secondValue;
                    return firstValue + slope * (-x);
                }
                // If no gradient, use constant extrapolation
                return currentMap[y][z][0];
            }
            return null;
        }
        return neighbors.xNeg[y][z][x + CHUNK_SIZE];
    }
    else if (x >= CHUNK_SIZE) {
        if (!neighbors.xPos) {
            // FIXED: More sophisticated extrapolation from current map edge
            if (currentMap[y] && currentMap[y][z] && typeof currentMap[y][z][CHUNK_SIZE-1] !== 'undefined') {
                // Check if we have more depth information to create a gradient
                if (currentMap[y][z][CHUNK_SIZE-2] && typeof currentMap[y][z][CHUNK_SIZE-2] !== 'undefined') {
                    // Create gradient based on last two X values
                    const lastValue = currentMap[y][z][CHUNK_SIZE-1];
                    const secondLastValue = currentMap[y][z][CHUNK_SIZE-2];
                    const slope = lastValue - secondLastValue;
                    return lastValue + slope * (x - (CHUNK_SIZE-1));
                }
                // If no gradient, use constant extrapolation
                return currentMap[y][z][CHUNK_SIZE-1];
            }
            return null;
        }
        return neighbors.xPos[y][z][x - CHUNK_SIZE];
    }
    
    // Within current chunk
    if (!currentMap[y] || !currentMap[y][z] || typeof currentMap[y][z][x] === 'undefined') {
        return null;
    }
    
    return currentMap[y][z][x];
}

export function generateMesh(
  chunkX: number,
  chunkY: number,
  chunkZ: number,
  generate?: Generate | null,
  interpolate?: boolean,
  noiseMapBelow?: NoiseMap | null,
  noiseMapAbove?: NoiseMap | null,
  noiseMapXNeg?: NoiseMap | null,
  noiseMapXPos?: NoiseMap | null,
  noiseMapZNeg?: NoiseMap | null,
  noiseMapZPos?: NoiseMap | null,
  neighborFlags: NeighborPresence = {},
): THREE.BufferGeometry {
  try {
    const geoms: THREE.BufferGeometry[] = [];
    let noiseMap = generate?.noiseMap;
    if (!noiseMap) {
      if (generate?.noiseLayers) {
        noiseMap = generateNoiseMap(chunkX, chunkY, chunkZ, generate.noiseLayers, generate.seed);
      } else {
        noiseMap = generateNoiseMap(chunkX, chunkY, chunkZ, null, generate?.seed);
      }
      if (!noiseMap) return new THREE.BufferGeometry();
    }
    const useInterpolate = true;
    // GODLIKE LOG: Print noiseLayers, chunk, and interpolation flag
    if (chunkX === 0 && chunkY === 0 && chunkZ === 0) {
      const noiseLayers = generate?.noiseLayers || 'DEFAULT';
      console.log(`[MARCHING DEBUG] generateMesh: chunk=(${chunkX},${chunkY},${chunkZ}), noiseLayers=`, noiseLayers, 'interpolate=', useInterpolate);
      // Print noise field stats
      let min = Infinity, max = -Infinity, sum = 0, count = 0;
      for (let y = 0; y < noiseMap.length; y++) {
        for (let z = 0; z < noiseMap[y].length; z++) {
          for (let x = 0; x < noiseMap[y][z].length; x++) {
            const v = noiseMap[y][z][x];
            if (v < min) min = v;
            if (v > max) max = v;
            sum += v;
            count++;
          }
        }
      }
      const mean = sum / count;
      console.log(`[MARCHING DEBUG] Noise field stats: min=${min.toFixed(3)}, max=${max.toFixed(3)}, mean=${mean.toFixed(3)}, SURFACE_LEVEL=${SURFACE_LEVEL}`);
    }
    let triangleLogCount = 0;
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          const corners = [
            [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1],
            [0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]
          ];
          const cornerNoises = corners.map(([dx, dy, dz]) => getNoise(x + dx, y + dy, z + dz, noiseMap!, {
            below: noiseMapBelow, above: noiseMapAbove,
            xNeg: noiseMapXNeg, xPos: noiseMapXPos,
            zNeg: noiseMapZNeg, zPos: noiseMapZPos
          }));
          if (cornerNoises.some(n => n === null)) continue;
          let cubeIndex = 0;
          for (let n = 0; n < 8; n++) if ((cornerNoises[n] as number) < SURFACE_LEVEL) cubeIndex += 1 << n;
          if (cubeIndex === 0 || cubeIndex === 255) continue;
          const tableEdges = table[cubeIndex];
          for (let e = 0; e < tableEdges.length; e += 3) {
            let vertices = new Float32Array(9);
            for (let i = 0; i < 3; i++) {
              const edgeIdx = tableEdges[e + i];
              const [cA, cB] = edgeCorners[edgeIdx];
              const pA = [x + corners[cA][0] + (chunkX - 0.5) * CHUNK_SIZE, y + corners[cA][1] + chunkY * CHUNK_HEIGHT, z + corners[cA][2] + (chunkZ - 0.5) * CHUNK_SIZE];
              const pB = [x + corners[cB][0] + (chunkX - 0.5) * CHUNK_SIZE, y + corners[cB][1] + chunkY * CHUNK_HEIGHT, z + corners[cB][2] + (chunkZ - 0.5) * CHUNK_SIZE];
              const vA = cornerNoises[cA] as number;
              const vB = cornerNoises[cB] as number;
              let interp = 0.5;
              if (useInterpolate && vB !== vA) interp = Math.abs(vA - SURFACE_LEVEL) / Math.abs(vB - vA);
              let px = pA[0] + (pB[0] - pA[0]) * interp;
              let py = pA[1] + (pB[1] - pA[1]) * interp;
              let pz = pA[2] + (pB[2] - pA[2]) * interp;
              if (triangleLogCount < 10 && chunkX === 0 && chunkY === 0 && chunkZ === 0) {
                console.log(`[MARCHING DEBUG] TRIANGLE VERTEX: edgeIdx=${edgeIdx}, cA=${cA}, cB=${cB}, vA=${vA.toFixed(3)}, vB=${vB.toFixed(3)}, interp=${interp.toFixed(3)}, pos=(${px.toFixed(2)},${py.toFixed(2)},${pz.toFixed(2)})`);
              }
              vertices[i * 3 + 0] = px;
              vertices[i * 3 + 1] = py;
              vertices[i * 3 + 2] = pz;
            }
            triangleLogCount++;
                  const geom = new THREE.BufferGeometry();
                  geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
                  geoms.push(geom);
          }
        }
      }
    }
    // Merge all triangle geometries
    if (geoms.length === 0) {
      console.warn(`MeshGen: No geometries to merge for [${chunkX},${chunkY},${chunkZ}]. Returning empty geometry.`);
      return new THREE.BufferGeometry();
    }
      const mergedGeometry = mergeBufferGeometries(geoms);
      if (!mergedGeometry) {
      console.warn(`MeshGen: mergeBufferGeometries returned undefined for [${chunkX},${chunkY},${chunkZ}]. Returning empty geometry. This can happen if input array is empty or contains invalid geometries.`);
      return new THREE.BufferGeometry();
    }
      mergedGeometry.computeVertexNormals();
      return mergedGeometry;
  } catch (error) {
    console.error(`MeshGen: Critical error for [${chunkX},${chunkY},${chunkZ}]:`, error);
    return new THREE.BufferGeometry();
  }
}

