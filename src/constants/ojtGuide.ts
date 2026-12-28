export interface OjtTeamPart {
  id: string;
  partName: string;
  members: string;
  themeClass: 'ojt-theme-blue' | 'ojt-theme-emerald' | 'ojt-theme-purple';
  toolLabel: string;
  toolUrl?: string;
  roles: string[];
}

export interface OjtCorePillar {
  id: string;
  badge: string;
  title: string;
  themeClass: 'ojt-theme-blue' | 'ojt-theme-emerald' | 'ojt-theme-purple';
  summary: string;
  items: string[];
  goal: string;
}

export interface OjtPortalShortcut {
  id: string;
  tabKey: 'policy' | 'tasks' | 'vacations' | 'roadmap';
  title: string;
  description: string;
  badge: string;
}

export interface OjtHubChannel {
  id: string;
  name: string;
  roleBadge: string;
  description: string;
  url?: string;
  urlLabel?: string;
}

export interface OjtCollabTrack {
  id: 'track_a' | 'track_b';
  badge: string;
  title: string;
  subtitle: string;
  themeClass: 'ojt-track-emerald' | 'ojt-track-blue';
  targetWork: string;
  ownerSummary: string;
  steps: string[];
  keyFocus: string;
}

export interface OjtCaseLink {
  label: string;
  url: string;
  kind: 'notion' | 'workspace';
}

export interface OjtCaseStudy {
  id: string;
  trackId: 'track_a' | 'track_b';
  trackLabel: string;
  title: string;
  periodLabel: string;
  summary: string;
  flowSteps: string[];
  highlightTitle: string;
  highlightBody: string;
  highlightTone: 'warning' | 'info';
  links: OjtCaseLink[];
}

export interface OjtCheckpoint {
  number: string;
  title: string;
  description: string;
  detail: string;
}

export const OJT_TEAM_PARTS: OjtTeamPart[] = [
  {
    id: 'part-plan',
    partName: '서비스기획 파트',
    members: '최범열 차장(리더) · 고범곤',
    themeClass: 'ojt-theme-blue',
    toolLabel: '기획 워크스페이스',
    toolUrl: 'https://bychoi-space.github.io/workspace/index.html',
    roles: [
      '유관부서 요구사항 접수 · 타당성 검토 · 우선순위 조율',
      '화면설계서(SB) 작성 및 예외 케이스 · 이커머스 정책 정의',
      '커머스정보팀(개발) 사양 협의, QAS 통합 QA 검수 및 배포 관리',
    ],
  },
  {
    id: 'part-design',
    partName: 'UI/UX 디자인 파트',
    members: '박수민 대리',
    themeClass: 'ojt-theme-emerald',
    toolLabel: 'Figma',
    roles: [
      '시선닷컴 메인 · 카테고리 · 상품상세 등 UI/UX 비주얼 디자인',
      '제휴 프로모션 · 기획전 상세페이지 및 지면별 배너 제작 · 베리에이션',
      '디자인 컴포넌트 및 지면별 배너 적용 가이드 규격화',
    ],
  },
  {
    id: 'part-publish',
    partName: '웹 퍼블리싱 파트',
    members: '김리아 대리',
    themeClass: 'ojt-theme-purple',
    toolLabel: '반응형 웹 (PC · MO · APP)',
    roles: [
      '모바일 · PC · 앱 웹뷰 반응형 웹 표준 퍼블리싱',
      '프로모션 · 기획전 안내 페이지 마크업 및 시선닷컴 반영',
      '디자인 시안 기반 화면 구현 및 크로스 브라우징 대응',
    ],
  },
];

