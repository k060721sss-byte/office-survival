// 부탁 → 할 일. "하겠습니다"라고 하면 여기 적힌 일 중에서 일감 수만큼 한다 (적힌 순서 = 이야기 순서).
//   한 줄 = [게임 id (games.js · games-more.js), 지금 뭘 하는 중인지, English, 그 게임의 내용 v (없으면 기본)]
//   일감이 둘·셋인 부탁은 그 수만큼 넘게 적을 것. 카드를 더하면 여기에도 한 줄 더할 것 (빠지면 tools/check-jobs.mjs 가 알려 줌)
import { LANG } from '../lang.js';

export const JOBS = {
  n01: [['droop', '회의 두 시간째 받아 적는 중', 'Hour two of taking minutes'], ['mute', '화상회의 들으며 받아 적는 중', 'Taking minutes on a video call'], ['typo', '회의록 오타 잡는 중', 'Proofreading the minutes']],
  n02: [['widen', '엑셀 표가 전부 ####로 보임', 'The whole sheet shows ####'], ['typo', '표 안에 오타가 하나 있다고 함', 'There is one typo in the sheet']],
  n03: [['center', 'PPT에 그래프 끼워 넣는 중', 'Fitting a chart into the deck'], ['logo', '표지 로고를 더 키우라고 함', 'They want a bigger logo'], ['latest', '다듬을 PPT가 여러 개임', 'There are several versions of the deck']],
  n04: [['faces', '메일 받는 사람 고르는 중', 'Picking who gets the email'], ['latest', '메일에 붙일 파일 찾는 중', 'Finding the file to attach'], ['sorry', '거래처에 사과 메일 쓰는 중', 'Writing the client an apology']],
  n05: [['latest', '지난주 보고서 베끼려고 찾는 중', "Finding last week's report to copy"], ['typo', '주간보고 오타 잡는 중', 'Proofreading the weekly report'], ['droop', '주간보고 쓰다 졸린 중', 'Falling asleep on the weekly report']],
  n07: [['typo', '1쪽 오타 찾는 중', 'Proofreading page 1'], ['droop', '64쪽에서 졸음이 쏟아짐', 'Page 64. Eyelids closing'], ['typo', '119쪽 오타 찾는 중', 'Proofreading page 119']],
  n08: [['popups', '포스트잇 사려는데 팝업이 쏟아짐', 'Buying sticky notes. So many pop-ups'], ['stamp', '비품 신청서에 도장 찍는 중', 'Stamping supply requests'], ['receipt', '비품 영수증이 찢어져 있음', 'The supply receipt is torn']],
  n10: [['printer', '프린터가 종이를 물고 안 놔줌', "The printer won't let go of the paper"], ['usb', '프린터 선 다시 꽂는 중', 'Plugging the printer back in']],
  n11: [['center', '그래프를 보고서 칸에 맞추는 중', 'Fitting the chart into the report'], ['widen', '그래프 만들 숫자가 ####로 보임', 'The numbers for the chart show ####']],
  n12: [['reply', '고객 문의에 답하는 중', 'Answering a customer', 'client'], ['sorry', '화난 고객에게 사과하는 중', 'Apologizing to an angry customer']],
  n13: [['popups', '경쟁사 홈페이지가 팝업투성이', "The competitor's site is all pop-ups"], ['latest', '작년에 조사한 자료 찾는 중', "Finding last year's research"]],
  n15: [['ladder', '워크숍 장소를 사다리로 정하는 중', 'Picking the offsite by ladder game', 'place'], ['popups', '펜션 예약하려는데 팝업이 쏟아짐', 'Booking a cabin. So many pop-ups']],
  n16: [['widen', '설문 결과가 ####로 보임', 'The survey results show ####', 'survey'], ['order', '흩어진 설문지 모으는 중', 'Collecting scattered survey pages']],
  n17: [['receipt', '찢어진 영수증 맞추는 중', 'Piecing a torn receipt together'], ['math', '영수증 합계 내는 중', 'Adding up the receipts', 'sum'], ['stamp', '영수증에 확인 도장 찍는 중', 'Stamping the receipts']],
  n19: [['usb', '노트북에 마우스 꽂아 주는 중', 'Plugging in their mouse'], ['popups', '노트북을 켰더니 팝업이 쏟아짐', 'Turned on the laptop. Pop-ups everywhere']],
  n20: [['typo', '보도자료 오타 잡는 중', 'Proofreading the press release'], ['logo', '보도자료 로고를 더 키우라고 함', 'They want a bigger logo on it']],
  m01: [['logo', '보고 자료 표지 만드는 중', 'Making the report cover'], ['center', '보고 자료에 그래프 넣는 중', 'Adding a chart to the report'], ['order', '보고 자료 쪽수 맞추는 중', 'Putting the report pages in order']],
  m02: [['stamp', '감사 서류에 빠진 도장 찍는 중', 'Stamping the audit papers'], ['receipt', '감사팀이 찾는 영수증이 찢어짐', 'The receipt the auditors want is torn'], ['coffee', '감사팀 커피 타 드리는 중', 'Making coffee for the auditors']],
  m04: [['latest', '보낼 견적서 찾는 중', 'Finding the right quote to send'], ['stamp', '견적서에 도장 찍는 중', 'Stamping the quote']],
  m06: [['fires', '서버실에 진짜 불이 남', 'The server room is literally on fire'], ['usb', '서버 선 다시 꽂는 중', 'Plugging the server back in']],
  r01: [['popups', '주말에 회사 노트북을 켰더니', 'Opened the work laptop on a Saturday'], ['reply', '주말인데 답장을 기다린다고 함', 'They are waiting for a reply. On a weekend'], ['mute', '잠깐 확인이 화상회의가 됨', 'The quick check became a video call']],
  d01: [['tamb', '노래방 탬버린 담당이 됨', 'You are on tambourine at karaoke'], ['cheers', '2차에서 건배하는 중', 'Round two. Cheers']],
  d02: [['cheers', '술자리에서 건배하는 중', 'Cheers over drinks'], ['grill', '고기 굽기 담당이 됨', 'You are on grill duty']],
  d03: [['grill', '회식 고기 굽기 담당이 됨', 'You are on grill duty'], ['cheers', '회식 자리에서 건배하는 중', 'Cheers at the team dinner'], ['tamb', '회식이 노래방까지 옴', 'The dinner moved to karaoke']],
  s01: [['widen', '간단하다더니 전부 ####임', 'So "simple" it is all ####'], ['latest', '간단하다더니 파일이 여러 개임', 'So "simple" there are five files'], ['order', '간단하다더니 서류가 흩어져 있음', 'So "simple" the papers are everywhere']],
  s02: [['reply', '방금 온 메일에 답장하는 중', 'Replying to the email that just came'], ['popups', '메일함 열려는데 팝업이 막음', 'Pop-ups are blocking the inbox']],
  s03: [['nod', '회의에서 받아 적는 척하는 중', 'Pretending to take notes'], ['droop', '회의록 쓰다 졸린 중', 'Falling asleep on the minutes'], ['mute', '화상회의까지 받아 적는 중', 'Now minutes for the video call too']],
  s04: [['logo', '똑같이, 근데 로고만 더 크게', 'Same thing, but a bigger logo'], ['center', '똑같이, 근데 그래프만 옮기는 중', 'Same thing, but moving the chart']],
  s05: [['usb', '인턴에게 USB 꽂는 법 보여 주는 중', 'Showing the intern how USB works'], ['widen', '인턴에게 #### 푸는 법 보여 주는 중', 'Showing the intern how to fix ####'], ['math', '인턴이 물어본 계산 해 주는 중', "Doing the intern's math", 'sum']],
  s06: [['roulette', '점심 메뉴 룰렛으로 정하는 중', 'Lunch by roulette'], ['ladder', '점심값 낼 사람 사다리 타는 중', 'Who pays for lunch? Ladder game', 'lunch']],
  s07: [['ladder', '회식 메뉴 사다리로 정하는 중', 'Team dinner by ladder game', 'dinner'], ['roulette', '회식 메뉴 룰렛으로 정하는 중', 'Team dinner by roulette']],
  s08: [['fires', '급한 건 아니라더니 불이 남', '"Not urgent." It is on fire'], ['stamp', '오늘 안에 도장 다 찍는 중', 'Stamping it all by tonight'], ['order', '오늘 안에 서류 맞추는 중', 'Sorting the papers by tonight']],
  s09: [['typo', '어디가 문제인지 찾는 중', 'Finding what is wrong with it'], ['latest', '어느 버전이 문제인지 찾는 중', 'Finding which version is wrong'], ['order', '보고서 쪽수부터 다시 맞추는 중', 'Starting over from page one']],
  s10: [['nod', '휴가 못 가는 이유 듣는 중', "Hearing why you can't take leave"], ['erase', '홧김에 쓴 낙서 지우는 중', 'Erasing what you wrote in anger', 'leave'], ['stamp', '남의 휴가 신청서에 도장 찍는 중', "Stamping other people's leave"]],
  s11: [['erase', '실수한 사람 이름 지워 주는 중', 'Erasing who actually did it', 'deputy'], ['sorry', '박 대리 대신 사과하는 중', 'Apologizing for Park'], ['nod', '대신 잔소리 듣는 중', 'Taking the lecture for them']],
  s12: [['laugh', '연봉 얘기를 농담으로 넘기는 중', 'The CEO jokes past your raise'], ['nod', '연봉 말고 옛날얘기 듣는 중', 'No raise. Just old stories'], ['coffee', '연봉 대신 커피 타 드리는 중', 'No raise. Making coffee instead']],
  s13: [['boxes', '이삿짐 트럭에 싣는 중', 'Loading the moving truck'], ['erase', '이사 갈 집 벽 낙서 지우는 중', 'Erasing doodles off the new walls', 'wall'], ['grill', '이사 끝나고 고기까지 굽는 중', 'Now grilling the thank-you dinner']],
  s14: [['math', '초3 수학 숙제 푸는 중', 'Doing third-grade math'], ['typo', '초3 받아쓰기 고쳐 주는 중', 'Fixing a third-grade spelling test', 'kid'], ['droop', '초3 교과서 읽다 졸린 중', 'Falling asleep on a third-grade textbook', 'kid']],
  s15: [['typo', '남의 글 오타 잡는 중', "Proofreading someone else's post"], ['logo', '글보다 로고가 커야 한다고 함', 'The logo must be bigger than the text'], ['reply', '댓글에 답글 다는 중', 'Replying to a comment', 'client']],
  s17: [['tamb', '축가 박자 맞추는 중', 'Keeping time for the wedding song'], ['laugh', '주례 맡은 대표님 농담 듣는 중', 'The CEO is officiating. With jokes'], ['cheers', '하객들과 건배하는 중', 'A toast with the guests']],
  s18: [['roulette', '인턴 점심 골라 주는 중', "Picking the intern's lunch"], ['receipt', '인턴이 찢어 먹은 영수증 맞추는 중', 'Fixing the receipt the intern tore'], ['ladder', '법카 쓸 사람 사다리 타는 중', 'Who gets the company card? Ladder game', 'lunch']],
  x01: [['order', '흩어진 보고서 쪽수 맞추는 중', 'Putting the report pages in order'], ['center', '보고서에 그래프 끼워 넣는 중', 'Fitting a chart into the report'], ['droop', '밤 11시, 정리하다 졸린 중', '11 PM. Falling asleep on it']],
  x02: [['latest', '주말에 할 파일 찾는 중', "Finding the weekend's file"], ['widen', '토요일인데 엑셀이 ####임', 'It is Saturday and Excel says ####'], ['droop', '일요일 밤, 눈이 감기는 중', 'Sunday night. Eyelids closing']],
  x03: [['sorry', '하기로 한 적 없지만 사과하는 중', 'You never agreed, but you apologize'], ['latest', '어제 그 파일 찾는 중', "Finding yesterday's file"], ['stamp', '이제라도 도장 찍는 중', 'Stamping it now, better late']],
  x04: [['nod', '왜 보고 안 했냐는 말 듣는 중', "Hearing why you didn't report it"], ['sorry', '보고가 늦었다고 사과하는 중', 'Apologizing for the late report'], ['reply', '뒤늦게 답장하는 중', 'Replying, a little late']],
  x05: [['erase', '내가 만든 거에서 내 이름 지우는 중', 'Erasing your name from your own work', 'name'], ['logo', '이름 뺀 자리에 로고 키우는 중', 'Filling the gap with a bigger logo'], ['nod', '팀 거라는 말 듣는 중', 'Hearing how it is a team effort']],
  x06: [['mute', '연차인데 화상회의 들어온 중', 'On a video call on your day off'], ['nod', '카메라 앞에서 듣는 척하는 중', 'Pretending to listen on camera'], ['droop', '잠깐이라던 회의가 세 시간째', 'The "quick" meeting. Hour three']],
  x07: [['nod', '왜 양보해야 하는지 듣는 중', 'Hearing why you should step aside'], ['erase', '승진 명단에서 내 이름 지우는 중', 'Erasing your name from the promotion list', 'promo'], ['stamp', '남의 승진 서류에 도장 찍는 중', "Stamping someone else's promotion"]],
  x08: [['erase', '담당자 칸에서 내 이름 지우는 중', 'Erasing your name from the project', 'team'], ['boxes', '빠졌는데 자료는 내가 나르는 중', 'Off the project, still hauling its files', 'files'], ['widen', '빠졌는데 엑셀은 내가 고치는 중', 'Off the project, still fixing its Excel']],
  x09: [['fires', '휴가 간 사람 일에 불이 남', 'Their work is on fire. They are at the beach'], ['reply', '휴가 간 사람 고객에게 답하는 중', 'Answering their customer', 'client'], ['popups', '휴가 간 사람 컴퓨터가 팝업투성이', 'Their computer is all pop-ups']],
  x10: [['erase', '인턴이 남긴 증거 지우는 중', "Erasing the intern's evidence", 'intern'], ['sorry', '내가 했다고 사과하는 중', 'Apologizing as if it was you'], ['nod', '대신 혼나는 중', 'Getting scolded for them']],
  x11: [['fires', '퇴근 직전에 불이 남', 'A fire, right before six'], ['widen', '퇴근 직전에 엑셀이 ####임', 'Excel says ####, right before six'], ['stamp', '퇴근 직전에 도장 찍는 중', 'Stamping, right before six'], ['order', '퇴근 직전에 서류가 쏟아짐', 'Papers everywhere, right before six']],
  x12: [['coffee', '새벽 커피 타는 중', 'Making midnight coffee'], ['droop', '새벽 두 시, 눈이 감기는 중', '2 AM. Eyelids closing'], ['erase', '새벽 감성으로 쓴 낙서 지우는 중', 'Erasing what you wrote at 2 AM', 'boss']],
  x14: [['grill', '갑자기 고기 굽기 담당이 됨', 'Suddenly you are on grill duty'], ['tamb', '갑자기 노래방에 옴', 'Suddenly you are at karaoke'], ['cheers', '갑자기 건배하는 중', 'Suddenly, cheers']],
  x15: [['logo', '없는 발표 자료 만드는 중', 'Making slides that do not exist'], ['center', '발표 10분 전, 그래프 넣는 중', 'Ten minutes to go. Adding a chart'], ['laugh', '발표 전 대표님 농담 듣는 중', "The CEO's joke before you present"]],
};
const FALLBACK = [['typo', '부탁받은 서류 살펴보는 중', 'Checking the papers'], ['stamp', '부탁받은 서류에 도장 찍는 중', 'Stamping the papers'], ['order', '부탁받은 서류 맞추는 중', 'Sorting the papers']];

// 카드 하나에 할 일 n개. 최근에 한 게임은 뒤로 미루고, 안 해 본 게임을 먼저. first = 적힌 첫 줄부터 (첫 출근 각본)
const recent = [];
export function pickJobs(card, n, { first = false, played = {} } = {}) {
  const all = (JOBS[card.id] || FALLBACK).map(([id, ko, en, v], i) => ({ id, label: LANG === 'en' ? en : ko, v, i }));
  const cost = j => { const at = recent.indexOf(j.id); return first ? j.i : (at < 0 ? 0 : 12 - at) + (played[j.id] ? 0.5 : 0) + Math.random(); };
  const got = all.map(j => ({ j, c: cost(j) })).sort((a, b) => a.c - b.c).slice(0, n).map(o => o.j).sort((a, b) => a.i - b.i);
  for (const j of got) recent.unshift(j.id);
  recent.length = Math.min(12, recent.length);
  return got;
}
