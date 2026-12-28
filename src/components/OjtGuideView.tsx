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
  Users,
  GitBranch,
  FileText,
  ExternalLink,
  ArrowRight,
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

// 참고 과제 4선 전용 미니 UI 모션 그래픽 (SVG 기반, 텍스트 과밀 해소)
function CaseMiniGraphic({ caseId }: { caseId: OjtCaseStudy['id'] }) {
  if (caseId === 'case-br') {
    return (
      <div className="ojt-mini-stage is-emerald" aria-hidden="true">
        <svg viewBox="0 0 360 108" className="ojt-mini-svg">
          <rect x="14" y="12" width="136" height="84" rx="10" fill="#ffffff" stroke="#a7f3d0" strokeWidth="1.5" />
          <rect x="24" y="22" width="116" height="26" rx="6" fill="#ecfdf5" />
          <rect x="34" y="31" width="66" height="8" rx="4" fill="#10b981" opacity="0.7" />
          <rect x="24" y="56" width="116" height="10" rx="5" fill="#e2e8f0" />
          <rect x="24" y="72" width="76" height="14" rx="7" fill="#059669" />

          <path d="M156 54 L188 54" stroke="#059669" strokeWidth="2.5" strokeDasharray="5 4" className="ojt-svg-flow-line" />
          <polygon points="186,49 195,54 186,59" fill="#059669" />

          <g className="ojt-svg-float-card">
            <rect x="200" y="14" width="146" height="80" rx="12" fill="#0f172a" stroke="#34d399" strokeWidth="1.5" />
            <rect x="214" y="26" width="72" height="7" rx="3.5" fill="#94a3b8" />
            <rect x="214" y="42" width="84" height="22" rx="6" fill="#1e293b" stroke="#334155" />
            <circle cx="226" cy="53" r="3" fill="#34d399" />
            <rect x="234" y="50" width="52" height="6" rx="3" fill="#e2e8f0" />
            <rect x="304" y="42" width="30" height="22" rx="6" fill="#10b981" className="ojt-svg-pulse-fill" />
            <rect x="214" y="72" width="120" height="12" rx="6" fill="#334155" />
          </g>
        </svg>
        <span className="ojt-mini-caption">이벤트 페이지 ➔ 난수 쿠폰 발급 · 복사 팝업</span>
      </div>
    );
  }

  if (caseId === 'case-aboutpet') {
    return (
      <div className="ojt-mini-stage is-emerald" aria-hidden="true">
        <svg viewBox="0 0 360 108" className="ojt-mini-svg">
          <rect x="18" y="12" width="324" height="84" rx="12" fill="#ffffff" stroke="#a7f3d0" strokeWidth="1.5" />
          <rect x="34" y="24" width="82" height="26" rx="13" fill="#059669" className="ojt-svg-chip-a" />
          <circle cx="50" cy="37" r="5" fill="#ffffff" />
          <rect x="61" y="34" width="40" height="6" rx="3" fill="#ffffff" />

          <rect x="124" y="24" width="82" height="26" rx="13" fill="#ecfdf5" stroke="#34d399" strokeWidth="1.5" className="ojt-svg-chip-b" />
          <circle cx="140" cy="37" r="5" fill="#059669" />
          <rect x="151" y="34" width="40" height="6" rx="3" fill="#059669" />

          <rect x="34" y="60" width="222" height="24" rx="7" fill="#f1f5f9" stroke="#cbd5e1" />
          <rect x="44" y="69" width="48" height="6" rx="3" fill="#059669" opacity="0.85" />
          <rect x="98" y="69" width="112" height="6" rx="3" fill="#94a3b8" />
          <rect x="264" y="60" width="62" height="24" rx="7" fill="#0f172a" />
          <rect x="280" y="69" width="30" height="6" rx="3" fill="#ffffff" />
        </svg>
        <span className="ojt-mini-caption">고양이 / 강아지 선택 칩 ➔ 댓글 말머리 자동 등록</span>
      </div>
    );
  }

  if (caseId === 'case-quickpay') {
    return (
      <div className="ojt-mini-stage is-blue" aria-hidden="true">
        <svg viewBox="0 0 360 108" className="ojt-mini-svg">
          <rect x="14" y="12" width="142" height="84" rx="10" fill="#ffffff" stroke="#bfdbfe" strokeWidth="1.5" />
          <rect x="24" y="22" width="54" height="8" rx="4" fill="#1d4ed8" />
          <rect x="24" y="36" width="58" height="20" rx="5" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" className="ojt-svg-pulse-stroke" />
          <rect x="88" y="36" width="58" height="20" rx="5" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="24" y="62" width="58" height="20" rx="5" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="88" y="62" width="58" height="20" rx="5" fill="#f8fafc" stroke="#cbd5e1" />

          <path d="M162 48 L194 48" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="5 4" className="ojt-svg-flow-line" />
          <polygon points="192,43 200,48 192,53" fill="#2563eb" />
          <path d="M198 62 L166 62" stroke="#60a5fa" strokeWidth="2" strokeDasharray="4 4" className="ojt-svg-flow-line-rev" />

          <rect x="204" y="12" width="142" height="84" rx="10" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.5" />
          <rect x="216" y="23" width="66" height="8" rx="4" fill="#93c5fd" />
          <rect x="216" y="40" width="118" height="13" rx="4" fill="#1e293b" />
          <rect x="222" y="44" width="44" height="5" rx="2.5" fill="#38bdf8" />
          <rect x="216" y="59" width="118" height="13" rx="4" fill="#1e293b" />
          <rect x="222" y="63" width="68" height="5" rx="2.5" fill="#64748b" />
          <rect x="216" y="78" width="70" height="8" rx="4" fill="#2563eb" />
        </svg>
        <span className="ojt-mini-caption">FO 주문서 결제수단 재정렬 ⇄ BO 어드민 조회·프로모션 관리</span>
      </div>
    );
  }

  return (
    <div className="ojt-mini-stage is-blue" aria-hidden="true">
      <svg viewBox="0 0 360 108" className="ojt-mini-svg">
        {[0, 1, 2, 3].map((idx) => {
          const x = 14 + idx * 54;
          return (
            <g key={idx}>
              <rect x={x} y="16" width="46" height="76" rx="8" fill="#ffffff" stroke="#bfdbfe" strokeWidth="1.5" />
              <rect x={x + 6} y="24" width="34" height="18" rx="4" fill="#f1f5f9" />
              <rect
                x={x + 6}
                y="48"
                width="34"
                height="16"
                rx="4"
                fill="#2563eb"
                className={`ojt-svg-slot-glow ojt-slot-d${idx}`}
              />
              <rect x={x + 6} y="70" width="24" height="6" rx="3" fill="#cbd5e1" />
            </g>
          );
        })}

        <path d="M234 54 L260 54" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="5 4" className="ojt-svg-flow-line" />
        <polygon points="258,49 266,54 258,59" fill="#2563eb" />

        <rect x="270" y="16" width="76" height="76" rx="10" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.5" />
        <rect x="280" y="28" width="42" height="7" rx="3.5" fill="#93c5fd" />
        <rect x="280" y="42" width="56" height="20" rx="5" fill="#1e3a8a" stroke="#3b82f6" />
        <rect x="288" y="49" width="40" height="6" rx="3" fill="#ffffff" />
        <rect x="280" y="70" width="56" height="10" rx="5" fill="#10b981" />
      </svg>
      <span className="ojt-mini-caption">4개 지면 슬롯(PDP·위시·장바구니·주문서) ➔ 어드민 직접 교체</span>
    </div>
  );
}