export const OJT_CORE_PILLARS: OjtCorePillar[] = [
  {
    id: 'pillar-ux',
    badge: '01',
    title: '시선닷컴(sisun.com) UI/UX 전면 개편',
    themeClass: 'ojt-theme-blue',
    summary:
      '탐색 편의성과 쇼핑 몰입도를 높이기 위해 화면설계(SB)부터 UI 디자인 · 반응형 퍼블리싱까지 전 과정을 총괄합니다.',
    items: [
      '화면설계(SB): 탐색~결제 동선 설계, 결제 · 쿠폰 · 마일리지 복합 룰 및 예외 케이스 명세',
      'UI/UX 디자인: 메인 · 카테고리 · 상품상세 시각 위계 정립 및 컴포넌트 표준화',
      '반응형 웹 퍼블리싱: 모바일 퍼스트 구현, 이미지 로딩 최적화, 웹 접근성 및 SEO 정비',
    ],
    goal: '모바일 탐색 이탈 최소화 · 상품 상세 몰입도 및 구매 전환 경험 강화',
  },
  {
    id: 'pillar-admin',
    badge: '02',
    title: '시선닷컴 어드민(BO) 운영 효율화',
    themeClass: 'ojt-theme-emerald',
    summary:
      '온라인MD · 마케팅 등 유관부서의 반복 수기 작업을 줄이고 직관적으로 운영할 수 있도록 백오피스를 개선합니다.',
    items: [
      '상품 일괄 관리: 옵션 · 재고 · 가격 대량 엑셀 등록 및 사전 오류 검증',
      '프로모션 · 기획전 세팅 간소화: 배너 슬롯 · 쿠폰 조건 · 상품 진열 UI 개선',
      '주문 · 클레임 워크플로우 개선: 교환 · 반품 처리 간소화, 물류 연동 및 CS 이력 통합',
    ],
    goal: '유관부서 반복 세팅 공수 절감 · 수기 입력에 따른 운영 휴먼 에러 방지',
  },
  {
    id: 'pillar-policy',
    badge: '03',
    title: '이커머스 표준 정책 & 프로세스 정의',
    themeClass: 'ojt-theme-purple',
    summary:
      '브랜드 사업부 · 온라인몰 · 물류 · 마케팅 · IT 간 업무 기준을 일원화하고 시선닷컴 표준 정책서를 관리합니다.',
    items: [
      '온·오프라인 통합 멤버십: 포인트 · 마일리지 교차 사용, 6단계 등급 산정, 옴니 쿠폰 규정',
      '판매 · 클레임 규정: 품목별 검품 기준, 반품/교환 배송비 · 합포장 정산 · 자동 구매확정',
      '8대 도메인 정책서 관리: 상품 · 회원 · 주문 · 전시 · 클레임 · 검색 · 공통 · 알림톡',
    ],
    goal: '유관부서 간 협업 커뮤니케이션 효율화 · 전사 이커머스 표준 매뉴얼 구축',
  },
];

export const OJT_PORTAL_SHORTCUTS: OjtPortalShortcut[] = [
  {
    id: 'sc-policy',
    tabKey: 'policy',
    title: '시선닷컴 정책서',
    badge: '8대 도메인',
    description:
      '쿠폰 · 마일리지 택1 기준, 아울렛 쿠폰 제외, 제3자 정보제공 동의, 알림톡 발송 조건 등 캠페인 기획 전 필수 기준 확인',
  },
  {
    id: 'sc-tasks',
    tabKey: 'tasks',
    title: '서비스기획 업무 관리',
    badge: '기획 · 디자인 · 퍼블',
    description:
      '파트별 진행 과제 현황과 연결된 기획 워크스페이스 · Figma · Notion 링크를 한 화면에서 조회',
  },
  {
    id: 'sc-schedule',
    tabKey: 'vacations',
    title: '팀 통합 일정',
    badge: '캘린더 · 부재',
    description:
      '서비스기획팀 전체 업무 일정과 팀원 휴가 · 부재 일정을 확인해 요청 및 오픈 일정 사전 조율',
  },
  {
    id: 'sc-roadmap',
    tabKey: 'roadmap',
    title: '2027 연간 로드맵',
    badge: '공동 편집',
    description:
      '서비스기획 · 커머스정보 · 유관부서가 함께 공유하는 연간 주요 개발 과제 및 분기별 추진 계획 확인',
  },
];

