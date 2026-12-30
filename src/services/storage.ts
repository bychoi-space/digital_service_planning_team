import type {
  User,
  TaskItem,
  TaskAttachment,
  TaskStatus,
  VacationItem,
  KpiItem,
  KpiQuarter,
  KpiCycleSchedule,
  KpiProcessStage,
  KpiQuarterlyCheckin,
  KpiPeerReview,
  KpiGrade,
  AuditLog,
  UserRole,
  KpiAccessRole,
  WorkInfoItem,
  OnboardingChecklistItem,
  OnboardingPhase,
  PolicyDomain,
  PolicyRuleRow,
  SisunPolicyItem,
  PublicAccessTabKey,
} from '../types';
import { getSupabaseClient, isSupabaseEnabled, SUPABASE_URL } from './supabase';
import {
  PUBLIC_ACCESS_CLOUD_RECORD_ID,
  PUBLIC_ACCESS_CLOUD_TITLE,
} from './publicAccessService';
import {
  canManageUserPermissions,
  isValidKpiAccessRole,
  KPI_ACCESS_ROLE_META,
  resolveDefaultOrgProfile,
  resolveKpiAccessRole,
} from '../constants/departments';
import {
  buildKpiCycleKey,
  computeDefaultKpiCycleSchedule,
  formatCycleFullLabel,
  resolveKpiPhaseAccess,
} from '../components/kpi/kpiSchedule';
import {
  STANDARD_KPI_TEMPLATES,
  buildAutoKpiDeterministicId,
  resolveCurrentQuarterFromDate,
  resolveKpiSlotIndex,
  resolveMemberDefaultTrack,
} from '../components/kpi/kpiShared';

const STORAGE_KEYS = {
  USERS: 'ds_planning_users_v2',
  TASKS: 'ds_planning_tasks_clean_v1',
  VACATIONS: 'ds_planning_vacations_clean_v1',
  KPIS: 'ds_planning_kpis_clean_v2',
  KPI_SCHEDULES: 'ds_planning_kpi_schedules_v2',
  AUDIT_LOGS: 'ds_planning_audit_logs_clean_v1',
  WORK_INFOS: 'ds_planning_work_infos_v1',
  ONBOARDING_ITEMS: 'ds_planning_onboarding_items_v3',
  POLICY_ITEMS: 'ds_planning_policy_items_v3',
  CURRENT_USER_ID: 'ds_planning_current_user_id_v2',
  CURRENT_USER_SNAPSHOT: 'ds_planning_current_user_snapshot_v2',
};

const WORK_INFO_CLOUD_RECORD_ID = 'sys-work-info-store-v1';
const KPI_CLOUD_RECORD_ID = 'sys-kpi-extended-store-v2';
const KPI_SCHEDULE_CLOUD_RECORD_ID = 'sys-kpi-schedule-store-v2';
const ONBOARDING_CLOUD_RECORD_ID = 'sys-onboarding-store-v3';
const POLICY_CLOUD_RECORD_ID = 'sys-policy-store-v3';

function resolveMemberDefaultTrackForStorage(name?: string | null): '기획' | '디자인' | '퍼블리싱' {
  const trimmed = String(name || '').trim();
  if (trimmed === '박수민') return '디자인';
  if (trimmed === '김리아') return '퍼블리싱';
  return '기획';
}

export const AUDIT_LOG_RETENTION_DAYS = 90;
export const AUDIT_LOG_MAX_COUNT = 300;

function isSystemAuditStoreRow(id?: string | null, entityTitle?: string | null): boolean {
  const cleanId = String(id || '');
  const cleanTitle = String(entityTitle || '');
  return (
    cleanId.startsWith('sys-') ||
    cleanId === WORK_INFO_CLOUD_RECORD_ID ||
    cleanId === ONBOARDING_CLOUD_RECORD_ID ||
    cleanId === POLICY_CLOUD_RECORD_ID ||
    cleanId === KPI_CLOUD_RECORD_ID ||
    cleanId === PUBLIC_ACCESS_CLOUD_RECORD_ID ||
    cleanTitle === 'WORK_INFO_STORE' ||
    cleanTitle === 'ONBOARDING_STORE' ||
    cleanTitle === 'POLICY_STORE' ||
    cleanTitle === 'KPI_EXTENDED_STORE' ||
    cleanTitle === PUBLIC_ACCESS_CLOUD_TITLE
  );
}

function isNoiseAuditLogRow(action?: string | null, entityType?: string | null): boolean {
  if (action === 'LOGIN') return true;
  if (entityType === 'onboarding' && action === 'STATUS_CHANGE') return true;
  return false;
}