// 인터랙티브 트랙 파이프라인 렌더러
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
      <div className="ojt-pipeline-head">
        <span className="ojt-pipeline-badge">{track.badge}</span>
        <h4 className="ojt-pipeline-title">{track.title}</h4>
      </div>

      {/* 흐르는 모션 트랙 라인 */}
      <div className="ojt-pipeline-track-wrap">
        <div className="ojt-pipeline-rail" aria-hidden="true">
          <div className="ojt-pipeline-rail-pulse" />
        </div>

        <div className="ojt-pipeline-nodes">
          {track.nodes.map((node, idx) => {
            const isActive = !isPdfExport && activeStep === idx;
            return (
              <button
                key={node.step}
                type="button"
                className={`ojt-pipe-node ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectStep(idx)}
              >
                <span className="ojt-pipe-step-num">{node.step}</span>
                <strong className="ojt-pipe-label">{node.label}</strong>
                <span className="ojt-pipe-owner">{node.owner}</span>
                <span className="ojt-pipe-tool">{node.tool}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="ojt-pipeline-chips">
        <span className="ojt-pipeline-chip">{track.ownerChip}</span>
        <span className="ojt-pipeline-chip is-accent">{track.focusChip}</span>
        <span className="ojt-pipeline-chip">{track.exampleChip}</span>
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
      {/* 1. 비주얼 히어로 배너 (좌: 핵심 메시지 / 우: OJT 전용 일러스트)    */}
      {/* ================================================================= */}
      <section className="ojt-hero-visual-card">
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
      {/* PART 01. 서비스기획팀 한눈에 보기 (압축 파트 + 3아일랜드 일러스트) */}
      {/* ================================================================= */}
      {showSummary && (
        <section className="ojt-section-group">
          <div className="ojt-sec-head">
            <div className="ojt-sec-head-left">
              <span className="ojt-sec-badge">01</span>
              <Users size={19} className="ojt-sec-icon" />
              <h3 className="ojt-sec-title">서비스기획팀 한눈에 보기</h3>
            </div>
            <span className="ojt-sec-sub">3개 파트 릴레이 · 시선닷컴 3대 핵심 영역</span>
          </div>

          {/* 3개 파트 초압축 카드 */}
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

          {/* 3대 핵심 영역 비주얼 브릿지 보드 (전용 일러스트 + 1줄 핵심 매칭) */}
          <div className="card ojt-bridge-board">
            <div className="ojt-bridge-art-frame">
              <img
                src={ojtImgUrl('ojt-collab-bridge.jpg')}
                alt="시선닷컴 UI/UX 개편, 어드민 운영 효율화, 이커머스 표준 정책 비주얼"
                className="ojt-bridge-art-img"
              />
            </div>

            <div className="ojt-pillars-strip">
              {OJT_CORE_PILLARS.map((pillar) => (
                <div key={pillar.id} className={`ojt-pillar-mini ${pillar.themeClass}`}>
                  <div className="ojt-pillar-mini-head">
                    <span className="ojt-pillar-mini-badge">{pillar.badge}</span>
                    <h4 className="ojt-pillar-mini-title">{pillar.title}</h4>
                  </div>
                  <p className="ojt-pillar-mini-text">{pillar.oneLiner}</p>
                </div>
              ))}
            </div>

            {!isPdfExport && onNavigate && (
              <div className="ojt-portal-bar">
                <span className="ojt-portal-bar-label">포털 바로가기</span>
                <div className="ojt-portal-bar-btns">
                  {OJT_PORTAL_SHORTCUTS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className="ojt-portal-chip-btn"
                      onClick={() => onNavigate(sc.tabKey)}
                    >
                      {renderShortcutIcon(sc.tabKey)}
                      <span>{sc.title}</span>
                      <span className="ojt-portal-chip-meta">{sc.badge}</span>
                      <ArrowRight size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* PART 02. 협업 모션그래픽 + 참고 과제 4선 + 골든 룰                 */}
      {/* ================================================================= */}
      {showCollab && (
        <>
          {/* 2-1. 인터랙티브 모션그래픽 협업 파이프라인 */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <div className="ojt-sec-head-left">
                <span className="ojt-sec-badge is-collab">02</span>
                <GitBranch size={19} className="ojt-sec-icon is-collab" />
                <h3 className="ojt-sec-title">온라인마케팅팀 협업 프로세스</h3>
              </div>

              {!isPdfExport && (
                <div className="ojt-motion-controls">
                  <div className="ojt-track-tabs" role="tablist" aria-label="협업 트랙 전환">
                    {OJT_COLLAB_TRACKS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTrackId === tr.id}
                        className={`ojt-track-tab ${tr.themeClass} ${
                          activeTrackId === tr.id ? 'active' : ''
                        }`}
                        onClick={() => {
                          setActiveTrackId(tr.id);
                          setActiveStepIdx(0);
                        }}
                      >
                        <span className="ojt-track-tab-dot" />
                        <span>{tr.tabTitle}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="ojt-play-toggle-btn"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? '모션 일시정지' : '모션 재생'}
                    title={isPlaying ? '일시정지' : '재생'}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                </div>
              )}
            </div>

            <div className="ojt-motion-stage">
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

          {/* 2-2. 실제 참고 과제 4선 (미니 UI 모션 그래픽 + 1줄 요약) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <div className="ojt-sec-head-left">
                <span className="ojt-sec-badge is-collab">03</span>
                <FileText size={19} className="ojt-sec-icon is-collab" />
                <h3 className="ojt-sec-title">실제 협업 참고 과제 4선</h3>
              </div>
              <span className="ojt-sec-sub">클릭하여 Notion · 기획서 원문 바로 확인</span>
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

                    <h4 className="ojt-case-title">{cs.title}</h4>
                    <p className="ojt-case-oneliner">{cs.oneLiner}</p>

                    <div className="ojt-case-tags">
                      {cs.tags.map((t) => (
                        <span key={t} className="ojt-case-tag">
                          {t}
                        </span>
                      ))}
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

          {/* 2-3. Before vs After 모션 비교 + 4대 골든 룰 */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <div className="ojt-sec-head-left">
                <span className="ojt-sec-badge is-collab">04</span>
                <CheckCircle2 size={19} className="ojt-sec-icon is-collab" />
                <h3 className="ojt-sec-title">원활한 협업을 위한 핵심 약속</h3>
              </div>
            </div>

            <div className="ojt-rules-layout">
              {/* 좌측: 수정 핑퐁 vs 일괄 취합 모션 비교 비주얼 */}
              <div className="card ojt-compare-card">
                <div className="ojt-compare-box is-bad">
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
                </div>

                <div className="ojt-compare-box is-good">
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
                </div>
              </div>

              {/* 우측: 4대 골든 룰 초압축 리스트 */}
              <div className="ojt-golden-grid">
                {OJT_GOLDEN_RULES.map((rule) => (
                  <article key={rule.num} className="card ojt-golden-card">
                    <span className="ojt-golden-num">{rule.num}</span>
                    <div className="ojt-golden-body">
                      <div className="ojt-golden-top">
                        <h4 className="ojt-golden-title">{rule.title}</h4>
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
                      <p className="ojt-golden-text">{rule.oneLiner}</p>
                    </div>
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
