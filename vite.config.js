import fs from 'node:fs';
import { defineConfig } from 'vite';

// 대사 음성이 있는 목록 (ko/boss/해시). 없는 대사는 파일을 찾지 않고 바로 웅얼거림으로 (sound.js 의 speak)
const voices = walk('public/voice').filter(f => f.endsWith('.mp3'));
function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(`${dir}/${f.name}`) : [`${dir}/${f.name}`])); }

// base './' : 빌드 결과를 어느 폴더(사이트 하위 경로)에 올려도 동작하게
export default defineConfig({
  base: './',
  define: { __VOICES__: JSON.stringify(voices.map(f => f.replace(/\\/g, '/').replace(/^public\/voice\/|\.mp3$/g, ''))) },
});