const INITIAL_WORK_INFO_ITEMS: WorkInfoItem[] = [
  {
    id: 'winfo-1',
    category: '기본 사항',
    title: '시선 그룹웨어 (메신저, 메일, 일정)',
    content: 'https://gw.sisun.com/',
    note: '',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-2',
    category: '기본 사항',
    title: 'ERP, 나스 폴더 (공유폴더)',
    content: 'ID : 1260808\nPW : sisun65@@',
    note: '',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-3',
    category: '기본 사항',
    title: '디지털정보실 업무 담당자',
    content: 'ERP : 김현진 수석부장, 모세 과장\n그룹웨어 / 메신저 : 민상연 대리\n나스 : 김동혁 주임',
    note: '',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-4',
    category: '기본 사항',
    title: '와이파이',
    content:
      '1. 게스트 (손님용)\nsisun\nsisun1234\n* 인터넷만 가능\n\n2. 내부 업무용\nsisunin\nsisun12#$\n* 내부 : NAS, ERP 회의실에서 업무사용\n내부업무 접속 가이드 - Hiden 되어 있는 WiFi',
    note: '',
    sortOrder: 4,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-5',
    category: '기본 사항',
    title: '라이브 방송',
    content: '소스라이브',
    note: '',
    sortOrder: 5,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-6',
    category: '참고 정보',
    title: 'QA 서버 Front',
    content: 'https://qas.sisun.com/',
    note: '',
    sortOrder: 6,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
  {
    id: 'winfo-7',
    category: '참고 정보',
    title: 'QA 서버 Admin',
    content: 'https://qasadmin.sisun.com/',
    note: '',
    sortOrder: 7,
    createdBy: '최범열',
    createdAt: '2026-10-23T02:55:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-10-23T02:55:00.000Z',
  },
];

const INITIAL_ONBOARDING_ITEMS: OnboardingChecklistItem[] = [
  // --- 1일차 (출근 첫날) ---
  {
    id: 'onb-1',
    phase: 'day1',
    category: '인프라·권한',
    title: '사내 와이파이(sisunin) 및 네트워크 연결',
    description: '내부 업무용 와이파이 연결 후 사내망 접속 확인',
    ownerRole: '',
    linkLabel: '와이파이 정보',
    linkUrl: '#/work-info',
    completed: false,
    note: '',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-2',
    phase: 'day1',
    category: '인프라·권한',
    title: '시선 그룹웨어 로그인 및 메일·메신저 설정',
    description: '조직도 확인, 이메일 서명 및 메신저 프로필 설정',
    ownerRole: '',
    linkLabel: '그룹웨어',
    linkUrl: 'https://gw.sisun.com/',
    completed: false,
    note: '',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-3',
    phase: 'day1',
    category: '인프라·권한',
    title: 'ERP 및 공유폴더(나스) 접속 확인',
    description: '서비스기획팀 공유 문서함 및 산출물 폴더 접근 확인',
    ownerRole: '',
    linkLabel: '계정 정보',
    linkUrl: '#/work-info',
    completed: false,
    note: '',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-4',
    phase: 'day1',
    category: '협업 도구',
    title: '업무포털 계정 생성 및 팀 구성 파악',
    description: '기획 · 디자인 · 퍼블리싱 파트별 역할 및 담당 서비스 확인',
    ownerRole: '',
    linkLabel: '팀 안내',
    linkUrl: '#/overview',
    completed: false,
    note: '',
    sortOrder: 4,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-5',
    phase: 'day1',
    category: '협업 도구',
    title: '기획 워크스페이스 · 노션 · 피그마 · 테스트 서버 권한 확인',
    description: '기획서 작성 도구, 노션 과제 보드, 피그마 시안, 테스트 서버 접속 점검',
    ownerRole: '',
    linkLabel: '기획 워크스페이스',
    linkUrl: 'https://bychoi-space.github.io/workspace/index.html',
    completed: false,
    note: '',
    sortOrder: 5,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },

  // --- 1주차 (서비스·시스템 파악) ---
  {
    id: 'onb-6',
    phase: 'week1',
    category: '업무 절차',
    title: '서비스기획 5단계 업무 프로세스 숙지',
    description: '요구사항 접수 → 기획/설계 → 개발 협의 → 검수 → 배포 절차 파악',
    ownerRole: '',
    linkLabel: '업무 프로세스',
    linkUrl: '#/overview',
    completed: false,
    note: '',
    sortOrder: 6,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-7',
    phase: 'week1',
    category: '서비스·시스템',
    title: '자사몰(시선닷컴) 전시 · 상품 · 주문 화면 탐색',
    description: '기획전, 상품 상세, 장바구니·주문서 주요 화면 및 고객 동선 확인',
    ownerRole: '',
    linkLabel: '테스트몰(전시)',
    linkUrl: 'https://qas.sisun.com/',
    completed: false,
    note: '',
    sortOrder: 7,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-8',
    phase: 'week1',
    category: '서비스·시스템',
    title: '어드민(관리자) 주요 메뉴 및 운영 기능 파악',
    description: '상품 정렬, 프로모션 배너 관리, 주문·출고 관리 등 어드민 메뉴 구조 확인',
    ownerRole: '',
    linkLabel: '테스트 어드민',
    linkUrl: 'https://qasadmin.sisun.com/',
    completed: false,
    note: '',
    sortOrder: 8,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-9',
    phase: 'week1',
    category: '업무 절차',
    title: '최근 진행 과제 산출물(기획서 · 디자인 시안) 살펴보기',
    description: '업무 관리에 등록된 기존 과제의 기획서와 실제 반영 화면 비교',
    ownerRole: '',
    linkLabel: '업무 관리',
    linkUrl: '#/tasks',
    completed: false,
    note: '',
    sortOrder: 9,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },

  // --- 2주차 (협업·첫 과제 실습) ---
  {
    id: 'onb-10',
    phase: 'week2',
    category: '업무 절차',
    title: '기획 워크스페이스 화면설계서 작성법 실습',
    description: '화면 상태 정의, 정책 작성 및 업무포털·노션 링크 연결 실습',
    ownerRole: '',
    linkLabel: '기획 워크스페이스',
    linkUrl: 'https://bychoi-space.github.io/workspace/index.html',
    completed: false,
    note: '',
    sortOrder: 10,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-11',
    phase: 'week2',
    category: '협업 도구',
    title: '기획 · 디자인 · 퍼블리싱 파트 간 업무 연계 방식 숙지',
    description: '상위 기획 과제 등록 후 디자인·퍼블리싱 하위 작업 요청 및 시안 공유 방식 확인',
    ownerRole: '',
    linkLabel: '업무 관리',
    linkUrl: '#/tasks',
    completed: false,
    note: '',
    sortOrder: 11,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-12',
    phase: 'week2',
    category: '실무 과제',
    title: '첫 소규모 개선 과제 배정 및 화면설계서 초안 작성',
    description: '단일 화면 기능개선 과제를 배정받아 기획서 초안 작성 후 리뷰 진행',
    ownerRole: '',
    linkLabel: '업무 관리',
    linkUrl: '#/tasks',
    completed: false,
    note: '',
    sortOrder: 12,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-13',
    phase: 'week2',
    category: '서비스·시스템',
    title: '유관부서(사업부 · 온라인MD · 개발 · 물류/CS) 협업 창구 파악',
    description: '부서별 주요 요청 사항 및 협의 절차 확인',
    ownerRole: '',
    linkLabel: '팀 안내',
    linkUrl: '#/overview',
    completed: false,
    note: '',
    sortOrder: 13,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },

  // --- 3~4주차 (검수·배포·담당 배정) ---
  {
    id: 'onb-14',
    phase: 'week3_4',
    category: '실무 과제',
    title: '배정 과제 개발·퍼블리싱 협의 및 테스트 서버 검수',
    description: '테스트 서버 반영 내역 확인 및 예외 사항 검수·피드백',
    ownerRole: '',
    linkLabel: '테스트몰(전시)',
    linkUrl: 'https://qas.sisun.com/',
    completed: false,
    note: '',
    sortOrder: 14,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-15',
    phase: 'week3_4',
    category: '실무 과제',
    title: '운영 서버 배포 확인 및 결과 공유',
    description: '실서버 정상 동작 점검 및 요청 부서 안내 완료',
    ownerRole: '',
    linkLabel: '통합 일정',
    linkUrl: '#/schedule',
    completed: false,
    note: '',
    sortOrder: 15,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
  {
    id: 'onb-16',
    phase: 'week3_4',
    category: '실무 과제',
    title: '2027년 주요 개발과제 검토 및 담당 영역·KPI 수립',
    description: '연간 주요 과제 리스트 검토 후 주력 담당 영역 및 개인 목표 설정',
    ownerRole: '',
    linkLabel: 'KPI 관리',
    linkUrl: '#/kpi',
    completed: false,
    note: '',
    sortOrder: 16,
    createdBy: '최범열',
    createdAt: '2026-11-05T02:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-05T02:00:00.000Z',
  },
];

// 시선닷컴(https://sisun.com/) 실제 Front 운영 정책 시드 데이터 (7대 도메인 — 도메인 간/항목 내 중복 제거본)
const INITIAL_POLICY_ITEMS: SisunPolicyItem[] = [
  // =========================================================================
  // 1. 상품 (product) 도메인
  // =========================================================================
  {
    id: 'pol-prd-001',
    domain: 'product',
    code: 'POL-PRD-001',
    title: '상품 코드 및 판매 유형 구분',
    rules: [
      {
        id: 'r-prd-101',
        classification: '상품 코드(goodsCode)',
        ruleDetail: 'G + 등록연월일(YYYYMMDD) + 일련번호 5자리 (예: G2026090500011)',
        exceptionNote: '상세 URL 파라미터(/goods/view?goodsCode=...) 식별자',
      },
      {
        id: 'r-prd-102',
        classification: '정상 상품',
        ruleDetail: '당해 시즌 상품으로 브랜드관 메인 · NEW · 카테고리 매장 노출',
        exceptionNote: '브랜드 정책에 따라 일부 프로모션 제외 상품 지정 가능',
      },
      {
        id: 'r-prd-103',
        classification: '아울렛 상품',
        ruleDetail: '이월 시즌 할인가 적용 상품으로 [아울렛] 매장 및 검색 결과 노출',
        exceptionNote: '일반 할인쿠폰 적용 제외 (아울렛 전용 쿠폰만 허용)',
      },
      {
        id: 'r-prd-104',
        classification: '온라인 단독',
        ruleDetail: '온라인 전용 기획 상품으로 전용 카테고리 및 상품 카드 배지 노출',
        exceptionNote: '브랜드 EXCLUSIVE 전용 쿠폰 적용 가능',
      },
    ],
    frontScreenPath: 'https://sisun.com/goods/view?goodsCode=G2026090500011',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-prd-002',
    domain: 'product',
    code: 'POL-PRD-002',
    title: '상품 상세(PDP) 화면 구성 및 노출',
    rules: [
      {
        id: 'r-prd-201',
        classification: 'PC 상세 설명 접기/펼치기',
        ruleDetail: '상세 영역이 기준 높이를 초과하면 일부만 우선 노출하고 하단 그라데이션 및 [상품 정보 더보기] 버튼 제공',
        exceptionNote: '하단에 실측 사이즈 · 리뷰 · Q&A · 배송/교환 안내 탭 배치',
      },
      {
        id: 'r-prd-202',
        classification: '상 · 하단 운영 공지',
        ruleDetail: '어드민(BO)에 등록된 브랜드 공통 또는 상품별 공지를 상세 설명 최상단 · 최하단에 자동 바인딩',
        exceptionNote: '배송 지연, 소재 취급 주의사항 등 즉시 반영',
      },
      {
        id: 'r-prd-203',
        classification: '컬러 · 사이즈 옵션',
        ruleDetail: '컬러칩 클릭 시 연관 컬러 상품으로 전환하며, 사이즈별 실시간 재고 및 품절(SOLD OUT · 재입고 알림 신청) 표시',
        exceptionNote: '사이즈 탭 내 부위별 실측표 및 세탁법 필수 노출',
      },
      {
        id: 'r-prd-204',
        classification: '위시리스트 · 최근 본 상품',
        ruleDetail: '위시 버튼 클릭 시 관심상품 저장, 상세 진입 시 최근 본 상품 목록 최상단에 자동 기록',
        exceptionNote: '비회원 위시 클릭 시 로그인 화면으로 이동',
      },
    ],
    frontScreenPath: 'https://sisun.com/goods/view?goodsCode=G2026090500011',
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_dcuun',
    status: 'updated',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-prd-003',
    domain: 'product',
    code: 'POL-PRD-003',
    title: '물류센터 · 매장 이원화 재고 및 출고 리드타임',
    rules: [
      {
        id: 'r-prd-301',
        classification: '물류센터 재고 출고',
        ruleDetail: '결제 완료 후 1~2영업일 이내 출고',
        exceptionNote: '주말 · 공휴일 제외',
      },
      {
        id: 'r-prd-302',
        classification: '오프라인 매장 수급 출고',
        ruleDetail: '물류센터 재고 소진 시 전국 매장 재고를 수급 · 검수하여 발송 (5~10영업일 소요)',
        exceptionNote: '영업시간 72시간 미출고 시 출고 지연 안내 발송 (알림톡 정책 참조)',
      },
      {
        id: 'r-prd-303',
        classification: '실재고 부재 품절 취소',
        ruleDetail: '매장 진열 상품 불량 판정 또는 오프라인 동시 판매로 재고 확보 불가 시 품절 취소 및 전액 환불',
        exceptionNote: '품절 취소 안내 발송 및 환불 소요 기준은 알림톡 정책 참조',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/faq',
    status: 'active',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 2. 회원 (member) 도메인
  // =========================================================================
  {
    id: 'pol-mem-001',
    domain: 'member',
    code: 'POL-MEM-001',
    title: '신규 가입 및 APP 첫 로그인 혜택',
    rules: [
      {
        id: 'r-mem-101',
        classification: '신규 가입 정상 쿠폰',
        ruleDetail: '전 브랜드 정상 상품 10% 할인 쿠폰 1장 자동 발급',
        exceptionNote: '일부 기획 상품 제외',
      },
      {
        id: 'r-mem-102',
        classification: '신규 가입 EXCLUSIVE 쿠폰',
        ruleDetail: 'E.B.M · IT MICHAA 온라인 단독 10% 할인 쿠폰 각 2장 자동 발급',
      },
      {
        id: 'r-mem-103',
        classification: '생일 축하 쿠폰',
        ruleDetail: '등록된 생일 기준 10,000원 금액권 1장 발급',
        exceptionNote: '마이페이지 > 쿠폰함에서 확인',
      },
      {
        id: 'r-mem-104',
        classification: 'APP 첫 로그인 리워드',
        ruleDetail: '모바일 APP 설치 후 최초 로그인 시 10% 할인 쿠폰 1장 + 3,000 마일리지 지급',
        exceptionNote: 'ID당 1회 한정',
      },
    ],
    frontScreenPath: 'https://sisun.com/about/gradeText',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-mem-002',
    domain: 'member',
    code: 'POL-MEM-002',
    title: '6단계 멤버십 등급 산정 및 혜택',
    rules: [
      {
        id: 'r-mem-201',
        classification: '정기 산정 기준',
        ruleDetail: '연 4회(1·4·7·10월 1일) 산정 — 전월 15일까지 최근 1년 주문 중 전월 말일까지 [구매확정]된 실결제 합산액 기준',
        exceptionNote: '결제완료 · 배송중 주문은 차기 분기 반영, 승급 쿠폰은 분기 초일 자동 발급',
      },
      {
        id: 'r-mem-202',
        classification: 'FAMILY · SILVER',
        ruleDetail: '• FAMILY (50만원 미만): 신규 가입 웰컴 쿠폰팩\n• SILVER (50만원 이상 ~ 100만원 미만): 정상 10% 1장, 아울렛 5% 1장, 1만원권 1장',
      },
      {
        id: 'r-mem-203',
        classification: 'GOLD · VIP',
        ruleDetail: '• GOLD (100만원 이상 ~ 300만원 미만): 정상 10% 2장, 아울렛 5% 1장, 2만원권 1장\n• VIP (300만원 이상 ~ 500만원 미만): 정상 15% 1장 · 10% 2장, 아울렛 5% 2장, 3만원권 1장, 무료반품 분기 1장',
      },
      {
        id: 'r-mem-204',
        classification: 'PRESTIGE · PLATINUM',
        ruleDetail: '• PRESTIGE (500만원 이상 ~ 1,000만원 미만): 상시 5% 할인, 정상 15% 2장 · 10% 3장, 아울렛 5% 3장, 5만원권 1장, 무료반품 분기 2장\n• PLATINUM (1,000만원 이상): 상시 7% 할인, 정상 20% 1장 · 15% 2장 · 10% 3장, 아울렛 5% 3장, 10만원권 1장, 무료반품 분기 3장',
      },
    ],
    frontScreenPath: 'https://sisun.com/about/gradeText',
    status: 'active',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-mem-003',
    domain: 'member',
    code: 'POL-MEM-003',
    title: '쿠폰 · 마일리지 사용 제한 및 유효기간',
    rules: [
      {
        id: 'r-mem-301',
        classification: '쿠폰 · 마일리지 택1 적용',
        ruleDetail: '주문서에서 할인 쿠폰과 마일리지는 동시 사용 불가',
        exceptionNote: '쿠폰 선택 시 마일리지 입력 비활성화(초기화)',
      },
      {
        id: 'r-mem-302',
        classification: '쿠폰별 유효기간',
        ruleDetail: '• 등급 · 웰컴 쿠폰: 발급일로부터 3개월 후 자동 소멸\n• SMS 수신동의 쿠폰: 매월 1회 발급, 당월 말일(23:59:59) 소멸',
        exceptionNote: '일반 할인쿠폰은 아울렛 · 특가 상품 제외',
      },
      {
        id: 'r-mem-303',
        classification: '취소 · 반품 시 복원',
        ruleDetail: '취소 · 반품 완료 시점에 잔여 유효기간이 남아 있는 쿠폰만 자동 복원',
        exceptionNote: '유효기간 만료 쿠폰은 소멸 처리 (재발급 불가)',
      },
    ],
    frontScreenPath: 'https://sisun.com/about/gradeText',
    status: 'active',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 3. 주문 (order) 도메인
  // =========================================================================
  {
    id: 'pol-ord-001',
    domain: 'order',
    code: 'POL-ORD-001',
    title: '무료배송 및 복수 상품 부분 선출고',
    rules: [
      {
        id: 'r-ord-101',
        classification: '초도 배송비 · 택배사',
        ruleDetail: '구매 금액 · 수량 무관 전 상품 무료배송 (CJ대한통운)',
        exceptionNote: '변심 반품 · 교환 운임은 클레임 정책 기준 적용',
      },
      {
        id: 'r-ord-102',
        classification: '복수 상품 부분 선출고',
        ruleDetail: '단일 주문 내 복수 상품 결제 시 물류센터 확보 상품부터 우선 개별 출고',
        exceptionNote: '매장 수급 상품은 준비 완료 시 별도 송장으로 순차 발송 (추가 운임 당사 부담)',
      },
      {
        id: 'r-ord-103',
        classification: '희망 배송일 미지원',
        ruleDetail: '특정일 도착 지정 예약 불가',
        exceptionNote: '배송 메모 기재 시 택배 기사 전달 사항으로만 표기',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/faq',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-ord-002',
    domain: 'order',
    code: 'POL-ORD-002',
    title: '단일 배송지 및 주문 단계별 주소 변경',
    rules: [
      {
        id: 'r-ord-201',
        classification: '단일 배송지 지정',
        ruleDetail: '주문번호당 배송지 1곳만 지정 가능',
        exceptionNote: '다중 배송지 발송 희망 시 주문을 분리하여 결제',
      },
      {
        id: 'r-ord-202',
        classification: '[결제완료] · [출고지정]',
        ruleDetail: '마이페이지 > 주문/배송 조회에서 [배송지 변경]으로 수령인 · 주소 직접 수정 가능',
      },
      {
        id: 'r-ord-203',
        classification: '[출고준비중]',
        ruleDetail: '프론트 직접 변경 불가 (버튼 비활성화), 고객센터 · 1:1 문의로 변경 가능 여부 확인',
        exceptionNote: '현장 패킹 · 송장 출력 완료 시 변경 불가',
      },
      {
        id: 'r-ord-204',
        classification: '[배송중] · [배송완료]',
        ruleDetail: '택배사 집하 완료 단계로 배송지 변경 불가',
        exceptionNote: '주소 오기재 · 수취인 부재 반송 시 발생 운임 고객 부담',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/faq',
    status: 'active',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-ord-003',
    domain: 'order',
    code: 'POL-ORD-003',
    title: '결제 제휴 프로모션 및 제3자 정보제공 동의',
    rules: [
      {
        id: 'r-ord-301',
        classification: '결제 수단 프로모션',
        ruleDetail: '결제 수단 선택 영역에 카드사(삼성 LINK · BC 마이태그 등) 및 간편결제(PAYCO 등) 혜택 조건 · 기간 명시',
        exceptionNote: '기간 종료 시 자동 미노출',
      },
      {
        id: 'r-ord-302',
        classification: '개인정보 제3자 제공 동의',
        ruleDetail: '외부 브랜드 제휴 경품 · 혜택 대상 주문 시 하단 약관 영역에 제공받는 자 · 목적 · 항목 · 보유기간 조건부 노출',
        exceptionNote: '동의 체크 후 결제 가능 (전문 팝업 제공)',
      },
    ],
    frontScreenPath: 'https://sisun.com/order/cart',
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_3597n',
    status: 'updated',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 4. 전시 (display) 도메인
  // =========================================================================
  {
    id: 'pol-dsp-001',
    domain: 'display',
    code: 'POL-DSP-001',
    title: '브랜드관 스위처 및 전시 카테고리 체계',
    rules: [
      {
        id: 'r-dsp-101',
        classification: '브랜드관 스위처',
        ruleDetail: 'GNB 상단에서 통합몰(SISUN.COM) 및 개별 브랜드관(E.B.M · MICHAA · IT MICHAA) 전환',
        exceptionNote: '선택 브랜드 기준으로 메인 배너 · 카테고리 · 베스트 랭킹 연동',
      },
      {
        id: 'r-dsp-102',
        classification: '상품 카테고리 (upperCateCode)',
        ruleDetail: '아우터(9801) · 원피스(9802) · 상의(9803) · 니트(9804) · 하의(9805) · 데님(9806) · UNI · ACC(9807) 및 하위 중분류 2뎁스 구성',
        exceptionNote: '대분류 진입 시 [전체] 기본 선택 및 중분류 탭 제공',
      },
      {
        id: 'r-dsp-103',
        classification: '특수 · 콘텐츠 매장',
        ruleDetail: '상품형(NEW · BEST · 온라인 단독 · 아울렛) 및 콘텐츠형(룩북/캠페인 · LIVE · 기획전/이벤트) 매장 운영',
        exceptionNote: 'GNB 구분선 우측에 콘텐츠형 매장 배치',
      },
    ],
    frontScreenPath: 'https://sisun.com/',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-dsp-002',
    domain: 'display',
    code: 'POL-DSP-002',
    title: '기획전 · 룩북 · LIVE 전시 운영',
    rules: [
      {
        id: 'r-dsp-201',
        classification: '기획전 목록 · 배너',
        ruleDetail: '통합 기획전(/event/intgr/promotion) 상단 히어로 배너 및 진행중 그리드 카드 노출, 브랜드별 필터 제공',
        exceptionNote: '전시 기간 외 기획전 자동 제외',
      },
      {
        id: 'r-dsp-202',
        classification: '기획전 상세 상품 그룹',
        ruleDetail: '하단 테마별 상품 그룹(탭/앵커) 구성 및 어드민 지정순 · 신상품순 · 판매순 · 가격순 정렬 지원',
        exceptionNote: '품절 상품 하단 이동 · 품절 표시 설정 연동',
      },
      {
        id: 'r-dsp-203',
        classification: 'LIVE · 룩북 상품 매핑',
        ruleDetail: '소스라이브 연동 생방송 · VOD 플레이어 및 룩북 화보 상세에 착용 · 소개 상품 목록 즉시 구매 연동',
      },
    ],
    frontScreenPath: 'https://sisun.com/event/intgr/promotion',
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_523an',
    status: 'updated',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 5. 클레임 (claim) 도메인
  // =========================================================================
  {
    id: 'pol-clm-001',
    domain: 'claim',
    code: 'POL-CLM-001',
    title: '반품 · 교환 기한 및 자동 구매확정',
    rules: [
      {
        id: 'r-clm-101',
        classification: '접수 가능 기한',
        ruleDetail: '[배송완료]일로부터 7일 이내 마이페이지 > 주문/배송 조회에서 직접 신청',
        exceptionNote: '신청 즉시 CJ대한통운 자동 수거 예약',
      },
      {
        id: 'r-clm-102',
        classification: '자동 구매확정',
        ruleDetail: '배송완료 후 7일 경과 시 클레임 미접수 건 자동 [구매확정] 전환',
        exceptionNote: '구매확정 후 프론트 반품 · 교환 신청 비활성화',
      },
      {
        id: 'r-clm-103',
        classification: '검수 반품 불가 사유',
        ruleDetail: '고객 귀책 상품 훼손 · 세탁 · 수선 · 착용 흔적(향수/화장품 오염) 또는 택(Tag) · 라벨 · 전용 패키지/옷걸이 분실 · 훼손 건',
        exceptionNote: '입고 검수 불가 판정 시 안내 후 착불 반송',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/customerCenter',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-clm-002',
    domain: 'claim',
    code: 'POL-CLM-002',
    title: '반품 · 교환 배송비 및 합포장 정산',
    rules: [
      {
        id: 'r-clm-201',
        classification: '변심 반품 · 교환 배송비',
        ruleDetail: '단순 변심(사이즈 · 컬러 변경 등) 시 왕복 배송비 5,000원 부과 (환불금 차감 또는 선결제)',
        exceptionNote: '상품 불량 · 오배송 귀책 시 당사 부담',
      },
      {
        id: 'r-clm-202',
        classification: '무료반품 쿠폰 적용',
        ruleDetail: 'VIP 이상 회원 무료반품 쿠폰 선택 시 변심 반품 배송비 면제',
        exceptionNote: '등급별 분기 지급 매수는 멤버십 등급 정책 기준',
      },
      {
        id: 'r-clm-203',
        classification: '합포장 반품 정산',
        ruleDetail: '동일 주문 내 복수 상품을 개별 반품 신청하더라도 1박스 합포장 입고 · 검수 완료 시 5,000원(1건)만 차감',
        exceptionNote: '개별 박스로 분리 발송하여 복수 송장 발생 시 실발생 건수 차감',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/customerCenter',
    status: 'active',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-clm-003',
    domain: 'claim',
    code: 'POL-CLM-003',
    title: '상품 수선(AS) 접수 및 처리',
    rules: [
      {
        id: 'r-clm-301',
        classification: '접수 채널',
        ruleDetail: '1:1 문의 · 고객센터 상담 접수 또는 전국 브랜드 오프라인 매장 방문 접수',
        exceptionNote: '기장 수선 등 체형 맞춤 수선은 온라인 접수 불가',
      },
      {
        id: 'r-clm-302',
        classification: '소요 기간 · 비용',
        ruleDetail: '본사 수선실 입고 후 평균 2주 소요, 수선 범위 · 부자재 교체 여부에 따라 유상 비용 및 왕복 택배비 발생',
        exceptionNote: '원단 · 부자재 소진으로 수선 불가 시 해피콜 안내',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/faq',
    status: 'active',
    sortOrder: 3,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 6. 검색 (search) 도메인
  // =========================================================================
  {
    id: 'pol-src-001',
    domain: 'search',
    code: 'POL-SRC-001',
    title: '통합 검색 레이어 및 키워드 노출',
    rules: [
      {
        id: 'r-src-101',
        classification: '브랜드 범위 선택',
        ruleDetail: '검색 레이어 상단에서 통합(전체) 또는 개별 브랜드 범위를 지정하여 검색',
        exceptionNote: '진입 중인 브랜드관 컨텍스트 연동',
      },
      {
        id: 'r-src-102',
        classification: '최근 검색어',
        ruleDetail: '브라우저 스토리지 기반 최근 검색 키워드 노출 및 개별 삭제(X) · [전체삭제] 지원',
        exceptionNote: '내역 부재 시 안내 문구 노출',
      },
      {
        id: 'r-src-103',
        classification: '추천(#해시태그) · 인기 검색어',
        ruleDetail: '어드민(BO) 설정 추천 해시태그 및 인기 검색어 순위 목록 노출, 클릭 시 검색 결과 즉시 이동',
      },
    ],
    frontScreenPath: 'https://sisun.com/',
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_dcuun',
    status: 'updated',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-src-002',
    domain: 'search',
    code: 'POL-SRC-002',
    title: '검색 결과(SRP) 필터 · 정렬 · 무결과 처리',
    rules: [
      {
        id: 'r-src-201',
        classification: '다중 상세 필터',
        ruleDetail: '브랜드 · 카테고리 · 컬러칩 · 사이즈 · 가격 구간 · 품절 제외 필터 조합 지원',
        exceptionNote: '선택 조건 상단 칩 표시 및 [초기화] 일괄 해제 제공',
      },
      {
        id: 'r-src-202',
        classification: '정렬 기준',
        ruleDetail: '신상품순 · 판매인기순 · 낮은가격순 · 높은가격순 · 할인율순',
        exceptionNote: '필터 변경 시 선택된 정렬 유지',
      },
      {
        id: 'r-src-203',
        classification: '검색 결과 0건 화면',
        ruleDetail: '검색어 확인 안내 문구와 함께 추천 해시태그 및 베스트 상품 대체 노출',
      },
    ],
    frontScreenPath: 'https://sisun.com/',
    status: 'active',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 7. 공통 (common) 도메인
  // =========================================================================
  {
    id: 'pol-cmn-001',
    domain: 'common',
    code: 'POL-CMN-001',
    title: '헤더(GNB) 유틸리티 · 다국어 · 푸터 고지',
    rules: [
      {
        id: 'r-cmn-101',
        classification: '상단 유틸리티 바',
        ruleDetail: '인증 메뉴(로그인/회원가입 ↔ 마이페이지/로그아웃), 위시리스트, 최근본상품 레이어, 주문/배송 조회, 검색, 장바구니 수량 배지 제공',
      },
      {
        id: 'r-cmn-102',
        classification: '다국어 전환',
        ruleDetail: '헤더 우측 상단 선택기로 한국어 · 영어(EN) · 중국어(CN) 스토어 전환',
      },
      {
        id: 'r-cmn-103',
        classification: '푸터 법적 고지 · 채널',
        ruleDetail: '사업자 정보, 이용약관, 개인정보처리방침(강조), 사업자정보확인, 지급보증(에스크로) 및 공식 SNS(Instagram · YouTube · Kakao) 링크 노출',
        exceptionNote: '약관 · 개인정보처리방침 버전별 이력 열람 제공',
      },
    ],
    frontScreenPath: 'https://sisun.com/',
    status: 'active',
    sortOrder: 1,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },
  {
    id: 'pol-cmn-002',
    domain: 'common',
    code: 'POL-CMN-002',
    title: 'APP 설치 문자 발송 · 고객센터 · 공통 스크립트',
    rules: [
      {
        id: 'r-cmn-201',
        classification: 'APP 설치 URL 문자 발송',
        ruleDetail: '입력 휴대폰 번호는 발송 후 즉시 파기(서버 미저장)하며, 동일 번호 1일 최대 5회 발송 제한',
        exceptionNote: '일회성 발송으로 별도 수집 동의 불요',
      },
      {
        id: 'r-cmn-202',
        classification: '고객센터 운영',
        ruleDetail: '대표번호 1644-0107 / 평일 09:30~17:00 (점심 12:30~14:00, 주말 · 공휴일 휴무) / 실시간 톡 · 1:1 문의 · FAQ 운영',
      },
      {
        id: 'r-cmn-203',
        classification: '공통 트래킹 · 개인화',
        ruleDetail: 'GTM(GTM-K6F323H) 및 Groobee 스크립트 공통 탑재 — 조회 · 장바구니 · 구매 이벤트 기반 개인화 추천 노출',
        exceptionNote: '페이지별 Groobee 표준 메타태그 적용',
      },
    ],
    frontScreenPath: 'https://sisun.com/cs/customerCenter',
    status: 'active',
    sortOrder: 2,
    createdBy: '최범열',
    createdAt: '2026-11-09T09:00:00.000Z',
    updatedBy: '최범열',
    updatedAt: '2026-11-09T09:00:00.000Z',
  },

  // =========================================================================
  // 8. 알림톡 (alimtalk) 도메인 — 워크스페이스 p_s8y4x (TO-BE 기준 및 전문 반영)
  // =========================================================================
  {
    id: 'pol-alt-001',
    domain: 'alimtalk',
    code: 'POL-ALT-001',
    title: '주문 · 클레임 알림톡 공통 발송 원칙',
    rules: [
      {
        id: 'r-alt-101',
        classification: '정보성 메시지 발송 대상',
        ruleDetail: '문자 · 카카오톡 마케팅 수신동의 여부와 무관하게 필수 발송 (주문 · 배송 · 클레임 안내 = 정보성 메시지)',
      },
      {
        id: 'r-alt-102',
        classification: '발송 채널 · 대체발송',
        ruleDetail: '1순위 카카오톡 알림톡 1건 발송 → 실패 시 2순위 LMS 자동 대체 발송 (알림톡 → LMS)',
        exceptionNote: '배송완료(075) · 관리자 품절취소(032·033)는 LMS 단독 발송, 구매확정은 크리마 솔루션 발송',
      },
    ],
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_s8y4x',
    status: 'updated',
    sortOrder: 1,
    createdBy: '고범곤',
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedBy: '고범곤',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
  {
    id: 'pol-alt-002',
    domain: 'alimtalk',
    code: 'POL-ALT-002',
    title: '주문접수 · 결제완료 · 상품준비중 발송 기준',
    rules: [
      {
        id: 'r-alt-201',
        classification: '[주문접수] 무통장입금 주문\n(SMS_MSG_071)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 주문 완료 즉시\n\n#{이름} 고객님, 무통장 입금 주문 내역입니다.\n●은행명 : #{은행명}\n●계좌번호 : #{계좌번호}\n●입금액 : #{입금액}\n●입금기한 : #{입금기한}\n●주문번호 : #{주문번호}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n입금 기한 이후에는 주문이 자동 취소되오니 기한 내 입금해 주세요. 주문해 주셔서 감사합니다.',
        exceptionNote: '관리자 대리 · 수기 주문 생성 없음',
      },
      {
        id: 'r-alt-202',
        classification: '[결제완료] 카드결제 완료\n(SMS_MSG_070)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 결제 완료 즉시\n\n#{이름} 고객님의 주문 내역입니다.\n●결제금액 : #{결제금액}\n●주문번호 : #{주문번호}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n소중한 주문이 정상적으로 접수되었습니다.',
        exceptionNote:
          '• 개별결제 결제완료 시 미발송 (카드 · 무통장 공통)\n• 반품 · 교환 배송비 결제는 결제완료 안내 없이 반품 · 교환 접수 알림톡만 발송',
      },
      {
        id: 'r-alt-203',
        classification: '[결제완료] 무통장 입금 확인\n(SMS_MSG_072)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · PG 가상계좌 입금 통보 수신 즉시\n\n#{이름} 고객님, 무통장 입금이 확인되었습니다.\n●무통장 입금액 : #{입금액}\n●주문번호 : #{주문번호}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n주문해 주셔서 감사합니다.',
        exceptionNote: '관리자 수동 입금확인 처리 시 미발송 (PG 자동 통보 전용)',
      },
      {
        id: 'r-alt-204',
        classification: '[상품준비중] 상태 변경',
        ruleDetail: '별도 안내 미발송',
      },
      {
        id: 'r-alt-205',
        classification: '[상품준비중] 출고 지연\n(SMS_MSG_053)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 매일 18:00 배치 (결제 후 휴무일 제외 영업시간 72시간 경과 미출고 건)\n\n고객님, 안녕하세요!\n주문하신 상품이 재고 확보중으로 출고가 늦어지고 있어 안내 드립니다.\n●상품명 : @상품명...\n●주문번호 : @주문번호\n상품이 입고되는대로 최대한 빨리 보내드리겠습니다.\n고객님의 양해 부탁 드립니다.',
        exceptionNote: '어드민(BO) 수동 발송 메뉴 · 버튼 없음 (시스템 배치 전용)',
      },
    ],
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_s8y4x',
    status: 'updated',
    sortOrder: 2,
    createdBy: '고범곤',
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedBy: '고범곤',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
  {
    id: 'pol-alt-003',
    domain: 'alimtalk',
    code: 'POL-ALT-003',
    title: '배송중 · 배송완료 · 구매확정 발송 기준',
    rules: [
      {
        id: 'r-alt-301',
        classification: '[배송중] 송장 등록 · 출고\n(SMS_MSG_074 · 046)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 송장 등록(출고) 즉시 (자사몰 074 / 패밀리몰 046)\n\n#{이름} 고객님의 주문 상품이 출고되었습니다.\n●택배사 : #{택배사명}\n●송장번호 : #{송장번호}\n●배송지 : #{주소1}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●주문번호 : #{주문번호}\n배송 조회는 출고 당일 야간부터 조회 가능합니다.\n주문해주셔서 감사합니다.',
        exceptionNote: '어드민 송장출력 · 스캔출고 · POS 송장출력 · 엑셀 일괄 송장 등록 시 발송',
      },
      {
        id: 'r-alt-302',
        classification: '[배송완료] 구매확정 요청\n(SMS_MSG_075)',
        ruleDetail:
          '발송: LMS 단독 · 매시 30분 CJ대한통운 배송완료 수신 적재 → 익일 발송 (발송 직전 주문 상태 재조회)\n\n#{이름} 고객님의 주문 상품이 배송 완료되었습니다.\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●주문번호 : #{주문번호}\n지금 바로 구매를 확정해주세요.\n※ 유의사항\n구매확정 시 주문이 최종 완료됩니다.\n배송완료 후 7일이 지나면 자동 구매확정 및 마일리지가 지급됩니다.\n구매확정 이후에는 반품/교환이 불가하니 유의해 주세요.',
        exceptionNote:
          '• 발송 직전 재조회 시 [배송완료](구매확정 전) 상태이며 취소 · 반품 · 교환 접수가 없는 건만 발송 (불충족 시 제외 및 이력 기록)\n• 관리자 수동 배송완료 처리 시 미발송',
      },
      {
        id: 'r-alt-303',
        classification: '[구매확정] 고객 · 자동 확정',
        ruleDetail: '자사 미발송 — 크리마(crema) 리뷰 솔루션에서 대체 발송',
        exceptionNote: '발송 조건 및 템플릿은 크리마 어드민(admin.cre.ma)에서 설정',
      },
    ],
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_s8y4x',
    status: 'updated',
    sortOrder: 3,
    createdBy: '고범곤',
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedBy: '고범곤',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
  {
    id: 'pol-alt-004',
    domain: 'alimtalk',
    code: 'POL-ALT-004',
    title: '주문 취소 · 품절 취소 발송 기준',
    rules: [
      {
        id: 'r-alt-401',
        classification: '[취소완료] 고객 주문 취소\n(SMS_MSG_073)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 취소 완료 즉시 (전체 · 부분 취소)\n\n#{이름} 고객님, 주문이 취소되었습니다.\n●주문번호 : #{주문번호}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●취소금액 : #{주문금액}',
        exceptionNote: '프론트(FO) 고객 직접 취소 시에만 발송, 관리자 일반 취소(전체 · 선택주문취소) 시 미발송',
      },
      {
        id: 'r-alt-402',
        classification: '[취소완료] 관리자 품절취소 · 카드\n(SMS_MSG_032)',
        ruleDetail:
          '발송: LMS 단독 · 관리자 품절취소 처리 즉시\n\n안녕하세요 고객님. @브랜드입니다.\n구매하신 상품 품절로 주문이 자동 취소되어 안내 드립니다.\n주문번호: @주문번호\n상품명: @상품명\n주문확인: @경로\n품절로 인해 불편을 드린 점 대단히 죄송합니다.\n환불에 따른 취소 및 한도복구가 카드사에 따라 영업일기준 최대 4~5일정도 소요될 수 있습니다.\n더 나은 서비스로 고객님의 즐거운 쇼핑을 위해 노력하는 @브랜드가 되겠습니다.',
        exceptionNote: '어드민 주문 상세 [품절전체취소] · [선택품절취소] 수동 처리 시 발송 (자동 품절취소 없음)',
      },
      {
        id: 'r-alt-403',
        classification: '[취소완료] 관리자 품절취소 · 무통장\n(SMS_MSG_033)',
        ruleDetail:
          '발송: LMS 단독 · 관리자 품절취소 처리 즉시\n\n안녕하세요 고객님. @브랜드입니다.\n구매하신 상품 품절로 주문이 취소되어 안내 드립니다.\n주문번호: @주문번호\n상품명: @상품명\n환불계좌 : @계좌번호 (@예금주명)\n주문확인: @경로\n품절로 인해 불편을 드린 점 대단히 죄송합니다.\n환불은 취소후 익일 등록해 주신 환불 계좌로 송금됩니다.\n(단, 익일이 주말 혹은 휴일인 경우 다음 영업일에 송금됩니다.)\n더 나은 서비스로 고객님의 즐거운 쇼핑을 위해 노력하는 @브랜드가 되겠습니다.',
        exceptionNote: '어드민 품절취소 처리 건 중 무통장입금 결제 주문 대상',
      },
    ],
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_s8y4x',
    status: 'updated',
    sortOrder: 4,
    createdBy: '고범곤',
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedBy: '고범곤',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
  {
    id: 'pol-alt-005',
    domain: 'alimtalk',
    code: 'POL-ALT-005',
    title: '반품 · 교환 발송 기준',
    rules: [
      {
        id: 'r-alt-501',
        classification: '[반품접수] 수거 요청\n(SMS_MSG_076)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 반품 신청 즉시\n\n#{이름} 고객님의 반품 접수가 완료되었습니다.\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●주문번호 : #{주문번호}\n●주소 : #{회수지 상세주소1까지}\n●성함 : #{반품하시는 분}\n●전화번호 : #{휴대전화번호}\n택배 수거 요청이 접수되어 위 주소로 반품 회수가 진행됩니다.\n지역별 택배사 상황에 따라 1~3일 정도 소요될 수 있습니다.\n회수 후 상품 검수 완료까지 시간이 소요될 수 있습니다.',
        exceptionNote: '• 관리자 대리 접수 시 전체반품만 발송 (부분반품 미발송)\n• 반품 철회 안내 알림톡 없음',
      },
      {
        id: 'r-alt-502',
        classification: '[반품접수] 직접 발송\n(SMS_MSG_077)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 반품 신청 즉시\n\n#{이름} 고객님의 반품 접수가 완료되었습니다.\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●주문번호 : #{주문번호}\n●반품지 주소 : 경기도 용인시 처인구 남사면 봉명리 676-2 (주)시선인터내셔널 물류센터\n직접 발송으로 반품접수를 하셨으므로 반품 상품을 직접 택배 접수를 하여 발송해 주셔야 합니다.\n수거요청으로 변경하시려면 고객센터(1644-0107)로 문의 주세요.',
        exceptionNote: '관리자 대리 부분반품 및 반품 철회 시 미발송',
      },
      {
        id: 'r-alt-503',
        classification: '[반품완료] 회수 컨펌 · 환불 접수\n(SMS_MSG_078)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 반품완료(회수컨펌) 처리 즉시\n\n#{이름} 고객님의 반품이 완료되었습니다.\n●주문상품 : #{상품명}... #{색상명}#{상품사이즈} (총#{상품개수}개)\n●주문번호 : #{주문번호}\n결제 취소가 접수되었으며, 환불 진행은 카드 5~7일, 무통장 1~2일 정도 소요됩니다. (영업일 기준)',
      },
      {
        id: 'r-alt-504',
        classification: '[교환접수] 수거 요청\n(SMS_MSG_079)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 교환 신청 즉시\n\n#{이름} 고객님의 교환 신청이 접수되었습니다.\n●주문상품 : #{상품명}...\n●교환정보 : #{색상} / #{옵션}\n●주문번호 : #{주문번호}\n●주소 : #{회수지 상세주소1까지}\n●성함 : #{반품하시는 분}\n●전화번호 : #{휴대전화번호}\n●수령지 정보 : #{수령지 상세주소1까지}\n●성함 : #{받는 분}\n●전화번호 : #{받는분 휴대전화번호}\n택배 수거 요청이 접수되어 위 주소로 반품 회수가 진행됩니다.\n지역별 택배사 상황에 따라 1~3일 정도 소요될 수 있습니다.\n교환 상품 회수 및 변경 상품 발송에 시간이 소요될 수 있습니다.\n감사합니다.',
        exceptionNote: '• 관리자 대리 접수 시 미발송\n• 교환 철회 안내 알림톡 없음',
      },
      {
        id: 'r-alt-505',
        classification: '[교환접수] 직접 발송\n(SMS_MSG_080)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 교환 신청 즉시\n\n#{이름} 고객님의 교환 신청이 접수되었습니다.\n●주문상품 : #{상품명}...\n●교환정보 : #{색상} / #{옵션}\n●주문번호 : #{주문번호}\n●수령지 정보 : #{수령지 상세주소1까지}\n●성함 : #{받는 분}\n●전화번호 : #{받는분 휴대전화번호}\n직접 발송으로 교환접수를 하셨으므로 교환 상품을 직접 택배 접수를 하여 발송해 주셔야 합니다.\n수거 요청으로 변경하시려면 고객센터(1644-0107)로 문의 주시기 바랍니다.\n교환 상품 회수 및 변경 상품 발송에 시간이 소요될 수 있습니다.\n감사합니다.',
        exceptionNote: '관리자 대리 접수 및 교환 철회 시 미발송',
      },
      {
        id: 'r-alt-506',
        classification: '[교환배송중] 교환 상품 출고\n(SMS_MSG_081)',
        ruleDetail:
          '발송: 1순위 알림톡 / 2순위 LMS · 교환 상품 출고 즉시\n\n#{이름} 고객님의 교환 요청 상품이 출고되었습니다.\n●택배사 : #{택배사명}\n●송장번호 : #{송장번호}\n●배송지 : #{주소1}\n●주문상품 : #{상품명}... (총#{상품개수}개)\n●주문번호 : #{주문번호}\n배송조회는 출고당일 야간부터 가능합니다.\n감사합니다.',
      },
    ],
    workspaceUrl: 'https://bychoi-space.github.io/workspace/viewer.html?project=p_s8y4x',
    status: 'updated',
    sortOrder: 5,
    createdBy: '고범곤',
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedBy: '고범곤',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
];

// 안전한 JSON 파싱 유틸리티 (무오류 원칙 준수)
function safeJsonParse<T>(jsonString: string | null, fallback: T): T {
  if (!jsonString) return fallback;
  try {
    const parsed = JSON.parse(jsonString);
    return (parsed ?? fallback) as T;
  } catch (error) {
    console.error('Storage JSON parse error:', error);
    return fallback;
  }
}

// 안전한 고유 ID 생성기
export function generateUniqueId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 7);
  return `${prefix}-${timestamp}-${randomStr}`;
}

// 로컬 타임존 기준 오늘 날짜 문자열(YYYY-MM-DD) 반환 헬퍼
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 시작일·마감일 기준 진행 상태 자동 산출 헬퍼
// - 시작일과 마감일이 모두 비어있으면(null/빈 값): 기존 상태(fallbackStatus) 유지 (기본 'backlog')
// - 시작일이 도래하지 않았으면 (today < startDate): 'backlog' (대기)
// - 시작일과 마감일 사이면 (startDate <= today <= dueDate): 'in_progress' (진행중)
// - 마감일이 지나면 (today > dueDate): 'done' (완료)
export function computeTaskStatusByDates(
  startDate?: string | null,
  dueDate?: string | null,
  referenceDate: string = getTodayDateString(),
  fallbackStatus?: TaskStatus
): TaskStatus {
  const start = (startDate || '').trim();
  const due = (dueDate || '').trim();

  if (!start && !due) {
    return fallbackStatus || 'backlog';
  }
  if (due && referenceDate > due) {
    return 'done';
  }
  if (start && referenceDate < start) {
    return 'backlog';
  }
  return 'in_progress';
}

// 첨부파일 용량(bytes) 사람이 읽기 좋은 문자열 포맷 반환
export function formatAttachmentSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// 첨부파일 확장자별 배지/칩 메타데이터 반환
export function getAttachmentMeta(ext?: string): {
  badge: string;
  chipLabel: string;
  classKey: string;
} {
  const normalized = (ext || '').toLowerCase();
  if (normalized === 'xlsx' || normalized === 'xls' || normalized === 'csv') {
    return { badge: 'EXCEL', chipLabel: 'Excel', classKey: 'is-excel' };
  }
  if (normalized === 'pptx' || normalized === 'ppt') {
    return { badge: 'PPT', chipLabel: 'PPT', classKey: 'is-ppt' };
  }
  if (normalized === 'docx' || normalized === 'doc') {
    return { badge: 'WORD', chipLabel: 'Word', classKey: 'is-doc' };
  }
  if (normalized === 'pdf') {
    return { badge: 'PDF', chipLabel: 'PDF', classKey: 'is-pdf' };
  }
  if (normalized === 'hwp' || normalized === 'hwpx') {
    return { badge: 'HWP', chipLabel: 'HWP', classKey: 'is-doc' };
  }
  if (normalized === 'zip' || normalized === '7z' || normalized === 'rar') {
    return { badge: 'ZIP', chipLabel: 'ZIP', classKey: 'is-file' };
  }
  return {
    badge: (normalized || 'FILE').toUpperCase().slice(0, 5),
    chipLabel: '첨부',
    classKey: 'is-file',
  };
}

// 첨부파일 원본 다운로드 전용 URL 반환 (?download=원본파일명 보장)
export function resolveAttachmentDownloadUrl(att: TaskAttachment): string {
  const rawUrl = (att.url || '').split('?')[0];
  if (!rawUrl) return '#';
  return `${rawUrl}?download=${encodeURIComponent(att.name || 'attachment')}`;
}

// 브라우저 새 탭에서 읽기 모드로 바로 열람 가능한지 여부 (MS Office 웹 뷰어 또는 브라우저 내장 뷰어)
export function isWebViewableAttachment(att: TaskAttachment): boolean {
  const ext = (att.ext || att.name?.split('.').pop() || '').toLowerCase();
  return [
    'xlsx',
    'xls',
    'pptx',
    'ppt',
    'docx',
    'doc',
    'pdf',
    'png',
    'jpg',
    'jpeg',
    'webp',
    'gif',
    'svg',
  ].includes(ext);
}

// 원본 파일명이 URL 경로 마지막 세그먼트와 Content-Disposition 헤더에 보존되는 스트리밍 프록시 URL 생성
export function resolveNamedAttachmentProxyUrl(att: TaskAttachment): string {
  const rawUrl = (att.url || '').split('?')[0];
  if (!rawUrl) return '#';
  const marker = '/task-attachments/';
  const markerIdx = rawUrl.indexOf(marker);
  const storagePath = (
    att.storagePath || (markerIdx !== -1 ? rawUrl.slice(markerIdx + marker.length) : '')
  ).replace(/^\/+/, '');

  if (storagePath && att.name) {
    const encodedPath = storagePath
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${SUPABASE_URL}/functions/v1/notion-sync/file/${encodedPath}/${encodeURIComponent(att.name)}`;
  }
  return rawUrl;
}

// 첨부파일 브라우저 새창열기(Google 읽기 전용 뷰어) URL 반환
export function resolveAttachmentViewerUrl(att: TaskAttachment): string {
  const rawUrl = (att.url || '').split('?')[0];
  if (!rawUrl) return '#';
  const ext = (att.ext || att.name?.split('.').pop() || '').toLowerCase();
  const namedFileUrl = resolveNamedAttachmentProxyUrl(att);

  // MS Office 문서 (Excel, PowerPoint, Word) -> 원본 한글 파일명이 보존되는 Google 읽기 전용 뷰어 새 창 열기
  if (['xlsx', 'xls', 'pptx', 'ppt', 'docx', 'doc'].includes(ext)) {
    return `https://docs.google.com/viewer?url=${encodeURIComponent(namedFileUrl)}`;
  }

  // PDF 및 이미지 -> 원본 한글 파일명이 보존된 인라인 스트리밍 URL로 브라우저 새 창 열기
  if (['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
    return namedFileUrl;
  }

  // 그 외(CSV, ZIP, HWP 등)는 다운로드 URL 반환
  return resolveAttachmentDownloadUrl(att);
}

export class PlanningStorageService {
  private static isInitialized = false;
  private static isSyncing = false;
  private static syncPromise: Promise<void> | null = null;
  private static lastSyncedAt = 0;
  private static lastAuditSyncedAt = 0;
  private static syncBackoffUntil = 0;
  private static isAuditSyncing = false;
  private static auditSyncPromise: Promise<void> | null = null;
  private static publicTeamMembers: User[] = [];
  private static notionSyncPromise: Promise<{
    success: boolean;
    syncedCount: number;
    deletedCount?: number;
    deletedTitles?: string[];
    message?: string;
  }> | null = null;
  private static lastNotionSyncedAt = 0;

  private static readonly MIN_SYNC_COOLDOWN_MS = 60 * 1000;
  private static readonly MIN_AUDIT_SYNC_COOLDOWN_MS = 60 * 1000;
  private static readonly ERROR_CIRCUIT_BREAKER_MS = 5 * 60 * 1000;
  private static readonly MIN_NOTION_SYNC_COOLDOWN_MS = 3 * 60 * 1000;

  // 실제 데이터 변경이 있을 때만 localStorage 저장 및 이벤트를 발행하여 무한 리렌더 루프 차단
  private static writeStorageIfChanged(
    key: string,
    nextValue: unknown,
    eventName?: string
  ): boolean {
    if (typeof localStorage === 'undefined') return false;
    const serialized = JSON.stringify(nextValue);
    const prev = localStorage.getItem(key);
    if (prev === serialized) {
      return false;
    }
    localStorage.setItem(key, serialized);
    if (eventName && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(eventName));
    }
    return true;
  }

  // 10/23 초기 가입 당시 폴백 버그로 '최범열' 세션이 고정된 박수민·김리아 대리님 브라우저 자동 복구
  public static recoverPollutedLegacySession(): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    if (localStorage.getItem('ds_planning_session_recovered_v1') === 'true') return;

    const isLogged = localStorage.getItem('ds_planning_is_logged_in_v1') === 'true';
    const currentId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);

    if (isLogged && currentId === 'user-mvfynq9h-dl4un') {
      const hasChoiBrowserMarkers = Boolean(
        localStorage.getItem('ds_planning_onboarding_items_v1') ||
          localStorage.getItem('ds_planning_onboarding_items_v2') ||
          localStorage.getItem('ds_planning_tasks_v1') ||
          localStorage.getItem('ds_planning_users_v1')
      );

      if (!hasChoiBrowserMarkers) {
        const users = safeJsonParse<User[]>(localStorage.getItem(STORAGE_KEYS.USERS), []);
        const rawTasks = localStorage.getItem(STORAGE_KEYS.TASKS) || '';
        const hadOnboardingV3 = Boolean(localStorage.getItem(STORAGE_KEYS.ONBOARDING_ITEMS));
        const isKimRiaBrowser = rawTasks.includes('task-mw07') || !hadOnboardingV3;

        if (isKimRiaBrowser) {
          const existingKra = users.find(
            (u) => u.name.trim() === '김리아' || String(u.id) === 'user-mvk8jq4m-kra'
          );
          const kraUser: User = existingKra || {
            id: 'user-mvk8jq4m-kra',
            username: 'user_mvk8jq4m',
            name: '김리아',
            password: '1234',
            role: 'member',
            department: '서비스기획팀',
            position: '서비스기획자',
            email: '김리아@company.com',
            avatarColor: '#059669',
          };
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, kraUser.id);
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(kraUser));
        } else {
          const existingPsm = users.find(
            (u) => u.name.trim() === '박수민' || String(u.id) === 'user-mvk8jaq3-psm'
          );
          const psmUser: User = existingPsm || {
            id: 'user-mvk8jaq3-psm',
            username: 'user_mvk8jaq3',
            name: '박수민',
            password: '1234',
            role: 'member',
            department: '서비스기획팀',
            position: '서비스기획자',
            email: '박수민@company.com',
            avatarColor: '#7c3aed',
          };
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, psmUser.id);
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(psmUser));
        }
      }
      localStorage.setItem('ds_planning_session_recovered_v1', 'true');
    }
  }

  // 1. 초기 시드 데이터 검증 및 로컬 스토리지 초기화 (순수 로컬 1회 실행 — 네트워크 호출 절대 금지)
  public static initialize(): void {
    if (this.isInitialized) return;
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;

    // ONBOARDING_ITEMS 등 신규 스토리지 키 초기화 전에 먼저 오염 세션 복구 수행
    this.recoverPollutedLegacySession();

    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.TASKS)) {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.VACATIONS)) {
      localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.KPIS)) {
      localStorage.setItem(STORAGE_KEYS.KPIS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.KPI_SCHEDULES)) {
      localStorage.setItem(STORAGE_KEYS.KPI_SCHEDULES, JSON.stringify({}));
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.WORK_INFOS)) {
      localStorage.setItem(STORAGE_KEYS.WORK_INFOS, JSON.stringify(INITIAL_WORK_INFO_ITEMS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ONBOARDING_ITEMS)) {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(INITIAL_ONBOARDING_ITEMS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.POLICY_ITEMS)) {
      localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(INITIAL_POLICY_ITEMS));
    }

    this.isInitialized = true;
  }

  // --- 비로그인 공개 화면 전용 최소 범위 읽기 전용 동기화 (계정 비밀번호·업무정보·KPI·감사로그 완전 격리) ---
  public static async syncPublicSliceForTab(tab: PublicAccessTabKey): Promise<void> {
    this.initialize();
    if (!isSupabaseEnabled()) return;
    if (tab === 'roadmap' || tab === 'overview' || tab === 'ojt') {
      return;
    }

    const client = getSupabaseClient();
    if (!client) return;

    try {
      if (tab === 'policy') {
        const { data, error } = await client
          .from('audit_logs')
          .select('summary')
          .eq('id', POLICY_CLOUD_RECORD_ID)
          .maybeSingle();
        if (!error && data && typeof data.summary === 'string') {
          const parsed = safeJsonParse<SisunPolicyItem[]>(data.summary, []);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.writeStorageIfChanged(
              STORAGE_KEYS.POLICY_ITEMS,
              parsed,
              'ds-portal-policies-updated'
            );
          }
        }
        return;
      }

      if (tab === 'onboarding') {
        const { data, error } = await client
          .from('audit_logs')
          .select('summary')
          .eq('id', ONBOARDING_CLOUD_RECORD_ID)
          .maybeSingle();
        if (!error && data && typeof data.summary === 'string') {
          const parsed = safeJsonParse<OnboardingChecklistItem[]>(data.summary, []);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.writeStorageIfChanged(
              STORAGE_KEYS.ONBOARDING_ITEMS,
              parsed,
              'ds-portal-onboarding-updated'
            );
          }
        }
        return;
      }

      if (tab === 'tasks' || tab === 'vacations') {
        const [
          { data: remoteTasks },
          { data: remoteMembers },
          remoteVacResult,
        ] = await Promise.all([
          client.from('tasks').select('*'),
          client
            .from('users')
            .select('id, name, department, position, role, kpi_role, avatar_color')
            .eq('department', '서비스기획팀'),
          tab === 'vacations'
            ? client.from('vacations').select('*')
            : Promise.resolve({ data: null }),
        ]);

        if (Array.isArray(remoteMembers) && remoteMembers.length > 0) {
          this.publicTeamMembers = remoteMembers
            .map((row): User => {
              const trimmedName = String(row.name || '').trim();
              const fallbackProfile = resolveDefaultOrgProfile(
                trimmedName,
                String(row.department || '서비스기획팀')
              );
              const resolvedRole: UserRole =
                row.role === 'admin' || row.role === 'member' || row.role === 'viewer'
                  ? row.role
                  : fallbackProfile.role;
              const resolvedKpiRole: KpiAccessRole = isValidKpiAccessRole(row.kpi_role)
                ? row.kpi_role
                : resolveKpiAccessRole({
                    name: trimmedName,
                    department: String(row.department || '서비스기획팀'),
                    position: String(row.position || ''),
                    role: resolvedRole,
                  });
              return {
                id: String(row.id),
                name: trimmedName,
                role: resolvedRole,
                kpiRole: resolvedKpiRole,
                department: String(row.department || '서비스기획팀'),
                position: String(row.position || fallbackProfile.position),
                email: '',
                avatarColor: row.avatar_color || '#2563eb',
              };
            })
            .filter((u) => {
              const kpiRole = resolveKpiAccessRole(u);
              return kpiRole === 'team_lead' || kpiRole === 'team_member';
            });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('ds-portal-users-updated'));
          }
        }

        if (Array.isArray(remoteTasks)) {
          const mappedTasks: TaskItem[] = remoteTasks
            .filter((row) => !String(row.id).startsWith('task-10'))
            .map((row) => {
              const autoStatus = computeTaskStatusByDates(
                row.start_date || '',
                row.due_date || '',
                getTodayDateString(),
                (row.status as TaskStatus) || 'backlog'
              );
              return {
                id: row.id,
                title: row.title,
                category: row.category,
                track: (row.track as any) || '기획',
                assigneeId: row.assignee_id,
                assigneeName: row.assignee_name,
                priority: row.priority,
                status: autoStatus,
                startDate: row.start_date || '',
                dueDate: row.due_date || '',
                progress: autoStatus === 'done' ? 100 : Number(row.progress || 0),
                description: row.description || '',
                links: row.links || [],
                attachments: Array.isArray(row.attachments) ? row.attachments : [],
                workspaceProjectId: row.workspace_project_id || undefined,
                period: row.period || undefined,
                notionUrl: row.notion_url || undefined,
                figmaUrl: row.figma_url || undefined,
                jiraUrl: row.jira_url || undefined,
                artifactUrl: row.artifact_url || undefined,
                themeIndex: row.theme_index !== undefined ? Number(row.theme_index) : undefined,
                version: row.version || '0.1',
                createdBy: row.created_by,
                createdAt: row.created_at,
                updatedBy: row.updated_by,
                updatedAt: row.updated_at,
              };
            });
          this.writeStorageIfChanged(
            STORAGE_KEYS.TASKS,
            mappedTasks,
            'ds-portal-tasks-updated'
          );
        }

        if (tab === 'vacations' && Array.isArray(remoteVacResult.data)) {
          const mappedVac: VacationItem[] = remoteVacResult.data
            .filter((row) => !String(row.id).startsWith('vac-20'))
            .map((row) => ({
              id: row.id,
              userId: row.user_id,
              userName: row.user_name,
              department: row.department,
              type: row.type,
              startDate: row.start_date,
              endDate: row.end_date,
              deputyId: row.deputy_id,
              deputyName: row.deputy_name,
              contact: row.contact || '',
              notes: row.notes || '',
              createdBy: row.created_by,
              createdAt: row.created_at,
              updatedBy: row.updated_by,
              updatedAt: row.updated_at,
            }));
          this.writeStorageIfChanged(
            STORAGE_KEYS.VACATIONS,
            mappedVac,
            'ds-portal-vacations-updated'
          );
        }
      }
    } catch (err) {
      console.warn('[PlanningStorageService] public slice sync note:', err);
    }
  }

  // --- 감사 로그 단건 조회 전용 동기화 (#/audit 화면 진입·수동 새로고침 시에만 호출) ---
  public static async syncAuditLogsFromSupabase(options?: {
    force?: boolean;
    manualRetry?: boolean;
  }): Promise<void> {
    this.initialize();
    if (!isSupabaseEnabled()) return;

    const now = Date.now();
    if (!options?.manualRetry && now < this.syncBackoffUntil) {
      return;
    }
    if (
      !options?.force &&
      !options?.manualRetry &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }
    if (
      !options?.force &&
      !options?.manualRetry &&
      this.lastAuditSyncedAt > 0 &&
      now - this.lastAuditSyncedAt < this.MIN_AUDIT_SYNC_COOLDOWN_MS
    ) {
      return;
    }
    if (this.isAuditSyncing && this.auditSyncPromise) {
      return this.auditSyncPromise;
    }

    const client = getSupabaseClient();
    if (!client) return;

    this.isAuditSyncing = true;
    this.auditSyncPromise = (async () => {
      try {
        const { data: remoteLogs, error: logErr } = await client
          .from('audit_logs')
          .select('*')
          .not('id', 'like', 'sys-%')
          .order('timestamp', { ascending: false })
          .limit(AUDIT_LOG_MAX_COUNT + 50);

        if (logErr) {
          this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
          console.warn('Supabase audit sync skipped (circuit breaker activated):', logErr.message);
          return;
        }

        const retentionCutoffMs =
          Date.now() - AUDIT_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
        const idsToPrune: string[] = [];
        const retainedRows: any[] = [];

        for (const row of remoteLogs || []) {
          if (isSystemAuditStoreRow(row.id, row.entity_title)) {
            continue;
          }
          const isTaskDeleteTombstone =
            row.entity_type === 'task' && row.action === 'DELETE';

          if (isNoiseAuditLogRow(row.action, row.entity_type)) {
            idsToPrune.push(String(row.id));
            continue;
          }

          const rowTimeMs = new Date(row.timestamp).getTime();
          const isExpired =
            Number.isFinite(rowTimeMs) && rowTimeMs < retentionCutoffMs;
          const isOverLimit = retainedRows.length >= AUDIT_LOG_MAX_COUNT;

          if (isExpired || isOverLimit) {
            if (!isTaskDeleteTombstone) {
              idsToPrune.push(String(row.id));
            }
            continue;
          }

          retainedRows.push(row);
        }

        if (idsToPrune.length > 0) {
          for (let i = 0; i < idsToPrune.length; i += 100) {
            const batchIds = idsToPrune.slice(i, i + 100);
            client
              .from('audit_logs')
              .delete()
              .in('id', batchIds)
              .then(({ error }) => {
                if (error) console.warn('Supabase audit prune note:', error.message);
              });
          }
        }

        const mappedLogs: AuditLog[] = retainedRows.map((row) => ({
          id: row.id,
          entityType: row.entity_type,
          entityId: row.entity_id,
          entityTitle: row.entity_title,
          action: row.action,
          actorId: row.actor_id,
          actorName: row.actor_name,
          actorRole: row.actor_role,
          timestamp: row.timestamp,
          summary: row.summary,
        }));

        this.writeStorageIfChanged(
          STORAGE_KEYS.AUDIT_LOGS,
          mappedLogs,
          'ds-portal-audit-updated'
        );
        this.lastAuditSyncedAt = Date.now();
      } catch (e) {
        this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
        console.warn('Supabase audit sync error:', e);
      } finally {
        this.isAuditSyncing = false;
        this.auditSyncPromise = null;
      }
    })();

    return this.auditSyncPromise;
  }

  // --- Supabase 클라우드 DB 온디맨드 동기화 (쿨다운 · 비가시 탭 차단 · 402 서킷 브레이커 · 변경분만 이벤트 발행) ---
  public static async syncFromSupabase(options?: {
    force?: boolean;
    manualRetry?: boolean;
    includeAuditLogs?: boolean;
  }): Promise<void> {
    this.initialize();
    if (!isSupabaseEnabled()) return;

    const now = Date.now();
    // 1) 402 Quota / 네트워크 장애 서킷 브레이커 작동 중이면 즉시 중단하여 연쇄 요청 차단
    if (!options?.manualRetry && now < this.syncBackoffUntil) {
      return;
    }

    // 2) 백그라운드(숨김) 탭 상태에서는 자동 동기화 원천 차단
    if (
      !options?.force &&
      !options?.manualRetry &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }

    // 3) 진행 중인 동기화 Promise 공유
    if (this.isSyncing && this.syncPromise) {
      return this.syncPromise;
    }

    // 4) 최소 쿨다운(60초) 이내 중복 호출 원천 차단
    if (
      !options?.force &&
      !options?.manualRetry &&
      this.lastSyncedAt > 0 &&
      now - this.lastSyncedAt < this.MIN_SYNC_COOLDOWN_MS
    ) {
      if (options?.includeAuditLogs) {
        await this.syncAuditLogsFromSupabase();
      }
      return;
    }

    const client = getSupabaseClient();
    if (!client) return;

    this.isSyncing = true;
    this.syncPromise = (async () => {
      try {
        // 0. users 동기화 + Fail-Fast 검사 (402 Egress 초과 등 오류 발생 시 나머지 쿼리 즉시 중단)
        const { data: remoteUsers, error: userErr } = await client
          .from('users')
          .select('*')
          .order('created_at', { ascending: true });

        if (userErr) {
          this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
          console.warn(
            'Supabase sync aborted early (circuit breaker set for 5m):',
            userErr.message
          );
          return;
        }

        if (remoteUsers && remoteUsers.length > 0) {
          this.recoverPollutedLegacySession();
          const localUsers = safeJsonParse<User[]>(localStorage.getItem(STORAGE_KEYS.USERS), []);
          const prevCurrentId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
          const prevSnapshot = safeJsonParse<User | null>(
            localStorage.getItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT),
            null
          );
          const prevCurrentUser =
            localUsers.find((u) => String(u.id) === String(prevCurrentId)) || prevSnapshot;

          const mappedRemoteUsers: User[] = remoteUsers.map((row) => {
            const trimmedName = String(row.name || '').trim();
            const fallbackProfile = resolveDefaultOrgProfile(
              trimmedName,
              String(row.department || '서비스기획팀')
            );
            const resolvedRole: UserRole =
              row.role === 'admin' || row.role === 'member' || row.role === 'viewer'
                ? row.role
                : fallbackProfile.role;
            const resolvedDepartment = String(row.department || '').trim() || fallbackProfile.department;
            const resolvedPosition = String(row.position || '').trim() || fallbackProfile.position;
            const resolvedKpiRole: KpiAccessRole = isValidKpiAccessRole(row.kpi_role)
              ? row.kpi_role
              : resolveKpiAccessRole({
                  name: trimmedName,
                  department: resolvedDepartment,
                  position: resolvedPosition,
                  role: resolvedRole,
                });

            return {
              id: String(row.id),
              username: row.username || `user_${String(row.id)}`,
              name: row.name,
              password: row.password ?? '',
              role: resolvedRole,
              kpiRole: resolvedKpiRole,
              department: resolvedDepartment,
              position: resolvedPosition,
              email: row.email || `${row.name.replace(/\s+/g, '').toLowerCase()}@company.com`,
              avatarColor: row.avatar_color || '#2563eb',
            };
          });

          const userMap = new Map<string, User>();
          mappedRemoteUsers.forEach((u) => userMap.set(u.name.trim(), u));

          for (const localUser of localUsers) {
            const key = localUser.name.trim();
            if (!userMap.has(key)) {
              userMap.set(key, localUser);
              void this.pushUserToRemote(localUser);
            } else {
              const remoteUser = userMap.get(key)!;
              if (!remoteUser.password && localUser.password) {
                remoteUser.password = localUser.password;
                void this.pushUserToRemote(remoteUser);
              }
            }
          }

          const mergedUsers = Array.from(userMap.values());
          this.writeStorageIfChanged(
            STORAGE_KEYS.USERS,
            mergedUsers,
            'ds-portal-users-updated'
          );

          // 로그인된 사용자 세션 ID가 이름 기준으로 매칭되는 원격 회원 ID로 갱신되어야 하는 경우 보정
          if (this.isLoggedIn() && prevCurrentUser) {
            const matchedMerged = mergedUsers.find((u) => u.name.trim() === prevCurrentUser.name.trim());
            if (matchedMerged) {
              if (localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID) !== matchedMerged.id) {
                localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, matchedMerged.id);
              }
              this.writeStorageIfChanged(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, matchedMerged);
            }
          }
        }

        // 1. 핵심 테이블 및 단일 통합 삭제 로그 · 시스템 스토어 병렬 조회 (기존 audit_logs 500건 중복 조회 제거)
        const [
          { data: remoteTasks, error: taskErr },
          { data: remoteVac, error: vacErr },
          { data: remoteKpis, error: kpiErr },
          { data: remoteDeleteTombstones, error: delLogErr },
          { data: remoteStoreRows, error: storeErr },
        ] = await Promise.all([
          client.from('tasks').select('*'),
          client.from('vacations').select('*'),
          client.from('kpis').select('*'),
          client
            .from('audit_logs')
            .select('entity_type, entity_id')
            .in('entity_type', ['task', 'kpi'])
            .eq('action', 'DELETE'),
          client
            .from('audit_logs')
            .select('id, summary')
            .in('id', [
              WORK_INFO_CLOUD_RECORD_ID,
              ONBOARDING_CLOUD_RECORD_ID,
              POLICY_CLOUD_RECORD_ID,
              KPI_CLOUD_RECORD_ID,
              KPI_SCHEDULE_CLOUD_RECORD_ID,
            ]),
        ]);

        if (taskErr || vacErr || kpiErr || delLogErr || storeErr) {
          this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
          console.warn('Supabase table sync error (circuit breaker set for 5m):', {
            taskErr: taskErr?.message,
            vacErr: vacErr?.message,
            kpiErr: kpiErr?.message,
            delLogErr: delLogErr?.message,
            storeErr: storeErr?.message,
          });
          return;
        }

        const deletedTaskIds = new Set<string>();
        const deletedKpiIdSet = new Set<string>();
        for (const row of remoteDeleteTombstones || []) {
          const eid = String(row.entity_id || '');
          if (!eid) continue;
          if (row.entity_type === 'task') deletedTaskIds.add(eid);
          if (row.entity_type === 'kpi') deletedKpiIdSet.add(eid);
        }

        // 1-A. tasks 병합
        if (remoteTasks) {
          const SUPERSEDED_MANUAL_TASK_IDS = new Set([
            // 디자인 구 수기 등록 6건
            'task-mvyiimh8-qp6sq',
            'task-mvyifvxj-u3ajq',
            'task-mvpzirjl-ji6dz',
            'task-mvowcjk1-vycle',
            'task-mvowbzus-ahlsu',
            'task-mvk8olb8-z6sqd',
            // 퍼블리싱 구 수기 등록 17건 (Notion 원본 과제로 통합 대체됨)
            'task-mw07wx9y-qj1ri',
            'task-mw07we5u-5j3gf',
            'task-mw07vop4-ehgh4',
            'task-mw07ulct-bx6n9',
            'task-mw07t7ws-g881o',
            'task-mw07twhn-8yqxt',
            'task-mw07iwf3-2wsmj',
            'task-mw07ha9v-nwa0p',
            'task-mw07gkqd-jsy3t',
            'task-mw07fdc8-hy2vg',
            'task-mw07dwff-2lo18',
            'task-mw07ckeq-frl6e',
            'task-mw07bpxz-5hjc0',
            'task-mw07ay8l-ftqdx',
            'task-mw075vzi-mlwsa',
            'task-mw077vd8-8jx92',
            'task-mw079msk-vkmyz',
          ]);
          const filteredTasks = remoteTasks.filter(
            (row) =>
              !String(row.id).startsWith('task-10') &&
              !SUPERSEDED_MANUAL_TASK_IDS.has(String(row.id))
          );
          const mappedRemoteTasks: TaskItem[] = filteredTasks.map((row) => {
            const autoStatus = computeTaskStatusByDates(
              row.start_date,
              row.due_date,
              getTodayDateString(),
              (row.status as TaskStatus) || 'backlog'
            );
            return {
              id: row.id,
              title: row.title,
              category: row.category,
              track: (row.track as any) || '기획',
              assigneeId: row.assignee_id,
              assigneeName: row.assignee_name,
              priority: row.priority,
              status: autoStatus,
              startDate: row.start_date || '',
              dueDate: row.due_date || '',
              progress: autoStatus === 'done' ? 100 : Number(row.progress || 0),
              description: row.description || '',
              links: row.links || [],
              attachments: Array.isArray(row.attachments) ? row.attachments : [],
              workspaceProjectId: row.workspace_project_id || undefined,
              period: row.period || undefined,
              notionUrl: row.notion_url || undefined,
              figmaUrl: row.figma_url || undefined,
              jiraUrl: row.jira_url || undefined,
              artifactUrl: row.artifact_url || undefined,
              themeIndex: row.theme_index !== undefined ? Number(row.theme_index) : undefined,
              version: row.version || '0.1',
              createdBy: row.created_by,
              createdAt: row.created_at,
              updatedBy: row.updated_by,
              updatedAt: row.updated_at,
            };
          });

          const remoteIdSet = new Set<string>(mappedRemoteTasks.map((r) => String(r.id)));

          const localTasks = safeJsonParse<TaskItem[]>(localStorage.getItem(STORAGE_KEYS.TASKS), []).filter(
            (t) => {
              const tid = String(t.id);
              if (tid.startsWith('task-10') || SUPERSEDED_MANUAL_TASK_IDS.has(tid)) {
                return false;
              }
              if (!remoteIdSet.has(tid)) {
                const isRemoteDeletedOrNotionSynced =
                  deletedTaskIds.has(tid) || tid.startsWith('notion-') || Boolean(t.notionUrl);
                if (isRemoteDeletedOrNotionSynced) {
                  return false;
                }
              }
              return true;
            }
          );

          const taskMap = new Map<string, TaskItem>();
          localTasks.forEach((t) => {
            const autoStatus = computeTaskStatusByDates(
              t.startDate,
              t.dueDate,
              getTodayDateString(),
              t.status
            );
            taskMap.set(t.id, {
              ...t,
              startDate: t.startDate || '',
              dueDate: t.dueDate || '',
              status: autoStatus,
              progress: autoStatus === 'done' ? 100 : t.progress,
            });
          });

          mappedRemoteTasks.forEach((remote) => {
            const local = taskMap.get(remote.id);
            taskMap.set(remote.id, {
              ...remote,
              track: remote.track || local?.track || '기획',
              attachments:
                Array.isArray(remote.attachments) && remote.attachments.length > 0
                  ? remote.attachments
                  : local?.attachments || [],
            });
          });

          const mergedTasks = Array.from(taskMap.values());
          this.writeStorageIfChanged(
            STORAGE_KEYS.TASKS,
            mergedTasks,
            'ds-portal-tasks-updated'
          );

          for (const localTask of localTasks) {
            if (!remoteIdSet.has(String(localTask.id))) {
              void this.pushTaskToRemote(localTask);
            }
          }
        }

        // 2. vacations 병합
        if (remoteVac) {
          const filteredVac = remoteVac.filter((row) => !String(row.id).startsWith('vac-20'));
          const mappedRemoteVac: VacationItem[] = filteredVac.map((row) => ({
            id: row.id,
            userId: row.user_id,
            userName: row.user_name,
            department: row.department,
            type: row.type,
            startDate: row.start_date,
            endDate: row.end_date,
            deputyId: row.deputy_id,
            deputyName: row.deputy_name,
            contact: row.contact || '',
            notes: row.notes || '',
            createdBy: row.created_by,
            createdAt: row.created_at,
            updatedBy: row.updated_by,
            updatedAt: row.updated_at,
          }));

          const localVac = safeJsonParse<VacationItem[]>(localStorage.getItem(STORAGE_KEYS.VACATIONS), []).filter(
            (v) => !String(v.id).startsWith('vac-20')
          );
          const vacMap = new Map<string, VacationItem>();
          localVac.forEach((v) => vacMap.set(v.id, v));
          mappedRemoteVac.forEach((r) => vacMap.set(r.id, r));

          this.writeStorageIfChanged(
            STORAGE_KEYS.VACATIONS,
            Array.from(vacMap.values()),
            'ds-portal-vacations-updated'
          );
        }

        // 3. kpis 및 시스템 스토어(업무정보·온보딩·정책서·KPI확장·KPI일정) 통합 병합
        const mergePeerReviewLists = (
          listA: KpiPeerReview[] = [],
          listB: KpiPeerReview[] = []
        ): KpiPeerReview[] => {
          const byReviewer = new Map<string, KpiPeerReview>();
          for (const r of [...listA, ...listB]) {
            if (!r) continue;
            const key = String(r.reviewerId || r.id || '');
            if (!key) continue;
            const prev = byReviewer.get(key);
            const prevTs = prev?.submittedAt ? new Date(prev.submittedAt).getTime() : 0;
            const nextTs = r.submittedAt ? new Date(r.submittedAt).getTime() : 0;
            if (!prev || nextTs >= prevTs) {
              byReviewer.set(key, { ...r, reviewerName: '익명 동료' });
            }
          }
          return Array.from(byReviewer.values());
        };

        const mergeTwoKpiItems = (base: KpiItem, incoming: KpiItem): KpiItem => {
          const baseTs = base.updatedAt ? new Date(base.updatedAt).getTime() : 0;
          const incTs = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
          const primary = incTs >= baseTs ? incoming : base;
          const secondary = incTs >= baseTs ? base : incoming;

          const mergedPeers = mergePeerReviewLists(secondary.peerReviews, primary.peerReviews);
          const computedPeerAvg =
            mergedPeers.length > 0
              ? Number(
                  (
                    mergedPeers.reduce(
                      (sum, r) => sum + (Number(r.scoreCollaboration) + Number(r.scoreQuality)) / 2,
                      0
                    ) / mergedPeers.length
                  ).toFixed(1)
                )
              : primary.peerAvgScore ?? secondary.peerAvgScore;

          const primarySelfEval = (primary.selfEvaluation || '').trim();
          const secondarySelfEval = (secondary.selfEvaluation || '').trim();
          const resolvedSelfEval = primarySelfEval || secondarySelfEval;
          const resolvedSelfScore =
            primary.selfScore ?? secondary.selfScore ?? (resolvedSelfEval ? 4 : undefined);

          const primaryLinks = Array.isArray(primary.linkedTaskIds) ? primary.linkedTaskIds : [];
          const secondaryLinks = Array.isArray(secondary.linkedTaskIds) ? secondary.linkedTaskIds : [];
          const resolvedTrack =
            primary.track || secondary.track || resolveMemberDefaultTrackForStorage(primary.ownerName);
          const rawSlot = resolveKpiSlotIndex({
            slotIndex: primary.slotIndex ?? secondary.slotIndex,
            track: resolvedTrack,
            title: primary.title,
          });
          const normalizedSlot: 1 | 2 | 3 | undefined =
            rawSlot === 1 || rawSlot === 2 || rawSlot === 3 ? rawSlot : undefined;

          return {
            ...secondary,
            ...primary,
            track: resolvedTrack,
            slotIndex: normalizedSlot,
            ownerId: primary.ownerId || secondary.ownerId,
            selfEvaluation: resolvedSelfEval,
            selfScore: resolvedSelfScore,
            leaderScore: primary.leaderScore ?? secondary.leaderScore,
            leaderGrade: primary.leaderGrade ?? secondary.leaderGrade,
            leaderComment: primary.leaderComment || secondary.leaderComment,
            leaderEvaluatorName: primary.leaderEvaluatorName || secondary.leaderEvaluatorName,
            leaderEvaluatedAt: primary.leaderEvaluatedAt || secondary.leaderEvaluatedAt,
            directorScore: primary.directorScore ?? secondary.directorScore,
            directorGrade: primary.directorGrade ?? secondary.directorGrade,
            directorComment: primary.directorComment || secondary.directorComment,
            directorEvaluatorName: primary.directorEvaluatorName || secondary.directorEvaluatorName,
            directorEvaluatedAt: primary.directorEvaluatedAt || secondary.directorEvaluatedAt,
            finalEvaluation: primary.finalEvaluation || secondary.finalEvaluation,
            linkedTaskIds: primaryLinks.length > 0 ? primaryLinks : secondaryLinks,
            peerReviews: mergedPeers,
            peerAvgScore: computedPeerAvg,
          };
        };

        const findStoreRow = (recordId: string) =>
          (remoteStoreRows || []).find((row) => row.id === recordId);

        if (remoteStoreRows && remoteStoreRows.length > 0) {
          const cloudWorkInfoRow = findStoreRow(WORK_INFO_CLOUD_RECORD_ID);
          if (cloudWorkInfoRow && typeof cloudWorkInfoRow.summary === 'string') {
            const parsedWorkInfos = safeJsonParse<WorkInfoItem[]>(cloudWorkInfoRow.summary, []);
            if (Array.isArray(parsedWorkInfos) && parsedWorkInfos.length > 0) {
              this.writeStorageIfChanged(
                STORAGE_KEYS.WORK_INFOS,
                parsedWorkInfos,
                'ds-portal-work-infos-updated'
              );
            }
          }

          const cloudOnboardingRow = findStoreRow(ONBOARDING_CLOUD_RECORD_ID);
          if (cloudOnboardingRow && typeof cloudOnboardingRow.summary === 'string') {
            const parsedOnboarding = safeJsonParse<OnboardingChecklistItem[]>(
              cloudOnboardingRow.summary,
              []
            );
            if (Array.isArray(parsedOnboarding) && parsedOnboarding.length > 0) {
              this.writeStorageIfChanged(
                STORAGE_KEYS.ONBOARDING_ITEMS,
                parsedOnboarding,
                'ds-portal-onboarding-updated'
              );
            }
          }

          const cloudPolicyRow = findStoreRow(POLICY_CLOUD_RECORD_ID);
          if (cloudPolicyRow && typeof cloudPolicyRow.summary === 'string') {
            const parsedPolicies = safeJsonParse<SisunPolicyItem[]>(cloudPolicyRow.summary, []);
            if (Array.isArray(parsedPolicies) && parsedPolicies.length > 0) {
              this.writeStorageIfChanged(
                STORAGE_KEYS.POLICY_ITEMS,
                parsedPolicies,
                'ds-portal-policies-updated'
              );
            }
          }

          const cloudKpiScheduleRow = findStoreRow(KPI_SCHEDULE_CLOUD_RECORD_ID);
          if (cloudKpiScheduleRow && typeof cloudKpiScheduleRow.summary === 'string') {
            const parsedSchedules = safeJsonParse<Record<string, KpiCycleSchedule>>(
              cloudKpiScheduleRow.summary,
              {}
            );
            if (parsedSchedules && typeof parsedSchedules === 'object') {
              this.writeStorageIfChanged(
                STORAGE_KEYS.KPI_SCHEDULES,
                parsedSchedules,
                'ds-portal-kpi-schedules-updated'
              );
            }
          }
        }

        if (remoteKpis) {
          const validQuarterSet = new Set(['Q1', 'Q2', 'Q3', 'Q4']);
          const filteredKpis = remoteKpis.filter(
            (row) =>
              !String(row.id).startsWith('kpi-30') &&
              validQuarterSet.has(String(row.quarter || '')) &&
              !deletedKpiIdSet.has(String(row.id))
          );
          const mappedRemoteKpis: KpiItem[] = filteredKpis.map((row) => {
            const resolvedTrack =
              row.track || resolveMemberDefaultTrackForStorage(row.owner_name);
            const parsedRowSlot = Number(row.slot_index);
            const candidateSlot: 1 | 2 | 3 | undefined =
              parsedRowSlot === 1 || parsedRowSlot === 2 || parsedRowSlot === 3
                ? parsedRowSlot
                : undefined;
            const rawSlot = resolveKpiSlotIndex({
              slotIndex: candidateSlot,
              track: resolvedTrack,
              title: row.title,
            });
            const normalizedSlot: 1 | 2 | 3 | undefined =
              rawSlot === 1 || rawSlot === 2 || rawSlot === 3 ? rawSlot : undefined;

            return {
              id: row.id,
              year: Number(row.year),
              quarter: row.quarter as KpiQuarter,
              targetScope: row.target_scope,
              ownerId: row.owner_id || undefined,
              ownerName: row.owner_name,
              track: resolvedTrack,
              slotIndex: normalizedSlot,
              title: row.title,
              targetMetric: row.target_metric,
              targetValue: row.target_value,
              currentValue: row.current_value || '',
              weight: Number(row.weight || 0),
              achievementRate: Number(row.achievement_rate || 0),
              status: row.status,
              stage: row.stage || (row.status === 'planning' ? 'draft' : 'aligned'),
              checkins: Array.isArray(row.checkins) ? row.checkins : [],
              peerReviews: Array.isArray(row.peer_reviews) ? row.peer_reviews : [],
              peerAvgScore: row.peer_avg_score ? Number(row.peer_avg_score) : undefined,
              selfEvaluation: row.self_evaluation || '',
              selfScore: row.self_score ? Number(row.self_score) : undefined,
              leaderScore: row.leader_score ? Number(row.leader_score) : undefined,
              leaderGrade: row.leader_grade || undefined,
              leaderComment: row.leader_comment || undefined,
              leaderEvaluatedAt: row.leader_evaluated_at || undefined,
              directorScore: row.director_score ? Number(row.director_score) : undefined,
              directorGrade: row.director_grade || undefined,
              directorComment: row.director_comment || undefined,
              directorEvaluatedAt: row.director_evaluated_at || undefined,
              finalEvaluation: row.final_evaluation || '',
              evaluatorName: row.evaluator_name || '',
              createdBy: row.created_by,
              createdAt: row.created_at,
              updatedBy: row.updated_by,
              updatedAt: row.updated_at,
            };
          });

          const remoteKpiIdSet = new Set<string>(mappedRemoteKpis.map((r) => String(r.id)));
          const localKpis = safeJsonParse<KpiItem[]>(localStorage.getItem(STORAGE_KEYS.KPIS), []).filter(
            (k) =>
              !String(k.id).startsWith('kpi-30') &&
              validQuarterSet.has(String(k.quarter || '')) &&
              !deletedKpiIdSet.has(String(k.id)) &&
              remoteKpiIdSet.has(String(k.id))
          );

          const kpiMap = new Map<string, KpiItem>();
          mappedRemoteKpis.forEach((r) => kpiMap.set(r.id, r));
          localKpis.forEach((k) => {
            const remote = kpiMap.get(k.id);
            kpiMap.set(k.id, remote ? mergeTwoKpiItems(remote, k) : k);
          });

          const cloudKpiRow = findStoreRow(KPI_CLOUD_RECORD_ID);
          if (cloudKpiRow && typeof cloudKpiRow.summary === 'string') {
            const parsedExtendedKpis = safeJsonParse<KpiItem[]>(cloudKpiRow.summary, []).filter(
              (k) =>
                validQuarterSet.has(String(k.quarter || '')) &&
                !deletedKpiIdSet.has(String(k.id))
            );
            parsedExtendedKpis.forEach((ext) => {
              const existing = kpiMap.get(ext.id);
              if (existing) {
                kpiMap.set(ext.id, mergeTwoKpiItems(existing, ext));
              } else if (remoteKpiIdSet.has(String(ext.id))) {
                kpiMap.set(ext.id, ext);
              }
            });
          }

          this.writeStorageIfChanged(
            STORAGE_KEYS.KPIS,
            Array.from(kpiMap.values()),
            'ds-portal-kpis-updated'
          );
        }

        // 원격 회원·스케줄 동기화 완료 직후 도래한 분기의 팀원별 3대 표준 KPI 자동 생성·보정
        this.ensureAutoQuarterlyKpis({ syncRemote: true });

        this.lastSyncedAt = Date.now();
        this.syncBackoffUntil = 0;

        if (options?.includeAuditLogs) {
          await this.syncAuditLogsFromSupabase({
            force: options.force,
            manualRetry: options.manualRetry,
          });
        }
      } catch (e) {
        this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
        console.warn('Supabase background sync skipped (circuit breaker set for 5m):', e);
      } finally {
        this.isSyncing = false;
        this.syncPromise = null;
      }
    })();

    return this.syncPromise;
  }

  // --- 사용자 및 인증/세션 관리 (Supabase DB 기반) ---
  public static getUsers(): User[] {
    this.initialize();
    return safeJsonParse<User[]>(localStorage.getItem(STORAGE_KEYS.USERS), []);
  }

  // 서비스기획팀 소속으로 가입된 팀원 목록 조회 (최범열·김리아·박수민·고범곤 등 전원 팀원으로 동일 포함, 실장/임원 제외)
  public static getServicePlanningMembers(): User[] {
    if (!this.isLoggedIn() && this.publicTeamMembers.length > 0) {
      return this.publicTeamMembers;
    }
    const users = this.getUsers();
    const members = users.filter((u) => {
      const kpiRole = resolveKpiAccessRole(u);
      return (
        u.department?.trim() === '서비스기획팀' &&
        (kpiRole === 'team_lead' || kpiRole === 'team_member')
      );
    });
    if (members.length > 0) return members;
    const current = this.getCurrentUser();
    const currentKpiRole = resolveKpiAccessRole(current);
    return current &&
      (currentKpiRole === 'team_lead' || currentKpiRole === 'team_member')
      ? [current]
      : [];
  }

  // 원격 Supabase users 테이블로 회원 정보 업서트 (id/username/kpi_role 포함 스키마 호환)
  public static async pushUserToRemote(user: User): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const resolvedKpiRole = resolveKpiAccessRole(user);
    const resolvedPosition =
      user.position || KPI_ACCESS_ROLE_META[resolvedKpiRole]?.defaultPosition || '서비스기획자';

    const payloadFull = {
      id: user.id,
      username: user.username || `user_${Date.now().toString(36)}`,
      name: user.name,
      password: user.password || '',
      role: user.role,
      kpi_role: resolvedKpiRole,
      department: user.department,
      position: resolvedPosition,
      email: user.email || `${user.name.replace(/\s+/g, '').toLowerCase()}@company.com`,
      avatar_color: user.avatarColor || '#2563eb',
    };

    try {
      // 먼저 동일 성명(name)으로 등록된 원격 레코드가 있으면 비밀번호·부서·역할·KPI권한을 즉시 업데이트
      const { error: updateErr } = await client
        .from('users')
        .update({
          password: user.password || '',
          department: user.department,
          role: user.role,
          kpi_role: resolvedKpiRole,
          position: resolvedPosition,
        })
        .eq('name', user.name.trim());

      if (updateErr && updateErr.message.includes('kpi_role')) {
        await client
          .from('users')
          .update({
            password: user.password || '',
            department: user.department,
            role: user.role,
            position: resolvedPosition,
          })
          .eq('name', user.name.trim());
      }

      const { error } = await client.from('users').upsert(payloadFull);
      if (error) {
        if (error.message.includes('kpi_role')) {
          const { kpi_role: _unusedKpiRole, ...payloadWithoutKpiRole } = payloadFull;
          await client.from('users').upsert(payloadWithoutKpiRole);
        } else if (error.message.includes('username')) {
          const { username: _unused, ...payloadWithoutUsername } = payloadFull;
          await client.from('users').upsert(payloadWithoutUsername);
        } else {
          console.warn('[Supabase] User upsert note:', error.message);
        }
      }
    } catch (e) {
      console.warn('[Supabase] User push error:', e);
    }
  }

  public static isLoggedIn(): boolean {
    this.recoverPollutedLegacySession();
    if (localStorage.getItem('ds_planning_is_logged_in_v1') !== 'true') {
      return false;
    }
    const currentId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
    const snapshot = safeJsonParse<User | null>(localStorage.getItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT), null);
    return Boolean(currentId || snapshot?.name);
  }

  public static getCurrentUser(): User {
    this.recoverPollutedLegacySession();
    const users = this.getUsers();
    const currentId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
    const snapshot = safeJsonParse<User | null>(localStorage.getItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT), null);

    if (currentId) {
      const matchedById = users.find((u) => String(u.id) === String(currentId));
      if (matchedById) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(matchedById));
        return matchedById;
      }
    }

    if (snapshot?.name) {
      const matchedByName = users.find((u) => u.name.trim() === snapshot.name.trim());
      if (matchedByName) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, matchedByName.id);
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(matchedByName));
        return matchedByName;
      }
      return snapshot;
    }

    // 비로그인 또는 세션 미설정 시 localStorage를 오염시키지 않는 메모리 전용 기본 객체 반환
    return {
      id: '',
      name: '',
      role: 'viewer',
      department: '서비스기획팀',
      position: '서비스기획자',
      email: '',
      avatarColor: '#2563eb',
    };
  }

  public static setCurrentUser(userId: string): User {
    const users = this.getUsers();
    const target = users.find((u) => String(u.id) === String(userId));
    if (target) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, target.id);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(target));
      localStorage.setItem('ds_planning_is_logged_in_v1', 'true');
      localStorage.setItem('ds_planning_session_recovered_v1', 'true');
      return target;
    }
    return this.getCurrentUser();
  }

  // 로그인 인증 처리 (이름 + 비밀번호)
  public static login(name: string, password?: string): { success: boolean; user?: User; message?: string } {
    const users = this.getUsers();
    const trimmedName = name.trim();
    const found = users.find(
      (u) => u.name.trim() === trimmedName || u.name.startsWith(trimmedName)
    );

    if (!found) {
      return { success: false, message: '등록되지 않은 이름입니다. [회원가입]을 진행해 주세요.' };
    }

    if (!password) {
      return { success: false, message: '비밀번호를 입력해 주세요.' };
    }

    // 비밀번호가 설정되어 있는 경우 검증
    if (found.password && found.password !== password) {
      return { success: false, message: '비밀번호가 일치하지 않습니다.' };
    }

    // 비밀번호가 비어있던 복구/사전등록 계정의 경우 최초 로그인 비밀번호를 저장 및 동기화
    if (!found.password) {
      found.password = password;
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.pushUserToRemote(found);
    }

    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, found.id);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(found));
    localStorage.setItem('ds_planning_is_logged_in_v1', 'true');
    localStorage.setItem('ds_planning_session_recovered_v1', 'true');

    return { success: true, user: found };
  }

  // 신규 회원가입 처리 (Supabase users 테이블 스키마 완벽 호환)
  public static async registerUser(params: {
    name: string;
    password: string;
    department: string;
  }): Promise<{ success: boolean; user?: User; message?: string }> {
    await this.syncFromSupabase({ force: true });
    const users = this.getUsers();
    const trimmedName = params.name.trim();

    const defaultProfile = resolveDefaultOrgProfile(trimmedName, params.department);

    // 이미 동일 이름이 존재하는 경우: 사전 등록 계정(!password) 또는 초기 시드 계정('1234')이면 기존 관리자 설정 권한/직책을 보존하며 비밀번호만 확정
    const existingUser = users.find((u) => u.name.trim() === trimmedName);
    if (existingUser) {
      const isInitialSeedAccount =
        !existingUser.password ||
        ((existingUser.id === 'user-mvk8jaq3-psm' || existingUser.id === 'user-mvk8jq4m-kra') &&
          existingUser.password === '1234');

      if (isInitialSeedAccount) {
        existingUser.password = params.password;
        if (!existingUser.kpiRole) {
          existingUser.kpiRole = resolveKpiAccessRole(existingUser);
        }
        if (!existingUser.department) {
          existingUser.department = defaultProfile.department;
        }
        if (!existingUser.position) {
          existingUser.position = defaultProfile.position;
        }
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, existingUser.id);
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(existingUser));
        localStorage.setItem('ds_planning_is_logged_in_v1', 'true');
        localStorage.setItem('ds_planning_session_recovered_v1', 'true');
        await this.pushUserToRemote(existingUser);

        this.recordAuditLog({
          entityType: 'auth',
          entityId: existingUser.id,
          entityTitle: existingUser.name,
          action: 'UPDATE',
          summary: `사전 등록 계정 가입 완료: ${existingUser.name} (${existingUser.department} · ${existingUser.position})`,
          actorOverride: { id: existingUser.id, name: existingUser.name, role: existingUser.role },
        });

        return { success: true, user: existingUser };
      }
      return { success: false, message: '이미 동일한 이름으로 등록된 사용자가 있습니다. [로그인] 탭을 이용해 주세요.' };
    }

    const colors = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const assignedId = generateUniqueId('user');
    const assignedUsername = `user_${Date.now().toString(36)}`;

    const newUser: User = {
      id: assignedId,
      username: assignedUsername,
      name: trimmedName,
      password: params.password,
      role: defaultProfile.role,
      kpiRole: defaultProfile.kpiRole,
      department: defaultProfile.department,
      position: defaultProfile.position,
      email: `${trimmedName.replace(/\s+/g, '').toLowerCase()}@company.com`,
      avatarColor: randomColor,
    };

    const updatedUsers = [...users, newUser];
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updatedUsers));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, newUser.id);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(newUser));
    localStorage.setItem('ds_planning_is_logged_in_v1', 'true');
    localStorage.setItem('ds_planning_session_recovered_v1', 'true');

    // Supabase DB 동기화 저장
    await this.pushUserToRemote(newUser);

    this.recordAuditLog({
      entityType: 'auth',
      entityId: newUser.id,
      entityTitle: newUser.name,
      action: 'CREATE',
      summary: `신규 회원가입: ${newUser.name} (${newUser.department} · ${newUser.position}, ${KPI_ACCESS_ROLE_META[defaultProfile.kpiRole].shortLabel})`,
      actorOverride: { id: newUser.id, name: newUser.name, role: newUser.role },
    });

    return { success: true, user: newUser };
  }

  // 로그아웃 처리 (세션 스토리지 완전 정리 · 단순 로그아웃 노이즈 로그 미기록)
  public static logout(): void {
    localStorage.setItem('ds_planning_is_logged_in_v1', 'false');
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID);
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT);
  }

  // [비밀번호 관리 1] 비로그인 상태: 이름 + 가입 소속 부서 일치 검증 후 즉시 새 비밀번호 재설정
  public static async resetPasswordByIdentity(params: {
    name: string;
    department: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    const users = this.getUsers();
    const trimmedName = params.name.trim();
    const trimmedDept = params.department.trim();

    if (!trimmedName) {
      return { success: false, message: '이름(성명)을 입력해 주세요.' };
    }
    if (!trimmedDept) {
      return { success: false, message: '가입 시 선택한 소속 부서를 선택해 주세요.' };
    }
    if (!params.newPassword) {
      return { success: false, message: '새 비밀번호를 입력해 주세요.' };
    }

    const found = users.find((u) => u.name.trim() === trimmedName);
    if (!found) {
      return {
        success: false,
        message: '등록되지 않은 이름입니다. 성명을 다시 확인하거나 [회원가입]을 진행해 주세요.',
      };
    }

    if (found.department.trim() !== trimmedDept) {
      return {
        success: false,
        message: '가입 시 등록된 소속 부서와 일치하지 않습니다. 소속 부서를 다시 확인해 주세요.',
      };
    }

    found.password = params.newPassword;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    const currentSnapshot = safeJsonParse<User | null>(
      localStorage.getItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT),
      null
    );
    if (currentSnapshot && currentSnapshot.name.trim() === found.name.trim()) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(found));
    }

    await this.pushUserToRemote(found);

    this.recordAuditLog({
      entityType: 'auth',
      entityId: found.id,
      entityTitle: found.name,
      action: 'UPDATE',
      summary: `[비밀번호 재설정] ${found.name} (${found.department}) 본인 확인(성명+소속부서)을 통한 비밀번호 재설정 완료`,
      actorOverride: { id: found.id, name: found.name, role: found.role },
    });

    return {
      success: true,
      message: `${found.name}님의 비밀번호가 성공적으로 재설정되었습니다. 새 비밀번호로 로그인해 주세요.`,
    };
  }

  // [비밀번호 관리 2] 로그인 상태: 내 비밀번호 변경 (현재 비밀번호 검증 -> 새 비밀번호 저장)
  public static async changeMyPassword(params: {
    userId: string;
    currentPassword: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    const users = this.getUsers();
    const currentUser = this.getCurrentUser();
    const found =
      users.find((u) => String(u.id) === String(params.userId)) ||
      users.find((u) => u.name.trim() === currentUser.name.trim());

    if (!found) {
      return { success: false, message: '현재 로그인된 계정 정보를 찾을 수 없습니다.' };
    }

    if (!params.currentPassword) {
      return { success: false, message: '현재 비밀번호를 입력해 주세요.' };
    }

    const isSeedPasswordBypass =
      (found.id === 'user-mvk8jaq3-psm' || found.id === 'user-mvk8jq4m-kra') &&
      found.password === '1234';

    if (found.password && !isSeedPasswordBypass && found.password !== params.currentPassword) {
      return { success: false, message: '현재 비밀번호가 일치하지 않습니다.' };
    }

    if (!params.newPassword) {
      return { success: false, message: '새 비밀번호를 입력해 주세요.' };
    }

    if (found.password && !isSeedPasswordBypass && found.password === params.newPassword) {
      return { success: false, message: '새 비밀번호는 기존 비밀번호와 다르게 입력해 주세요.' };
    }

    found.password = params.newPassword;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(found));

    await this.pushUserToRemote(found);

    this.recordAuditLog({
      entityType: 'auth',
      entityId: found.id,
      entityTitle: found.name,
      action: 'UPDATE',
      summary: `[내 비밀번호 변경] ${found.name} (${found.department}) 본인이 직접 비밀번호를 변경함`,
      actorOverride: { id: found.id, name: found.name, role: found.role },
    });

    return {
      success: true,
      message: '비밀번호가 안전하게 변경되었습니다.',
    };
  }

  // [비밀번호 관리 3] 최고 관리자(최범열) 전용: 특정 회원의 비밀번호 강제 초기화 또는 임시 비밀번호 지정
  public static async adminResetUserPassword(params: {
    targetUserId: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return { success: false, message: '권한 설정 관리자(최범열)만 비밀번호를 재설정할 수 있습니다.' };
    }

    const users = this.getUsers();
    const target = users.find((u) => String(u.id) === String(params.targetUserId));
    if (!target) {
      return { success: false, message: '대상 회원 정보를 찾을 수 없습니다.' };
    }

    target.password = params.newPassword;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    if (target.name.trim() === currentUser.name.trim()) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(target));
    }

    await this.pushUserToRemote(target);

    this.recordAuditLog({
      entityType: 'auth',
      entityId: target.id,
      entityTitle: target.name,
      action: 'UPDATE',
      summary: params.newPassword
        ? `[관리자 비밀번호 지정] ${currentUser.name}님이 ${target.name} (${target.department}) 계정의 비밀번호를 재설정함`
        : `[관리자 비밀번호 초기화] ${currentUser.name}님이 ${target.name} (${target.department}) 계정을 최초 로그인 시 비밀번호 설정 상태로 초기화함`,
    });

    return {
      success: true,
      message: params.newPassword
        ? `${target.name}님의 비밀번호가 지정한 비밀번호로 변경되었습니다.`
        : `${target.name}님의 비밀번호가 초기화되었습니다. (다음 로그인 시 입력하는 비밀번호로 자동 설정됩니다)`,
    };
  }

  // [권한 및 직책 관리 1] 최고 관리자(최범열) 전용: 회원의 소속 부서 · 직책 · 포털/KPI 권한 등급 설정
  public static async adminUpdateUserRoleAndPosition(params: {
    targetUserId: string;
    department: string;
    position: string;
    kpiRole: KpiAccessRole;
  }): Promise<{ success: boolean; message: string; updatedUser?: User }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return { success: false, message: '권한 설정 수정은 관리자(최범열)만 수행할 수 있습니다.' };
    }

    const cleanDept = (params.department || '').trim();
    const cleanPos = (params.position || '').trim();
    if (!cleanDept) {
      return { success: false, message: '소속 부서를 선택해 주세요.' };
    }
    if (!cleanPos) {
      return { success: false, message: '직책(직급)을 입력해 주세요.' };
    }
    if (!isValidKpiAccessRole(params.kpiRole)) {
      return { success: false, message: '유효한 권한 등급을 선택해 주세요.' };
    }

    const users = this.getUsers();
    const target = users.find((u) => String(u.id) === String(params.targetUserId));
    if (!target) {
      return { success: false, message: '대상 계정 정보를 찾을 수 없습니다.' };
    }

    // 관리자 본인의 권한 잠김(Self-Lockout) 방지를 위해 최범열 본인은 team_lead(admin) 고정
    const effectiveKpiRole: KpiAccessRole =
      canManageUserPermissions(target) ? 'team_lead' : params.kpiRole;
    const nextPortalRole: UserRole = KPI_ACCESS_ROLE_META[effectiveKpiRole].portalRole;

    const prevDept = target.department;
    const prevPos = target.position;
    const prevKpiRole = resolveKpiAccessRole(target);

    target.department = cleanDept;
    target.position = cleanPos;
    target.kpiRole = effectiveKpiRole;
    target.role = nextPortalRole;

    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    if (target.name.trim() === currentUser.name.trim()) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_SNAPSHOT, JSON.stringify(target));
    }

    await this.pushUserToRemote(target);

    const diffParts: string[] = [];
    if (prevDept !== cleanDept) diffParts.push(`부서(${prevDept} → ${cleanDept})`);
    if (prevPos !== cleanPos) diffParts.push(`직책(${prevPos || '-'} → ${cleanPos})`);
    if (prevKpiRole !== effectiveKpiRole) {
      diffParts.push(
        `권한(${KPI_ACCESS_ROLE_META[prevKpiRole].shortLabel} → ${KPI_ACCESS_ROLE_META[effectiveKpiRole].shortLabel})`
      );
    }

    this.recordAuditLog({
      entityType: 'auth',
      entityId: target.id,
      entityTitle: target.name,
      action: 'UPDATE',
      summary:
        diffParts.length > 0
          ? `[권한·직책 설정] ${target.name}: ${diffParts.join(', ')}`
          : `[권한·직책 확인 저장] ${target.name} (${cleanDept} · ${cleanPos} · ${KPI_ACCESS_ROLE_META[effectiveKpiRole].shortLabel})`,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-users-updated'));
    }

    return {
      success: true,
      message: `${target.name}님의 소속·직책 및 권한 설정이 저장되었습니다.`,
      updatedUser: target,
    };
  }

  // [권한 및 직책 관리 2] 최고 관리자(최범열) 전용: 미가입 임원·팀원 사전 계정 및 권한 등록
  public static async adminPreRegisterUser(params: {
    name: string;
    department: string;
    position: string;
    kpiRole: KpiAccessRole;
  }): Promise<{ success: boolean; message: string; createdUser?: User }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return { success: false, message: '사전 계정 및 권한 등록은 관리자(최범열)만 수행할 수 있습니다.' };
    }

    const cleanName = (params.name || '').trim();
    const cleanDept = (params.department || '').trim();
    const cleanPos = (params.position || '').trim();

    if (!cleanName) {
      return { success: false, message: '대상자 성명을 입력해 주세요.' };
    }
    if (!cleanDept) {
      return { success: false, message: '소속 부서를 선택해 주세요.' };
    }
    if (!cleanPos) {
      return { success: false, message: '직책(직급)을 입력해 주세요.' };
    }
    if (!isValidKpiAccessRole(params.kpiRole)) {
      return { success: false, message: '유효한 권한 등급을 선택해 주세요.' };
    }

    await this.syncFromSupabase({ force: true });
    const users = this.getUsers();
    const duplicate = users.find((u) => u.name.trim() === cleanName);
    if (duplicate) {
      return {
        success: false,
        message: `'${cleanName}'님은 이미 목록에 등록되어 있습니다. 해당 행의 [권한 · 직책 설정] 버튼을 이용해 주세요.`,
      };
    }

    const portalRole: UserRole = KPI_ACCESS_ROLE_META[params.kpiRole].portalRole;
    const colors = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const newUser: User = {
      id: generateUniqueId('user'),
      username: `user_${Date.now().toString(36)}`,
      name: cleanName,
      password: '',
      role: portalRole,
      kpiRole: params.kpiRole,
      department: cleanDept,
      position: cleanPos,
      email: `${cleanName.replace(/\s+/g, '').toLowerCase()}@company.com`,
      avatarColor: randomColor,
    };

    const nextUsers = [...users, newUser];
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(nextUsers));
    await this.pushUserToRemote(newUser);

    this.recordAuditLog({
      entityType: 'auth',
      entityId: newUser.id,
      entityTitle: newUser.name,
      action: 'CREATE',
      summary: `[사전 계정·권한 등록] ${newUser.name} (${cleanDept} · ${cleanPos} · ${KPI_ACCESS_ROLE_META[params.kpiRole].shortLabel}) — 첫 가입/로그인 시 비밀번호 설정`,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-users-updated'));
    }

    return {
      success: true,
      message: `${newUser.name}님 계정이 '${KPI_ACCESS_ROLE_META[params.kpiRole].shortLabel}' 권한으로 사전 등록되었습니다.`,
      createdUser: newUser,
    };
  }

  public static isViewer(): boolean {
    return this.getCurrentUser().role === 'viewer';
  }

  // --- 감사 로그 (Audit Logs) 기록 및 자동 보관(90일 · 최대 300건) 관리 ---
  public static getAuditLogs(): AuditLog[] {
    this.initialize();
    const retentionCutoffMs =
      Date.now() - AUDIT_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const logs = safeJsonParse<AuditLog[]>(localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS), []).filter(
      (log) => {
        if (isSystemAuditStoreRow(log.id, log.entityTitle)) return false;
        if (isNoiseAuditLogRow(log.action, log.entityType)) return false;
        const ts = new Date(log.timestamp).getTime();
        if (Number.isFinite(ts) && ts < retentionCutoffMs) return false;
        return true;
      }
    );
    return logs
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, AUDIT_LOG_MAX_COUNT);
  }

  public static recordAuditLog(params: {
    entityType: 'task' | 'vacation' | 'kpi' | 'auth' | 'work_info' | 'onboarding' | 'policy';
    entityId: string;
    entityTitle: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'STATUS_CHANGE';
    summary: string;
    actorOverride?: { id: string; name: string; role: UserRole };
  }): void {
    // 단순 로그인·로그아웃 및 온보딩 체크 토글은 기록 제외
    if (isNoiseAuditLogRow(params.action, params.entityType)) {
      return;
    }

    const actor = params.actorOverride || this.getCurrentUser();
    const newLog: AuditLog = {
      id: generateUniqueId('log'),
      entityType: params.entityType,
      entityId: params.entityId,
      entityTitle: params.entityTitle,
      action: params.action,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: new Date().toISOString(),
      summary: params.summary,
    };

    const logs = this.getAuditLogs();
    const updated = [newLog, ...logs].slice(0, AUDIT_LOG_MAX_COUNT);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-audit-updated'));
    }

    // Supabase DB 비동기 반영
    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('audit_logs').insert({
        id: newLog.id,
        entity_type: newLog.entityType,
        entity_id: newLog.entityId,
        entity_title: newLog.entityTitle,
        action: newLog.action,
        actor_id: newLog.actorId,
        actor_name: newLog.actorName,
        actor_role: newLog.actorRole,
        timestamp: newLog.timestamp,
        summary: newLog.summary,
      }).then(({ error }) => {
        if (error) console.warn('Supabase audit log insert note:', error.message);
      });
    }
  }

  // 최고 관리자(최범열) 전용: 보관 기준(기본 90일 · 최대 300건) 초과 및 불필요 노이즈 감사 로그 수동 일괄 정리
  public static async adminPruneAuditLogs(options?: {
    keepDays?: number;
    keepMax?: number;
  }): Promise<{
    success: boolean;
    deletedCount: number;
    remainingCount: number;
    message: string;
  }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return {
        success: false,
        deletedCount: 0,
        remainingCount: this.getAuditLogs().length,
        message: '감사 로그 수동 정리는 관리자(최범열)만 수행할 수 있습니다.',
      };
    }

    const keepDays = options?.keepDays ?? AUDIT_LOG_RETENTION_DAYS;
    const keepMax = options?.keepMax ?? AUDIT_LOG_MAX_COUNT;
    const cutoffMs = Date.now() - keepDays * 24 * 60 * 60 * 1000;

    if (!isSupabaseEnabled()) {
      const localCleaned = this.getAuditLogs().slice(0, keepMax);
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(localCleaned));
      return {
        success: true,
        deletedCount: 0,
        remainingCount: localCleaned.length,
        message: `로컬 감사 로그 정리 완료 (현재 ${localCleaned.length}건 유지)`,
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return {
        success: false,
        deletedCount: 0,
        remainingCount: this.getAuditLogs().length,
        message: '클라우드 DB 클라이언트를 초기화할 수 없습니다.',
      };
    }

    const { data: allRows, error } = await client
      .from('audit_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(2000);

    if (error || !allRows) {
      return {
        success: false,
        deletedCount: 0,
        remainingCount: this.getAuditLogs().length,
        message: `로그 조회 실패: ${error?.message || '알 수 없는 오류'}`,
      };
    }

    const idsToDelete: string[] = [];
    const keptRows: any[] = [];

    for (const row of allRows) {
      // 시스템 스토어 레코드는 절대 삭제 금지
      if (isSystemAuditStoreRow(row.id, row.entity_title)) {
        continue;
      }
      const isTaskDeleteTombstone =
        row.entity_type === 'task' && row.action === 'DELETE';

      if (isNoiseAuditLogRow(row.action, row.entity_type)) {
        idsToDelete.push(String(row.id));
        continue;
      }

      const rowMs = new Date(row.timestamp).getTime();
      const isExpired = Number.isFinite(rowMs) && rowMs < cutoffMs;
      const isOverMax = keptRows.length >= keepMax;

      if (isExpired || isOverMax) {
        if (!isTaskDeleteTombstone) {
          idsToDelete.push(String(row.id));
        }
        continue;
      }

      keptRows.push(row);
    }

    for (let i = 0; i < idsToDelete.length; i += 100) {
      const batch = idsToDelete.slice(i, i + 100);
      await client.from('audit_logs').delete().in('id', batch);
    }

    const mappedKept: AuditLog[] = keptRows.map((row) => ({
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      entityTitle: row.entity_title,
      action: row.action,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      timestamp: row.timestamp,
      summary: row.summary,
    }));

    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(mappedKept));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-audit-updated'));
    }

    return {
      success: true,
      deletedCount: idsToDelete.length,
      remainingCount: mappedKept.length,
      message:
        idsToDelete.length > 0
          ? `불필요·만료 로그 ${idsToDelete.length}건을 정리했습니다. (현재 ${mappedKept.length}건 보관)`
          : `정리 대상 로그가 없습니다. (최근 ${keepDays}일 · 최대 ${keepMax}건 기준 ${mappedKept.length}건 정상 보관 중)`,
    };
  }

  // --- 1. 업무 관리 (Task) CRUD ---
  public static getTasks(): TaskItem[] {
    this.initialize();
    const supersededIds = new Set([
      // 디자인 구 수기 등록 6건
      'task-mvyiimh8-qp6sq',
      'task-mvyifvxj-u3ajq',
      'task-mvpzirjl-ji6dz',
      'task-mvowcjk1-vycle',
      'task-mvowbzus-ahlsu',
      'task-mvk8olb8-z6sqd',
      // 퍼블리싱 구 수기 등록 17건 (Notion 원본 과제로 통합 대체됨)
      'task-mw07wx9y-qj1ri',
      'task-mw07we5u-5j3gf',
      'task-mw07vop4-ehgh4',
      'task-mw07ulct-bx6n9',
      'task-mw07t7ws-g881o',
      'task-mw07twhn-8yqxt',
      'task-mw07iwf3-2wsmj',
      'task-mw07ha9v-nwa0p',
      'task-mw07gkqd-jsy3t',
      'task-mw07fdc8-hy2vg',
      'task-mw07dwff-2lo18',
      'task-mw07ckeq-frl6e',
      'task-mw07bpxz-5hjc0',
      'task-mw07ay8l-ftqdx',
      'task-mw075vzi-mlwsa',
      'task-mw077vd8-8jx92',
      'task-mw079msk-vkmyz',
    ]);
    const rawStored = safeJsonParse<TaskItem[]>(localStorage.getItem(STORAGE_KEYS.TASKS), []);
    const stored = rawStored.filter((t) => !supersededIds.has(String(t.id)));
    if (stored.length !== rawStored.length) {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(stored));
    }
    const trackOrder: Record<string, number> = {
      기획: 0,
      디자인: 1,
      퍼블리싱: 2,
    };

    // 시작일·마감일 기준 진행 상태 자동 산출, 기본값 보정 및 파트별(기획 -> 디자인 -> 퍼블리싱) 일관 정렬
    return stored
      .map((t) => {
        const autoStatus = computeTaskStatusByDates(
          t.startDate,
          t.dueDate,
          getTodayDateString(),
          t.status
        );
        return {
          ...t,
          startDate: t.startDate || '',
          dueDate: t.dueDate || '',
          track: t.track || '기획',
          status: autoStatus,
          progress: autoStatus === 'done' ? 100 : t.progress,
          attachments: Array.isArray(t.attachments) ? t.attachments : [],
          createdBy:
            t.id === 'task-mvk8olb8-z6sqd' && t.createdBy === '최범열' ? '박수민' : t.createdBy,
        };
      })
      .sort((a, b) => {
        const trackDiff = (trackOrder[a.track] ?? 0) - (trackOrder[b.track] ?? 0);
        if (trackDiff !== 0) return trackDiff;
        const aHasDate = Boolean(a.startDate || a.dueDate);
        const bHasDate = Boolean(b.startDate || b.dueDate);
        if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
        const startDiff = (b.startDate || '').localeCompare(a.startDate || '');
        if (startDiff !== 0) return startDiff;
        const dueDiff = (b.dueDate || '').localeCompare(a.dueDate || '');
        if (dueDiff !== 0) return dueDiff;
        return (a.title || '').localeCompare(b.title || '');
      });
  }

  // 공통 첨부파일(MS Office Excel · PPT · Word · PDF 등) Supabase Storage 업로드
  public static async uploadTaskAttachment(
    file: File,
    uploaderName: string,
    folder: 'tasks' | 'policies' = 'tasks'
  ): Promise<TaskAttachment> {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 파일을 업로드할 수 없습니다.');
    }
    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error('파일 크기는 최대 50MB 이하만 업로드할 수 있습니다.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 스토리지 연결이 활성화되어 있지 않습니다.');
    }

    const safeDisplayName = file.name.replace(/[\\/]/g, '_');
    const parts = safeDisplayName.split('.');
    const rawExt = parts.length > 1 ? parts.pop() || 'file' : 'file';
    const ext = rawExt.toLowerCase();
    const safeExt = ext.replace(/[^a-z0-9]/g, '') || 'bin';
    const uniqueKey = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const storagePath = `${folder}/${uniqueKey}.${safeExt}`;

    const mimeByExt: Record<string, string> = {
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      xls: 'application/vnd.ms-excel',
      csv: 'text/csv; charset=utf-8',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ppt: 'application/vnd.ms-powerpoint',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      doc: 'application/msword',
      pdf: 'application/pdf',
    };
    const resolvedContentType = file.type || mimeByExt[ext] || 'application/octet-stream';

    const { error: uploadErr } = await client.storage
      .from('task-attachments')
      .upload(storagePath, file, {
        upsert: true,
        contentType: resolvedContentType,
      });

    if (uploadErr) {
      throw new Error(`파일 업로드 실패: ${uploadErr.message}`);
    }

    const { data: pubData } = client.storage.from('task-attachments').getPublicUrl(storagePath);
    const downloadUrl = `${pubData.publicUrl}?download=${encodeURIComponent(safeDisplayName)}`;

    return {
      id: generateUniqueId('att'),
      name: safeDisplayName,
      url: downloadUrl,
      storagePath,
      size: file.size,
      ext,
      uploadedBy: uploaderName,
      uploadedAt: new Date().toISOString(),
    };
  }

  // Supabase Storage에서 첨부파일 객체 삭제
  public static async removeTaskAttachmentFromStorage(storagePath?: string): Promise<void> {
    if (!storagePath || !isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;
    try {
      await client.storage.from('task-attachments').remove([storagePath]);
    } catch (e) {
      console.warn('[Storage] Attachment delete note:', e);
    }
  }

  // Supabase 원격 DB로 업무 전송 (track 컬럼 유무와 무관한 스마트 2단계 전송)
  public static async pushTaskToRemote(task: TaskItem): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const autoStatus = computeTaskStatusByDates(
      task.startDate,
      task.dueDate,
      getTodayDateString(),
      task.status
    );
    const payloadWithTrack = {
      id: task.id,
      title: task.title,
      category: task.category,
      track: task.track || '기획',
      assignee_id: task.assigneeId,
      assignee_name: task.assigneeName,
      priority: task.priority,
      status: autoStatus,
      start_date: task.startDate ? task.startDate : null,
      due_date: task.dueDate ? task.dueDate : null,
      progress: autoStatus === 'done' ? 100 : task.progress,
      description: task.description,
      links: task.links,
      attachments: Array.isArray(task.attachments) ? task.attachments : [],
      workspace_project_id: task.workspaceProjectId || null,
      period: task.period || null,
      notion_url: task.notionUrl || null,
      figma_url: task.figmaUrl || null,
      jira_url: task.jiraUrl || null,
      artifact_url: task.artifactUrl || null,
      theme_index: task.themeIndex ?? 0,
      version: task.version || '0.1',
      created_by: task.createdBy,
      created_at: task.createdAt,
      updated_by: task.updatedBy,
      updated_at: task.updatedAt,
    };

    try {
      const { error } = await client.from('tasks').upsert(payloadWithTrack);
      if (error) {
        console.warn('[Supabase] Task push error:', error.message);
      } else {
        console.log(`[Supabase] Task [${task.title}] successfully synced to cloud DB.`);
      }
    } catch (e) {
      console.warn('[Supabase] Task push unexpected error:', e);
    }
  }

  // --- Notion (Sisun-Tasks) 양방향 실시간 동기화 (Supabase Edge Function 연동 · 쿨다운 및 서킷 브레이커 적용) ---
  public static async syncWithNotion(options?: {
    force?: boolean;
  }): Promise<{
    success: boolean;
    syncedCount: number;
    deletedCount?: number;
    deletedTitles?: string[];
    message?: string;
  }> {
    this.initialize();
    if (!this.isLoggedIn()) {
      return { success: true, syncedCount: 0 };
    }
    if (!isSupabaseEnabled()) {
      return { success: false, syncedCount: 0, message: '클라우드 DB 연결이 비활성화되어 있습니다.' };
    }

    const now = Date.now();
    if (!options?.force && now < this.syncBackoffUntil) {
      return {
        success: false,
        syncedCount: 0,
        message: '클라우드 트래픽 보호 모드가 작동 중입니다. 잠시 후 다시 시도해 주세요.',
      };
    }

    if (
      !options?.force &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return { success: true, syncedCount: 0 };
    }

    if (
      !options?.force &&
      this.lastNotionSyncedAt > 0 &&
      now - this.lastNotionSyncedAt < this.MIN_NOTION_SYNC_COOLDOWN_MS
    ) {
      return { success: true, syncedCount: 0 };
    }

    if (this.notionSyncPromise) {
      return this.notionSyncPromise;
    }

    this.notionSyncPromise = (async () => {
      try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/notion-sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'pull',
            force: Boolean(options?.force),
          }),
        });

        if (response.status === 402 || response.status === 429 || response.status >= 500) {
          this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
        }

        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.success) {
          return {
            success: false,
            syncedCount: 0,
            message: data?.error || data?.message || 'Notion 동기화 요청에 실패했습니다.',
          };
        }

        if (Array.isArray(data.deletedIds) && data.deletedIds.length > 0) {
          const deletedIdSet = new Set<string>(data.deletedIds.map((id: any) => String(id)));
          const stored = safeJsonParse<TaskItem[]>(localStorage.getItem(STORAGE_KEYS.TASKS), []);
          const filtered = stored.filter((t) => !deletedIdSet.has(String(t.id)));
          this.writeStorageIfChanged(STORAGE_KEYS.TASKS, filtered, 'ds-portal-tasks-updated');
        }

        this.lastNotionSyncedAt = Date.now();
        await this.syncFromSupabase({ force: true });
        return {
          success: true,
          syncedCount: Number(data.syncedCount || 0),
          deletedCount: Number(data.deletedCount || 0),
          deletedTitles: Array.isArray(data.deletedTitles) ? data.deletedTitles : [],
        };
      } catch (error) {
        this.syncBackoffUntil = Date.now() + this.ERROR_CIRCUIT_BREAKER_MS;
        console.warn('[Notion Sync] Pull error:', error);
        return {
          success: false,
          syncedCount: 0,
          message: error instanceof Error ? error.message : 'Notion 동기화 중 네트워크 오류가 발생했습니다.',
        };
      } finally {
        this.notionSyncPromise = null;
      }
    })();

    return this.notionSyncPromise;
  }

  public static async pushTaskUpdateToNotion(
    task: TaskItem
  ): Promise<{ success: boolean; notionUrl?: string }> {
    if (!isSupabaseEnabled()) return { success: false };
    const isNotionLinked = String(task.id).startsWith('notion-') || Boolean(task.notionUrl);
    if (!isNotionLinked) return { success: false };

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/notion-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push_update',
          task,
        }),
      });
      const data = await response.json();
      return {
        success: Boolean(data?.success),
        notionUrl: data?.notionUrl,
      };
    } catch (error) {
      console.warn('[Notion Sync] Push update error:', error);
      return { success: false };
    }
  }

  public static async pushTaskCreateToNotion(
    task: TaskItem
  ): Promise<{ success: boolean; notionUrl?: string }> {
    if (!isSupabaseEnabled()) return { success: false };

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/notion-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push_create',
          task,
        }),
      });
      const data = await response.json();
      if (data?.success && data?.notionUrl) {
        const stored = safeJsonParse<TaskItem[]>(localStorage.getItem(STORAGE_KEYS.TASKS), []);
        const updated = stored.map((t) =>
          t.id === task.id ? { ...t, notionUrl: data.notionUrl } : t
        );
        localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(updated));
        await this.pushTaskToRemote({ ...task, notionUrl: data.notionUrl });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ds-portal-tasks-updated'));
        }
        return { success: true, notionUrl: data.notionUrl };
      }
      return { success: false };
    } catch (error) {
      console.warn('[Notion Sync] Push create error:', error);
      return { success: false };
    }
  }

  public static createTask(
    data: Omit<TaskItem, 'id' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt'>,
    actor?: User,
    options?: { syncToNotion?: boolean }
  ): TaskItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 업무를 등록할 수 없습니다.');
    }
    const currentUser = actor || this.getCurrentUser();
    const now = new Date().toISOString();
    const normalizedStartDate = (data.startDate || '').trim();
    const normalizedDueDate = (data.dueDate || '').trim();
    const autoStatus = computeTaskStatusByDates(
      normalizedStartDate,
      normalizedDueDate,
      getTodayDateString(),
      data.status
    );
    const planningLink = data.links?.find((l) => !l.url.includes('figma.com'))?.url || data.artifactUrl || '';
    const figmaLink = data.figmaUrl || data.links?.find((l) => l.url.includes('figma.com'))?.url || '';
    const extractedWpMatch = planningLink.match(/[?&]project=([a-zA-Z0-9_-]+)/);
    const extractedWpId = extractedWpMatch ? extractedWpMatch[1] : data.workspaceProjectId;

    const newTask: TaskItem = {
      ...data,
      startDate: normalizedStartDate,
      dueDate: normalizedDueDate,
      track: data.track || '기획',
      status: autoStatus,
      progress: autoStatus === 'done' ? 100 : 0,
      workspaceProjectId: extractedWpId,
      artifactUrl: planningLink || undefined,
      figmaUrl: figmaLink || undefined,
      id: generateUniqueId('task'),
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const tasks = this.getTasks();
    const updated = [newTask, ...tasks];
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(updated));

    this.recordAuditLog({
      entityType: 'task',
      entityId: newTask.id,
      entityTitle: newTask.title,
      action: 'CREATE',
      summary: `새 업무 등록: [${newTask.track} · ${newTask.category}] ${newTask.title} (담당: ${newTask.assigneeName})`,
      actorOverride: { id: currentUser.id, name: currentUser.name, role: currentUser.role },
    });

    // Supabase DB 비동기 반영 (스마트 2단계 전송)
    this.pushTaskToRemote(newTask);

    // Notion (Sisun-Tasks) 양방향 동시 등록
    const shouldSyncNotion =
      options?.syncToNotion ??
      (currentUser.name.trim() === '최범열' ||
        newTask.assigneeName?.trim() === '최범열' ||
        currentUser.name.trim() === '고범곤' ||
        newTask.assigneeName?.trim() === '고범곤' ||
        currentUser.name.trim() === '박수민' ||
        newTask.assigneeName?.trim() === '박수민' ||
        currentUser.name.trim() === '김리아' ||
        newTask.assigneeName?.trim() === '김리아' ||
        newTask.track === '기획' ||
        newTask.track === '디자인' ||
        newTask.track === '퍼블리싱');
    if (shouldSyncNotion) {
      this.pushTaskCreateToNotion(newTask);
    }

    return newTask;
  }

  public static updateTask(
    taskId: string,
    changes: Partial<TaskItem>,
    actor?: User,
    options?: { syncToNotion?: boolean }
  ): TaskItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 업무를 수정할 수 없습니다.');
    }
    const tasks = this.getTasks();
    const index = tasks.findIndex((t) => t.id === taskId);
    if (index === -1) {
      throw new Error('수정할 업무 항목을 찾을 수 없습니다.');
    }

    const currentUser = actor || this.getCurrentUser();
    const original = tasks[index];
    const now = new Date().toISOString();
    const nextStartDate =
      changes.startDate !== undefined
        ? (changes.startDate || '').trim()
        : (original.startDate || '').trim();
    const nextDueDate =
      changes.dueDate !== undefined
        ? (changes.dueDate || '').trim()
        : (original.dueDate || '').trim();
    const autoStatus = computeTaskStatusByDates(
      nextStartDate,
      nextDueDate,
      getTodayDateString(),
      changes.status || original.status
    );

    const nextLinks = changes.links ?? original.links;
    const planningLink =
      nextLinks?.find((l) => !l.url.includes('figma.com'))?.url ||
      (changes.artifactUrl !== undefined ? changes.artifactUrl : original.artifactUrl) ||
      '';
    const figmaLink =
      (changes.figmaUrl !== undefined ? changes.figmaUrl : original.figmaUrl) ||
      nextLinks?.find((l) => l.url.includes('figma.com'))?.url ||
      '';
    const extractedWpMatch = planningLink.match(/[?&]project=([a-zA-Z0-9_-]+)/);
    const nextWorkspaceProjectId = extractedWpMatch
      ? extractedWpMatch[1]
      : changes.workspaceProjectId ?? original.workspaceProjectId;

    const updatedTask: TaskItem = {
      ...original,
      ...changes,
      startDate: nextStartDate,
      dueDate: nextDueDate,
      status: autoStatus,
      progress:
        autoStatus === 'done'
          ? 100
          : original.status === 'done'
            ? 0
            : original.progress,
      track: changes.track || original.track || '기획',
      workspaceProjectId: nextWorkspaceProjectId,
      artifactUrl: planningLink || undefined,
      figmaUrl: figmaLink || undefined,
      createdBy: original.createdBy,
      createdAt: original.createdAt,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    tasks[index] = updatedTask;
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));

    const changeNotes: string[] = [];
    if (changes.track && changes.track !== original.track) {
      changeNotes.push(`파트: ${original.track} → ${changes.track}`);
    }
    if (autoStatus !== original.status) {
      changeNotes.push(`상태: ${original.status} → ${autoStatus}`);
    }
    const prevSchedule =
      original.startDate || original.dueDate
        ? `${original.startDate || '미정'} ~ ${original.dueDate || '미정'}`
        : '일정 미정';
    const nextSchedule =
      nextStartDate || nextDueDate
        ? `${nextStartDate || '미정'} ~ ${nextDueDate || '미정'}`
        : '일정 미정';
    if (prevSchedule !== nextSchedule) {
      changeNotes.push(`일정: ${prevSchedule} → ${nextSchedule}`);
    }
    if (changes.progress !== undefined && changes.progress !== original.progress) {
      changeNotes.push(`진척률: ${original.progress}% → ${changes.progress}%`);
    }
    if (changes.priority && changes.priority !== original.priority) {
      changeNotes.push(`우선순위: ${original.priority} → ${changes.priority}`);
    }
    const summaryText = changeNotes.length > 0 
      ? `업무 변경: ${changeNotes.join(', ')}`
      : `업무 정보 수정: ${updatedTask.title}`;

    this.recordAuditLog({
      entityType: 'task',
      entityId: updatedTask.id,
      entityTitle: updatedTask.title,
      action: 'UPDATE',
      summary: summaryText,
      actorOverride: { id: currentUser.id, name: currentUser.name, role: currentUser.role },
    });

    // Supabase DB 비동기 반영 (스마트 2단계 전송)
    this.pushTaskToRemote(updatedTask);

    // Notion (Sisun-Tasks) 양방향 업데이트 반영
    const isAlreadyNotionLinked =
      String(updatedTask.id).startsWith('notion-') || Boolean(updatedTask.notionUrl);
    if (isAlreadyNotionLinked) {
      this.pushTaskUpdateToNotion(updatedTask);
    } else if (options?.syncToNotion) {
      this.pushTaskCreateToNotion(updatedTask);
    }

    return updatedTask;
  }

  public static async pushTaskDeleteToNotion(
    task: Pick<TaskItem, 'id' | 'notionUrl' | 'title'>
  ): Promise<{ success: boolean }> {
    if (!isSupabaseEnabled()) return { success: false };
    const isNotionLinked = String(task.id).startsWith('notion-') || Boolean(task.notionUrl);
    if (!isNotionLinked) return { success: false };

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/notion-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push_delete',
          task: {
            id: task.id,
            notionUrl: task.notionUrl,
            title: task.title,
          },
        }),
      });
      const data = await response.json();
      return {
        success: Boolean(data?.success),
      };
    } catch (error) {
      console.warn('[Notion Sync] Push delete error:', error);
      return { success: false };
    }
  }

  public static deleteTask(taskId: string): void {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 업무를 삭제할 수 없습니다.');
    }
    const tasks = this.getTasks();
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    const filtered = tasks.filter((t) => t.id !== taskId);
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(filtered));

    const isNotionLinked = String(target.id).startsWith('notion-') || Boolean(target.notionUrl);

    this.recordAuditLog({
      entityType: 'task',
      entityId: target.id,
      entityTitle: target.title,
      action: 'DELETE',
      summary: isNotionLinked
        ? `업무 삭제 (Notion 휴지통 연동): [${target.track || '기획'} · ${target.category}] ${target.title}`
        : `업무 삭제: [${target.track || '기획'} · ${target.category}] ${target.title}`,
    });

    // Supabase DB 삭제
    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('tasks').delete().eq('id', taskId).then(({ error }) => {
        if (error) console.warn('Supabase task delete note:', error.message);
      });
    }

    // Notion (Sisun-Tasks) 연동 과제인 경우 휴지통(in_trash)으로 동시 이동
    if (isNotionLinked) {
      this.pushTaskDeleteToNotion(target);
    }
  }

  // --- 2. 휴가 관리 (Vacation) CRUD ---
  public static getVacations(): VacationItem[] {
    this.initialize();
    return safeJsonParse<VacationItem[]>(localStorage.getItem(STORAGE_KEYS.VACATIONS), []);
  }

  public static createVacation(data: Omit<VacationItem, 'id' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt'>): VacationItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 휴가를 등록할 수 없습니다.');
    }
    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const newVacation: VacationItem = {
      ...data,
      id: generateUniqueId('vac'),
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const vacations = this.getVacations();
    const updated = [newVacation, ...vacations];
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(updated));

    this.recordAuditLog({
      entityType: 'vacation',
      entityId: newVacation.id,
      entityTitle: `${newVacation.userName} 일정`,
      action: 'CREATE',
      summary: `휴가 등록: ${newVacation.userName} (${newVacation.startDate}~${newVacation.endDate}, 대행: ${newVacation.deputyName})`,
    });

    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('vacations').insert({
        id: newVacation.id,
        user_id: newVacation.userId,
        user_name: newVacation.userName,
        department: newVacation.department,
        type: newVacation.type,
        start_date: newVacation.startDate,
        end_date: newVacation.endDate,
        deputy_id: newVacation.deputyId,
        deputy_name: newVacation.deputyName,
        contact: newVacation.contact,
        notes: newVacation.notes,
        created_by: newVacation.createdBy,
        created_at: newVacation.createdAt,
        updated_by: newVacation.updatedBy,
        updated_at: newVacation.updatedAt,
      }).then(({ error }) => {
        if (error) console.warn('Supabase vacation insert note:', error.message);
      });
    }

    return newVacation;
  }

  public static updateVacation(id: string, changes: Partial<VacationItem>): VacationItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 휴가를 수정할 수 없습니다.');
    }
    const vacations = this.getVacations();
    const index = vacations.findIndex((v) => v.id === id);
    if (index === -1) throw new Error('휴가 항목을 찾을 수 없습니다.');

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const updated: VacationItem = {
      ...vacations[index],
      ...changes,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    vacations[index] = updated;
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));

    this.recordAuditLog({
      entityType: 'vacation',
      entityId: updated.id,
      entityTitle: `${updated.userName} 일정`,
      action: 'UPDATE',
      summary: `휴가 일정 수정: ${updated.userName} (${updated.startDate}~${updated.endDate})`,
    });

    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('vacations').update({
        user_id: updated.userId,
        user_name: updated.userName,
        department: updated.department,
        type: updated.type,
        start_date: updated.startDate,
        end_date: updated.endDate,
        deputy_id: updated.deputyId,
        deputy_name: updated.deputyName,
        contact: updated.contact,
        notes: updated.notes,
        updated_by: updated.updatedBy,
        updated_at: updated.updatedAt,
      }).eq('id', updated.id).then(({ error }) => {
        if (error) console.warn('Supabase vacation update note:', error.message);
      });
    }

    return updated;
  }

  public static deleteVacation(id: string): void {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 휴가를 취소할 수 없습니다.');
    }
    const vacations = this.getVacations();
    const target = vacations.find((v) => v.id === id);
    if (!target) return;

    const filtered = vacations.filter((v) => v.id !== id);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(filtered));

    this.recordAuditLog({
      entityType: 'vacation',
      entityId: target.id,
      entityTitle: `${target.userName} 일정`,
      action: 'DELETE',
      summary: `휴가 취소/삭제: ${target.userName} (${target.startDate}~${target.endDate})`,
    });

    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('vacations').delete().eq('id', id).then(({ error }) => {
        if (error) console.warn('Supabase vacation delete note:', error.message);
      });
    }
  }

  // --- 3. KPI 관리 CRUD & 분기 자동 생성 · 기간 잠금 프로세스 (분기 전용: Q1 ~ Q4) ---
  public static ensureAutoQuarterlyKpis(options?: { syncRemote?: boolean }): KpiItem[] {
    this.initialize();
    const validQuarterSet = new Set(['Q1', 'Q2', 'Q3', 'Q4']);
    const raw = safeJsonParse<KpiItem[]>(localStorage.getItem(STORAGE_KEYS.KPIS), []).filter(
      (k) => validQuarterSet.has(String(k.quarter || ''))
    );

    const members = this.getServicePlanningMembers();
    if (members.length === 0) return raw;

    const todayStr = getTodayDateString();
    const todayYear = Number(todayStr.slice(0, 4)) || 2026;
    const overrides = safeJsonParse<Record<string, KpiCycleSchedule>>(
      localStorage.getItem(STORAGE_KEYS.KPI_SCHEDULES),
      {}
    );

    // 2026-Q4(KPI 도입 기수)부터 현재 연도까지 수행·평가 진행 중인 기수 목록 산출
    const candidateCycles: { year: number; quarter: KpiQuarter; schedule: KpiCycleSchedule }[] = [];
    const quartersOrder: KpiQuarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];

    for (let yr = 2026; yr <= todayYear + 1; yr += 1) {
      for (const qt of quartersOrder) {
        if (yr === 2026 && qt !== 'Q4') continue;
        const cycleKey = buildKpiCycleKey(yr, qt);
        const base = computeDefaultKpiCycleSchedule(yr, qt);
        const schedule = overrides[cycleKey]
          ? { ...base, ...overrides[cycleKey], cycleKey, year: yr, quarter: qt }
          : base;
        // 분기 개시일(1/1, 4/1, 7/1, 10/1)이 도래했고 아직 최종 평가 마감일 전인 활성 기수만 자동 생성
        if (todayStr >= schedule.execStart && todayStr <= schedule.finalEvalEnd) {
          candidateCycles.push({ year: yr, quarter: qt, schedule });
        }
      }
    }

    // 만약 오늘 날짜가 기수 사이 공백이더라도 현재 분기가 2026-Q4 이상이면 개시일 도래 시 포함
    const currentQ = resolveCurrentQuarterFromDate(todayStr);
    if (
      (todayYear > 2026 || (todayYear === 2026 && currentQ === 'Q4')) &&
      !candidateCycles.some((c) => c.year === todayYear && c.quarter === currentQ)
    ) {
      const cycleKey = buildKpiCycleKey(todayYear, currentQ);
      const base = computeDefaultKpiCycleSchedule(todayYear, currentQ);
      const schedule = overrides[cycleKey]
        ? { ...base, ...overrides[cycleKey], cycleKey, year: todayYear, quarter: currentQ }
        : base;
      if (todayStr >= schedule.execStart && todayStr <= schedule.finalEvalEnd) {
        candidateCycles.push({ year: todayYear, quarter: currentQ, schedule });
      }
    }

    let hasChanges = false;
    const upsertedItems: KpiItem[] = [];
    const nextList: KpiItem[] = [...raw];
    const nowIso = new Date().toISOString();

    for (const { year, quarter } of candidateCycles) {
      for (const member of members) {
        const memberName = member.name.trim();
        if (!memberName) continue;
        const memberTrack = resolveMemberDefaultTrack(memberName);
        const templates = STANDARD_KPI_TEMPLATES[memberTrack] || STANDARD_KPI_TEMPLATES['기획'];

        const memberCycleIndices: number[] = [];
        nextList.forEach((item, idx) => {
          if (
            Number(item.year || 2026) === year &&
            item.quarter === quarter &&
            item.targetScope !== 'team' &&
            (item.ownerName?.trim() === memberName ||
              (item.ownerId && String(item.ownerId) === String(member.id)))
          ) {
            memberCycleIndices.push(idx);
          }
        });

        const usedIndices = new Set<number>();

        for (const tpl of templates) {
          // 1순위: slotIndex 일치 또는 타이틀/레거시 슬롯 매칭
          let matchedIdx = memberCycleIndices.find(
            (idx) => !usedIndices.has(idx) && resolveKpiSlotIndex(nextList[idx]) === tpl.slotIndex
          );
          // 2순위: 미분류 기존 항목 폴백 매칭
          if (matchedIdx === undefined) {
            matchedIdx = memberCycleIndices.find((idx) => !usedIndices.has(idx));
          }

          if (matchedIdx !== undefined) {
            usedIndices.add(matchedIdx);
            const existing = nextList[matchedIdx];
            const isFinalized = Boolean(existing.directorGrade);

            // 아직 최종 확정되지 않은 항목은 표준 타이틀·가중치·측정기준·달성기준·슬롯번호 동기화 (매핑 과제·평가 내역 100% 보존)
            if (
              !isFinalized &&
              (existing.title !== tpl.title ||
                Number(existing.weight) !== tpl.weight ||
                existing.targetMetric !== tpl.targetMetric ||
                existing.targetValue !== tpl.targetValue ||
                existing.track !== memberTrack ||
                existing.slotIndex !== tpl.slotIndex ||
                existing.ownerId !== member.id)
            ) {
              const syncedItem: KpiItem = {
                ...existing,
                ownerId: member.id,
                ownerName: memberName,
                track: memberTrack,
                slotIndex: tpl.slotIndex,
                title: tpl.title,
                weight: tpl.weight,
                targetMetric: tpl.targetMetric,
                targetValue: tpl.targetValue,
                status: existing.status === 'planning' ? 'in_progress' : existing.status,
                stage: existing.stage === 'draft' ? 'aligned' : existing.stage || 'aligned',
              };
              nextList[matchedIdx] = syncedItem;
              upsertedItems.push(syncedItem);
              hasChanges = true;
            }
          } else {
            const detId = buildAutoKpiDeterministicId(
              year,
              quarter,
              member.id || memberName,
              tpl.slotIndex
            );
            const alreadyByIdIdx = nextList.findIndex((x) => x.id === detId);
            if (alreadyByIdIdx === -1) {
              const createdItem: KpiItem = {
                id: detId,
                year,
                quarter,
                targetScope: 'individual',
                ownerId: member.id,
                ownerName: memberName,
                track: memberTrack,
                slotIndex: tpl.slotIndex,
                title: tpl.title,
                targetMetric: tpl.targetMetric,
                targetValue: tpl.targetValue,
                currentValue: '',
                weight: tpl.weight,
                achievementRate: 0,
                status: 'in_progress',
                stage: 'aligned',
                linkedTaskIds: [],
                checkins: [],
                peerReviews: [],
                selfEvaluation: '',
                finalEvaluation: '',
                evaluatorName: '유은정',
                createdBy: 'SYSTEM',
                createdAt: nowIso,
                updatedBy: 'SYSTEM',
                updatedAt: nowIso,
              };
              nextList.push(createdItem);
              upsertedItems.push(createdItem);
              hasChanges = true;
            }
          }
        }
      }
    }

    if (hasChanges) {
      const changedInStorage = this.writeStorageIfChanged(
        STORAGE_KEYS.KPIS,
        nextList,
        'ds-portal-kpis-updated'
      );
      if (
        changedInStorage &&
        options?.syncRemote &&
        isSupabaseEnabled() &&
        Date.now() >= this.syncBackoffUntil
      ) {
        const client = getSupabaseClient();
        if (client && upsertedItems.length > 0) {
          const rows = upsertedItems.map((item) => ({
            id: item.id,
            year: item.year,
            quarter: item.quarter,
            target_scope: item.targetScope,
            owner_name: item.ownerName,
            title: item.title,
            target_metric: item.targetMetric,
            target_value: item.targetValue,
            current_value: item.currentValue || '',
            weight: item.weight,
            achievement_rate: item.achievementRate || 0,
            status: item.status,
            self_evaluation: item.selfEvaluation || '',
            final_evaluation: item.finalEvaluation || '',
            evaluator_name: item.evaluatorName || '유은정',
            created_by: item.createdBy || 'SYSTEM',
            created_at: item.createdAt || nowIso,
            updated_by: item.updatedBy || 'SYSTEM',
            updated_at: item.updatedAt || nowIso,
          }));
          client
            .from('kpis')
            .upsert(rows, { onConflict: 'id' })
            .then(({ error }) => {
              if (error) console.warn('Supabase auto kpi upsert note:', error.message);
            });
          void this.pushExtendedKpisToRemote(nextList);
        }
      }
    }

    return nextList;
  }

  public static getKpis(): KpiItem[] {
    this.initialize();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ds_planning_kpis_clean_v1');
    }
    const ensured = this.ensureAutoQuarterlyKpis({ syncRemote: false });
    const todayStr = getTodayDateString();
    const overrides = safeJsonParse<Record<string, KpiCycleSchedule>>(
      localStorage.getItem(STORAGE_KEYS.KPI_SCHEDULES),
      {}
    );

    return ensured
      .map((k) => {
        const yr = Number(k.year || 2026);
        const qt: KpiQuarter = k.quarter;
        const cycleKey = buildKpiCycleKey(yr, qt);
        const schedule = overrides[cycleKey]
          ? { ...computeDefaultKpiCycleSchedule(yr, qt), ...overrides[cycleKey] }
          : computeDefaultKpiCycleSchedule(yr, qt);

        const resolvedStatus =
          k.status === 'planning' && todayStr >= schedule.execStart ? 'in_progress' : k.status;
        const resolvedTrack = k.track || resolveMemberDefaultTrack(k.ownerName);
        const resolvedSlot = resolveKpiSlotIndex({
          slotIndex: k.slotIndex,
          track: resolvedTrack,
          title: k.title,
        });

        const normalizedSlot: 1 | 2 | 3 | undefined =
          resolvedSlot === 1 || resolvedSlot === 2 || resolvedSlot === 3
            ? resolvedSlot
            : undefined;

        return {
          ...k,
          year: yr,
          quarter: qt,
          status: resolvedStatus,
          stage: k.stage || (resolvedStatus === 'planning' ? 'draft' : 'aligned'),
          linkedTaskIds: Array.isArray(k.linkedTaskIds) ? k.linkedTaskIds : [],
          checkins: Array.isArray(k.checkins) ? k.checkins : [],
          peerReviews: Array.isArray(k.peerReviews)
            ? k.peerReviews.map((pr) => ({
                ...pr,
                reviewerName: '익명 동료',
              }))
            : [],
          track: resolvedTrack,
          slotIndex: normalizedSlot,
        };
      })
      .sort((a, b) => {
        const slotDiff = resolveKpiSlotIndex(a) - resolveKpiSlotIndex(b);
        if (slotDiff !== 0) return slotDiff;
        return a.id.localeCompare(b.id);
      });
  }

  // --- KPI 평가 기수별 자동 스케줄 및 관리자(최범열) 미세 조정 스토어 ---
  public static getKpiScheduleOverrides(): Record<string, KpiCycleSchedule> {
    this.initialize();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ds_planning_kpi_schedules_v1');
    }
    return safeJsonParse<Record<string, KpiCycleSchedule>>(
      localStorage.getItem(STORAGE_KEYS.KPI_SCHEDULES),
      {}
    );
  }

  public static getKpiCycleSchedule(year: number, quarter: KpiQuarter): KpiCycleSchedule {
    const base = computeDefaultKpiCycleSchedule(year, quarter);
    const overrides = this.getKpiScheduleOverrides();
    const saved = overrides[base.cycleKey];
    if (!saved) return base;
    return {
      ...base,
      ...saved,
      cycleKey: base.cycleKey,
      year,
      quarter,
      isCustomized: true,
    };
  }

  private static async pushKpiSchedulesToRemote(
    map: Record<string, KpiCycleSchedule>
  ): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;
    const currentUser = this.getCurrentUser();
    try {
      await client.from('audit_logs').upsert({
        id: KPI_SCHEDULE_CLOUD_RECORD_ID,
        entity_type: 'kpi',
        entity_id: 'sys-kpi-schedule',
        entity_title: 'KPI_SCHEDULE_STORE',
        action: 'UPDATE',
        actor_id: currentUser.id,
        actor_name: 'SYSTEM',
        actor_role: currentUser.role,
        timestamp: new Date().toISOString(),
        summary: JSON.stringify(map),
      });
    } catch (e) {
      console.warn('Supabase kpi schedule sync note:', e);
    }
  }

  public static async saveKpiCycleScheduleOverride(
    schedule: KpiCycleSchedule
  ): Promise<{ success: boolean; message: string }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return { success: false, message: 'KPI 공식 일정 조정은 관리자(최범열)만 수행할 수 있습니다.' };
    }

    const cycleKey = buildKpiCycleKey(schedule.year, schedule.quarter);
    const overrides = this.getKpiScheduleOverrides();
    const updatedSchedule: KpiCycleSchedule = {
      ...schedule,
      cycleKey,
      isCustomized: true,
      updatedBy: currentUser.name,
      updatedAt: new Date().toISOString(),
    };
    const nextMap = {
      ...overrides,
      [cycleKey]: updatedSchedule,
    };

    localStorage.setItem(STORAGE_KEYS.KPI_SCHEDULES, JSON.stringify(nextMap));
    await this.pushKpiSchedulesToRemote(nextMap);

    const label = formatCycleFullLabel(schedule.year, schedule.quarter);
    this.recordAuditLog({
      entityType: 'kpi',
      entityId: cycleKey,
      entityTitle: `${label} KPI 공식 일정`,
      action: 'UPDATE',
      summary: `[KPI 일정 조정] ${label} 평가 기수 일정 미세 조정 반영 (목표수립 ${schedule.goalSetupStart}~${schedule.goalSetupEnd}, 최종평가 ~${schedule.finalEvalEnd})`,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-kpi-schedules-updated'));
    }

    return {
      success: true,
      message: `${label} KPI 공식 일정이 저장되었으며 [팀 통합 일정]에 즉시 반영되었습니다.`,
    };
  }

  public static async resetKpiCycleScheduleOverride(
    year: number,
    quarter: KpiQuarter
  ): Promise<{ success: boolean; message: string }> {
    const currentUser = this.getCurrentUser();
    if (!canManageUserPermissions(currentUser)) {
      return { success: false, message: 'KPI 공식 일정 초기화는 관리자(최범열)만 수행할 수 있습니다.' };
    }

    const cycleKey = buildKpiCycleKey(year, quarter);
    const overrides = { ...this.getKpiScheduleOverrides() };
    delete overrides[cycleKey];

    localStorage.setItem(STORAGE_KEYS.KPI_SCHEDULES, JSON.stringify(overrides));
    await this.pushKpiSchedulesToRemote(overrides);

    const label = formatCycleFullLabel(year, quarter);
    this.recordAuditLog({
      entityType: 'kpi',
      entityId: cycleKey,
      entityTitle: `${label} KPI 공식 일정`,
      action: 'UPDATE',
      summary: `[KPI 일정 복원] ${label} 평가 기수 일정을 표준 4주 순차 자동 일정으로 초기화함`,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-kpi-schedules-updated'));
    }

    return {
      success: true,
      message: `${label} KPI 공식 일정이 표준 자동 일정으로 복원되었습니다.`,
    };
  }

  private static async pushExtendedKpisToRemote(
    kpis: KpiItem[],
    options?: { updatedId?: string; deletedId?: string }
  ): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const currentUser = this.getCurrentUser();
    try {
      let mergedList: KpiItem[] = [...kpis];

      // 원격 최신 스냅샷을 먼저 조회·병합하여 동시 접속 중인 타 팀원의 자가·다면평가 덮어쓰기 방지
      const { data: existingRow } = await client
        .from('audit_logs')
        .select('summary')
        .eq('id', KPI_CLOUD_RECORD_ID)
        .maybeSingle();

      if (existingRow && typeof existingRow.summary === 'string') {
        const remoteList = safeJsonParse<KpiItem[]>(existingRow.summary, []);
        if (Array.isArray(remoteList) && remoteList.length > 0) {
          const byId = new Map<string, KpiItem>();
          for (const rem of remoteList) {
            if (!rem?.id) continue;
            if (options?.deletedId && String(rem.id) === String(options.deletedId)) continue;
            byId.set(String(rem.id), rem);
          }

          for (const loc of kpis) {
            if (!loc?.id) continue;
            const idStr = String(loc.id);
            if (options?.deletedId && idStr === String(options.deletedId)) continue;
            const rem = byId.get(idStr);
            if (!rem) {
              byId.set(idStr, loc);
              continue;
            }

            // 방금 저장 대상인 KPI는 로컬 변경값을 우선하되 무기명 다면평가 목록은 합집합 유지
            const peerMap = new Map<string, KpiPeerReview>();
            for (const pr of [...(rem.peerReviews || []), ...(loc.peerReviews || [])]) {
              if (!pr) continue;
              const rKey = String(pr.reviewerId || pr.id || '');
              if (!rKey) continue;
              const prev = peerMap.get(rKey);
              const prevTs = prev?.submittedAt ? new Date(prev.submittedAt).getTime() : 0;
              const nextTs = pr.submittedAt ? new Date(pr.submittedAt).getTime() : 0;
              if (!prev || nextTs >= prevTs) {
                peerMap.set(rKey, { ...pr, reviewerName: '익명 동료' });
              }
            }
            const mergedPeers = Array.from(peerMap.values());
            const mergedPeerAvg =
              mergedPeers.length > 0
                ? Number(
                    (
                      mergedPeers.reduce(
                        (s, r) => s + (Number(r.scoreCollaboration) + Number(r.scoreQuality)) / 2,
                        0
                      ) / mergedPeers.length
                    ).toFixed(1)
                  )
                : loc.peerAvgScore ?? rem.peerAvgScore;

            if (options?.updatedId && idStr === String(options.updatedId)) {
              byId.set(idStr, {
                ...rem,
                ...loc,
                peerReviews: mergedPeers,
                peerAvgScore: mergedPeerAvg,
              });
            } else {
              const remTs = rem.updatedAt ? new Date(rem.updatedAt).getTime() : 0;
              const locTs = loc.updatedAt ? new Date(loc.updatedAt).getTime() : 0;
              const newer = locTs >= remTs ? loc : rem;
              const older = locTs >= remTs ? rem : loc;
              byId.set(idStr, {
                ...older,
                ...newer,
                selfEvaluation: (newer.selfEvaluation || '').trim() || (older.selfEvaluation || '').trim(),
                selfScore: newer.selfScore ?? older.selfScore,
                peerReviews: mergedPeers,
                peerAvgScore: mergedPeerAvg,
              });
            }
          }

          mergedList = Array.from(byId.values());
          this.writeStorageIfChanged(
            STORAGE_KEYS.KPIS,
            mergedList,
            'ds-portal-kpis-updated'
          );
        }
      }

      const { error: upsertErr } = await client.from('audit_logs').upsert({
        id: KPI_CLOUD_RECORD_ID,
        entity_type: 'kpi',
        entity_id: 'sys-kpi-extended',
        entity_title: 'KPI_EXTENDED_STORE',
        action: 'UPDATE',
        actor_id: currentUser.id,
        actor_name: 'SYSTEM',
        actor_role: currentUser.role,
        timestamp: new Date().toISOString(),
        summary: JSON.stringify(mergedList),
      });
      if (upsertErr) {
        console.warn('Supabase kpi extended upsert note:', upsertErr.message);
      }
    } catch (e) {
      console.warn('Supabase kpi extended sync note:', e);
    }
  }

  public static createKpi(data: Omit<KpiItem, 'id' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt'>): KpiItem {
    const currentUser = this.getCurrentUser();
    const kpiRole = resolveKpiAccessRole(currentUser);
    if (kpiRole !== 'team_lead' && kpiRole !== 'team_member') {
      throw new Error('서비스기획팀 구성원만 KPI 목표를 수립할 수 있습니다.');
    }

    // 일반 팀원(team_member)은 오직 본인 명의의 개인 KPI만 등록 가능
    const enforcedScope = kpiRole === 'team_member' ? 'individual' : data.targetScope;
    const enforcedOwnerId =
      kpiRole === 'team_member'
        ? currentUser.id
        : enforcedScope === 'team'
          ? undefined
          : data.ownerId || currentUser.id;
    const enforcedOwnerName =
      kpiRole === 'team_member'
        ? currentUser.name
        : enforcedScope === 'team'
          ? '서비스기획팀 전체'
          : data.ownerName || currentUser.name;

    const now = new Date().toISOString();
    const newKpi: KpiItem = {
      ...data,
      targetScope: enforcedScope,
      ownerId: enforcedOwnerId,
      ownerName: enforcedOwnerName,
      id: generateUniqueId('kpi'),
      stage: data.stage || 'draft',
      track: data.track || '기획',
      checkins: data.checkins || [],
      peerReviews: data.peerReviews || [],
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const kpis = this.getKpis();
    const updated = [newKpi, ...kpis];
    localStorage.setItem(STORAGE_KEYS.KPIS, JSON.stringify(updated));
    this.pushExtendedKpisToRemote(updated, { updatedId: newKpi.id });

    this.recordAuditLog({
      entityType: 'kpi',
      entityId: newKpi.id,
      entityTitle: newKpi.title,
      action: 'CREATE',
      summary: `KPI 목표 등록: [${newKpi.quarter} · ${newKpi.track}] ${newKpi.title} (가중치: ${newKpi.weight}%, 담당: ${newKpi.ownerName})`,
    });

    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('kpis').insert({
        id: newKpi.id,
        year: newKpi.year,
        quarter: newKpi.quarter,
        target_scope: newKpi.targetScope,
        owner_name: newKpi.ownerName,
        title: newKpi.title,
        target_metric: newKpi.targetMetric,
        target_value: newKpi.targetValue,
        current_value: newKpi.currentValue,
        weight: newKpi.weight,
        achievement_rate: newKpi.achievementRate,
        status: newKpi.status,
        self_evaluation: newKpi.selfEvaluation,
        final_evaluation: newKpi.finalEvaluation,
        evaluator_name: newKpi.evaluatorName,
        created_by: newKpi.createdBy,
        created_at: newKpi.createdAt,
        updated_by: newKpi.updatedBy,
        updated_at: newKpi.updatedAt,
      }).then(({ error }) => {
        if (error) console.warn('Supabase kpi insert note:', error.message);
      });
    }

    return newKpi;
  }

  public static updateKpi(id: string, changes: Partial<KpiItem>): KpiItem {
    const kpis = this.getKpis();
    const index = kpis.findIndex((k) => k.id === id);
    if (index === -1) throw new Error('KPI 항목을 찾을 수 없습니다.');

    const currentUser = this.getCurrentUser();
    const kpiRole = resolveKpiAccessRole(currentUser);
    const original = kpis[index];
    const isOwner =
      original.ownerName?.trim() === currentUser.name?.trim() ||
      (original.ownerId ? String(original.ownerId) === String(currentUser.id) : false);

    // 허용 권한: 본인(자가평가/목표수정), 팀장(최범열 - 팀원 1차 평가/목표조율), 실장(유은정 상무 - 최종 평가 확정)
    const canModify =
      kpiRole === 'division_head' ||
      kpiRole === 'team_lead' ||
      (kpiRole === 'team_member' && isOwner);

    if (!canModify) {
      throw new Error('해당 KPI 항목을 수정하거나 평가할 권한이 없습니다.');
    }

    // 기간 및 최종 확정 상태 기반 무결성 게이트 검증
    const cycleSchedule = this.getKpiCycleSchedule(
      Number(original.year || 2026),
      original.quarter
    );
    const phaseAccess = resolveKpiPhaseAccess(
      original,
      cycleSchedule,
      getTodayDateString()
    );

    if (phaseAccess.isLocked) {
      throw new Error(
        phaseAccess.lockDescription ||
          '평가 기간이 종료되었거나 최종 등급이 확정되어 수정할 수 없습니다.'
      );
    }

    const isSubmittingEvaluation =
      changes.selfScore !== undefined ||
      changes.selfEvaluation !== undefined ||
      changes.leaderScore !== undefined ||
      changes.directorGrade !== undefined;

    if (isSubmittingEvaluation && !phaseAccess.isEvalPeriodActive) {
      throw new Error(
        `공식 평가 기간(${phaseAccess.evalPeriodRangeLabel})에만 평가를 등록·수정할 수 있습니다.`
      );
    }

    if (changes.linkedTaskIds !== undefined && !phaseAccess.canMapTasks) {
      throw new Error('현재 단계에서는 실무 과제 매핑을 변경할 수 없습니다.');
    }

    const now = new Date().toISOString();
    const updated: KpiItem = {
      ...original,
      ...changes,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    kpis[index] = updated;
    localStorage.setItem(STORAGE_KEYS.KPIS, JSON.stringify(kpis));
    this.pushExtendedKpisToRemote(kpis, { updatedId: updated.id });

    this.recordAuditLog({
      entityType: 'kpi',
      entityId: updated.id,
      entityTitle: updated.title,
      action: 'UPDATE',
      summary: `KPI 갱신/평가: ${updated.title} (단계: ${updated.stage || '미정'}, 달성률: ${updated.achievementRate}%, 상태: ${updated.status})`,
    });

    if (isSupabaseEnabled()) {
      const client = getSupabaseClient();
      client?.from('kpis').update({
        year: updated.year,
        quarter: updated.quarter,
        target_scope: updated.targetScope,
        owner_name: updated.ownerName,
        title: updated.title,
        target_metric: updated.targetMetric,
        target_value: updated.targetValue,
        current_value: updated.currentValue,
        weight: updated.weight,
        achievement_rate: updated.achievementRate,
        status: updated.status,
        self_evaluation: updated.selfEvaluation,
        final_evaluation: updated.finalEvaluation,
        evaluator_name: updated.evaluatorName,
        updated_by: updated.updatedBy,
        updated_at: updated.updatedAt,
      }).eq('id', updated.id).then(({ error }) => {
        if (error) console.warn('Supabase kpi update note:', error.message);
      });
    }

    return updated;
  }

  // [1단계] 팀장에게 목표 합의 요청
  public static requestKpiAlignment(id: string, comment?: string): KpiItem {
    return this.updateKpi(id, {
      stage: 'alignment_pending',
      alignmentComment: comment || '팀장 목표 합의를 요청합니다.',
    });
  }

  // [1단계] 팀장 목표 합의 승인 (목표 확정 Lock)
  public static approveKpiAlignment(id: string, leaderComment?: string): KpiItem {
    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    return this.updateKpi(id, {
      stage: 'aligned',
      status: 'in_progress',
      alignedBy: currentUser.name,
      alignedAt: now,
      alignmentComment: leaderComment || '목표 합의가 승인되었습니다.',
    });
  }

  // [1단계] 팀장 목표 반려 / 보완 요청
  public static rejectKpiAlignment(id: string, reason: string): KpiItem {
    return this.updateKpi(id, {
      stage: 'draft',
      status: 'planning',
      alignmentComment: `[보완 요청] ${reason}`,
    });
  }

  // [2단계] 분기별 점검 및 목표 조정 (Quarterly Check-in)
  public static addQuarterlyCheckin(
    id: string,
    checkinData: Omit<KpiQuarterlyCheckin, 'id' | 'createdAt'>
  ): KpiItem {
    const kpis = this.getKpis();
    const target = kpis.find((k) => k.id === id);
    if (!target) throw new Error('KPI 항목을 찾을 수 없습니다.');

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const newCheckin: KpiQuarterlyCheckin = {
      ...checkinData,
      id: generateUniqueId('chk'),
      createdAt: now,
      reviewedBy: currentUser.name,
      reviewedAt: now,
    };

    const existingCheckins = Array.isArray(target.checkins) ? target.checkins : [];
    // 같은 분기가 있으면 교체, 없으면 추가
    const filteredCheckins = existingCheckins.filter((c) => c.quarter !== checkinData.quarter);
    const updatedCheckins = [...filteredCheckins, newCheckin].sort((a, b) => a.quarter.localeCompare(b.quarter));

    return this.updateKpi(id, {
      stage: target.stage === 'draft' || target.stage === 'alignment_pending' ? 'quarterly_checkin' : target.stage,
      currentValue: checkinData.currentValue || target.currentValue,
      achievementRate: checkinData.progressRate ?? target.achievementRate,
      checkins: updatedCheckins,
    });
  }

  // [3단계] 동료 다면평가 제출 (Peer Review - 타 임직원 전용, 무기명 결과 보장)
  public static submitPeerReview(
    id: string,
    reviewData: Omit<KpiPeerReview, 'id' | 'submittedAt'>
  ): KpiItem {
    const kpis = this.getKpis();
    const index = kpis.findIndex((k) => k.id === id);
    if (index === -1) throw new Error('KPI 항목을 찾을 수 없습니다.');
    const target = kpis[index];

    const currentUser = this.getCurrentUser();
    const isSelfKpi =
      target.ownerName?.trim() === currentUser.name?.trim() ||
      (target.ownerId ? String(target.ownerId) === String(currentUser.id) : false) ||
      (target.targetScope === 'team' && target.createdBy?.trim() === currentUser.name?.trim());

    if (isSelfKpi) {
      throw new Error('본인의 KPI에는 직접 동료 피드백을 등록할 수 없습니다.');
    }

    const cycleSchedule = this.getKpiCycleSchedule(
      Number(target.year || 2026),
      target.quarter
    );
    const phaseAccess = resolveKpiPhaseAccess(
      target,
      cycleSchedule,
      getTodayDateString()
    );

    if (!phaseAccess.canSubmitPeerEval) {
      throw new Error(
        phaseAccess.isLocked
          ? '평가 기간이 마감되었거나 최종 확정되어 다면평가를 등록·수정할 수 없습니다.'
          : `공식 평가 기간(${phaseAccess.evalPeriodRangeLabel})에만 무기명 협업 다면평가에 참여할 수 있습니다.`
      );
    }

    const now = new Date().toISOString();
    const newReview: KpiPeerReview = {
      ...reviewData,
      reviewerName: '익명 동료',
      id: generateUniqueId('peer'),
      submittedAt: now,
    };

    const existingReviews = Array.isArray(target.peerReviews) ? target.peerReviews : [];
    const filtered = existingReviews.filter(
      (r) => String(r.reviewerId) !== String(reviewData.reviewerId)
    );
    const updatedReviews = [...filtered, newReview];

    // 다면평가 평균점수 계산 (5점 만점 기준)
    const totalScore = updatedReviews.reduce(
      (sum, r) => sum + (Number(r.scoreCollaboration) + Number(r.scoreQuality)) / 2,
      0
    );
    const peerAvgScore =
      updatedReviews.length > 0 ? Number((totalScore / updatedReviews.length).toFixed(1)) : 0;

    // 무기명 보장을 위해 KPI의 최종 수정자(updatedBy)는 변경하지 않음
    const updated: KpiItem = {
      ...target,
      peerReviews: updatedReviews,
      peerAvgScore,
    };

    kpis[index] = updated;
    localStorage.setItem(STORAGE_KEYS.KPIS, JSON.stringify(kpis));
    this.pushExtendedKpisToRemote(kpis, { updatedId: updated.id });

    return updated;
  }

  // [4단계-자가평가] 팀원 분기 자가평가 제출
  public static submitSelfEvaluation(id: string, selfEvaluation: string, selfScore?: number): KpiItem {
    return this.updateKpi(id, {
      selfEvaluation,
      selfScore: selfScore ?? 80,
      stage: 'leader_eval', // 1차 팀장 평가 단계로 전환
    });
  }

  // [4단계-1차평가] 팀 리더(1차) 평가 및 실장 상신
  public static submitLeaderEvaluation(
    id: string,
    data: { score: number; grade: KpiGrade; comment: string }
  ): KpiItem {
    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    return this.updateKpi(id, {
      stage: 'director_eval', // 2차 실장 평가 단계로 상신
      leaderScore: data.score,
      leaderGrade: data.grade,
      leaderComment: data.comment,
      leaderEvaluatorName: currentUser.name,
      leaderEvaluatedAt: now,
    });
  }

  // [4단계-2차평가] 상위 실장(2차) 최종 평가 및 확정
  public static submitDirectorEvaluation(
    id: string,
    data: { score: number; grade: KpiGrade; comment: string }
  ): KpiItem {
    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    return this.updateKpi(id, {
      stage: 'finalized', // 최종 평가 완료
      directorScore: data.score,
      directorGrade: data.grade,
      directorComment: data.comment,
      directorEvaluatorName: currentUser.name,
      directorEvaluatedAt: now,
      finalEvaluation: `[최종등급: ${data.grade} / 점수: ${data.score}점] ${data.comment}`,
      evaluatorName: `${currentUser.name} (실장)`,
      status: data.score >= 90 ? 'achieved' : data.score >= 70 ? 'partially_achieved' : 'missed',
    });
  }

  // 프로세스 단계 일괄/수동 전환 (관리자/팀장 편의용)
  public static advanceKpiStage(id: string, targetStage: KpiProcessStage): KpiItem {
    return this.updateKpi(id, { stage: targetStage });
  }

  public static deleteKpi(_id: string): void {
    throw new Error('분기별 자동 생성되는 표준 KPI 목표는 임의로 삭제할 수 없습니다.');
  }

  // --- 4. 업무 관련 정보 (Work Info) CRUD & 클라우드 동기화 ---
  public static getWorkInfos(): WorkInfoItem[] {
    this.initialize();
    const items = safeJsonParse<WorkInfoItem[]>(
      localStorage.getItem(STORAGE_KEYS.WORK_INFOS),
      INITIAL_WORK_INFO_ITEMS
    );
    if (!Array.isArray(items) || items.length === 0) {
      return INITIAL_WORK_INFO_ITEMS;
    }
    return [...items].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private static async pushWorkInfosToRemote(items: WorkInfoItem[]): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const currentUser = this.getCurrentUser();
    try {
      await client.from('audit_logs').upsert({
        id: WORK_INFO_CLOUD_RECORD_ID,
        entity_type: 'auth',
        entity_id: 'sys-work-info',
        entity_title: 'WORK_INFO_STORE',
        action: 'UPDATE',
        actor_id: currentUser.id,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        timestamp: new Date().toISOString(),
        summary: JSON.stringify(items),
      });
    } catch (e) {
      console.warn('Supabase work_info sync note:', e);
    }
  }

  public static createWorkInfo(data: {
    category: string;
    title: string;
    content: string;
    note: string;
  }): WorkInfoItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정보를 등록할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getWorkInfos();
    const maxOrder = items.reduce((max, item) => Math.max(max, item.sortOrder || 0), 0);

    const newItem: WorkInfoItem = {
      id: generateUniqueId('winfo'),
      category: data.category.trim() || '기본 사항',
      title: data.title.trim(),
      content: data.content,
      note: data.note.trim(),
      sortOrder: maxOrder + 1,
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updated = [...items, newItem];
    localStorage.setItem(STORAGE_KEYS.WORK_INFOS, JSON.stringify(updated));
    this.pushWorkInfosToRemote(updated);

    this.recordAuditLog({
      entityType: 'work_info',
      entityId: newItem.id,
      entityTitle: newItem.title,
      action: 'CREATE',
      summary: `[업무 관련 정보] 신규 등록: [${newItem.category}] ${newItem.title}`,
    });

    return newItem;
  }

  public static updateWorkInfo(
    id: string,
    updates: Partial<Pick<WorkInfoItem, 'category' | 'title' | 'content' | 'note' | 'sortOrder'>>
  ): WorkInfoItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정보를 수정할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getWorkInfos();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('해당 업무 관련 정보 항목을 찾을 수 없습니다.');
    }

    const updatedItem: WorkInfoItem = {
      ...items[idx],
      ...updates,
      id: items[idx].id,
      createdBy: items[idx].createdBy,
      createdAt: items[idx].createdAt,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updatedList = [...items];
    updatedList[idx] = updatedItem;
    localStorage.setItem(STORAGE_KEYS.WORK_INFOS, JSON.stringify(updatedList));
    this.pushWorkInfosToRemote(updatedList);

    this.recordAuditLog({
      entityType: 'work_info',
      entityId: updatedItem.id,
      entityTitle: updatedItem.title,
      action: 'UPDATE',
      summary: `[업무 관련 정보] 수정: [${updatedItem.category}] ${updatedItem.title}`,
    });

    return updatedItem;
  }

  public static deleteWorkInfo(id: string): void {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정보를 삭제할 수 없습니다.');
    }

    const items = this.getWorkInfos();
    const target = items.find((item) => item.id === id);
    if (!target) return;

    const filtered = items.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEYS.WORK_INFOS, JSON.stringify(filtered));
    this.pushWorkInfosToRemote(filtered);

    this.recordAuditLog({
      entityType: 'work_info',
      entityId: target.id,
      entityTitle: target.title,
      action: 'DELETE',
      summary: `[업무 관련 정보] 삭제: [${target.category}] ${target.title}`,
    });
  }

  public static moveWorkInfo(id: string, direction: 'up' | 'down'): WorkInfoItem[] {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 순서를 변경할 수 없습니다.');
    }

    const items = this.getWorkInfos();
    const target = items.find((i) => i.id === id);
    if (!target) return items;

    const categoryItems = items.filter((i) => i.category === target.category);
    const catIdx = categoryItems.findIndex((i) => i.id === id);
    if (catIdx === -1) return items;

    const swapIdx = direction === 'up' ? catIdx - 1 : catIdx + 1;
    if (swapIdx < 0 || swapIdx >= categoryItems.length) return items;

    const reorderedCat = [...categoryItems];
    const [moved] = reorderedCat.splice(catIdx, 1);
    reorderedCat.splice(swapIdx, 0, moved);

    return this.reorderWorkInfosInCategory(
      target.category,
      reorderedCat.map((i) => i.id)
    );
  }

  public static reorderWorkInfosInCategory(
    category: string,
    orderedIds: string[]
  ): WorkInfoItem[] {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 순서를 변경할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getWorkInfos();

    const categoryItems = items.filter((i) => i.category === category);
    const itemMap = new Map(categoryItems.map((i) => [i.id, i]));
    const reorderedCategoryItems: WorkInfoItem[] = [];

    orderedIds.forEach((id) => {
      const found = itemMap.get(id);
      if (found) {
        reorderedCategoryItems.push(found);
        itemMap.delete(id);
      }
    });
    itemMap.forEach((rem) => reorderedCategoryItems.push(rem));

    // 전체 카테고리 순서를 유지하면서 sortOrder를 1부터 순차 재할당
    const categories = Array.from(new Set(items.map((i) => i.category)));
    let nextOrder = 1;
    const finalList: WorkInfoItem[] = [];

    categories.forEach((cat) => {
      const rows =
        cat === category
          ? reorderedCategoryItems
          : items.filter((i) => i.category === cat);
      rows.forEach((row) => {
        finalList.push({
          ...row,
          sortOrder: nextOrder++,
          updatedBy: cat === category ? currentUser.name : row.updatedBy,
          updatedAt: cat === category ? now : row.updatedAt,
        });
      });
    });

    localStorage.setItem(STORAGE_KEYS.WORK_INFOS, JSON.stringify(finalList));
    this.pushWorkInfosToRemote(finalList);

    return finalList;
  }

  // --- 5. 신규 입사자 온보딩 체크리스트 (Onboarding Checklist) CRUD & 클라우드 동기화 ---
  public static getOnboardingItems(): OnboardingChecklistItem[] {
    this.initialize();
    const items = safeJsonParse<OnboardingChecklistItem[]>(
      localStorage.getItem(STORAGE_KEYS.ONBOARDING_ITEMS),
      INITIAL_ONBOARDING_ITEMS
    );
    if (!Array.isArray(items) || items.length === 0) {
      return INITIAL_ONBOARDING_ITEMS;
    }
    const phaseRank: Record<OnboardingPhase, number> = {
      day1: 0,
      week1: 1,
      week2: 2,
      week3_4: 3,
    };
    return [...items].sort((a, b) => {
      const pDiff = (phaseRank[a.phase] ?? 9) - (phaseRank[b.phase] ?? 9);
      if (pDiff !== 0) return pDiff;
      return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    });
  }

  private static async pushOnboardingToRemote(items: OnboardingChecklistItem[]): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const currentUser = this.getCurrentUser();
    try {
      await client.from('audit_logs').upsert({
        id: ONBOARDING_CLOUD_RECORD_ID,
        entity_type: 'auth',
        entity_id: 'sys-onboarding',
        entity_title: 'ONBOARDING_STORE',
        action: 'UPDATE',
        actor_id: currentUser.id,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        timestamp: new Date().toISOString(),
        summary: JSON.stringify(items),
      });
    } catch (e) {
      console.warn('Supabase onboarding sync note:', e);
    }
  }

  public static toggleOnboardingItem(id: string): OnboardingChecklistItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 체크 상태를 변경할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getOnboardingItems();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('해당 온보딩 체크리스트 항목을 찾을 수 없습니다.');
    }

    const nextCompleted = !items[idx].completed;
    const updatedItem: OnboardingChecklistItem = {
      ...items[idx],
      completed: nextCompleted,
      completedBy: nextCompleted ? currentUser.name : undefined,
      completedAt: nextCompleted ? now : undefined,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updatedList = [...items];
    updatedList[idx] = updatedItem;
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(updatedList));
    this.pushOnboardingToRemote(updatedList);

    return updatedItem;
  }

  public static createOnboardingItem(data: {
    phase: OnboardingPhase;
    category: string;
    title: string;
    description: string;
    ownerRole: string;
    linkLabel?: string;
    linkUrl?: string;
    note?: string;
  }): OnboardingChecklistItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 체크리스트 항목을 추가할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getOnboardingItems();
    const maxOrder = items.reduce((max, item) => Math.max(max, item.sortOrder || 0), 0);

    const newItem: OnboardingChecklistItem = {
      id: generateUniqueId('onb'),
      phase: data.phase,
      category: data.category.trim() || '도메인·시스템',
      title: data.title.trim(),
      description: data.description.trim(),
      ownerRole: data.ownerRole.trim() || '본인 · 멘토(최범열)',
      linkLabel: data.linkLabel?.trim() || undefined,
      linkUrl: data.linkUrl?.trim() || undefined,
      completed: false,
      note: data.note?.trim() || '',
      sortOrder: maxOrder + 1,
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updated = [...items, newItem];
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(updated));
    this.pushOnboardingToRemote(updated);

    this.recordAuditLog({
      entityType: 'onboarding',
      entityId: newItem.id,
      entityTitle: newItem.title,
      action: 'CREATE',
      summary: `[신규 입사자 온보딩] 항목 추가: [${newItem.category}] ${newItem.title}`,
    });

    return newItem;
  }

  public static updateOnboardingItem(
    id: string,
    updates: Partial<
      Pick<
        OnboardingChecklistItem,
        | 'phase'
        | 'category'
        | 'title'
        | 'description'
        | 'ownerRole'
        | 'linkLabel'
        | 'linkUrl'
        | 'note'
        | 'sortOrder'
      >
    >
  ): OnboardingChecklistItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 체크리스트를 수정할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getOnboardingItems();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('해당 온보딩 체크리스트 항목을 찾을 수 없습니다.');
    }

    const updatedItem: OnboardingChecklistItem = {
      ...items[idx],
      ...updates,
      id: items[idx].id,
      createdBy: items[idx].createdBy,
      createdAt: items[idx].createdAt,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updatedList = [...items];
    updatedList[idx] = updatedItem;
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(updatedList));
    this.pushOnboardingToRemote(updatedList);

    this.recordAuditLog({
      entityType: 'onboarding',
      entityId: updatedItem.id,
      entityTitle: updatedItem.title,
      action: 'UPDATE',
      summary: `[신규 입사자 온보딩] 항목 수정: [${updatedItem.category}] ${updatedItem.title}`,
    });

    return updatedItem;
  }

  public static deleteOnboardingItem(id: string): void {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 체크리스트를 삭제할 수 없습니다.');
    }

    const items = this.getOnboardingItems();
    const target = items.find((item) => item.id === id);
    if (!target) return;

    const filtered = items.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(filtered));
    this.pushOnboardingToRemote(filtered);

    this.recordAuditLog({
      entityType: 'onboarding',
      entityId: target.id,
      entityTitle: target.title,
      action: 'DELETE',
      summary: `[신규 입사자 온보딩] 항목 삭제: [${target.category}] ${target.title}`,
    });
  }

  public static resetOnboardingChecks(): OnboardingChecklistItem[] {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 초기화할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getOnboardingItems().map((item) => ({
      ...item,
      completed: false,
      completedBy: undefined,
      completedAt: undefined,
      updatedBy: currentUser.name,
      updatedAt: now,
    }));

    localStorage.setItem(STORAGE_KEYS.ONBOARDING_ITEMS, JSON.stringify(items));
    this.pushOnboardingToRemote(items);

    this.recordAuditLog({
      entityType: 'onboarding',
      entityId: 'onboarding-reset',
      entityTitle: '온보딩 체크리스트 전체 초기화',
      action: 'UPDATE',
      summary: '[신규 입사자 온보딩] 전체 완료 체크 상태 초기화',
    });

    return items;
  }

  // --- 6. 시선닷컴 정책서 (Sisun.com Front Policy) CRUD & 클라우드 동기화 ---
  public static getPolicies(): SisunPolicyItem[] {
    this.initialize();
    const items = safeJsonParse<SisunPolicyItem[]>(
      localStorage.getItem(STORAGE_KEYS.POLICY_ITEMS),
      INITIAL_POLICY_ITEMS
    );
    if (!Array.isArray(items) || items.length === 0) {
      return INITIAL_POLICY_ITEMS;
    }
    const domainRank: Record<PolicyDomain, number> = {
      product: 0,
      member: 1,
      order: 2,
      display: 3,
      claim: 4,
      search: 5,
      common: 6,
      alimtalk: 7,
    };
    return [...items]
      .map((item) => ({
        ...item,
        attachments: Array.isArray(item.attachments) ? item.attachments : [],
      }))
      .sort((a, b) => {
        const dDiff = (domainRank[a.domain] ?? 99) - (domainRank[b.domain] ?? 99);
        if (dDiff !== 0) return dDiff;
        return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
      });
  }

  private static async pushPoliciesToRemote(items: SisunPolicyItem[]): Promise<void> {
    if (!isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;

    const currentUser = this.getCurrentUser();
    try {
      await client.from('audit_logs').upsert({
        id: POLICY_CLOUD_RECORD_ID,
        entity_type: 'auth',
        entity_id: 'sys-policy',
        entity_title: 'POLICY_STORE',
        action: 'UPDATE',
        actor_id: currentUser.id,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        timestamp: new Date().toISOString(),
        summary: JSON.stringify(items),
      });
    } catch (e) {
      console.warn('Supabase policy sync note:', e);
    }
  }

  public static createPolicyItem(data: {
    domain: PolicyDomain;
    subCategory?: string;
    code: string;
    title: string;
    summary?: string;
    description?: string;
    rules: PolicyRuleRow[];
    attachments?: TaskAttachment[];
    frontScreenPath?: string;
    workspaceUrl?: string;
    status?: 'active' | 'updated';
  }): SisunPolicyItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정책을 등록할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getPolicies();
    const domainItems = items.filter((item) => item.domain === data.domain);
    const maxOrder = domainItems.reduce((max, item) => Math.max(max, item.sortOrder || 0), 0);

    const newItem: SisunPolicyItem = {
      id: generateUniqueId('pol'),
      domain: data.domain,
      subCategory: data.subCategory?.trim() || '',
      code:
        data.code.trim() ||
        `POL-${data.domain.slice(0, 3).toUpperCase()}-${String(domainItems.length + 1).padStart(3, '0')}`,
      title: data.title.trim(),
      summary: data.summary?.trim() || '',
      description: data.description?.trim() || '',
      rules: Array.isArray(data.rules) ? data.rules : [],
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
      frontScreenPath: data.frontScreenPath?.trim() || undefined,
      workspaceUrl: data.workspaceUrl?.trim() || undefined,
      status: data.status || 'active',
      sortOrder: maxOrder + 1,
      createdBy: currentUser.name,
      createdAt: now,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updated = [...items, newItem];
    localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(updated));
    this.pushPoliciesToRemote(updated);

    this.recordAuditLog({
      entityType: 'policy',
      entityId: newItem.id,
      entityTitle: `[${newItem.code}] ${newItem.title}`,
      action: 'CREATE',
      summary: `[시선닷컴 정책서] 정책 등록: [${newItem.code}] ${newItem.title}`,
    });

    return newItem;
  }

  public static updatePolicyItem(
    id: string,
    updates: Partial<
      Pick<
        SisunPolicyItem,
        | 'domain'
        | 'subCategory'
        | 'code'
        | 'title'
        | 'summary'
        | 'description'
        | 'rules'
        | 'attachments'
        | 'frontScreenPath'
        | 'workspaceUrl'
        | 'status'
        | 'sortOrder'
      >
    >
  ): SisunPolicyItem {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정책을 수정할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getPolicies();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('해당 시선닷컴 정책 항목을 찾을 수 없습니다.');
    }

    const updatedItem: SisunPolicyItem = {
      ...items[idx],
      ...updates,
      attachments:
        updates.attachments !== undefined
          ? updates.attachments
          : Array.isArray(items[idx].attachments)
            ? items[idx].attachments
            : [],
      id: items[idx].id,
      createdBy: items[idx].createdBy,
      createdAt: items[idx].createdAt,
      updatedBy: currentUser.name,
      updatedAt: now,
    };

    const updatedList = [...items];
    updatedList[idx] = updatedItem;
    localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(updatedList));
    this.pushPoliciesToRemote(updatedList);

    this.recordAuditLog({
      entityType: 'policy',
      entityId: updatedItem.id,
      entityTitle: `[${updatedItem.code}] ${updatedItem.title}`,
      action: 'UPDATE',
      summary: `[시선닷컴 정책서] 정책 수정: [${updatedItem.code}] ${updatedItem.title}`,
    });

    return updatedItem;
  }

  public static deletePolicyItem(id: string): void {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 정책을 삭제할 수 없습니다.');
    }

    const items = this.getPolicies();
    const target = items.find((item) => item.id === id);
    if (!target) return;

    if (Array.isArray(target.attachments) && target.attachments.length > 0) {
      target.attachments.forEach((att) => {
        this.removeTaskAttachmentFromStorage(att.storagePath);
      });
    }

    const filtered = items.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(filtered));
    this.pushPoliciesToRemote(filtered);

    this.recordAuditLog({
      entityType: 'policy',
      entityId: target.id,
      entityTitle: `[${target.code}] ${target.title}`,
      action: 'DELETE',
      summary: `[시선닷컴 정책서] 정책 삭제: [${target.code}] ${target.title}`,
    });
  }

  public static movePolicyItem(id: string, direction: 'up' | 'down'): SisunPolicyItem[] {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 순서를 변경할 수 없습니다.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();
    const items = this.getPolicies();
    const target = items.find((i) => i.id === id);
    if (!target) return items;

    const domainItems = items.filter((i) => i.domain === target.domain);
    const domIdx = domainItems.findIndex((i) => i.id === id);
    if (domIdx === -1) return items;

    const swapIdx = direction === 'up' ? domIdx - 1 : domIdx + 1;
    if (swapIdx < 0 || swapIdx >= domainItems.length) return items;

    const reorderedDomain = [...domainItems];
    const [moved] = reorderedDomain.splice(domIdx, 1);
    reorderedDomain.splice(swapIdx, 0, moved);

    const reorderedIds = new Map<string, number>();
    reorderedDomain.forEach((item, index) => {
      reorderedIds.set(item.id, index + 1);
    });

    const finalList = items.map((item) => {
      if (item.domain === target.domain && reorderedIds.has(item.id)) {
        return {
          ...item,
          sortOrder: reorderedIds.get(item.id)!,
          updatedBy: currentUser.name,
          updatedAt: now,
        };
      }
      return item;
    });

    localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(finalList));
    this.pushPoliciesToRemote(finalList);
    return this.getPolicies();
  }

  public static resetPoliciesToDefault(): SisunPolicyItem[] {
    if (this.isViewer()) {
      throw new Error('유관부서(읽기 전용) 모드에서는 초기화할 수 없습니다.');
    }

    localStorage.setItem(STORAGE_KEYS.POLICY_ITEMS, JSON.stringify(INITIAL_POLICY_ITEMS));
    this.pushPoliciesToRemote(INITIAL_POLICY_ITEMS);

    this.recordAuditLog({
      entityType: 'policy',
      entityId: 'policy-reset',
      entityTitle: '시선닷컴 정책서 기본값 복원',
      action: 'UPDATE',
      summary: '[시선닷컴 정책서] 7대 도메인 기본 표준 정책 데이터로 복원',
    });

    return this.getPolicies();
  }

  // 데이터 전체 리셋 (테스트용)
  public static resetToDefault(): void {
    localStorage.removeItem(STORAGE_KEYS.TASKS);
    localStorage.removeItem(STORAGE_KEYS.VACATIONS);
    localStorage.removeItem(STORAGE_KEYS.KPIS);
    localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
    this.isInitialized = false;
    this.lastSyncedAt = 0;
    this.lastAuditSyncedAt = 0;
    this.initialize();
  }
}
