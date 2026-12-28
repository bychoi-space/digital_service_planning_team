export interface OjtTeamPart {
  id: 'part-plan' | 'part-design' | 'part-publish';
  partName: string;
  members: string;
  themeClass: 'ojt-theme-blue' | 'ojt-theme-emerald' | 'ojt-theme-purple';
  toolLabel: string;
  toolUrl?: string;
  keywords: string[];
}

export interface OjtCorePillar {
  id: string;
  badge: string;
  title: string;
  themeClass: 'ojt-theme-blue' | 'ojt-theme-emerald' | 'ojt-theme-purple';
  oneLiner: string;
}

export interface OjtPortalShortcut {
  id: string;
  tabKey: 'policy' | 'tasks' | 'vacations' | 'roadmap';
  title: string;
  badge: string;
}

export interface OjtPipelineNode {
  step: string;
  label: string;
  owner: string;
  tool: string;
}

export interface OjtCollabTrack {
  id: 'track_a' | 'track_b';
  badge: string;
  tabTitle: string;
  title: string;
  themeClass: 'ojt-track-emerald' | 'ojt-track-blue';
  ownerLabel: string;
  ownerValue: string;
  focusLabel: string;
  focusValue: string;
  exampleLabel: string;
  exampleValue: string;
  nodes: OjtPipelineNode[];
}

export interface OjtCaseLink {
  label: string;
  url: string;
  kind: 'notion' | 'workspace';
}

export interface OjtCaseStudy {
  id: 'case-br' | 'case-aboutpet' | 'case-quickpay' | 'case-bannerslot';
  trackId: 'track_a' | 'track_b';
  trackBadge: string;
  period: string;
  title: string;
  oneLiner: string;
  takeaway: string;
  takeawayTone: 'warning' | 'info';
  links: OjtCaseLink[];
}

export interface OjtGoldenRule {
  num: string;
  title: string;
  oneLiner: string;
  actionTab?: 'policy';
  actionUrl?: string;
  actionLabel?: string;
}

export const OJT_TEAM_PARTS: OjtTeamPart[] = [
  {
    id: 'part-plan',
    partName: '서비스기획',
    members: '최범열 차장 · 고범곤',
    themeClass: 'ojt-theme-blue',
    toolLabel: '기획 워크스페이스',
    toolUrl: 'https://bychoi-space.github.io/workspace/index.html',
    keywords: ['요구사항 검토', '화면설계(SB)', '정책 · QA'],
  },
  {
    id: 'part-design',
    partName: 'UI/UX 디자인',
    members: '박수민 대리',
    themeClass: 'ojt-theme-emerald',
    toolLabel: 'Figma',
    keywords: ['UI 비주얼', '프로모션 · 배너', '디자인 가이드'],
  },
  {
    id: 'part-publish',
    partName: '웹 퍼블리싱',
    members: '김리아 대리',
    themeClass: 'ojt-theme-purple',
    toolLabel: 'PC · MO · APP',
    keywords: ['반응형 마크업', '기획전 반영', '웹 표준'],
  },
];

// 기존 서비스기획팀 안내(OverviewView)와 동일한 표준 컬러 체계 유지 (01 블루 · 02 에메랄드 · 03 퍼플)
export const OJT_CORE_PILLARS: OjtCorePillar[] = [
  {
    id: 'pillar-ux',
    badge: '01',
    title: '시선닷컴 UI/UX 개편',
    themeClass: 'ojt-theme-blue',
    oneLiner: '화면설계(SB) → Figma 디자인 → 반응형 웹 퍼블리싱 총괄',
  },
  {
    id: 'pillar-admin',
    badge: '02',
    title: '어드민(BO) 운영 효율화',
    themeClass: 'ojt-theme-emerald',
    oneLiner: '상품 · 기획전 · 배너 · 주문 백오피스 수기 공수 절감',
  },
  {
    id: 'pillar-policy',
    badge: '03',
    title: '이커머스 표준 정책',
    themeClass: 'ojt-theme-purple',
    oneLiner: '멤버십 · 쿠폰 · 클레임 · 알림톡 8대 도메인 정책 정립',
  },
];

