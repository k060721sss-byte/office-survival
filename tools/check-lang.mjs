// 번역 빠진 곳 찾기: node tools/check-lang.mjs
//   소스의 tr('…')·trf('…')·미니 업무 이름(name: '…') 중에서 src/lang-en.js 에 없는 한국어를 적어 준다. 하나라도 있으면 실패(1)
import fs from 'node:fs';

const files = (function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`])); })('src').filter(f => /\.js$/.test(f) && !/lang-en|after\.js|lines\.js/.test(f));
const dict = fs.readFileSync('src/lang-en.js', 'utf8'), KO = /[가-힣]/, STR = /'((?:[^'\\]|\\.)*)'/g;
const has = k => dict.includes(`'${k}'`) || dict.includes(`"${k}"`) || dict.includes(`\`${k}\``), miss = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const take = text => { for (const m of text.matchAll(STR)) if (KO.test(m[1]) && !has(m[1])) miss.set(m[1], f); };
  for (const m of src.matchAll(/\btrf?\(/g)) {          // 괄호가 닫힐 때까지가 번역할 글자들
    let i = m.index + m[0].length, deep = 1, q = null;
    for (; i < src.length && deep; i++) { const c = src[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if ("'\"`".includes(c)) q = c; else if (c === '(') deep++; else if (c === ')') deep--; }
    take(src.slice(m.index, i));
  }
  if (f.includes('micro/')) for (const m of src.matchAll(/\bname: ('(?:[^'\\]|\\.)*')/g)) take(m[1]);
  for (const m of src.matchAll(/^const NAME = (\{.*\});/gm)) take(m[1]);          // 방해 이름 (mess.js)
}
for (const [k, f] of miss) console.log(`${f}\t${k}`);
console.log(miss.size ? `번역 빠짐 ${miss.size}개` : '번역 이상 없음');
process.exit(miss.size ? 1 : 0);