export const OJT_HUB_CHANNELS: OjtHubChannel[] = [
  {
    id: 'hub-notion',
    name: 'Notion (Sisun-Tasks)',
    roleBadge: '요청 · 소통 단일 허브',
    description:
      '상위 과제 생성, 파트별 하위 작업([디자인] · [퍼블] · [개발] · [MD] · [WI] · [CX] · QA) 연계, 댓글 @멘션 소통 및 기획안 파일 공유',
  },
  {
    id: 'hub-workspace',
    name: '기획 워크스페이스',
    roleBadge: '화면설계서(SB)',
    description:
      '신규 기능 · 전시 개선 시 서비스기획 파트가 FO/BO 화면 구조, 동작 규정, 예외 케이스를 작성해 웹 뷰어 URL로 공유',
    url: 'https://bychoi-space.github.io/workspace/index.html',
    urlLabel: '워크스페이스 열기',
  },
  {
    id: 'hub-figma',
    name: 'Figma',
    roleBadge: 'UI · 프로모션 시안',
    description:
      '디자인 파트가 PC/MO 상세페이지 · 배너 시안 및 모바일 확인용 프로토타입을 제작 · 공유하고 피드백 반영',
  },
  {
    id: 'hub-qas',
    name: 'QAS 테스트 서버',
    roleBadge: '배포 전 합동 검수',
    description:
      '개발 · 퍼블리싱 완료 후 실서버 배포 전 Front(qas.sisun.com)와 Admin(qasadmin.sisun.com)에서 실동작 · 문구 · 링크 검수',
    url: 'https://qas.sisun.com/',
    urlLabel: 'QAS Front 열기',
  },
  {
    id: 'hub-gw',
    name: '시선 그룹웨어',
    roleBadge: '메일 · 메신저 · 일정',
    description:
      '사내 메신저 · 메일 · 일정 기반의 빠른 사전 협의 진행 (협의 확정 사항은 Notion에 최종 기록)',
    url: 'https://gw.sisun.com/',
    urlLabel: '그룹웨어 열기',
  },
];

export const OJT_COLLAB_TRACKS: OjtCollabTrack[] = [
  {
    id: 'track_a',
    badge: 'TRACK A',
    title: '프로모션 · 브랜드 제휴 캠페인 실행형',
    subtitle: '브랜드 제휴 이벤트 페이지, 배너 제작, 경품 문자 이미지 등 캠페인 중심 협업',
    themeClass: 'ojt-track-emerald',
    targetWork: '제휴 프로모션 안내 페이지 · 지면별 배너 · 댓글 이벤트 · 경품 안내 이미지 제작',
    ownerSummary: '초안 기획: 온라인마케팅팀 (기획안 엑셀 · 카피 · 경품/유의사항 · 일정 전달)',
    steps: [
      'Notion 상위 과제 등록',
      '하위 작업 분할 연계',
      '디자인 시안(Figma) · 피드백',
      '웹 퍼블리싱 반영',
      '부분 개발 · QAS 검수 (필요 시)',
      '오픈 · 유관부서 공유',
    ],
    keyFocus:
      '디자인/퍼블리싱/오픈 일정을 사전 합의하고, 제휴처 · 온라인MD 의견을 미리 취합해 수정 요청을 한 번에 전달하는 것이 핵심입니다.',
  },
  {
    id: 'track_b',
    badge: 'TRACK B',
    title: '시선닷컴 신규 기능 · 전시/어드민 개선형',
    subtitle: '신규 결제수단, 신규 배너 슬롯, 어드민 관리 메뉴 등 시스템 기능 중심 협업',
    themeClass: 'ojt-track-blue',
    targetWork: '신규 결제수단 도입 · 전시 구좌 신설 · 어드민(BO) 관리 기능 개발 · 주문/전시 UX 개선',
    ownerSummary: '배경 · 목적 · 레퍼런스: 온라인마케팅팀 → FO/BO 화면설계서(SB): 서비스기획팀 작성',
    steps: [
      '요구사항 등록 · 사전 협의',
      '화면설계서(SB) 작성 (워크스페이스)',
      '마케팅팀 검토 · 컨펌',
      'UI 디자인 · 웹 퍼블리싱',
      '커머스정보팀 개발 · QAS 검수',
      '운영 배포 · 어드민 자립 운영',
    ],
    keyFocus:
      '고객 화면(FO)뿐 아니라 어드민(BO) 운영 방식과 예외 케이스까지 기획서 단계에서 확정하여, 단발 대응을 넘어 상시 운영 자산으로 발전시킵니다.',
  },
];

