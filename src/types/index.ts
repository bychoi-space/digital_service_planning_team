// 시스템 전역 공통 및 감사(Audit) 베이스 타입
export interface AuditBase {
  id: string;
  createdBy: string;
  createdAt: string; // ISO 8601
  updatedBy: string;
  updatedAt: string; // ISO 8601
}

// 사용자 역할: 관리자(전체권한), 기획팀원(등록/수정/삭제), 유관부서(읽기전용 뷰어)
export type UserRole = 'admin' | 'member' | 'viewer';

// 조직 위계 및 KPI 평가/열람 권한 등급
export type KpiAccessRole =
  | 'executive_viewer' // 최상위 임원 (포털 읽기 전용 + KPI 산하 전체 열람)
  | 'division_head'    // 상위 실장 · 최종 평가권자 (포털 읽기 전용 + KPI 전체 열람 및 최종 평가 확정)
  | 'team_lead'        // 서비스기획팀장 · 1차 평가권자 (포털 편집 권한 + KPI 팀 전체 열람 및 1차 평가)
  | 'team_member'      // 서비스기획팀원 (포털 편집 권한 + 본인 KPI 관리 및 무기명 다면평가)
  | 'cross_dept';      // 타 부서 / 유관부서 (포털 읽기 전용 + 무기명 협업 다면평가 참여)

export interface User {
  id: string; // 시퀀스 PK 또는 고유 ID
  name: string; // 성명 (로그인 식별자)
  password?: string;
  role: UserRole;
  kpiRole?: KpiAccessRole;
  department: string;
  position: string;
  email: string;
  avatarColor?: string;
  username?: string; // 하위 호환성 임시 옵셔널
}

// 1. 업무 관리(Task) 관련 타입
export type TaskCategory =
  | '신규기획'
  | '기능개선'
  | '서비스운영'
  | '데이터분석'
  | '협업지원'
  | '정책수립'
  | '기획전';
export type TaskTrack = '기획' | '디자인' | '퍼블리싱';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskStatus = 'backlog' | 'in_progress' | 'review' | 'done' | 'on_hold';

export interface TaskLink {
  title: string;
  url: string;
}

export interface TaskAttachment {
  id: string;
  name: string;        // 원본 파일명 (예: '26FW_기획전_상품리스트.xlsx')
  url: string;         // 다운로드/열람 URL
  storagePath: string; // Supabase Storage 내부 객체 경로
  size: number;        // 파일 크기 (bytes)
  ext: string;         // 확장자 ('xlsx' | 'pptx' | 'pdf' | 'docx' 등)
  uploadedBy: string;  // 업로드 사용자 성명
  uploadedAt: string;  // ISO 8601
}

export interface TaskItem extends AuditBase {
  title: string;
  category: TaskCategory;
  track: TaskTrack; // '기획' | '디자인' | '퍼블리싱'
  assigneeId: string;
  assigneeName: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string;
  dueDate: string;
  progress: number; // 0 ~ 100
  description: string;
  links: TaskLink[];
  attachments?: TaskAttachment[];
  // 개인 업무공간(bychoi workspace) · Notion · Figma 통합 연동 필드
  workspaceProjectId?: string;
  period?: string;
  notionUrl?: string;
  figmaUrl?: string;
  jiraUrl?: string;
  artifactUrl?: string;
  themeIndex?: number;
  version?: string;
}

// 2. 휴가 및 부재(Vacation) 관련 타입
export type VacationType = 'annual' | 'morning_half' | 'afternoon_half' | 'special' | 'substitute' | 'other';

export interface VacationItem extends AuditBase {
  userId: string;
  userName: string;
  department: string;
  type: VacationType;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  deputyId: string;  // 업무 대행자 ID
  deputyName: string;// 업무 대행자 이름
  contact: string;   // 비상연락처
  notes: string;     // 인수인계 사항 및 사유
}

// 3. KPI 목표 및 평가 관련 타입 (분기 단위 전용: Q1 ~ Q4)
export type KpiQuarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type KpiStatus = 'planning' | 'in_progress' | 'achieved' | 'partially_achieved' | 'missed';
export type KpiTargetScope = 'team' | 'individual';
export type KpiTrack = '기획' | '디자인' | '퍼블리싱';

export type KpiCyclePhaseKey =
  | 'goal_setup'
  | 'exec_start'
  | 'exec_end'
  | 'self_eval'
  | 'peer_eval'
  | 'leader_eval'
  | 'final_eval';

