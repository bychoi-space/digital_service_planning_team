import React from 'react';
import { TEAM_GUIDE_DATA } from '../constants/teamGuide';
import {
  OJT_TEAM_PARTS,
  OJT_CORE_PILLARS,
  OJT_PORTAL_SHORTCUTS,
  OJT_HUB_CHANNELS,
  OJT_COLLAB_TRACKS,
  OJT_CASE_STUDIES,
  OJT_CHECKPOINTS,
} from '../constants/ojtGuide';
import {
  Handshake,
  Users,
  Layers,
  Compass,
  FolderKanban,
  GitBranch,
  FileText,
  ExternalLink,
  ChevronRight,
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
} from 'lucide-react';

export type OjtSectionKey = 'summary' | 'collab';

interface OjtGuideViewProps {
  onNavigate?: (tab: 'policy' | 'tasks' | 'vacations' | 'roadmap') => void;
  pdfSelectedSections?: OjtSectionKey[];
  isPdfExport?: boolean;
}

function renderPartIcon(partId: string) {
  if (partId === 'part-design') return <Palette size={18} />;
  if (partId === 'part-publish') return <Code2 size={18} />;
  return <PenTool size={18} />;
}

function renderShortcutIcon(tabKey: 'policy' | 'tasks' | 'vacations' | 'roadmap') {
  switch (tabKey) {
    case 'policy':
      return <BookMarked size={18} />;
    case 'tasks':
      return <CheckSquare size={18} />;
    case 'vacations':
      return <Calendar size={18} />;
    case 'roadmap':
      return <CalendarRange size={18} />;
  }
}

