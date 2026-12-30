// 새 멘트 모음 [한국어, English]. 음성 파일이 없는 글자만의 말 (소리는 sound.js 의 웅얼거림).
//   MEDDLE 업무 도중 옆에서 참견 · PING 업무 도중 뜨는 알림 [보낸 곳, 내용] · MORE "아 참, 하나만 더" · SCOLD 망친 업무에 한마디
//   SUBS 요일마다 바뀌는 한 줄 · SLACK 월급 루팡 타임 설명
import { LANG } from './lang.js';

export const MEDDLE = {
  대표: [['내가 해도 그보단 빠르겠네.', 'I could do it faster.'], ['그걸 아직 하나?', 'Still on that?'], ['나 때는 눈 감고 했네.', 'We did that blindfolded.'], ['조금 당겨 주게. 지금.', 'Sooner, please. As in now.'], ['그 색은 좀 그렇군.', 'I dislike that color.'], ['자네 원래 손이 느린가?', 'Are your hands always slow?'], ['회의가 10분 당겨졌네.', 'My meeting moved up.']],
  팀장: [['아니 그거 말고 그거.', 'Not that. The other that.'], ['5분만 당기자.', "Let's pull it in 5 minutes."], ['거의 다 됐지? 다 됐네.', 'Almost done? You are done.'], ['내가 하면 1분인데.', 'Takes me one minute.'], ['어, 계속해. 보기만 할게.', 'Go on. Just watching.'], ['그렇게 하는 거 맞아?', 'Is that how you do it?'], ['마감 바뀐 거 들었지?', 'You heard the deadline moved?'], ['숨은 쉬면서 해.', 'Remember to breathe.']],
  대리: [['어? 그거 그렇게 하면 안 되는데~', "Ooh, that's not how~"], ['저 이거 지금 필요한데…', 'I kinda need it now…'], ['잠깐만요, 화면 좀 볼게요~', 'Scooch, let me see~'], ['아 맞다 그거 급한 거래요~', "Oh right, it's urgent~"], ['와 진짜 열심히 한다~', 'Wow, look at you go~'], ['그거 저번에 버린 버전인데?', 'We scrapped that version.']],
  인턴: [['선배님 그거… 거꾸로예요?', "Um… is that upside down?"], ['제가 선 뽑은 거 아니죠…?', "I didn't unplug you, did I…?"], ['저 옆에서 배워도 돼요?', 'Can I watch and learn?'], ['어… 시계가 빨라요?', 'Um… is that clock fast?'], ['팀장님이 빨리 하시래요…', 'He said to hurry…'], ['선배님 땀 나요…', "You're sweating…"]],
};
export const PING = [
  [['김 팀장', 'Kim'], ['지금 통화 돼?', 'Can you talk now?']], [['김 팀장', 'Kim'], ['ㅇㅇ', 'K']], [['김 팀장', 'Kim'], ['(사진을 보냈습니다)', '(sent a photo)']],
  [['박 대리', 'Park'], ['아까 그거 아니래요ㅋㅋ', "lol it wasn't that one"]], [['박 대리', 'Park'], ['점심 뭐 먹어요?', 'Lunch?']], [['박 대리', 'Park'], ['바빠요? 바빠요?', 'Busy? Busy?']],
  [['이 인턴', 'Lee'], ['선배님… 저 갇혔어요', "I'm locked in…"]], [['이 인턴', 'Lee'], ['프린터가 말을 해요', 'The printer spoke']], [['최 대표', 'CEO Choi'], ['오늘의 명언을 보냅니다', 'My quote of the day']],
  [['전체 공지', 'Notice'], ['주차장에 라이트 켜진 차', 'Someone left their lights on']], [['전체 공지', 'Notice'], ['냉장고 요거트 가져가신 분', 'Who took my yogurt']], [['전체 공지', 'Notice'], ['보안 교육 미이수 1명: 당신', 'Training overdue: just you']],
  [['업데이트', 'Update'], ['다시 시작 7분 전', 'Restarting in 7 min']], [['건강 알림', 'Health'], ['일어나서 걸을 시간!', 'Time to stand up!']], [['엄마', 'Mom'], ['밥은 먹고 다니니', 'Are you eating?']], [['택배', 'Courier'], ['문 앞에 두고 갑니다', 'Left at your door']],
  [['월급', 'Payday'], ['D-23', '23 days to go']], [['엘리베이터', 'Elevator'], ['점검 중 (12층까지 걷기)', 'Out of order. 12 floors']], [['사내 설문', 'Survey'], ['행복하십니까? (필수)', 'Are you happy? (required)']], [['회의 알림', 'Meeting'], ['회의를 줄이기 위한 회의', 'Meeting to cut meetings']],
];
export const MORE = {
  대표: [['아 참. 이것도 하게.', 'Ah. This too.'], ['잘하는군. 그럼 하나 더.', 'Good. So, one more.'], ['일어선 김에 이것도.', 'While you are up.'], ['그건 연습이었네. 이게 진짜고.', 'That was practice. This is real.']],
  팀장: [['아 맞다, 하나만 더!', 'Oh right, one more!'], ['이왕 하는 김에 이것도~', 'While you are at it~'], ['거의 똑같은 거야. 금방 해.', 'Nearly the same. Quick.'], ['아까 말 안 했나? 이것도야.', "Didn't I say? This too."], ['손 풀렸지? 자, 이거.', "Warmed up? Here."]],
  대리: [['어머 벌써? 그럼 이것도~', 'Already? Then this too~'], ['아 이거 세트예요~', 'Oh, it comes as a set~'], ['진짜 진짜 마지막이요!', 'Really really last one!'], ['잘하시길래 하나 더 넣었어요~', 'You were so good I added one~']],
  인턴: [['저… 뒷장이 있었어요…', 'Um… there was a back page…'], ['선배님… 이것도 같은 건가요…?', 'Is this part of it too…?'], ['죄송해요, 파일이 두 개였어요…', 'Sorry, there were two files…']],
};
export const SCOLD = {
  대표: [['이걸 보고라고 했나.', 'You call this a report?'], ['종이가 아깝군.', 'What a waste of paper.'], ['내 손주가 더 잘하겠네.', 'My grandson does better.'], ['허허… 허허허.', 'Ha ha… ha ha ha.']],
  팀장: [['이거… 일부러 그런 거지?', 'You did this on purpose, right?'], ['괜찮아. 내 표정은 원래 이래.', "It's fine. This is just my face."], ['내가 너무 많은 걸 바랐나?', 'Did I ask for too much?'], ['음… 창의적이네. 나쁜 쪽으로.', 'Creative. In a bad way.'], ['이건 우리끼리만 알자.', "Let's keep this between us."]],
  대리: [['어… 이거 제가 한 걸로는 하지 마요~', "Please don't say it was me~"], ['아~ 이런 스타일이시구나~', "Oh~ so that's your style~"], ['와… 스크린샷 찍어도 돼요?', 'Wow… can I screenshot this?'], ['다음부턴 제가 할게요… 아마도요.', "I'll do it next time… maybe."]],
  인턴: [['선배님도 실수를 하시는구나…!', 'So you mess up too…!'], ['저는 이거 보고 용기 얻었어요!', 'This gave me courage!'], ['이게… 정답인 거죠…?', 'So this is… how it goes?'], ['적어 둘게요. 이렇게 하면 안 된다고요!', "I'll write it down. Do NOT do this!"]],
};
export const SUBS = [
  [['주말이 있었나요?', 'Was there a weekend?'], ['커피가 혈관을 돌기 시작합니다', 'Coffee enters the bloodstream'], ['아직 아무 일도 없었는데 피곤합니다', 'Nothing happened yet. Already tired'], ['비밀번호를 또 바꾸랍니다', 'Time to change your password. Again']],
  [['갑자기 회식이 잡힘', 'A team dinner, out of nowhere'], ['월요일인 줄 알았는데 화요일입니다', 'It felt like Monday. It is Tuesday'], ['고깃집 예약 확인 문자가 왔습니다', 'The BBQ place just confirmed']],
  [['대표님이 심심하신 날', 'The CEO is bored today'], ['대표님이 책을 한 권 읽고 오셨습니다', 'The CEO read a book last night'], ['대표님이 자리를 한 바퀴 도십니다', 'The CEO is doing laps']],
  [['감사팀이 온 날', 'The auditors are here'], ['모두가 서랍을 잠그고 있습니다', 'Everyone is locking their drawers'], ['감사팀이 커피를 두 잔째 시켰습니다', 'The auditors ordered a second coffee']],
  [['다들 월요일에 줄 일을 지금 줌', "Monday's work, handed out now"], ['이메일 제목이 전부 [긴급]입니다', 'Every subject line says [URGENT]'], ['퇴근이 보이는데 멀어집니다', 'You can see the exit. It is moving away']],
];
export const SLACK = [['아무도 안 볼 때 쉬면 피로가 풀려요', 'Rest while nobody is watching'], ['지금 이 순간도 월급은 나옵니다', 'You are being paid for this second'], ['엑셀 뒤에 다른 창이 있습니다', 'There is another window behind Excel'], ['화장실은 이미 세 번 다녀왔습니다', 'You already took three bathroom breaks'], ['키보드 소리만 내면 됩니다', 'Just keep the keyboard sounding']];
export const say = l => (LANG === 'en' ? l[1] : l[0]);
