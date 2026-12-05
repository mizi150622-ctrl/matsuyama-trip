'use strict';
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const mapUrl = place => place.startsWith('https://maps.app.goo.gl/') ? place : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place);
const goichiMapUrl = 'https://maps.app.goo.gl/5QuTK8moXqUwResb6?g_st=com.iwilab.KakaoTalk.Share';
const goichiPlace = '唐揚げ食堂 ごいち 本店 松山市二番町3丁目2-10 ときわ亭内';
const routePlace = stop => stop.routePlace || stop.info[4];
const directionsUrl = (from, to) => 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(routePlace(from)) + '&destination=' + encodeURIComponent(routePlace(to)) + (['driving','walking'].includes(to.travelMode) ? '&travelmode=' + to.travelMode : '');
function routeLink(from, to) {
 if (!to || from.noRouteToNext) return '';
 const label = `${from.info[2]}에서 ${to.info[2]}까지 길찾기, 구글지도 새 창`;
 return `<a class="timeline-route" href="${directionsUrl(from, to)}" target="_blank" rel="noopener" aria-label="${label}" title="${label}"><span class="route-arrow" aria-hidden="true">↓</span></a>`;
}
function busBooking(stop) {
 if (!stop.bus) return '';
 return `<div class="bus-booking" aria-label="공항버스 예매 정보"><span class="bus-status">발권 완료</span><strong class="bus-seat">좌석 ${stop.bus.seat}번</strong><span class="bus-type">일반 · 시외우등버스</span></div>`;
}
const yen = amount => '¥' + amount.toLocaleString('ko-KR');
const costForTwo = amount => `1인 ${yen(amount)} · 두 분 ${yen(amount * 2)}`;
function stopCosts(stop) {
 if (!stop.costs) return '';
 return `<div class="stop-cost"><dl>${stop.costs.map(cost => `<div><dt>${cost.label}</dt><dd>${cost.text || costForTwo(cost.yen)}${cost.detail ? `<small>${cost.detail}</small>` : ''}</dd></div>`).join('')}</dl>${stop.costNote ? `<p class="cost-note">${stop.costNote}</p>` : ''}${stop.costSource ? `<a class="cost-source" href="${stop.costSource[1]}" target="_blank" rel="noopener">${stop.costSource[0]} ↗</a>` : ''}</div>`;
}
function dayBudget(day) {
 if (!day.showBudget) return '';
 const costs = day.stops.flatMap(stop => stop.costs || []);
 const sightseeing = costs.filter(cost => ['입장료', '교통비'].includes(cost.label)).reduce((sum, cost) => sum + (cost.yen || 0), 0);
 const meals = costs.filter(cost => cost.label === '식비').reduce((sum, cost) => sum + (cost.yen || 0), 0);
 return `<aside class="day-budget" aria-label="12월 4일 예상 비용"><h4>12/4 예상 비용</h4><p>입장료·교통비 <strong>${costForTwo(sightseeing)}</strong></p><p>점심·저녁 포함 <strong>${costForTwo(sightseeing + meals)}</strong></p><small>일반 성인 요금 · 전차 현금 1회 + 로프웨이 왕복 + 세 곳 내부 관람 기준이에요. 식비는 아래 선택 메뉴 기준이며, 숙박·조식·간식·음료·택시는 별도예요. 교통카드·연령 할인은 합계에 적용하지 않았어요.</small><small>요금 확인: 2026.12.03 · 각 일정에서 요금 안내를 열어볼 수 있어요.</small></aside>`;
}
const days = [
 {id:1,date:'12월 3일 목요일',title:'오후에 도착해, 온천에서 쉬어요',description:'09:05 정자역에서 예약한 공항버스를 타요. 인천공항에서 점심을 먹고, 13:05 비행기로 출발해 14:40 마쓰야마에 도착해요.',flight:'제주항공 7C1703 · 인천 T1 13:05 → 마쓰야마 14:40',image:'assets/dogo-honkan.webp',alt:'도고온천 본관의 전통 목조 건물',route:['09:05 정자역 버스','13:05 인천 출발','14:40 마쓰야마 도착','도고칸·온천'],stay:'도고칸 · 첫 번째 밤',stayNote:'저녁·조식 포함 여부 확인',tipTitle:'첫날은 숙소에서 여유 있게',tip:'입국과 수하물 수령에 45~60분을 예상해요. 공항에서 도고까지 차로 약 40분이므로 체크인은 16:15 전후로 잡아요. 지연되면 산책을 생략하고 숙소에서 쉬어요.',stops:[
  {id:'d1-airport-bus',fixedTime:true,timeLabel:'예약',bus:{seat:'07'},info:['09:05','공항버스 출발','정자역 → 인천공항','09:05 출발 공항버스를 타요. 출발 전에 정자역 승차장에 도착해 모바일 승차권을 준비해요.','정자역 성남시','승차권과 정확한 승차 위치는 예매 앱의 상세보기에서 확인해요.']},
  {id:'d1-flight',fixedTime:true,noRouteToNext:true,info:['13:05','출국 항공편','인천공항 T1 · 제주항공 7C1703 출발','공항에서 체크인과 출국 수속을 마친 뒤, 탑승 전에 점심을 먹어요. 14:40 마쓰야마 도착 예정이에요.','인천국제공항 제1여객터미널','탑승 시작·마감 시간은 항공권과 당일 안내를 확인해요.']},
  {id:'d1-arrival',fixedTime:true,info:['14:40','일본 도착','마쓰야마공항 도착·입국','제주항공 7C1703으로 도착해 입국 수속과 수하물 수령을 해요. 15:30~15:45 전후 공항 출발을 예상해요.','松山空港','입국 대기에 따라 달라져요. 공항에서 도고까지 차로 약 40분이에요.']},
  {id:'d1-dogokan-checkin',info:['16:15','휴식','도고칸 체크인·온천','숙소로 이동해 짐을 풀고, 따뜻한 온천과 방에서 여유 있게 쉬어요.','道後舘 松山市道後多幸町7-26','공항에서 택시로 바로 이동하는 기준의 예상 시각이에요.']},
  {id:'d1-dogokan-dinner',info:['18:00','저녁','도고칸 가이세키','석식 포함 상품이면 료칸에서 저녁을 먹어요. 정확한 식사 시간은 체크인할 때 맞춰요.','道後舘 松山市道後多幸町7-26','석식 미포함이면 스시마루 도고점 등 주변 식당으로 바꿔요.','meal']},
  {id:'d1-evening-walk',info:['19:30','선택','도고온천 본관·온천마을 밤 산책','식사 후 본관 야경을 보고 숙소로 돌아와요. 피곤하면 산책을 생략해도 좋아요.','道後温泉本館 松山市','상점은 저녁에 닫을 수 있어요. 오늘은 야경과 짧은 산책 위주로 즐겨요.']}
 ]},
 {id:2,date:'12월 4일 금요일',title:'성을 둘러보고, 구름 박물관으로',description:'성에서 내려와 13:00에 유안에서 우동을 먹어요. 반스이소 다음 14:40~15:20 구름 박물관을 둘러보고, 15:30 호텔에서 쉬어요. 저녁은 17:30 아키요시 본점이에요.',image:'assets/matsuyama-castle.webp',alt:'돌담 위에 자리한 마쓰야마성 천수각',route:['칸데오 짐 보관','마쓰야마성','우동 유안','반스이소·구름 박물관','호텔 휴식·아키요시'],showBudget:true,stay:'칸데오 호텔 · 두 번째 밤',stayNote:'체크인 15:00부터',tipTitle:'호텔에서 쉬는 시간은 남겨둬요',tip:'오후가 늦어지면 귤 간식이나 상점가 구경을 줄여요. 15:30 호텔 휴식과 17:30 저녁은 그대로 두고, 밤 공연은 컨디션이 좋을 때만 들러요.',stops:[
  {id:'d2-breakfast',routePlace:'道後舘 松山市道後多幸町7-26',info:['08:00','아침','조식·마지막 온천','숙소에서 아침을 먹고 출발 준비를 해요.','','조식 포함 여부는 예약 확인','meal'],costs:[{label:'입장료',text:'숙박 상품의 온천 이용 조건 확인'},{label:'교통비',yen:0,detail:'숙소 안에서 이동'},{label:'식비',text:'조식 포함 여부는 예약 내역 기준'}]},
  {id:'d2-luggage',info:['10:00','이동','칸데오 호텔에 짐 맡기기','도고칸 체크아웃 후 시내 숙소로 이동해요. 전차를 타면 도고온천역에서 오카이도로 가요. 캐리어가 많으면 택시를 이용해요.','カンデオホテルズ松山大街道','전차 약 12분 + 도보 · 짐을 맡긴 뒤 로프웨이 승강장까지 걸어가요.'],costs:[{label:'입장료',text:'별도 관광 입장료 없음'},{label:'교통비',yen:250,detail:'도고온천 → 오카이도 전차 1회 · 현금 기준'}],costNote:'Suica·ICOCA 등 교통카드 이용 시 1인 ¥230, 두 분 ¥460. 택시를 선택하면 전차료 대신 실제 미터요금을 내요.',costSource:['전차 요금 안내','https://www.iyotetsu.co.jp/ticket/toku/cashless.html']},
  {id:'d2-castle',info:['10:45','관광','마쓰야마성','로프웨이로 올라가 천수각과 시내 전망을 둘러봐요. 약 2시간을 잡아요.','松山城ロープウェイ 東雲口駅','산 위 정류장에서 천수각까지 도보 약 10분 · 내부 계단이 부담스러우면 성곽과 전망 위주로 봐요.'],costs:[{label:'입장료',yen:520,detail:'천수각 관람'},{label:'교통비',yen:520,detail:'호텔 → 아래 승강장 도보 ¥0 + 로프웨이 왕복'}],costNote:'입장·왕복 합계 1인 ¥1,040, 두 분 ¥2,080. 천수각에 들어가지 않고 본마루 광장만 보면 입장료는 무료예요.',costSource:['성·로프웨이 요금 안내','https://www.matsuyamajo.jp/guide/']},
  {id:'d2-kadoya',info:['13:00','점심','나베야키 우동 유안','마쓰야마식 나베야키 우동을 먹어요. 달큰한 국물에 소고기와 달걀말이가 들어간 기본 우동을 기준으로 잡았어요.','鍋焼うどん 結庵 愛媛県松山市大街道3丁目2-27','로프웨이 아래 승강장에서 도보 약 4분 · 14:30 주문 마감 · 예약 없이 방문','meal'],costs:[{label:'입장료',text:'없음'},{label:'교통비',yen:0,detail:'아래 승강장 → 유안 도보'},{label:'식비',yen:1080,detail:'기본 나베야키 우동 1그릇씩 · 세트·음료 별도'}],costSource:['유안 메뉴·가격','https://nabeyaki-yuan.jp/']},
  {id:'d2-bansuiso',info:['14:00','구경·선택 간식','상점가 → 반스이소','숲 옆 서양식 저택을 14:00~14:30쯤 둘러봐요. 10 FACTORY 귤 간식과 상점가 구경은 시간이 남을 때만 들러요.','萬翠荘 松山市','오후가 밀리면 간식·쇼핑을 줄이고 호텔에서 쉬는 시간을 남겨둬요.'],costs:[{label:'입장료',yen:400,detail:'반스이소 내부 관람'},{label:'교통비',yen:0,detail:'유안 → 상점가 → 반스이소 도보'},{label:'간식',text:'선택 메뉴에 따라 별도'}],costSource:['반스이소 관람료','https://www.bansuisou.org/information/']},
  {id:'d2-cloud-museum',info:['14:40','관람 · 15:20까지','구름 박물관','반스이소에서 걸어서 약 3분. 사카노우에노쿠모 뮤지엄의 건축과 전시를 40분 정도 핵심 위주로 둘러봐요. 15:20에 나와 호텔로 걸어가요.','坂の上の雲ミュージアム 松山市一番町3丁目20','한국어 음성 안내는 약 50~60분 걸려 이번 일정에서는 생략해요.'],costs:[{label:'입장료',yen:500,detail:'일반 성인 전시실 관람'},{label:'교통비',yen:0,detail:'반스이소 → 박물관 도보'}],costNote:'65세 이상은 나이 확인 서류 지참 시 ¥250. 한 분이 해당하면 두 분 입장료는 ¥750이에요. 2층 무료 공간만 볼 때는 입장료가 없어요.',costSource:['박물관 관람료·할인','https://www.sakanouenokumomuseum.jp/guide/open/']},
  {id:'d2-hotel-rest',info:['15:30','휴식','호텔 체크인·쉬는 시간','저녁 전에 숙소에서 편하게 쉬고, 17:20에 아키요시 본점으로 출발해요.','カンデオホテルズ松山大街道','식당까지 도보 약 3~5분 예상 · 17:30 영업 시작에 맞춰 가요.'],costs:[{label:'입장료',text:'별도 관광 입장료 없음'},{label:'교통비',yen:0,detail:'박물관 → 호텔 도보'},{label:'숙박비',text:'예약한 숙박 요금 별도'}]},
  {id:'d2-akiyoshi',info:['17:30','저녁','아키요시 본점','도미솥밥 정식과 도미 소면을 하나씩 골라 나눠 맛봐요. 술 없이 식사를 즐겨요.','松山鯛めし 秋嘉 本店 松山市大街道3-5-1','예약 없이 방문 순서대로 입장 · 대기 가능 · 주문 마감 20:00 · 도미 소진 시 조기 마감','meal'],costs:[{label:'입장료',text:'없음'},{label:'교통비',yen:0,detail:'호텔 → 아키요시 본점 도보'},{label:'식비',yen:2600,detail:'도미솥밥 정식·도미 소면 각 1개 기준 · 추가 주문 별도'}],costSource:['아키요시 메뉴·가격','https://tabelog.com/ehime/A3801/A380101/38011850/dtlmenu/']},
  {id:'d2-cello-concert',timeLabel:'선택',info:['19:00','선택 · 19:40까지','구름 박물관 무료 첼로 공연','저녁 후 기운이 남으면 박물관 2층 홀의 첼로 앙상블을 들어요. 피곤하거나 식당 대기가 길면 바로 호텔로 돌아가 쉬어요.','坂の上の雲ミュージアム 松山市一番町3丁目20','12/4 공연 19:00~19:40 · 사전 예약 불필요 · 야간에는 전시실 관람 불가'],costs:[{label:'입장료',yen:0,detail:'야간 공연 무료'},{label:'교통비',yen:0,detail:'아키요시 → 박물관 → 호텔 도보'}],costNote:'음료를 주문할 때만 별도 비용이 들어요.',costSource:['12/4 공연 공식 안내','https://kodomohonnomori-matsuyama.jp/event/night2026/']}
 ]},
 {id:3,date:'12월 5일 토요일',title:'치킨난반과 쇼핑, 나머지는 푹 쉬어요',description:'느긋하게 아침을 보내고 11:30 고이치 본점에서 치킨난반을 먹어요. 12:30 돈키호테에서 필요한 것만 산 뒤 14:00 호텔로 돌아와 최소 3시간 쉬어요. 저녁은 기존 예약대로 18:00 스시마루 본점에 가요.',image:null,route:['느긋한 아침','고이치 치킨난반','돈키호테','호텔에서 긴 휴식','스시마루 예약 저녁'],stay:'칸데오 호텔 · 세 번째 밤',stayNote:'오카이도·니반초 주변에서만 움직여요',tipTitle:'오늘의 중심은 휴식',tip:'점심과 쇼핑을 한 번의 외출로 묶어요. 호텔 → 고이치 → 돈키호테 → 호텔 도보는 각 약 5~10분, 3~5분, 8~12분을 예상해요. 오후는 최소 3시간 비워 두고, 오래 서 있기 힘들면 쇼핑을 짧게 마쳐요. 저녁 스시마루 본점 예약은 그대로예요.',stops:[
  {id:'d3-breakfast',routePlace:'カンデオホテルズ松山大街道',info:['09:00','아침·휴식','느긋한 아침·출발 전 휴식','호텔 조식을 이용한다면 09:00쯤 가볍게 먹고, 방에서 쉬다가 11:15~11:20쯤 나가요. 늦잠을 자고 싶으면 방에서 간단히 먹어도 좋아요.','','호텔 조식 06:30~09:30 · 당일 조식권 추가 구매 접수는 08:30까지','meal'],costs:[{label:'교통비',yen:0,detail:'숙소 안에서 이동'},{label:'식비',text:'조식 포함 상품이면 추가 ¥0 · 미포함 시 1인 ¥1,980 / 두 분 ¥3,960'}],costSource:['호텔 조식 시간·요금','https://www.candeohotels.com/ja/ehime-matsuyama/breakfast/']},
  {id:'d3-goichi',routePlace:goichiPlace,travelMode:'walking',info:['11:30','점심','고이치 본점 · 치킨난반','보내준 지도 속 고이치 본점에서 치킨난반 정식을 먹어요. 현재 니반초의 도키와테이 안에 있는 매장이에요.',goichiMapUrl,'호텔에서 도보 약 5~10분 예상 · 松山市二番町3丁目2-10 · ときわ亭 간판을 찾아요.','meal'],costs:[{label:'입장료',text:'없음'},{label:'교통비',yen:0,detail:'호텔 → 고이치 도보'},{label:'식비',text:'예산 1인 ¥1,000~2,000 · 두 분 ¥2,000~4,000'}],costNote:'이전 후 안내 기준 11:00~17:00, 주문 마감 16:30. 공식 웹사이트의 시간·가격에는 이전 전 정보가 섞여 있어 점심에 방문하고 메뉴 가격은 현장에서 확인해요.',costSource:['고이치 이전 매장 안내','https://machiraku.net/magari-goichi/']},
  {id:'d3-donki',travelMode:'walking',info:['12:30','쇼핑 · 45~60분','돈키호테 마쓰야마 오카이도점','살 품목을 먼저 정하고 과자·기념품·필요한 물건만 골라요. 쇼핑을 마치면 짐을 들고 호텔로 바로 돌아가요.','ドン・キホーテ 松山大街道店 松山市三番町2丁目3-7','고이치에서 도보 약 3~5분 예상 · 공식 영업시간 09:00~다음 날 02:00 · 연중무휴'],costs:[{label:'입장료',yen:0},{label:'교통비',yen:0,detail:'고이치 → 돈키호테 도보'},{label:'쇼핑',text:'구매한 금액만 별도'}],costSource:['돈키호테 공식 매장 안내','https://www.donki.com/store/shop_detail.php?shop_id=620']},
  {id:'d3-hotel-rest',travelMode:'walking',info:['14:00','휴식 · 17:00까지','호텔에서 낮잠·스카이스파','짐을 내려놓고 최소 3시간 푹 쉬어요. 낮잠을 자거나 방에서 쉬고, 원하면 15:00 이후 스카이스파를 이용해요. 저녁 예약에 맞춰 17:45쯤 호텔에서 출발해요.','カンデオホテルズ松山大街道','돈키호테에서 도보 약 8~12분 예상 · 스카이스파는 15:00부터 이용 가능'],costs:[{label:'교통비',yen:0,detail:'돈키호테 → 호텔 도보'},{label:'휴식',text:'객실 휴식은 이미 결제한 숙박료에 포함'}],costSource:['호텔 스카이스파 이용시간','https://www.candeohotels.com/ja/ehime-matsuyama/skyspa/']},
  {id:'d3-sushimaru',fixedTime:true,timeLabel:'예약',travelMode:'walking',info:['18:00','저녁 · 2명 예약 완료','스시마루 본점','기존 예약대로 월별 媛 코스(月替わり媛コース)를 즐겨요. 식사 시간은 18:00~19:30이며, 식사 후 호텔로 돌아와 짐을 정리해요.','すし丸 本店 松山市二番町2-3-2','12/5 18:00 · 2명 · 금연석 · 이용 가능 시간 1시간 30분 · 예약 확인 메일 기준','meal'],costs:[{label:'입장료',yen:0},{label:'교통비',yen:0,detail:'호텔 → 스시마루 본점 도보'},{label:'예약 코스',yen:4290,detail:'세금 포함 · 별도 개인실 요금 없음'}],costNote:'예약 확인 메일에 안내된 코스 요금이에요. 음료·추가 주문은 별도예요.',costSource:['스시마루 공식 안내','https://www.sushimaru.co.jp/']},
  {id:'d3-packing',travelMode:'walking',info:['20:00','귀국 준비·휴식','짐 정리·내일 아침 택시 부탁하기','호텔로 돌아와 프런트에 12/6 07:00 공항행 택시 배차를 부탁하고, 쇼핑한 물건과 짐을 정리해요. 다음 날 일찍 출발하니 20:30쯤부터 편하게 쉬며 잠자리를 준비해요.','カンデオホテルズ松山大街道','택시는 프런트 확인 후 확정해요. 12/6 조식 06:30 → 택시 07:00 출발 계획을 함께 확인해요.'],costs:[{label:'교통비',yen:0,detail:'스시마루 → 호텔 도보 · 공항 택시비는 12/6 별도'}]}
 ]},
 {id:4,date:'12월 6일 일요일',title:'아침 먹고 공항으로, 버스 타고 집으로',description:'조식 후 07:00에 택시를 타고 마쓰야마공항으로 가요. 11:20 인천 도착 후 입국 수속을 마치고, 13:35 정자역행 버스를 타요.',flight:'제주항공 7C1722 · 마쓰야마 09:35 → 인천 T1 11:20',image:null,route:['07:00 택시 출발','09:35 마쓰야마 출발','11:20 인천 도착','13:35 정자역행 버스'],stay:'오늘은 집으로 돌아가는 날',stayNote:'07:00 택시 출발 · 전날 배차 요청',tipTitle:'조식 후 공항으로 바로',tip:'칸데오 조식은 06:30부터예요. 짐은 전날 정리하고, 06:55까지 식사를 마쳐 07:00 택시를 타요. 호텔에서 공항까지 약 30분을 예상해요.',stops:[
  {id:'d4-breakfast',routePlace:'カンデオホテルズ松山大街道',info:['06:30','아침','칸데오 호텔 조식','조식이 시작할 때 내려가 아침을 먹어요. 06:55까지 식사를 마치고 바로 출발 준비를 해요.','','호텔 공식 조식 시간 06:30~09:30 · 조식 이용은 전날 확인해요.','meal']},
  {id:'d4-checkout',info:['07:00','택시 출발','체크아웃 후 택시 타기','06:55 전후 체크아웃을 마치고, 짐을 모두 챙겨 공항행 택시에 타요.','カンデオホテルズ松山大街道','전날 프런트에 07:00 배차를 부탁해요. 공항까지 약 30분을 예상해요.']},
  {id:'d4-airport',travelMode:'driving',info:['07:30','도착 목표','마쓰야마공항 국제선 수속','09:35 출발까지 약 2시간 여유를 두고 도착해요. 제주항공 체크인·수하물 위탁 후 보안검색과 출국 심사를 해요.','松山空港','교통 상황에 따라 도착 시각이 달라질 수 있어요. 탑승구는 당일 전광판에서 확인해요.']},
  {id:'d4-flight',fixedTime:true,noRouteToNext:true,info:['09:35','귀국 항공편','제주항공 7C1722 출발','마쓰야마에서 출발해 11:20 인천공항 제1터미널에 도착하는 일정이에요.','松山空港','탑승 시작·마감 시간은 항공권과 당일 안내를 확인해요.']},
  {id:'d4-incheon-arrival',fixedTime:true,info:['11:20','한국 도착','인천공항 T1 도착·입국','입국 수속과 수하물 수령을 마친 뒤 쉬어요. 13:35 출발 버스의 승차 위치를 예매 앱에서 확인해요.','인천국제공항 제1여객터미널','항공편 도착 예정 시각이에요. 버스 출발 전 모바일 승차권을 준비해요.']},
  {id:'d4-airport-bus',fixedTime:true,timeLabel:'예약',bus:{seat:'04'},info:['13:35','귀가 버스 출발','인천공항 → 정자역','13:35 출발 정자역행 공항버스를 타고 돌아가요. 출발 전에 예매 앱에서 승차권을 열어 준비해요.','정자역 성남시','승차 터미널·승차장 번호는 예매 앱의 상세보기에서 확인해요. 지도는 도착지인 정자역을 보여줘요.']}
 ]}
];
const foods = [
 ['선택 · 도고 점심','아키요시 도고점','秋嘉 道後店','도미와 밥을 함께 익히는 솥밥집. 도고에서 점심을 먹는 일정으로 바꿀 때의 후보예요. 첫날은 도착이 늦어 점심 방문이 어려워요.','마쓰야마식 도미솥밥','점심 주문 마감 14:30 · 예약 불가','松山鯛めし 秋嘉 道後店 松山市道後湯之町12-34'],
 ['4일 점심','나베야키 우동 유안','鍋焼うどん 結庵','성에서 내려오는 길에 들러 마쓰야마식 냄비우동을 맛봐요.','기본 나베야키 우동 1,080엔','10:00~15:00 · 주문 마감 14:30 · 목요일 휴무','鍋焼うどん 結庵 愛媛県松山市大街道3丁目2-27'],
 ['4일 저녁 · 17:30','아키요시 본점','松山鯛めし 秋嘉 本店','호텔에서 걸어가기 좋은 도미요리 전문점. 도미솥밥 정식과 도미 소면을 하나씩 골라 나눠 맛봐요. 도고점과 다른 시내 본점이에요.','도미솥밥 정식 · 도미 소면 각 2,600엔','17:30~20:30 · 주문 마감 20:00 · 예약 없이 선착순 · 소진 시 조기 마감','松山鯛めし 秋嘉 本店 松山市大街道3-5-1'],
 ['5일 점심 · 11:30','고이치 본점','唐揚げ食堂 ごいち 本店','보내준 지도 속 치킨난반 식당. 니반초 3-2-10 도키와테이 안에서 점심을 먹고 가까운 돈키호테로 가요.','치킨난반 정식 · 예산 1인 1,000~2,000엔','이전 후 안내 11:00~17:00 · 주문 마감 16:30 · 현장 메뉴 가격 확인',goichiMapUrl],
 ['5일 저녁 · 18:00 예약','스시마루 본점','すし丸 本店','기존 예약대로 월별 媛 코스(月替わり媛コース)를 즐겨요. 예약 확인 메일의 내용을 반영했어요.','코스 1인 4,290엔 · 두 분 8,580엔(세금 포함)','12/5 18:00~19:30 · 2명 예약 완료 · 금연석 · 별도 개인실 요금 없음','すし丸 本店 松山市二番町2-3-2'],
 ['선택 · 시내 점심','고토리','ことり','따뜻한 나베야키우동을 먹고 싶을 때 시내 관광일의 점심 대신 고를 수 있어요. 마지막 날에는 방문하지 않아요.','나베야키우동 · 이나리즈시','10:00~14:00 · 소진 시 종료 · 수요일 휴무','鍋焼きうどん ことり 松山市湊町3-7-2']
];
const sources = [
 ['도고온천 공식 안내','https://dogo.jp/'],['마쓰야마성 관람·로프웨이 요금','https://www.matsuyamajo.jp/guide/'],['반스이소 관람료','https://www.bansuisou.org/information/'],['구름 박물관 관람료','https://www.sakanouenokumomuseum.jp/guide/open/'],['12/4 무료 첼로 공연','https://kodomohonnomori-matsuyama.jp/event/night2026/'],['시내전차 요금·교통카드 할인','https://www.iyotetsu.co.jp/ticket/toku/cashless.html'],['도고칸','https://www.dogokan.co.jp/ko/'],['칸데오 호텔·공항 이동','https://www.candeohotels.com/ja/ehime-matsuyama/access/'],['칸데오 조식 시간','https://www.candeohotels.com/ja/ehime-matsuyama/breakfast/'],['마쓰야마공항 교통 안내','https://www.matsuyama-airport.co.jp/access/'],
 ['아키요시 도고점','https://w-harmony.jp/shop/akiyoshi-dogo/'],['유안 공식 메뉴','https://nabeyaki-yuan.jp/'],['아키요시 본점','https://w-harmony.jp/shop/akiyoshi/'],['아키요시 본점 메뉴','https://tabelog.com/ehime/A3801/A380101/38011850/dtlmenu/'],['스시마루','https://www.sushimaru.co.jp/'],['고토리 관광 안내','https://matsuyama-sightseeing.com/topics/trip_family02/'],
 ['고이치 공식 주소·메뉴','https://karaageshokudo-goichi.com/'],['고이치 이전 후 영업 안내','https://machiraku.net/magari-goichi/'],['고이치 현 매장 정보','https://tabelog.com/ehime/A3801/A380101/38016906/'],['돈키호테 오카이도점','https://www.donki.com/store/shop_detail.php?shop_id=620'],['칸데오 스카이스파','https://www.candeohotels.com/ja/ehime-matsuyama/skyspa/'],['시모나다역','https://www.iyokannet.jp/spot/3580'],['후타미 해안','https://iyokankou.jp/spot/spot-1869/'],
 ['사진: 도고온천 본관 / 마쓰야마시 관광정보','https://matsuyama-sightseeing.com/spot/12-2/'],['사진: 마쓰야마성 / 마쓰야마시 관광정보','https://matsuyama-sightseeing.com/spot/1-2/'],['사진: 바이신지역 / 마쓰야마시 관광정보','https://matsuyama-sightseeing.com/spot/58-2/']
];
// Keep stop IDs stable when adjusting times or descriptions so personal notes stay attached.
window.tripNoteLabels = Object.fromEntries(days.flatMap(day => day.stops.map(stop => [stop.id, day.date + ' · ' + stop.info[2]])));
function connectNotes(panel) {
 window.MatsuyamaSync.bind(panel);
}
function renderDay(id, save = true) {
 const day = days.find(d => d.id === id) || days[0];
 document.querySelectorAll('[role="tab"]').forEach(button => {
  const selected = Number(button.dataset.day) === day.id;
  button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
 });
 const panel = document.getElementById('day-panel'); panel.setAttribute('aria-labelledby', 'tab-' + day.id);
 panel.innerHTML = `<div class="day-intro ${day.image ? '' : 'no-image'}"><div class="day-intro-copy"><p class="day-count">DAY 0${day.id} · ${day.date}</p><h3>${day.title}</h3><p class="description">${day.description}</p>${day.flight?`<p class="flight-note">✈ ${day.flight}</p>`:''}<div class="route-line" aria-label="이동 순서">${day.route.map((r,i)=>`${i?'<i aria-hidden="true">→</i>':''}<span>${r}</span>`).join('')}</div></div>${day.image?`<img src="${day.image}" alt="${day.alt}" width="520" height="360">`:''}</div>
 ${dayBudget(day)}
 <p class="timeline-help"><span aria-hidden="true">↓</span> 시간 사이의 선이나 화살표를 누르면<br class="mobile-break"> 다음 장소까지 구글맵 길찾기가 열려요.</p>
 <div class="day-layout"><ol class="timeline">${day.stops.map(({id:stopId,info:s},index)=>`<li class="stop ${s[6]||''}">${routeLink(day.stops[index], day.stops[index+1])}<div class="stop-time">${s[0]}<small>${day.stops[index].timeLabel || (day.stops[index].fixedTime?'항공편':'예상')}</small></div><div><span class="stop-category">${s[1]}</span><h4>${s[2]}</h4>${busBooking(day.stops[index])}<p>${s[3]}</p>${s[5]?`<p class="small-note">${s[5]}</p>`:''}${stopCosts(day.stops[index])}${s[4]?`<a class="map-button" href="${mapUrl(s[4])}" target="_blank" rel="noopener" aria-label="${s[2]} 구글지도 보기, 새 창">${icon('pin')}지도 보기</a>`:''}<details class="stop-memo"><summary class="memo-toggle"><span class="memo-arrow" aria-hidden="true">▶</span>엄마의 의견!</summary><div class="memo-content"><label class="visually-hidden" for="memo-${stopId}">${day.date} ${s[0]} ${s[2]} 엄마의 의견</label><textarea id="memo-${stopId}" data-note-id="${stopId}" rows="3" placeholder="먹고 싶은 메뉴나 기억할 일을 적어 주세요." aria-describedby="memo-storage-info memo-status-${stopId}"></textarea><p id="memo-status-${stopId}" class="memo-status" role="status" aria-live="polite"></p></div></details></div></li>`).join('')}</ol></div>`;
 connectNotes(panel);
 showDayWeather(day);
 if(save) { try { localStorage.setItem('matsuyama-day', String(day.id)); } catch {} }
}
document.querySelectorAll('[role="tab"]').forEach(button => {
 button.addEventListener('click', () => renderDay(Number(button.dataset.day)));
 button.addEventListener('keydown', event => {
  const tabButtons = [...document.querySelectorAll('[role="tab"]')];
  let index = tabButtons.indexOf(button);
  if(event.key === 'ArrowRight') index = (index+1)%4;
  else if(event.key === 'ArrowLeft') index = (index+3)%4;
  else if(event.key === 'Home') index = 0;
  else if(event.key === 'End') index = 3;
  else return;
  event.preventDefault(); renderDay(index+1); tabButtons[index].focus();
 });
});
document.getElementById('food-grid').innerHTML = foods.map((f,i)=>`<article class="food-card"><div class="food-card-top"><span class="meal-day">${f[0]}</span><span aria-hidden="true">0${i+1}</span></div><h3>${f[1]}</h3><p class="jp-name">${f[2]}</p><p class="food-desc">${f[3]}</p><p class="dish-label">${f[4]}</p><p class="food-meta">${f[5]}</p><a class="button outline" href="${mapUrl(f[6])}" target="_blank" rel="noopener" aria-label="${f[1]} 구글지도 보기, 새 창">지도 보기 ${icon('pin')}</a></article>`).join('');
document.querySelectorAll('.map-link').forEach(link => {link.href=mapUrl(link.dataset.place);link.setAttribute('aria-label',link.textContent.trim()+', 구글지도 새 창');});
document.getElementById('sources-list').innerHTML=sources.map(s=>`<a href="${s[1]}" target="_blank" rel="noopener">${s[0]} ↗</a>`).join('');
let toastTimer;
function toast(message){const element=document.getElementById('toast');element.textContent=message;element.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>element.classList.remove('show'),3500);}
function setFont(large){document.body.classList.toggle('large-type',large);document.getElementById('font-toggle').setAttribute('aria-pressed',String(large));document.getElementById('font-label').textContent=large?'기본 글씨':'글씨 크게';try{localStorage.setItem('matsuyama-font',large?'large':'normal');}catch{}}
document.getElementById('font-toggle').addEventListener('click',()=>setFont(!document.body.classList.contains('large-type')));
document.getElementById('share-button').addEventListener('click',async()=>{
 const url=location.href.split('#')[0];
 if(navigator.share){try{await navigator.share({title:'엄마랑, 마쓰야마 🍊',text:'12월 3일–6일, 우리 둘의 여행 일정이에요.',url});return;}catch(error){if(error.name==='AbortError')return;}}
 document.getElementById('share-url').value=url;document.getElementById('share-dialog').showModal();
});
document.getElementById('copy-url').addEventListener('click',async()=>{
 const input=document.getElementById('share-url');
 try{await navigator.clipboard.writeText(input.value);document.getElementById('share-dialog').close();toast('주소를 복사했어요. 카카오톡에 붙여넣어 주세요.');}
 catch{input.focus();input.select();toast('주소를 길게 눌러 복사해 주세요.');}
});
document.getElementById('close-dialog').addEventListener('click',()=>document.getElementById('share-dialog').close());
let initialDay=1;
try{const stored=Number(localStorage.getItem('matsuyama-day'));if(stored>=1&&stored<=4)initialDay=stored;setFont(localStorage.getItem('matsuyama-font')==='large');}catch{}
renderDay(initialDay,false);
