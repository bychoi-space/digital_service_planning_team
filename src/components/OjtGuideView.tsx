import React, { useState } from 'react';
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

// 참고 과제 4선 전용 정적 미니 UI 도식 (모노톤 슬레이트 + 단일 블루 포인트)
function CaseStaticGraphic({ caseId }: { caseId: OjtCaseStudy['id'] }) {
  if (caseId === 'case-br') {
    return (
      <div className="ojt-mini-stage" aria-hidden="true">
        <svg viewBox="0 0 540 100" className="ojt-mini-svg">
          <rect x="20" y="10" width="196" height="80" rx="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="34" y="21" width="168" height="22" rx="5" fill="#f1f5f9" />
          <rect x="44" y="28" width="84" height="8" rx="4" fill="#64748b" opacity="0.65" />
          <rect x="34" y="51" width="150" height="8" rx="4" fill="#e2e8f0" />
          <rect x="34" y="66" width="96" height="14" rx="7" fill="#0f172a" />

          <line x1="226" y1="50" x2="286" y2="50" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <polygon points="284,45 294,50 284,55" fill="#64748b" />

          <rect x="304" y="10" width="216" height="80" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <rect x="322" y="22" width="92" height="7" rx="3.5" fill="#94a3b8" />
          <rect x="322" y="38" width="128" height="22" rx="6" fill="#1e293b" stroke="#334155" />
          <circle cx="335" cy="49" r="3" fill="#3b82f6" />
          <rect x="345" y="46" width="88" height="6" rx="3" fill="#e2e8f0" />
          <rect x="458" y="38" width="44" height="22" rx="6" fill="#2563eb" />
          <rect x="322" y="68" width="180" height="10" rx="5" fill="#334155" />
        </svg>
        <span className="ojt-mini-caption">이벤트 페이지 → 난수 쿠폰 발급 · 복사 팝업</span>
      </div>
    );
  }

  if (caseId === 'case-aboutpet') {
    return (
      <div className="ojt-mini-stage" aria-hidden="true">
        <svg viewBox="0 0 540 100" className="ojt-mini-svg">
          <rect x="20" y="10" width="500" height="80" rx="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="40" y="21" width="116" height="25" rx="12.5" fill="#2563eb" />
          <circle cx="58" cy="33.5" r="4.5" fill="#ffffff" />
          <rect x="70" y="30.5" width="66" height="6" rx="3" fill="#ffffff" />

          <rect x="168" y="21" width="116" height="25" rx="12.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="186" cy="33.5" r="4.5" fill="#64748b" />
          <rect x="198" y="30.5" width="66" height="6" rx="3" fill="#64748b" />

          <rect x="386" y="25" width="114" height="17" rx="8.5" fill="#f1f5f9" />
          <rect x="398" y="30.5" width="90" height="6" rx="3" fill="#94a3b8" />

          <rect x="40" y="55" width="372" height="24" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="52" y="64" width="66" height="6" rx="3" fill="#2563eb" />
          <rect x="128" y="64" width="196" height="6" rx="3" fill="#94a3b8" />
          <rect x="422" y="55" width="78" height="24" rx="6" fill="#0f172a" />
          <rect x="441" y="64" width="40" height="6" rx="3" fill="#ffffff" />
        </svg>
        <span className="ojt-mini-caption">고양이 / 강아지 선택 칩 → 댓글 말머리 자동 등록</span>
      </div>
    );
  }

  if (caseId === 'case-quickpay') {
    return (
      <div className="ojt-mini-stage" aria-hidden="true">
        <svg viewBox="0 0 540 100" className="ojt-mini-svg">
          <rect x="20" y="10" width="204" height="80" rx="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="34" y="20" width="72" height="7" rx="3.5" fill="#0f172a" />
          <rect x="34" y="33" width="84" height="21" rx="5" fill="#eff6ff" stroke="#2563eb" strokeWidth="1.8" />
          <rect x="126" y="33" width="84" height="21" rx="5" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="34" y="60" width="84" height="21" rx="5" fill="#f8fafc" stroke="#cbd5e1" />
          <rect x="126" y="60" width="84" height="21" rx="5" fill="#f8fafc" stroke="#cbd5e1" />

          <line x1="234" y1="43" x2="298" y2="43" stroke="#64748b" strokeWidth="2" strokeDasharray="5 4" />
          <polygon points="296,38 306,43 296,48" fill="#64748b" />
          <line x1="306" y1="57" x2="242" y2="57" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <polygon points="244,52 234,57 244,62" fill="#94a3b8" />

          <rect x="316" y="10" width="204" height="80" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <rect x="332" y="21" width="92" height="7" rx="3.5" fill="#cbd5e1" />
          <rect x="332" y="36" width="172" height="14" rx="4" fill="#1e293b" />
          <rect x="340" y="40" width="68" height="6" rx="3" fill="#3b82f6" />
          <rect x="332" y="55" width="172" height="14" rx="4" fill="#1e293b" />
          <rect x="340" y="59" width="106" height="6" rx="3" fill="#64748b" />
          <rect x="332" y="74" width="88" height="8" rx="4" fill="#2563eb" />
        </svg>
        <span className="ojt-mini-caption">FO 주문서 결제수단 재정렬 ⇄ BO 어드민 조회·프로모션 관리</span>
      </div>
    );
  }

  return (
    <div className="ojt-mini-stage" aria-hidden="true">
      <svg viewBox="0 0 540 100" className="ojt-mini-svg">
        {[0, 1, 2, 3].map((idx) => {
          const x = 20 + idx * 78;
          return (
            <g key={idx}>
              <rect x={x} y="10" width="68" height="80" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
              <rect x={x + 8} y="19" width="52" height="18" rx="4" fill="#f1f5f9" />
              <rect x={x + 8} y="44" width="52" height="17" rx="4" fill="#2563eb" />
              <rect x={x + 8} y="68" width="36" height="6" rx="3" fill="#cbd5e1" />
            </g>
          );
        })}

        <line x1="332" y1="50" x2="374" y2="50" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
        <polygon points="372,45 382,50 372,55" fill="#64748b" />

        <rect x="392" y="10" width="128" height="80" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
        <rect x="406" y="22" width="66" height="7" rx="3.5" fill="#cbd5e1" />
        <rect x="406" y="37" width="100" height="22" rx="6" fill="#1e293b" stroke="#3b82f6" strokeWidth="1.5" />
        <rect x="418" y="45" width="76" height="6" rx="3" fill="#ffffff" />
        <rect x="406" y="67" width="100" height="11" rx="5.5" fill="#2563eb" />
      </svg>
      <span className="ojt-mini-caption">4개 지면 슬롯(PDP·위시·장바구니·주문서) → 어드민 직접 교체</span>
    </div>
  );
}