export interface KpiCycleSchedule {
  cycleKey: string;        // 예: '2026-Q4', '2027-Q1'
  year: number;
  quarter: KpiQuarter;
  goalSetupStart: string;  // 목표 수립 주간 시작 (YYYY-MM-DD)
  goalSetupEnd: string;    // 목표 수립 기한 (YYYY-MM-DD)
  execStart: string;       // 목표 수행 개시일 (YYYY-MM-DD)
  execEnd: string;         // 목표 수행 완료 마감일 (YYYY-MM-DD)
  selfEvalStart: string;   // 익월 1주차 본인 자가평가 시작
  selfEvalEnd: string;     // 익월 1주차 본인 자가평가 기한
  peerEvalStart: string;   // 익월 2주차 협업 다면평가 시작
  peerEvalEnd: string;     // 익월 2주차 협업 다면평가 기한
  leaderEvalStart: string; // 익월 3주차 팀장 1차평가 시작
  leaderEvalEnd: string;   // 익월 3주차 팀장 1차평가 기한
  finalEvalStart: string;  // 익월 4주차 실장 최종평가 시작
  finalEvalEnd: string;    // 익월 4주차 실장 최종평가 완료 기한
  isCustomized?: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

// 4단계 라이프사이클 프로세스 단계
export type KpiProcessStage =
  | 'draft'               // 작성 중 (팀원)
  | 'alignment_pending'   // 1단계: 목표 합의 대기 (팀장 승인 요청)
  | 'aligned'             // 1단계: 목표 합의 완료 (목표 락)
  | 'quarterly_checkin'   // 2단계: 분기별 점검/조정 진행 중
  | 'peer_review'         // 3단계: 동료 다면평가 진행 중
  | 'leader_eval'         // 4단계-1: 팀장(1차) 평가 진행 중
  | 'director_eval'       // 4단계-2: 실장(2차) 평가 진행 중
  | 'finalized';          // 4단계-3: 최종 평가 완료

// 2단계: 분기별 점검 및 조정 이력
export interface KpiQuarterlyCheckin {
  id: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  currentValue: string;
  progressRate: number;      // 0 ~ 100
  note: string;              // 진행 현황 및 장애요인
  isAdjusted?: boolean;      // 목표치/가중치 조정 발생 여부
  adjustmentReason?: string; // 조정 사유
  reviewedBy?: string;       // 팀장 승인 확인자
  reviewedAt?: string;       // 승인 일시
  createdAt: string;
}

// 3단계: 동료 다면평가 항목
export interface KpiPeerReview {
  id: string;
  reviewerId: string;
  reviewerName: string;
  reviewerTrack?: KpiTrack;   // 평가자 직군
  scoreCollaboration: number; // 협업 태도 및 소통 (1~5점)
  scoreQuality: number;       // 산출물 품질 및 완성도 (1~5점)
  commentGood: string;        // 협업 시 칭찬할 점
  commentImprove: string;     // 보완/발전할 점
  submittedAt: string;
}

// 종합 평가 등급
export type KpiGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface KpiItem extends AuditBase {
  year: number;
  quarter: KpiQuarter;
  targetScope: KpiTargetScope;
  ownerId?: string;           // 담당자 ID
  ownerName: string;
  track?: KpiTrack;           // '기획' | '디자인' | '퍼블리싱'
  slotIndex?: 1 | 2 | 3;      // 분기별 자동 생성 3대 표준 목표 슬롯 순번 (1~3)
  title: string;
  targetMetric: string;
  targetValue: string;
  currentValue: string;
  weight: number;             // 가중치 (%)
  achievementRate: number;    // 달성률 (%)
  status: KpiStatus;
  linkedTaskIds?: string[];   // KPI 목표별 직접 매핑된 실무 수행 근거(Task) ID 목록

  // 4단계 라이프사이클 프로세스
  stage?: KpiProcessStage;

  // 1단계: 목표 합의
  alignedAt?: string;
  alignedBy?: string;
  alignmentComment?: string;

  // 2단계: 분기별 점검 및 조정 내역
  checkins?: KpiQuarterlyCheckin[];

  // 3단계: 동료 다면평가 내역
  peerReviews?: KpiPeerReview[];
  peerAvgScore?: number;      // 동료평가 환산점수 (예: 5점 만점)

  // 4단계: 직책자 다단계 종합 평가
  selfEvaluation?: string;    // 본인 자가평가 코멘트
  selfScore?: number;         // 본인 자가 채점 (0~100)

  // 4단계-1: 1차 평가 (팀 리더)
  leaderScore?: number;       // 1차 점수 (0~100)
  leaderGrade?: KpiGrade;     // S / A / B / C / D
  leaderComment?: string;     // 팀장 총평
  leaderEvaluatedAt?: string;
  leaderEvaluatorName?: string;

  // 4단계-2: 2차 최종 평가 (상위 실장)
  directorScore?: number;     // 2차 실장 최종 점수 (0~100)
  directorGrade?: KpiGrade;   // 최종 확정 등급
  directorComment?: string;   // 실장 총평
  directorEvaluatedAt?: string;
  directorEvaluatorName?: string;

  // 하위 호환성 필드
  finalEvaluation?: string;
  evaluatorName?: string;
}

// 4. 감사 로그(Audit Log) 관련 타입
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'STATUS_CHANGE';
export type AuditEntityType =
  | 'task'
  | 'vacation'
  | 'kpi'
  | 'auth'
  | 'work_info'
  | 'onboarding'
  | 'policy'
  | 'design_vote'
  | 'roadmap';

// 8. 시선닷컴 정책서 (Sisun.com Front Policy) 타입
export type PolicyDomain =
  | 'product'  // 상품
  | 'member'   // 회원
  | 'order'    // 주문
  | 'display'  // 전시
  | 'claim'    // 클레임
  | 'search'   // 검색
  | 'common'   // 공통
  | 'alimtalk'; // 알림톡

export interface PolicyRuleRow {
  id: string;
  classification: string; // 구분 / 조건
  ruleDetail: string;     // 상세 프론트 정책 기준
  exceptionNote?: string; // 예외 / 비고
}

export interface SisunPolicyItem extends AuditBase {
  domain: PolicyDomain;           // 7대 도메인 분류
  subCategory?: string;           // 하위 호환성 옵셔널 중분류
  code: string;                   // 정책 코드 (예: 'POL-PRD-001', 'POL-CLM-002')
  title: string;                  // 정책명
  summary?: string;               // 하위 호환성 옵셔널 요약
  description?: string;           // 하위 호환성 옵셔널 설명
  rules: PolicyRuleRow[];         // 세부 기준 표 (조건별/단계별 규칙)
  attachments?: TaskAttachment[]; // 첨부 파일 목록 (MS Office 정책서, PDF 등)
  frontScreenPath?: string;       // 시선닷컴 실제 적용 경로
  workspaceUrl?: string;          // 연관 기획서 뷰어 URL
  status: 'active' | 'updated';   // 운영중 / 최근개편
  sortOrder: number;              // 도메인 내 노출 순서
}

// 6. 업무 관련 정보 (Work Info) 타입
export interface WorkInfoItem extends AuditBase {
  category: string; // 예: '기본 사항', '참고 정보' 등
  title: string;    // 항목명
  content: string;  // 내용 (멀티라인 텍스트, URL 등)
  note: string;     // 비고
  sortOrder: number;
}

// 7. 신규 입사자 온보딩 (Onboarding Checklist) 타입
export type OnboardingPhase = 'day1' | 'week1' | 'week2' | 'week3_4';

export interface OnboardingChecklistItem extends AuditBase {
  phase: OnboardingPhase;   // 단계: Day 1 / 1주차 / 2주차 / 3~4주차
  category: string;         // 분류: 인프라·권한, 협업 허브, 도메인·시스템, 산출물·프로세스, 실무·오너십 등
  title: string;            // 체크리스트 항목 제목
  description: string;      // 상세 실행 가이드 및 확인 내용
  ownerRole: string;        // 안내·지원 담당 (예: 본인 / 멘토(최범열) / 디자인(박수민)·퍼블(김리아))
  linkLabel?: string;       // 바로가기 버튼 라벨
  linkUrl?: string;         // 내부 해시(#/...) 또는 외부 URL(https://...)
  completed: boolean;       // 완료 체크 여부
  completedBy?: string;     // 완료 체크한 사람 이름
  completedAt?: string;     // 완료 체크 일시 (ISO 8601)
  note: string;             // 진행 메모 및 특이사항 기록
  sortOrder: number;
}

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  entityTitle: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string; // ISO 8601
  summary: string;
  details?: Record<string, { before: unknown; after: unknown }>;
}