export const OJT_PORTAL_SHORTCUTS: OjtPortalShortcut[] = [
  { id: 'sc-policy', tabKey: 'policy', title: '시선닷컴 정책서', badge: '8대 도메인' },
  { id: 'sc-tasks', tabKey: 'tasks', title: '업무 관리', badge: '진행 현황' },
  { id: 'sc-schedule', tabKey: 'vacations', title: '팀 통합 일정', badge: '캘린더 · 부재' },
  { id: 'sc-roadmap', tabKey: 'roadmap', title: '2027 연간 로드맵', badge: '공동 편집' },
];

export const OJT_COLLAB_TRACKS: OjtCollabTrack[] = [
  {
    id: 'track_a',
    badge: 'TRACK A',
    tabTitle: 'TRACK A · 프로모션 / 브랜드 제휴',
    title: '프로모션 · 브랜드 제휴 캠페인 실행',
    themeClass: 'ojt-track-emerald',
    ownerLabel: '초안 기획 주체',
    ownerValue: '온라인마케팅팀 (기획안 · 카피 · 일정)',
    focusLabel: '협업 핵심 포인트',
    focusValue: '오픈 일정 사전 합의 + 수정 일괄 취합',
    exampleLabel: '대표 참고 사례',
    exampleValue: '배스킨라빈스 · 어바웃펫 제휴',
    nodes: [
      { step: '01', label: '기획안 등록', owner: '온라인마케팅', tool: 'Notion' },
      { step: '02', label: '하위작업 분할', owner: '기획·MD·WI·CX', tool: 'Sisun-Tasks' },
      { step: '03', label: '시안 제작', owner: '박수민 대리', tool: 'Figma' },
      { step: '04', label: '웹 퍼블리싱', owner: '김리아 대리', tool: 'PC · MO' },
      { step: '05', label: '개발 · QA (선택)', owner: '커머스정보', tool: 'QAS' },
      { step: '06', label: '시선닷컴 오픈', owner: '운영 반영', tool: 'sisun.com' },
    ],
  },
  {
    id: 'track_b',
    badge: 'TRACK B',
    tabTitle: 'TRACK B · 신규 기능 / 전시 · 어드민',
    title: '시선닷컴 신규 기능 · 전시/어드민 개선',
    themeClass: 'ojt-track-blue',
    ownerLabel: '설계 주체',
    ownerValue: '서비스기획팀 (기획 워크스페이스 SB)',
    focusLabel: '협업 핵심 포인트',
    focusValue: 'FO · BO 통합 설계로 상시 운영 자산 구축',
    exampleLabel: '대표 참고 사례',
    exampleValue: '퀵 계좌이체 · 제휴 배너 슬롯',
    nodes: [
      { step: '01', label: '요구사항 접수', owner: '온라인마케팅', tool: 'Notion' },
      { step: '02', label: '화면설계(SB)', owner: '최범열 · 고범곤', tool: '워크스페이스' },
      { step: '03', label: '기획서 컨펌', owner: '마케팅 · 기획', tool: 'FO · BO' },
      { step: '04', label: '디자인 · 퍼블', owner: '박수민 · 김리아', tool: 'Figma · 웹' },
      { step: '05', label: '개발 · 합동 QA', owner: '커머스정보', tool: 'QAS' },
      { step: '06', label: '배포 · 자립 운영', owner: '어드민 활용', tool: 'sisun.com' },
    ],
  },
];

