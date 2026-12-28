import React, { useState, useEffect } from 'react';
import {
  OJT_TEAM_PARTS,
  OJT_CORE_PILLARS,
  OJT_PORTAL_SHORTCUTS,
  OJT_COLLAB_TRACKS,
  OJT_CASE_STUDIES,
  OJT_GOLDEN_RULES,
  type OjtCaseStudy,
  type OjtCollabTrack,
} from '../constants/ojtGuide';
import {
  Handshake,
  ExternalLink,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Info,
  BookMarked,
  CheckSquare,
  Calendar,
  CalendarRange,
  PenTool,
  Palette,
  Code2,
  Play,
  Pause,
  XCircle,
} from 'lucide-react';

export type OjtSectionKey = 'summary' | 'collab';

interface OjtGuideViewProps {
  onNavigate?: (tab: 'policy' | 'tasks' | 'vacations' | 'roadmap') => void;
  pdfSelectedSections?: OjtSectionKey[];
  isPdfExport?: boolean;
}

const BASE_URL = import.meta.env.BASE_URL || './';
function ojtImgUrl(fileName: string): string {
  return `${BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`}images/ojt/${fileName}`;
}

function renderPartIcon(partId: string) {
  if (partId === 'part-design') return <Palette size={18} />;
  if (partId === 'part-publish') return <Code2 size={18} />;
  return <PenTool size={18} />;
}

function renderShortcutIcon(tabKey: 'policy' | 'tasks' | 'vacations' | 'roadmap') {
  switch (tabKey) {
    case 'policy':
      return <BookMarked size={16} />;
    case 'tasks':
      return <CheckSquare size={16} />;
    case 'vacations':
      return <Calendar size={16} />;
    case 'roadmap':
      return <CalendarRange size={16} />;
  }
}

// 참고 과제 4선 전용 와이드 SVG 모션 그래픽 (카드 전체 폭 균형 배치)
function CaseMiniGraphic({ caseId }: { caseId: OjtCaseStudy['id'] }) {
  if (caseId === 'case-br') {
    return (
      <div className="ojt-mini-stage is-emerald" aria-hidden="true">
        <svg viewBox="0 0 540 104" className="ojt-mini-svg">
          {/* 좌측: 프로모션 이벤트 페이지 */}
          <rect x="20" y="10" width="196" height="84" rx="11" fill="#ffffff" stroke="#a7f3d0" strokeWidth="1.6" />
          <rect x="34" y="21" width="168" height="24" rx="6" fill="#ecfdf5" />
          <rect x="44" y="29" width="88" height="8" rx="4" fill="#10b981" opacity="0.78" />
          <rect x="34" y="53" width="152" height="9" rx="4.5" fill="#e2e8f0" />
          <rect x="34" y="69" width="102" height="15" rx="7.5" fill="#059669" />

          {/* 중앙 연결 흐름 */}
          <path d="M226 52 L286 52" stroke="#059669" strokeWidth="2.6" strokeDasharray="6 4" className="ojt-svg-flow-line" />
          <polygon points="284,46 296,52 284,58" fill="#059669" />

          {/* 우측: 난수 쿠폰 발급 팝업 */}
          <g className="ojt-svg-float-card">
            <rect x="304" y="12" width="216" height="80" rx="12" fill="#0f172a" stroke="#34d399" strokeWidth="1.6" />
            <rect x="322" y="24" width="96" height="7" rx="3.5" fill="#94a3b8" />
            <rect x="322" y="40" width="128" height="22" rx="6" fill="#1e293b" stroke="#334155" />
            <circle cx="335" cy="51" r="3.5" fill="#34d399" />
            <rect x="345" y="48" width="88" height="6" rx="3" fill="#e2e8f0" />
            <rect x="458" y="40" width="44" height="22" rx="6" fill="#10b981" className="ojt-svg-pulse-fill" />
            <rect x="322" y="70" width="180" height="10" rx="5" fill="#334155" />
          </g>
        </svg>
        <span className="ojt-mini-caption">이벤트 페이지 ➔ 난수 쿠폰 발급 · 복사 팝업</span>
      </div>
    );
  }

  if (caseId === 'case-aboutpet') {
    return (
      <div className="ojt-mini-stage is-emerald" aria-hidden="true">
        <svg viewBox="0 0 540 104" className="ojt-mini-svg">
          <rect x="20" y="10" width="500" height="84" rx="12" fill="#ffffff" stroke="#a7f3d0" strokeWidth="1.6" />
          {/* 상단 선택 칩 2종 */}
          <rect x="40" y="22" width="116" height="26" rx="13" fill="#059669" className="ojt-svg-chip-a" />
          <circle cx="58" cy="35" r="5" fill="#ffffff" />
          <rect x="71" y="32" width="66" height="6" rx="3" fill="#ffffff" />

          <rect x="168" y="22" width="116" height="26" rx="13" fill="#ecfdf5" stroke="#34d399" strokeWidth="1.5" className="ojt-svg-chip-b" />
          <circle cx="186" cy="35" r="5" fill="#059669" />
          <rect x="199" y="32" width="66" height="6" rx="3" fill="#059669" />

          {/* 우측 자동 말머리 상태 표시 */}
          <rect x="386" y="26" width="114" height="18" rx="9" fill="#f1f5f9" />
          <rect x="398" y="32" width="90" height="6" rx="3" fill="#64748b" opacity="0.6" />

          {/* 하단 댓글 입력 바 */}
          <rect x="40" y="58" width="372" height="24" rx="7" fill="#f1f5f9" stroke="#cbd5e1" />
          <rect x="52" y="67" width="66" height="6" rx="3" fill="#059669" opacity="0.85" />
          <rect x="128" y="67" width="196" height="6" rx="3" fill="#94a3b8" />
          <rect x="422" y="58" width="78" height="24" rx="7" fill="#0f172a" />
          <rect x="441" y="67" width="40" height="6" rx="3" fill="#ffffff" />
        </svg>
        <span className="ojt-mini-caption">고양이 / 강아지 선택 칩 ➔ 댓글 말머리 자동 등록</span>
      </div>
    );
  }

  if (caseId === 'case-quickpay') {
    return (
      <div className="ojt-mini-stage is-blue" aria-hidden="true">
        <svg viewBox="0 0 540 104" className="ojt-mini-svg">
          {/* 좌측: FO 주문서 */}
          <rect x="20" y="10" width="204" height="84" rx="11" fill="#ffffff" stroke="#bfdbfe" strokeWidth="1.6" />
          <rect x="34" y="20" width="72" height="8" rx="4" fill="#1d4ed8" />
          <rect x="34" y="34" width="84" height="22" rx="6" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.8" className="ojt-svg-pulse-stroke" />
          <rect x="126" y="34" width="84" height="22" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="34" y="62" width="84" height="22" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="126" y="62" width="84" height="22" rx="6" fill="#f8fafc" stroke="#cbd5e1" />

          {/* 중앙 양방향 연동 */}
          <path d="M234 45 L298 45" stroke="#2563eb" strokeWidth="2.6" strokeDasharray="6 4" className="ojt-svg-flow-line" />
          <polygon points="296,39 308,45 296,51" fill="#2563eb" />
          <path d="M306 60 L242 60" stroke="#60a5fa" strokeWidth="2.2" strokeDasharray="5 4" className="ojt-svg-flow-line-rev" />
          <polygon points="244,54 232,60 244,66" fill="#60a5fa" />

          {/* 우측: BO 어드민 */}
          <rect x="316" y="10" width="204" height="84" rx="11" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.6" />
          <rect x="332" y="21" width="92" height="8" rx="4" fill="#93c5fd" />
          <rect x="332" y="38" width="172" height="14" rx="4" fill="#1e293b" />
          <rect x="340" y="42" width="68" height="6" rx="3" fill="#38bdf8" />
          <rect x="332" y="57" width="172" height="14" rx="4" fill="#1e293b" />
          <rect x="340" y="61" width="106" height="6" rx="3" fill="#64748b" />
          <rect x="332" y="77" width="90" height="8" rx="4" fill="#2563eb" />
        </svg>
        <span className="ojt-mini-caption">FO 주문서 결제수단 재정렬 ⇄ BO 어드민 조회·프로모션 관리</span>
      </div>
    );
  }

  return (
    <div className="ojt-mini-stage is-blue" aria-hidden="true">
      <svg viewBox="0 0 540 104" className="ojt-mini-svg">
        {/* 4개 구매여정 지면 슬롯 */}
        {[0, 1, 2, 3].map((idx) => {
          const x = 20 + idx * 78;
          return (
            <g key={idx}>
              <rect x={x} y="12" width="68" height="80" rx="9" fill="#ffffff" stroke="#bfdbfe" strokeWidth="1.6" />
              <rect x={x + 8} y="21" width="52" height="18" rx="4" fill="#f1f5f9" />
              <rect
                x={x + 8}
                y="46"
                width="52"
                height="18"
                rx="4"
                fill="#2563eb"
                className={`ojt-svg-slot-glow ojt-slot-d${idx}`}
              />
              <rect x={x + 8} y="71" width="36" height="6" rx="3" fill="#cbd5e1" />
            </g>
          );
        })}

        {/* 연결 흐름 */}
        <path d="M332 52 L374 52" stroke="#2563eb" strokeWidth="2.6" strokeDasharray="6 4" className="ojt-svg-flow-line" />
        <polygon points="372,46 384,52 372,58" fill="#2563eb" />

        {/* 우측: 어드민 직접 관리 */}
        <rect x="392" y="12" width="128" height="80" rx="11" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.6" />
        <rect x="406" y="24" width="66" height="7" rx="3.5" fill="#93c5fd" />
        <rect x="406" y="39" width="100" height="22" rx="6" fill="#1e3a8a" stroke="#3b82f6" />
        <rect x="418" y="47" width="76" height="6" rx="3" fill="#ffffff" />
        <rect x="406" y="69" width="100" height="11" rx="5.5" fill="#10b981" />
      </svg>
      <span className="ojt-mini-caption">4개 지면 슬롯(PDP·위시·장바구니·주문서) ➔ 어드민 직접 교체</span>
    </div>
  );
}

// 인터랙티브 트랙 파이프라인 렌더러 (방향 쉐브론 + 균등 3열 푸터)
function TrackPipelineBoard({
  track,
  activeStep,
  onSelectStep,
  isPdfExport,
}: {
  track: OjtCollabTrack;
  activeStep: number;
  onSelectStep: (idx: number) => void;
  isPdfExport: boolean;
}) {
  return (
    <div className={`ojt-pipeline-board ${track.themeClass}`}>
      {isPdfExport && (
        <div className="ojt-pipeline-pdf-head">
          <span className="ojt-pipeline-badge">{track.badge}</span>
          <h4 className="ojt-pipeline-title">{track.title}</h4>
        </div>
      )}

      {/* 상단 흐르는 모션 프로그레스 레일 */}
      <div className="ojt-pipeline-progress-bar" aria-hidden="true">
        <div className="ojt-pipeline-rail-pulse" />
      </div>

      {/* 6단계 카드 + 단계 간 방향 화살표 */}
      <div className="ojt-pipeline-flow">
        {track.nodes.map((node, idx) => {
          const isActive = !isPdfExport && activeStep === idx;
          return (
            <React.Fragment key={node.step}>
              <button
                type="button"
                className={`ojt-pipe-node ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectStep(idx)}
              >
                <div className="ojt-pipe-node-top">
                  <span className="ojt-pipe-step-num">{node.step}</span>
                  <span className="ojt-pipe-tool">{node.tool}</span>
                </div>
                <strong className="ojt-pipe-label">{node.label}</strong>
                <span className="ojt-pipe-owner">{node.owner}</span>
              </button>
              {idx < track.nodes.length - 1 && (
                <ChevronRight
                  size={17}
                  className={`ojt-pipe-chevron ${isActive ? 'is-lit' : ''}`}
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 균등 3열 요약 바 */}
      <div className="ojt-pipeline-summary-grid">
        <div className="ojt-pipe-sum-cell">
          <span className="ojt-pipe-sum-label">{track.ownerLabel}</span>
          <strong className="ojt-pipe-sum-val">{track.ownerValue}</strong>
        </div>
        <div className="ojt-pipe-sum-cell is-accent">
          <span className="ojt-pipe-sum-label">{track.focusLabel}</span>
          <strong className="ojt-pipe-sum-val">{track.focusValue}</strong>
        </div>
        <div className="ojt-pipe-sum-cell">
          <span className="ojt-pipe-sum-label">{track.exampleLabel}</span>
          <strong className="ojt-pipe-sum-val">{track.exampleValue}</strong>
        </div>
      </div>
    </div>
  );
}