// 정적 파이프라인 보드 (모션 제거, 깔끔한 단색 위계)
function TrackPipelineBoard({
  track,
  isPdfExport,
}: {
  track: OjtCollabTrack;
  isPdfExport: boolean;
}) {
  return (
    <div className="ojt-pipeline-board">
      {isPdfExport && (
        <div className="ojt-pipeline-pdf-head">
          <span className="ojt-pipeline-badge">{track.badge}</span>
          <h4 className="ojt-pipeline-title">{track.title}</h4>
        </div>
      )}

      {/* 6단계 정적 흐름 */}
      <div className="ojt-pipeline-flow">
        {track.nodes.map((node, idx) => (
          <React.Fragment key={node.step}>
            <div className={`ojt-pipe-node ${node.isPlanningStep ? 'is-planning' : ''}`}>
              <div className="ojt-pipe-node-top">
                <span className="ojt-pipe-step-num">{node.step}</span>
                <span className="ojt-pipe-tool">{node.tool}</span>
              </div>
              <strong className="ojt-pipe-label">{node.label}</strong>
              <span className="ojt-pipe-owner">{node.owner}</span>
            </div>
            {idx < track.nodes.length - 1 && (
              <ChevronRight size={17} className="ojt-pipe-chevron" aria-hidden="true" />
            )}
          </React.Fragment>
        ))}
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
      {/* 1. 고정 비주얼 히어로 배너                                        */}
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
            className="ojt-hero-art-img"
          />
        </div>
      </section>

      {/* ================================================================= */}
      {/* 01. 서비스기획팀 한눈에 보기                                      */}
      {/* ================================================================= */}
      {showSummary && (
        <section className="ojt-section-group">
          <div className="ojt-sec-head">
            <span className="ojt-sec-badge">01</span>
            <h3 className="ojt-sec-title">서비스기획팀 한눈에 보기</h3>
          </div>

          {/* 3개 파트 카드 (절제된 모노톤 + 워크스페이스 링크만 블루 포인트) */}
          <div className="ojt-parts-grid">
            {OJT_TEAM_PARTS.map((part) => (
              <article key={part.id} className="card ojt-part-card">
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

          {/* 좌(여백 없는 풀-핏 브릿지 일러스트) + 우(3대 핵심 영역 3행) */}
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
                <span className="ojt-bridge-step">마케팅 발의</span>
                <ChevronRight size={15} className="ojt-bridge-arrow" aria-hidden="true" />
                <span className="ojt-bridge-step is-primary">서비스기획 설계 · 제작</span>
                <ChevronRight size={15} className="ojt-bridge-arrow" aria-hidden="true" />
                <span className="ojt-bridge-step">시선닷컴 오픈</span>
              </div>
            </div>

            <div className="ojt-bridge-right">
              {OJT_CORE_PILLARS.map((pillar) => (
                <div key={pillar.id} className="ojt-pillar-row">
                  <span className="ojt-pillar-mini-badge">{pillar.badge}</span>
                  <div className="ojt-pillar-row-body">
                    <h4 className="ojt-pillar-mini-title">{pillar.title}</h4>
                    <p className="ojt-pillar-mini-text">{pillar.oneLiner}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 하단 포털 바로가기 4열 균등 그리드 */}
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
      {/* 02~04. 협업 프로세스 + 참고 과제 4선 + 핵심 약속                   */}
      {/* ================================================================= */}
      {showCollab && (
        <>
          {/* 02. 정적 협업 파이프라인 (트랙 A/B 탭 전환, 제휴에도 기획 단계 포함) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge">02</span>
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
                        className={`ojt-stage-tab ${activeTrackId === tr.id ? 'active' : ''}`}
                        onClick={() => setActiveTrackId(tr.id)}
                      >
                        <span>{tr.tabTitle}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isPdfExport ? (
                <div className="ojt-pdf-tracks-stack">
                  {OJT_COLLAB_TRACKS.map((tr) => (
                    <TrackPipelineBoard key={tr.id} track={tr} isPdfExport={true} />
                  ))}
                </div>
              ) : (
                <TrackPipelineBoard track={selectedTrack} isPdfExport={false} />
              )}
            </div>
          </section>

          {/* 03. 실제 참고 과제 4선 (고정 와이드 도식 + 절제된 컬러) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge">03</span>
              <h3 className="ojt-sec-title">실제 협업 참고 과제 4선</h3>
            </div>

            <div className="ojt-cases-grid">
              {OJT_CASE_STUDIES.map((cs) => (
                <article key={cs.id} className="card ojt-case-card">
                  <CaseStaticGraphic caseId={cs.id} />

                  <div className="ojt-case-body">
                    <div className="ojt-case-meta">
                      <span
                        className={`ojt-case-track-pill ${
                          cs.trackId === 'track_b' ? 'is-primary' : ''
                        }`}
                      >
                        {cs.trackBadge}
                      </span>
                      <span className="ojt-case-period">{cs.period}</span>
                    </div>

                    <div className="ojt-case-heading">
                      <h4 className="ojt-case-title">{cs.title}</h4>
                      <p className="ojt-case-oneliner">{cs.oneLiner}</p>
                    </div>

                    <div
                      className={`ojt-case-takeaway ${
                        cs.takeawayTone === 'warning' ? 'is-warning' : 'is-neutral'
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

          {/* 04. 대칭 벤토 그리드 — 좌(Before/After 화이트+포인트라인) + 우(2×2 골든 룰) */}
          <section className="ojt-section-group">
            <div className="ojt-sec-head">
              <span className="ojt-sec-badge">04</span>
              <h3 className="ojt-sec-title">원활한 협업을 위한 핵심 약속</h3>
            </div>

            <div className="ojt-rules-bento">
              <div className="ojt-compare-stack">
                <article className="card ojt-compare-card is-bad">
                  <div className="ojt-compare-head">
                    <XCircle size={17} />
                    <strong>피해야 할 방식 · 건별 반복 수정 (5회 핑퐁)</strong>
                  </div>
                  <div className="ojt-compare-diagram">
                    <span className="ojt-cmp-node">건별 수정</span>
                    <span className="ojt-cmp-arrow is-bad" aria-hidden="true">⇄</span>
                    <span className="ojt-cmp-node">디자인 재작업</span>
                    <span className="ojt-cmp-arrow is-bad" aria-hidden="true">⇄</span>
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
                    <span className="ojt-cmp-arrow is-good" aria-hidden="true">→</span>
                    <span className="ojt-cmp-node is-good">디자인 1회</span>
                    <span className="ojt-cmp-arrow is-good" aria-hidden="true">→</span>
                    <span className="ojt-cmp-node is-good">퍼블 · 오픈</span>
                  </div>
                  <p className="ojt-compare-note">
                    의견을 한 번에 정리해 전달하면 일정 준수와 품질이 동시에 높아집니다
                  </p>
                </article>
              </div>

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