export const OJT_CASE_STUDIES: OjtCaseStudy[] = [
  {
    id: 'case-br',
    trackId: 'track_a',
    trackBadge: 'TRACK A · 제휴 + 팝업 개발',
    period: '26.12 오픈',
    title: '배스킨라빈스 브랜드 제휴 프로모션',
    oneLiner: '제휴 페이지 · 배너 제작 + 회원당 1개 난수 쿠폰 발급 팝업 · 다부서(MD·WI·CX) 연계',
    takeaway: '1차 완료 후 5회 수정 발생 → 제휴처·MD 의견 사전 취합 후 일괄 전달 필수',
    takeawayTone: 'warning',
    links: [
      {
        label: 'Notion 과제',
        url: 'https://app.notion.com/p/26-12-41ef6986169c8031ba67d65c20aa6d55',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-aboutpet',
    trackId: 'track_a',
    trackBadge: 'TRACK A · 제휴 + 선택형 댓글',
    period: '26.11 오픈',
    title: '어바웃펫 브랜드 제휴 프로모션',
    oneLiner: '제휴 페이지 · 당첨 문자 이미지 + 고양이/강아지 말머리 선택 댓글 개발 · 합동 QA',
    takeaway: '신규 인터랙션(댓글·팝업 등) 포함 시 기획 초기에 개발·QA 리드타임 선확보',
    takeawayTone: 'info',
    links: [
      {
        label: 'Notion 과제',
        url: 'https://app.notion.com/p/26-11-417f6986169c803b9e91d4a88f681ca6?source=copy_link',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-quickpay',
    trackId: 'track_b',
    trackBadge: 'TRACK B · 신규 기능 기획서(SB)',
    period: '기획서 p_hbmjz',
    title: '신규 결제수단 추가 (퀵 계좌이체)',
    oneLiner: '토스 퀵 계좌이체 도입 — 주문서(FO) 결제수단 재정렬·아이콘 통일 + 어드민(BO) 동시 설계',
    takeaway: '레퍼런스만 전달해도 서비스기획팀이 FO+BO 통합 기획서로 개발 누락 방지',
    takeawayTone: 'info',
    links: [
      {
        label: '기획서 (p_hbmjz)',
        url: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_hbmjz',
        kind: 'workspace',
      },
      {
        label: 'Notion',
        url: 'https://app.notion.com/p/421f6986169c80ae8130d668895fd54e',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-bannerslot',
    trackId: 'track_b',
    trackBadge: 'TRACK B · 전시 슬롯 · 어드민화',
    period: '기획서 p_yy517',
    title: '[전시] 제휴프로모션 배너 슬롯 개발',
    oneLiner: '4개 구매여정 지면(PDP·위시·장바구니·주문서) 규정·셋업 예외 + 어드민 직접 관리 구축',
    takeaway: '삼성카드 때 구축한 슬롯을 12월 배스킨라빈스 캠페인에서도 별도 개발 없이 재사용',
    takeawayTone: 'info',
    links: [
      {
        label: '기획서 (p_yy517)',
        url: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_yy517',
        kind: 'workspace',
      },
      {
        label: 'Notion',
        url: 'https://app.notion.com/p/406f6986169c807f9a31ff196aeb409f',
        kind: 'notion',
      },
    ],
  },
];

export const OJT_GOLDEN_RULES: OjtGoldenRule[] = [
  {
    num: '01',
    title: 'Notion 단일 창구 기록',
    oneLiner: '구두 · 그룹웨어 협의도 Sisun-Tasks에 배경 · 오픈일 · 자료를 남기고 @멘션',
  },
  {
    num: '02',
    title: '개발 포함 여부 조기 공유',
    oneLiner: '난수 팝업 · 선택형 댓글 · 어드민 기능은 기획 초기에 서비스기획팀과 사전 협의',
  },
  {
    num: '03',
    title: '기획서 컨펌 · QAS 합동 검수',
    oneLiner: '워크스페이스 SB 확정 후 배포 전 QAS 서버에서 문구 · 랜딩/UTM 최종 확인',
    actionUrl: 'https://qas.sisun.com/',
    actionLabel: 'QAS 서버',
  },
  {
    num: '04',
    title: '시선닷컴 정책서 사전 체크',
    oneLiner: '쿠폰·마일리지 택1, 아울렛 쿠폰 제외, 제3자 동의 등 기본 정책 먼저 확인',
    actionTab: 'policy',
    actionLabel: '정책서 보기',
  },
];