// 5. 서비스기획팀 소개 및 안내(Overview) 메타데이터 타입
export interface TeamGuideInfo {
  vision: string;
  mission: string;
  domains: Array<{
    id: string;
    title: string;
    description: string;
    leadName: string;
    services: string[];
    tagColor: string;
  }>;
  processSteps: Array<{
    step: number;
    title: string;
    subtitle: string;
    description: string;
    deliverables: string[];
    stakeholders: string;
  }>;
  collaborationChannels: Array<{
    type: string;
    name: string;
    purpose: string;
    linkOrContact: string;
  }>;
}

// 9. 디자인 시안 A/B 투표 (Public & Internal Design Vote) 타입
export type DesignVoteStatus = 'open' | 'closed';

export interface DesignVoteFrameLink {
  id: string;
  label: string;
  figmaUrl: string;
}

export interface DesignVoteImage {
  id: string;
  label: string;       // 화면 표시명 (예: 'PC 장바구니', 'MO 주문서')
  name: string;        // 원본 파일명
  url: string;         // 인라인 이미지 Public URL
  storagePath: string; // Supabase Storage 내부 경로
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface DesignVoteOption {
  id: string;
  badge: string;       // 예: 'A안', 'B안'
  title: string;       // 예: '주문 플로우 디자인 A안'
  summary: string;     // 시안 요약 설명 (선택)
  figmaUrl: string;    // 대표 Figma 시안 URL
  frameLinks: DesignVoteFrameLink[]; // 세부 화면별 Figma 노드 전환 링크
  images: DesignVoteImage[];         // 첨부 시안 이미지 목록
}

export interface DesignVotePoll extends AuditBase {
  title: string;
  description: string;
  figmaOverviewUrl?: string;
  status: DesignVoteStatus;
  dueDate: string; // YYYY-MM-DD (미정 시 '')
  showLiveResults: boolean;
  options: DesignVoteOption[];
}

export interface DesignVoteResponse {
  id: string;
  pollId: string;
  department: string;
  voterName: string;
  optionId: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

// 10. 2027 연간 로드맵 (서비스기획 · 커머스정보팀 핵심 과제) 타입
export type RoadmapCategory = '프로젝트' | '운영';
export type RoadmapPriority = '상' | '중' | '하';
export type RoadmapStatus = 'planned' | 'in_progress' | 'done' | 'on_hold';
export type RoadmapPhaseKey = 'plan' | 'design' | 'publish' | 'dev' | 'qa';

export interface RoadmapItem extends AuditBase {
  itemNo: number;              // 과제 순번 (1, 2, 3...)
  year: number;                // 대상 연도 (2027)
  notionId: string;            // Notion 과제 번호 (예: '5490', 미등록 시 '')
  notionUrl: string;           // Notion 페이지 URL
  category: RoadmapCategory;   // '프로젝트' | '운영'
  domain: string;              // 도메인 (예: '주문', '전시', '회원', '공통' 등)
  title: string;               // 과제 내용
  note: string;                // 참고사항
  origin: string;              // 발의처
  targetQuarter: string;       // 목표 분기 (착수 기준, 예: '27년 1Q', '26년 4Q')
  priority: RoadmapPriority;   // 우선순위 ('상' | '중' | '하')
  isRequired: boolean;         // 필수 여부 (Y)
  purpose: string;             // 추진 목적
  expectedEffect: string;      // 주요 기대효과
  relatedTask: string;         // 연관과제
  scoreSales: number;          // 매출 (가중치 *5, 최대 25)
  scoreUx: number;             // 고객편의 (가중치 *3, 최대 15)
  scoreEfficiency: number;     // 업무효율 (가중치 *3, 최대 15)
  scoreCost: number;           // 비용절감 (가중치 *1, 최대 5)
  scoreRisk: number;           // 리스크 대응 (가중치 *1, 최대 5)
  scoreUrgency: number;        // 긴급 (가중치 *3, 최대 15)
  planOwner: string;           // 서비스기획 담당자
  planWeeks: number;           // 서비스기획 예상 공수 (W)
  devOwner: string;            // 커머스정보 담당자
  devWeeks: number;            // 커머스정보 예상 공수 (W)
  pmOwner: string;             // 프로젝트 관리 담당자
  pmWeeks: number;             // 프로젝트 관리 예상 공수 (W)
  planWeekIndices: number[];    // 52주(0~51) 중 기획 일정 주차 인덱스
  designWeekIndices: number[];  // 52주(0~51) 중 디자인 일정 주차 인덱스
  publishWeekIndices: number[]; // 52주(0~51) 중 퍼블리싱 일정 주차 인덱스
  devWeekIndices: number[];     // 52주(0~51) 중 개발 일정 주차 인덱스
  qaWeekIndices: number[];      // 52주(0~51) 중 QA 일정 주차 인덱스
  status: RoadmapStatus;        // 진행 상태 ('planned' | 'in_progress' | 'done' | 'on_hold')
  memo: string;                 // 부서 간 협의 메모
}

// 11. 비로그인 공개 화면 설정 (관리자 ON/OFF 제어) 타입
export type PublicAccessTabKey =
  | 'roadmap'
  | 'overview'
  | 'ojt'
  | 'policy'
  | 'tasks'
  | 'vacations'
  | 'onboarding';

export interface PublicPageAccessRule {
  enabled: boolean;    // 비로그인 접속 허용 여부
  allowEdit?: boolean; // 비로그인 편집 허용 여부 (로드맵 전용)
}

export interface PublicAccessConfig {
  pages: Record<PublicAccessTabKey, PublicPageAccessRule>;
  updatedBy?: string;
  updatedAt?: string;
}
