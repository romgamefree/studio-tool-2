import fs from 'node:fs/promises';
import { loadImage } from '@napi-rs/canvas';

export async function loadArtwork(file){
  if(!file.endsWith('.svg')) return loadImage(file);
  const svg=await fs.readFile(file,'utf8');
  return loadImage(Buffer.from(svg.replace('<svg ', '<svg width="768" height="768" ')));
}