export const OjtGuideView: React.FC<OjtGuideViewProps> = ({
  onNavigate,
  pdfSelectedSections,
  isPdfExport = false,
}) => {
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

  const handleScrollTo = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className={`ojt-container ${isPdfExport ? 'is-pdf-export' : ''}`}>
      {/* 1. 최상단 OJT 히어로 배너 */}
      <section className="ojt-hero">
        <div className="ojt-hero-glow" />
        <div className="ojt-hero-inner">
          <div className="ojt-hero-main">
            <div className="ojt-hero-badge">
              <Handshake size={15} />
              <span>시선인터내셔널 · 온라인마케팅팀 신규 입사자 OJT</span>
            </div>
            <h2 className="ojt-hero-title">
              서비스기획팀 업무 소개 및 유관부서 협업 가이드
            </h2>
            <p className="ojt-hero-desc">
              시선닷컴(sisun.com) 프론트 · 어드민 · 이커머스 표준 정책을 중심으로
              서비스기획팀의 역할과 온라인마케팅팀과의 실무 협업 방식을 정리한 안내서입니다.
            </p>
          </div>

          <div className="ojt-hero-meta">
            <div className="ojt-hero-meta-item">
              <span className="ojt-hero-meta-label">진행 부서</span>
              <strong className="ojt-hero-meta-value">서비스기획팀 (최범열 차장)</strong>
            </div>
            <div className="ojt-hero-meta-item">
              <span className="ojt-hero-meta-label">협업 대상</span>
              <strong className="ojt-hero-meta-value">온라인마케팅팀</strong>
            </div>
            <div className="ojt-hero-meta-item">
              <span className="ojt-hero-meta-label">관리 서비스</span>
              <strong className="ojt-hero-meta-value">시선닷컴 (FO · BO · 정책)</strong>
            </div>
          </div>
        </div>
      </section>

      {/* 빠른 섹션 이동 네비게이션 (화면 열람 전용) */}
      {!isPdfExport && (
        <nav className="ojt-anchor-bar" aria-label="OJT 섹션 바로가기">
          <button
            type="button"
            className="ojt-anchor-btn"
            onClick={() => handleScrollTo('ojt-sec-summary')}
          >
            <span className="ojt-anchor-num">01</span>
            <span>서비스기획팀 업무 요약</span>
          </button>
          <button
            type="button"
            className="ojt-anchor-btn"
            onClick={() => handleScrollTo('ojt-sec-collab')}
          >
            <span className="ojt-anchor-num">02</span>
            <span>협업 허브 · 진행 트랙</span>
          </button>
          <button
            type="button"
            className="ojt-anchor-btn"
            onClick={() => handleScrollTo('ojt-sec-cases')}
          >
            <span className="ojt-anchor-num">03</span>
            <span>실제 협업 사례 4선</span>
          </button>
          <button
            type="button"
            className="ojt-anchor-btn"
            onClick={() => handleScrollTo('ojt-sec-checkpoints')}
          >
            <span className="ojt-anchor-num">04</span>
            <span>실무 체크포인트</span>
          </button>
        </nav>
      )}

      {/* ================================================================= */}
      {/* PART 1. 서비스기획팀 업무 요약                                     */}
      {/* ================================================================= */}
      {showSummary && (
        <section id="ojt-sec-summary" className="ojt-section-group">
          <div className="ojt-part-banner">
            <span className="ojt-part-banner-num">PART 01</span>
            <h2 className="ojt-part-banner-title">서비스기획팀 업무 요약</h2>
          </div>

          {/* 1-1. 팀 구성 및 파트별 역할 · 전문 도구 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <Users size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">팀 구성 및 파트별 역할 · 전문 도구</h3>
            </div>

            <div className="ojt-parts-grid">
              {OJT_TEAM_PARTS.map((part) => (
                <article key={part.id} className={`card ojt-part-card ${part.themeClass}`}>
                  <div className="ojt-part-card-top">
                    <div className="ojt-part-icon-wrap">{renderPartIcon(part.id)}</div>
                    <div className="ojt-part-title-group">
                      <h4 className="ojt-part-name">{part.partName}</h4>
                      <span className="ojt-part-members">{part.members}</span>
                    </div>
                  </div>

                  <div className="ojt-part-tool-row">
                    <span className="ojt-part-tool-label">전문 도구</span>
                    {part.toolUrl ? (
                      <a
                        href={part.toolUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ojt-part-tool-link"
                      >
                        <span>{part.toolLabel}</span>
                        <ExternalLink size={14} />
                      </a>
                    ) : (
                      <span className="ojt-part-tool-chip">{part.toolLabel}</span>
                    )}
                  </div>

                  <ul className="ojt-bullet-list">
                    {part.roles.map((role, idx) => (
                      <li key={idx}>{role}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>

          {/* 1-2. 서비스기획팀 3대 핵심 업무 범위 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <Layers size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">서비스기획팀 3대 핵심 업무 범위</h3>
            </div>

            <div className="ojt-pillars-grid">
              {OJT_CORE_PILLARS.map((pillar) => (
                <article key={pillar.id} className={`card ojt-pillar-card ${pillar.themeClass}`}>
                  <div className="ojt-pillar-head">
                    <span className="ojt-pillar-badge">{pillar.badge}</span>
                    <h4 className="ojt-pillar-title">{pillar.title}</h4>
                  </div>
                  <p className="ojt-pillar-summary">{pillar.summary}</p>
                  <ul className="ojt-bullet-list ojt-pillar-list">
                    {pillar.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                  <div className="ojt-pillar-goal">
                    <span className="ojt-pillar-goal-label">추진 방향</span>
                    <span className="ojt-pillar-goal-text">{pillar.goal}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* 1-3. 서비스기획 5단계 표준 프로세스 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <Compass size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">서비스기획 5단계 표준 프로세스</h3>
            </div>

            <div className="ojt-process-flow">
              {TEAM_GUIDE_DATA.processSteps.map((step, idx) => (
                <div key={step.step} className="ojt-process-step-wrap">
                  <article className="card ojt-process-card">
                    <div className="ojt-process-card-head">
                      <span className="sprint-step-circle">0{step.step}</span>
                      <h4 className="ojt-process-title">{step.title}</h4>
                    </div>
                    <p className="ojt-process-desc">{step.description}</p>
                    <div className="ojt-process-meta">
                      <span className="ojt-process-meta-label">주요 산출물</span>
                      <span className="ojt-process-meta-val">
                        {step.deliverables.join(' · ')}
                      </span>
                    </div>
                  </article>
                  {idx < TEAM_GUIDE_DATA.processSteps.length - 1 && (
                    <ChevronRight size={18} className="ojt-process-arrow" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 1-4. 유관부서용 업무포털 주요 메뉴 활용 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <FolderKanban size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">유관부서용 업무포털 주요 활용 메뉴</h3>
            </div>

            <div className="ojt-shortcuts-grid">
              {OJT_PORTAL_SHORTCUTS.map((sc) => (
                <article key={sc.id} className="card ojt-shortcut-card">
                  <div className="ojt-shortcut-head">
                    <div className="ojt-shortcut-title-wrap">
                      <span className="ojt-shortcut-icon">
                        {renderShortcutIcon(sc.tabKey)}
                      </span>
                      <h4 className="ojt-shortcut-title">{sc.title}</h4>
                    </div>
                    <span className="ojt-shortcut-badge">{sc.badge}</span>
                  </div>
                  <p className="ojt-shortcut-desc">{sc.description}</p>
                  {!isPdfExport && onNavigate && (
                    <button
                      type="button"
                      className="btn btn-secondary ojt-shortcut-btn"
                      onClick={() => onNavigate(sc.tabKey)}
                    >
                      <span>화면 이동</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* PART 2. 온라인마케팅팀 유관부서 협업 방식 및 실제 사례             */}
      {/* ================================================================= */}
      {showCollab && (
        <section id="ojt-sec-collab" className="ojt-section-group">
          <div className="ojt-part-banner is-collab">
            <span className="ojt-part-banner-num">PART 02</span>
            <h2 className="ojt-part-banner-title">온라인마케팅팀 유관부서 협업 방식</h2>
          </div>

          {/* 2-1. 협업 허브 및 주요 채널 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <GitBranch size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">협업 허브 및 주요 도구 역할</h3>
            </div>

            <div className="ojt-hubs-grid">
              {OJT_HUB_CHANNELS.map((hub) => (
                <article key={hub.id} className="card ojt-hub-card">
                  <div className="ojt-hub-head">
                    <h4 className="ojt-hub-name">{hub.name}</h4>
                    <span className="ojt-hub-badge">{hub.roleBadge}</span>
                  </div>
                  <p className="ojt-hub-desc">{hub.description}</p>
                  {hub.url && (
                    <a
                      href={hub.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ojt-inline-ext-link"
                    >
                      <span>{hub.urlLabel || '열기'}</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>

          {/* 2-2. 요청 유형별 2가지 진행 트랙 비교 */}
          <div className="ojt-block">
            <div className="overview-section-header">
              <Handshake size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">협업 요청 유형별 2가지 진행 트랙</h3>
            </div>

            <div className="ojt-tracks-grid">
              {OJT_COLLAB_TRACKS.map((track) => (
                <article key={track.id} className={`card ojt-track-card ${track.themeClass}`}>
                  <div className="ojt-track-head">
                    <span className="ojt-track-badge">{track.badge}</span>
                    <h4 className="ojt-track-title">{track.title}</h4>
                  </div>
                  <p className="ojt-track-subtitle">{track.subtitle}</p>

                  <div className="ojt-track-meta-box">
                    <div className="ojt-track-meta-row">
                      <span className="ojt-track-meta-label">대표 업무</span>
                      <span className="ojt-track-meta-val">{track.targetWork}</span>
                    </div>
                    <div className="ojt-track-meta-row">
                      <span className="ojt-track-meta-label">기획 주체</span>
                      <span className="ojt-track-meta-val">{track.ownerSummary}</span>
                    </div>
                  </div>

                  <div className="ojt-track-steps">
                    {track.steps.map((st, idx) => (
                      <React.Fragment key={idx}>
                        <span className="ojt-track-step-chip">
                          <span className="ojt-track-step-idx">{idx + 1}</span>
                          <span>{st}</span>
                        </span>
                        {idx < track.steps.length - 1 && (
                          <ChevronRight
                            size={15}
                            className="ojt-track-step-arrow"
                            aria-hidden="true"
                          />
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="ojt-track-focus">
                    <strong>핵심 포인트:</strong> {track.keyFocus}
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* 2-3. 실제 협업 사례 4선 워크스루 */}
          <div id="ojt-sec-cases" className="ojt-block">
            <div className="overview-section-header">
              <FileText size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">실제 협업 참고 과제 4선</h3>
            </div>

            <div className="ojt-cases-grid">
              {OJT_CASE_STUDIES.map((cs) => (
                <article
                  key={cs.id}
                  className={`card ojt-case-card ${
                    cs.trackId === 'track_a' ? 'is-track-a' : 'is-track-b'
                  }`}
                >
                  <div className="ojt-case-head">
                    <div className="ojt-case-badges">
                      <span className="ojt-case-track-pill">{cs.trackLabel}</span>
                      <span className="ojt-case-period">{cs.periodLabel}</span>
                    </div>
                    <h4 className="ojt-case-title">{cs.title}</h4>
                    <p className="ojt-case-summary">{cs.summary}</p>
                  </div>

                  <div className="ojt-case-flow">
                    <div className="ojt-case-flow-label">진행 흐름</div>
                    <ol className="ojt-case-flow-list">
                      {cs.flowSteps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  </div>

                  <div
                    className={`ojt-case-callout ${
                      cs.highlightTone === 'warning' ? 'is-warning' : 'is-info'
                    }`}
                  >
                    <div className="ojt-case-callout-head">
                      {cs.highlightTone === 'warning' ? (
                        <AlertTriangle size={16} />
                      ) : (
                        <Info size={16} />
                      )}
                      <strong>{cs.highlightTitle}</strong>
                    </div>
                    <p className="ojt-case-callout-body">{cs.highlightBody}</p>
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
                        <FileText size={15} />
                        <span>{lk.label}</span>
                        <ExternalLink size={14} />
                      </a>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* 2-4. 원활한 협업을 위한 실무 체크포인트 */}
          <div id="ojt-sec-checkpoints" className="ojt-block">
            <div className="overview-section-header">
              <CheckCircle2 size={20} className="overview-section-icon" />
              <h3 className="overview-section-title">원활한 협업을 위한 실무 체크포인트</h3>
            </div>

            <div className="ojt-checkpoints-list">
              {OJT_CHECKPOINTS.map((cp) => (
                <article key={cp.number} className="card ojt-check-card">
                  <span className="ojt-check-num">{cp.number}</span>
                  <div className="ojt-check-body">
                    <h4 className="ojt-check-title">{cp.title}</h4>
                    <p className="ojt-check-desc">{cp.description}</p>
                    <p className="ojt-check-detail">{cp.detail}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