export const OJT_CASE_STUDIES: OjtCaseStudy[] = [
  {
    id: 'case-br',
    trackId: 'track_a',
    trackLabel: 'TRACK A · 제휴 프로모션 + 팝업 개발',
    title: '26.12 배스킨라빈스 브랜드 제휴 프로모션',
    periodLabel: '2026.11.20 요청 · 12.07 오픈',
    summary:
      '잇미샤 × 배스킨라빈스 제휴 안내 페이지 · 지면별 배너 제작과 더불어 회원 ID당 난수 쿠폰 1개 발급 · 재조회 · 복사 팝업 개발까지 연계된 복합 협업 사례입니다.',
    flowSteps: [
      '상위 과제에 기획안 엑셀과 파트별 일정(디자인 → 퍼블리싱 → 12/7 오전 10시 오픈) 공유',
      '하위 작업으로 [디자인] · [퍼블] · [개발/DB/QA] · [MD(쿠폰 IDX)] · [WI(CRM/그루비)] · [CX(고객응대)] 일괄 연계',
      'Figma 시안 · 모바일 프로토타입 확인 → 퍼블리싱 업로드(/ITMICHAA/event/sale/9036) → 쿠폰 팝업 QAS 테스트 후 배포',
    ],
    highlightTitle: '실무 핵심 교훈 · 수정 요청 일괄 취합의 중요성',
    highlightBody:
      '1차 디자인 완료(11/30) 이후 오픈(12/7) 전까지 총 5차례 수정(유의사항 추가 · 난수 팝업 추가 · 잇미샤 혜택 영역 추가 · 유의사항 2차 수정 · 문구 수정)이 발생했습니다. 디자인 수정은 퍼블리싱 재작업을 동반하므로, 제휴처 · 온라인MD 의견을 사전에 취합해 한 번에 전달하는 것이 일정 준수의 핵심입니다.',
    highlightTone: 'warning',
    links: [
      {
        label: 'Notion 과제 보기',
        url: 'https://app.notion.com/p/26-12-41ef6986169c8031ba67d65c20aa6d55',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-aboutpet',
    trackId: 'track_a',
    trackLabel: 'TRACK A · 제휴 프로모션 + 선택형 댓글',
    title: '26.11 어바웃펫 브랜드 제휴 프로모션',
    periodLabel: '2026.11.13 요청 · 11.30 오픈',
    summary:
      '잇미샤 × 어바웃펫 제휴 안내 페이지 · 배너 · 1~3등 당첨 안내 이미지 제작과 댓글 작성 전 고양이/강아지 말머리 선택 기능 개발을 함께 진행한 사례입니다.',
    flowSteps: [
      '11/13 가안 기획서 · 로고 선공유 후 경품 확정 시 V02 기획안 및 대상 상품(품번 · URL) 업데이트',
      '디자인(11/16~11/20, 1차→수정→최종 Figma 공유) 완료 후 퍼블리싱(11/23~11/25)으로 최종 경로 인계',
      '선택형 댓글 기능은 별도 개발 하위 작업으로 분리해 퍼블리싱 HTML 속성 규격(userSelect 등) 협의',
      '테스트 케이스(TC) 기반 개발 · 기획 · 마케팅 합동 QA 완료 → 11/26 배포 → 오픈 전 온라인MD에 오픈 시간 사전 공유',
    ],
    highlightTitle: '실무 핵심 포인트 · 신규 인터랙션 조기 협의',
    highlightBody:
      '기존 기획전 템플릿에 없는 인터랙션(선택형 댓글, 난수 쿠폰 팝업 등)이 포함되면 단순 페이지 제작과 달리 개발 · QA 리드타임이 필수이므로 기획 초기에 먼저 공유해야 합니다.',
    highlightTone: 'info',
    links: [
      {
        label: 'Notion 과제 보기',
        url: 'https://app.notion.com/p/26-11-417f6986169c803b9e91d4a88f681ca6?source=copy_link',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-quickpay',
    trackId: 'track_b',
    trackLabel: 'TRACK B · 신규 기능 기획서(SB)',
    title: '신규 결제수단 추가 요청 (퀵 계좌이체)',
    periodLabel: '2026.11.23 요청 · 기획서 p_hbmjz',
    summary:
      '온라인마케팅팀이 토스 퀵 계좌이체 연동 가이드와 타사 레퍼런스를 요청하자, 서비스기획팀이 고객 주문서(FO)와 어드민(BO) 전체 영향 범위를 화면설계서로 구체화한 사례입니다.',
    flowSteps: [
      '온라인마케팅팀이 연동 가이드 · 타사 레퍼런스 · 목표 오픈 시점을 Notion에 등록',
      '서비스기획팀이 워크스페이스(p_hbmjz)에 FO(주문서 추가 · 결제 비중 기반 순서 재정렬 · 아이콘 통일 · 명칭 변경)와 BO(주문목록 · 결제수단프로모션관리 조회/등록/수정) 통합 설계',
      '온라인마케팅팀에 기획서 링크를 공유해 검토 · 컨펌 완료 후 [디자인] → [퍼블] → [개발 · DB] 순차 인계',
    ],
    highlightTitle: '실무 핵심 포인트 · FO와 BO 통합 설계',
    highlightBody:
      '유관부서가 비즈니스 목적과 레퍼런스를 전달해 주시면, 서비스기획팀이 고객 화면뿐 아니라 어드민 조회 · 프로모션 설정 영향도까지 빠짐없이 설계해 개발 누락을 방지합니다.',
    highlightTone: 'info',
    links: [
      {
        label: '기획서 보기 (p_hbmjz)',
        url: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_hbmjz',
        kind: 'workspace',
      },
      {
        label: 'Notion 과제 보기',
        url: 'https://app.notion.com/p/421f6986169c80ae8130d668895fd54e',
        kind: 'notion',
      },
    ],
  },
  {
    id: 'case-bannerslot',
    trackId: 'track_b',
    trackLabel: 'TRACK B · 전시 슬롯 · 어드민 고도화',
    title: '[전시] 제휴프로모션 배너 슬롯 개발',
    periodLabel: '2026.10.27 요청 · 기획서 p_yy517',
    summary:
      '삼성카드 제휴 프로모션 노출 효율 개선 요청에서 출발해, 4개 구매 여정 화면의 배너 슬롯 규정과 어드민 직접 관리 기능까지 구축한 대표 시너지 사례입니다.',
    flowSteps: [
      '기획 워크스페이스(p_yy517)에 배너 슬롯 규정 및 4개 지면(상품상세 · 위시리스트 · 장바구니 · 주문서) PC/MO 위치 · 인디케이터 · 예외 케이스(셋업상품 PDP 제외 등) 설계',
      '초기 하드코딩 계획에서 기획 · 개발 협의를 통해 어드민(전시 > 통합배너관리 > 프로모션배너관리) 관리 기능까지 함께 개발',
      '지면별 고정 배너 규격 확정 및 QAS 검수 후 배포 → 온라인마케팅팀이 어드민에서 직접 배너 이미지 교체 운영',
    ],
    highlightTitle: '실무 핵심 포인트 · 후속 캠페인 재사용 시너지',
    highlightBody:
      '이 과제로 구축한 배너 슬롯과 어드민 기능 덕분에, 이후 12월 배스킨라빈스 제휴 프로모션에서도 별도 개발 없이 디자인 규격만 맞춰 위시리스트 · 장바구니 · 주문서 배너를 즉시 운영할 수 있었습니다.',
    highlightTone: 'info',
    links: [
      {
        label: '기획서 보기 (p_yy517)',
        url: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_yy517',
        kind: 'workspace',
      },
      {
        label: 'Notion 과제 보기',
        url: 'https://app.notion.com/p/406f6986169c807f9a31ff196aeb409f',
        kind: 'notion',
      },
    ],
  },
];

export const OJT_CHECKPOINTS: OjtCheckpoint[] = [
  {
    number: '01',
    title: '모든 공식 요청과 변경 이력은 Notion(Sisun-Tasks)에 기록',
    description:
      '구두나 그룹웨어 메신저로 사전 협의한 내용도 반드시 Notion 본문이나 댓글에 남기고 담당자를 @멘션(필요 시 리더 · 유관 담당자 C.C)해 주세요.',
    detail: '초기 요청 필수 기재: ① 추진 배경 · 목적 ② 목표 오픈 일시 ③ 기획안 · 레퍼런스 · 랜딩 URL ④ 파트별 희망 일정',
  },
  {
    number: '02',
    title: '신규 기능(개발) 포함 여부를 요청 초기에 먼저 공유',
    description:
      '단순 페이지 · 배너 제작과 달리 난수 쿠폰 팝업, 선택형 댓글, 신규 결제수단, 어드민 메뉴 추가는 화면설계(SB) · 개발 · QAS 검수 리드타임이 필요합니다.',
    detail: '기획 초기에 서비스기획팀과 방향을 협의하면 하드코딩 대응과 어드민 기능화 중 최적의 방식을 함께 결정할 수 있습니다.',
  },
  {
    number: '03',
    title: '디자인 · 문구 수정 요청은 사전 협의 후 가급적 일괄 취합 전달',
    description:
      '디자인 시안이 변경되면 퍼블리싱 수정과 검수 재진행이 연쇄적으로 발생합니다.',
    detail: '제휴처나 온라인MD 등 이해관계자 의견이 예상되는 경우 사전에 방향을 확정하고 수정 사항을 모아 전달해 주세요.',
  },
  {
    number: '04',
    title: '화면설계서(SB) 컨펌 및 QAS 테스트 서버 검수 적극 참여',
    description:
      '기획 워크스페이스 링크를 받으면 고객 화면(FO)뿐 아니라 어드민(BO) 운영 방식과 예외 조건이 마케팅 의도와 일치하는지 확인 후 컨펌해 주세요.',
    detail: '운영 배포 전 QAS 서버에서 최종 문구 · 랜딩/UTM 링크 · 유의사항 · 예외 동작을 함께 검수하면 오픈 이슈를 예방합니다.',
  },
  {
    number: '05',
    title: '캠페인 기획 전 업무포털의 시선닷컴 정책서 사전 확인',
    description:
      '쿠폰 · 마일리지 동시 사용 불가(택1), 아울렛 상품 일반 쿠폰 제외, 제휴 시 제3자 정보제공 동의 노출 기준 등 현행 정책을 미리 확인하면 재작업을 줄일 수 있습니다.',
    detail: '업무포털 좌측 메뉴 [시선닷컴 정책서]에서 8대 도메인 기준을 상시 열람할 수 있습니다.',
  },
];
