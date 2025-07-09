import * as fs from 'fs';
import * as path from 'path';
import fetch from 'node-fetch';

// Ensure the target directory exists
const targetDir = path.join(process.cwd(), 'public', 'textures', 'environment');
if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
}

// Environment maps to download
const envMaps = [
    {
        name: 'studio_small_03_1k.hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr'
    },
    {
        name: 'kloppenheim_06_puresky_1k.hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_06_puresky_1k.hdr'
    },
    {
        name: 'dikhololo_night_1k.hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr'
    }
];

async function downloadFile(url: string, filePath: string): Promise<void> {
    console.log(`Downloading ${url}...`);
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download ${url}: ${response.statusText}`);
    }
    
    const fileStream = fs.createWriteStream(filePath);
    return new Promise((resolve, reject) => {
        response.body?.pipe(fileStream);
        response.body?.on('error', reject);
        fileStream.on('finish', () => {
            fileStream.close();
            console.log(`Downloaded ${filePath}`);
            resolve();
        });
    });
}

async function downloadAll() {
    console.log('Starting HDR environment maps download...');
    
    try {
        for (const map of envMaps) {
            const filePath = path.join(targetDir, map.name);
            await downloadFile(map.url, filePath);
        }
        console.log('All downloads completed successfully!');
    } catch (error) {
        console.error('Error downloading files:', error);
        process.exit(1);
    }
}

downloadAll();