export const OjtGuideView: React.FC<OjtGuideViewProps> = ({
  onNavigate,
  pdfSelectedSections,
  isPdfExport = false,
}) => {
  const [activeTrackId, setActiveTrackId] = useState<'track_a' | 'track_b'>('track_a');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !isPdfExport);

  useEffect(() => {
    if (isPdfExport || !isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % 6);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPdfExport, isPlaying]);

  const showSummary =
    !isPdfExport ||
    !pdfSelectedSections ||
    pdfSelectedSections.length === 0 ||
    pdfSelectedSections.includes('summary');

  const showCollab =
    !isPdfExport ||
    !pdfSelectedSections ||
    pdfSelectedSections.length === 0 ||
    pdfSelectedSections.includes('collab');

  const selectedTrack =
    OJT_COLLAB_TRACKS.find((t) => t.id === activeTrackId) || OJT_COLLAB_TRACKS[0];

  return (
    <div className={`ojt-container ${isPdfExport ? 'is-pdf-export' : ''}`}>
      {/* ================================================================= */}
      {/* 1. 비주얼 히어로 배너 (컷팅 없는 풀 비율 일러스트 + Seamless 블렌딩) */}
      {/* ================================================================= */}
      <section className="ojt-hero-visual-card">
        <div className="ojt-hero-glow" aria-hidden="true" />
        <div className="ojt-hero-copy">
          <div className="ojt-hero-badge">
            <Handshake size={15} />
            <span>온라인마케팅팀 신규 입사자 OJT</span>
          </div>
          <h2 className="ojt-hero-title">
            시선닷컴을 함께 만드는
            <br />
            서비스기획팀 협업 가이드
          </h2>
          <p className="ojt-hero-desc">
            프론트(FO) · 어드민(BO) · 이커머스 표준 정책 요약과 실무 협업 프로세스
          </p>

          <div className="ojt-hero-pills">
            <span className="ojt-hero-pill">진행 · 최범열 차장</span>
            <span className="ojt-hero-pill">기획 · 디자인 · 퍼블리싱</span>
            <span className="ojt-hero-pill">단일 창구 · Notion</span>
          </div>
        </div>

        <div className="ojt-hero-art-wrap">
          <img
            src={ojtImgUrl('ojt-hero-banner.jpg')}
            alt="온라인마케팅팀과 서비스기획팀 협업 비주얼 일러스트"
            className={`ojt-hero-art-img ${isPdfExport ? '' : 'is-floating'}`}
          />
        </div>
      </section>

      {/* ================================================================= */}
      {/* PART 01. 서비스기획팀 한눈에 보기                                  */}
      {/* ================================================================= */}
      {showSummary && (
        <section className="ojt-section-group">
          <div className="ojt-sec-head">
            <span className="ojt-sec-badge">01</span>
            <h3 className="ojt-sec-title">서비스기획팀 한눈에 보기</h3>
          </div>

          {/* 상단: 3개 파트 초압축 카드 */}
          <div className="ojt-parts-grid">
            {OJT_TEAM_PARTS.map((part) => (
              <article key={part.id} className={`card ojt-part-card ${part.themeClass}`}>
                <div className="ojt-part-top">
                  <div className="ojt-part-icon-wrap">{renderPartIcon(part.id)}</div>
                  <div className="ojt-part-id">
                    <h4 className="ojt-part-name">{part.partName}</h4>
                    <span className="ojt-part-members">{part.members}</span>
                  </div>
                  {part.toolUrl ? (
                    <a
                      href={part.toolUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ojt-tool-pill is-link"
                    >
                      <span>{part.toolLabel}</span>
                      <ExternalLink size={14} />
                    </a>
                  ) : (
                    <span className="ojt-tool-pill">{part.toolLabel}</span>
                  )}
                </div>

                <div className="ojt-keyword-row">
                  {part.keywords.map((kw) => (
                    <span key={kw} className="ojt-kw-chip">
                      {kw}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {/* 중단: 좌(협업 브릿지 일러스트 풀-핏) + 우(3대 핵심 영역 3행) 황금비 2열 보드 */}
          <div className="card ojt-bridge-split">
            <div className="ojt-bridge-left">
              <div className="ojt-bridge-art-box">
                <img
                  src={ojtImgUrl('ojt-collab-bridge.jpg')}
                  alt="마케팅 발의, 서비스기획 설계, 시선닷컴 오픈 연결 일러스트"
                  className="ojt-bridge-art-img"
                />
              </div>
              <div className="ojt-bridge-caption-bar">
                <span className="ojt-bridge-step is-emerald">마케팅 발의</span>
                <ChevronRight size={15} className="ojt-bridge-arrow" aria-hidden="true" />
                <span className="ojt-bridge-step is-blue">서비스기획 설계 · 제작</span>
                <ChevronRight size={15} className="ojt-bridge-arrow" aria-hidden="true" />
                <span className="ojt-bridge-step is-purple">시선닷컴 오픈</span>
              </div>
            </div>

            <div className="ojt-bridge-right">
              {OJT_CORE_PILLARS.map((pillar) => (
                <div key={pillar.id} className={`ojt-pillar-row ${pillar.themeClass}`}>
                  <span className="ojt-pillar-mini-badge">{pillar.badge}</span>
                  <div className="ojt-pillar-row-body">
                    <h4 className="ojt-pillar-mini-title">{pillar.title}</h4>
                    <p className="ojt-pillar-mini-text">{pillar.oneLiner}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 하단: 포털 바로가기 4열 균등 그리드 */}
          {!isPdfExport && onNavigate && (
            <div className="ojt-portal-grid">
              {OJT_PORTAL_SHORTCUTS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className="ojt-portal-card-btn"
                  onClick={() => onNavigate(sc.tabKey)}
                >
                  <div className="ojt-portal-card-left">
                    <span className="ojt-portal-card-icon">{renderShortcutIcon(sc.tabKey)}</span>
                    <div className="ojt-portal-card-text">
                      <strong>{sc.title}</strong>
                      <span>{sc.badge}</span>
                    </div>
                  </div>
                  <ArrowRight size={16} className="ojt-portal-card-arrow" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* PART 02. 협업 모션그래픽 + 참고 과제 4선 + 벤토 핵심 약속          */}
      {/* ================================================================= */}
      {showCollab && (
        <>
          {/* 02. 인터랙티브 모션그래픽 협업 파이프라인 (트랙 탭 스테이지 내 통합) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge is-collab">02</span>
              <h3 className="ojt-sec-title">온라인마케팅팀 협업 프로세스</h3>
            </div>

            <div className="ojt-motion-stage">
              {!isPdfExport && (
                <div className="ojt-stage-topbar">
                  <div className="ojt-stage-tabs" role="tablist" aria-label="협업 트랙 선택">
                    {OJT_COLLAB_TRACKS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTrackId === tr.id}
                        className={`ojt-stage-tab ${tr.themeClass} ${
                          activeTrackId === tr.id ? 'active' : ''
                        }`}
                        onClick={() => {
                          setActiveTrackId(tr.id);
                          setActiveStepIdx(0);
                        }}
                      >
                        <span className="ojt-stage-tab-dot" />
                        <span>{tr.tabTitle}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="ojt-stage-play-btn"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? '모션 일시정지' : '모션 재생'}
                    title={isPlaying ? '일시정지' : '재생'}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    <span>{isPlaying ? '일시정지' : '재생'}</span>
                  </button>
                </div>
              )}

              {isPdfExport ? (
                <div className="ojt-pdf-tracks-stack">
                  {OJT_COLLAB_TRACKS.map((tr) => (
                    <TrackPipelineBoard
                      key={tr.id}
                      track={tr}
                      activeStep={-1}
                      onSelectStep={() => {}}
                      isPdfExport={true}
                    />
                  ))}
                </div>
              ) : (
                <TrackPipelineBoard
                  track={selectedTrack}
                  activeStep={activeStepIdx}
                  onSelectStep={(idx) => {
                    setActiveStepIdx(idx);
                    setIsPlaying(false);
                  }}
                  isPdfExport={false}
                />
              )}
            </div>
          </section>

          {/* 03. 실제 참고 과제 4선 (4단 정돈 카드 + 와이드 미니 UI 모션) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge is-collab">03</span>
              <h3 className="ojt-sec-title">실제 협업 참고 과제 4선</h3>
            </div>

            <div className="ojt-cases-grid">
              {OJT_CASE_STUDIES.map((cs) => (
                <article
                  key={cs.id}
                  className={`card ojt-case-card ${
                    cs.trackId === 'track_a' ? 'is-track-a' : 'is-track-b'
                  }`}
                >
                  <CaseMiniGraphic caseId={cs.id} />

                  <div className="ojt-case-body">
                    <div className="ojt-case-meta">
                      <span className="ojt-case-track-pill">{cs.trackBadge}</span>
                      <span className="ojt-case-period">{cs.period}</span>
                    </div>

                    <div className="ojt-case-heading">
                      <h4 className="ojt-case-title">{cs.title}</h4>
                      <p className="ojt-case-oneliner">{cs.oneLiner}</p>
                    </div>

                    <div
                      className={`ojt-case-takeaway ${
                        cs.takeawayTone === 'warning' ? 'is-warning' : 'is-info'
                      }`}
                    >
                      {cs.takeawayTone === 'warning' ? (
                        <AlertTriangle size={16} className="ojt-takeaway-icon" />
                      ) : (
                        <Info size={16} className="ojt-takeaway-icon" />
                      )}
                      <span>{cs.takeaway}</span>
                    </div>

                    <div className="ojt-case-links">
                      {cs.links.map((lk) => (
                        <a
                          key={lk.url}
                          href={lk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`ojt-case-link-btn ${
                            lk.kind === 'workspace' ? 'is-workspace' : 'is-notion'
                          }`}
                        >
                          <span>{lk.label}</span>
                          <ExternalLink size={14} />
                        </a>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 04. 대칭 벤토 그리드 — 좌(2단 Before/After) + 우(2×2 골든 룰) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge is-collab">04</span>
              <h3 className="ojt-sec-title">원활한 협업을 위한 핵심 약속</h3>
            </div>

            <div className="ojt-rules-bento">
              {/* 좌측 2단 스택 (Before / After) */}
              <div className="ojt-compare-stack">
                <article className="card ojt-compare-card is-bad">
                  <div className="ojt-compare-head">
                    <XCircle size={17} />
                    <strong>피해야 할 방식 · 건별 반복 수정 (5회 핑퐁)</strong>
                  </div>
                  <div className="ojt-compare-diagram">
                    <span className="ojt-cmp-node">건별 수정</span>
                    <span className="ojt-cmp-pingpong" aria-hidden="true">⇄</span>
                    <span className="ojt-cmp-node">디자인 재작업</span>
                    <span className="ojt-cmp-pingpong" aria-hidden="true">⇄</span>
                    <span className="ojt-cmp-node">퍼블 재작업</span>
                  </div>
                  <p className="ojt-compare-note">
                    디자인이 바뀔 때마다 퍼블리싱 수정이 연쇄 발생해 오픈 일정 압박
                  </p>
                </article>

                <article className="card ojt-compare-card is-good">
                  <div className="ojt-compare-head">
                    <CheckCircle2 size={17} />
                    <strong>권장 방식 · 사전 협의 후 일괄 취합 전달</strong>
                  </div>
                  <div className="ojt-compare-diagram">
                    <span className="ojt-cmp-node is-good">제휴처·MD 취합</span>
                    <span className="ojt-cmp-arrow" aria-hidden="true">➔</span>
                    <span className="ojt-cmp-node is-good">디자인 1회</span>
                    <span className="ojt-cmp-arrow" aria-hidden="true">➔</span>
                    <span className="ojt-cmp-node is-good">퍼블 · 오픈</span>
                  </div>
                  <p className="ojt-compare-note">
                    의견을 한 번에 정리해 전달하면 일정 준수와 품질이 동시에 높아집니다
                  </p>
                </article>
              </div>

              {/* 우측 2×2 벤토 그리드 (4대 골든 룰) */}
              <div className="ojt-golden-bento">
                {OJT_GOLDEN_RULES.map((rule) => (
                  <article key={rule.num} className="card ojt-golden-card">
                    <div className="ojt-golden-head">
                      <span className="ojt-golden-num">{rule.num}</span>
                      {!isPdfExport && rule.actionTab && onNavigate && (
                        <button
                          type="button"
                          className="ojt-golden-action"
                          onClick={() => onNavigate(rule.actionTab!)}
                        >
                          <span>{rule.actionLabel}</span>
                          <ArrowRight size={14} />
                        </button>
                      )}
                      {rule.actionUrl && (
                        <a
                          href={rule.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ojt-golden-action"
                        >
                          <span>{rule.actionLabel}</span>
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                    <h4 className="ojt-golden-title">{rule.title}</h4>
                    <p className="ojt-golden-text">{rule.oneLiner}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
