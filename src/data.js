// 부탁 카드·사람·결과 문구 데이터. 영어는 같은 구조의 cards.en.json (src/lang.js 의 LANG 으로 고름)
import DATA_KO from './cards.json';
import DATA_EN from './cards.en.json';
import { LANG } from './lang.js';

export const DATA = LANG === 'en' ? DATA_EN : DATA_KO;
