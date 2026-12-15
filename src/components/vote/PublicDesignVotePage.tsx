import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type {
  DesignVoteImage,
  DesignVoteOption,
  DesignVotePoll,
  DesignVoteResponse,
} from '../../types';
import { COMPANY_DEPARTMENTS } from '../../constants/departments';
import {
  DesignVoteService,
  buildPublicVoteUrl,
  toFigmaEmbedUrl,
} from '../../services/designVoteService';
import {
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Building2,
  User as UserIcon,
  MessageSquare,
  CheckCircle2,
  ArrowLeft,
  Lock,
  Loader2,
  AlertCircle,
} from 'lucide-react';

const CUSTOM_DEPT_VALUE = '__custom_dept__';

function getTodayKstDateString(): string {
  const now = new Date();
  const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kstNow.toISOString().slice(0, 10);
}

function parseDirectionLines(summary?: string): string[] {
  if (!summary) return [];
  return summary
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*·]\s*/, '').trim())
    .filter((line) => line.length > 0);
}

type OptionPreviewMode = 'figma' | 'images';

interface PublicDesignVotePageProps {
  pollId: string;
  isPortalAuthenticated: boolean;
  onBackToPortal: () => void;
  onSelectPollId: (id: string) => void;
}

export const PublicDesignVotePage: React.FC<PublicDesignVotePageProps> = ({
  pollId,
  isPortalAuthenticated,
  onBackToPortal,
  onSelectPollId,
}) => {
  const [poll, setPoll] = useState<DesignVotePoll | null>(null);
  const [availablePolls, setAvailablePolls] = useState<DesignVotePoll[]>([]);
  const [responses, setResponses] = useState<DesignVoteResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // 시안별 미리보기 상태 (Figma 인터랙티브 임베드 vs 첨부 시안 이미지)
  const [previewModeByOption, setPreviewModeByOption] = useState<Record<string, OptionPreviewMode>>({});
  const [activeFrameUrlByOption, setActiveFrameUrlByOption] = useState<Record<string, string>>({});
  const [activeImageIdxByOption, setActiveImageIdxByOption] = useState<Record<string, number>>({});

  // 확대 보기 모달 (이미지 라이트박스 / Figma 전체화면)
  const [expandedImageState, setExpandedImageState] = useState<{
    optionBadge: string;
    images: DesignVoteImage[];
    index: number;
  } | null>(null);
  const [expandedFigmaState, setExpandedFigmaState] = useState<{
    optionBadge: string;
    optionTitle: string;
    figmaUrl: string;
    embedUrl: string;
  } | null>(null);

  // 투표 입력 폼 상태: [부서] [이름] [디자인 투표] [기타 의견]
  const [selectedDeptOption, setSelectedDeptOption] = useState<string>('');
  const [customDepartment, setCustomDepartment] = useState<string>('');
  const [voterName, setVoterName] = useState<string>('');
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [comment, setComment] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [isEditingSubmittedVote, setIsEditingSubmittedVote] = useState<boolean>(false);
  const [formNotice, setFormNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [todayKst] = useState<string>(() => getTodayKstDateString());

  const presetDeptNames = useMemo(
    () => new Set(COMPANY_DEPARTMENTS.map((d) => d.name)),
    []
  );

  const initializePollViewStates = useCallback(
    (loadedPoll: DesignVotePoll) => {
      const nextModes: Record<string, OptionPreviewMode> = {};
      const nextFrames: Record<string, string> = {};
      const nextImgIdx: Record<string, number> = {};

      loadedPoll.options.forEach((opt) => {
        const hasImages = opt.images.length > 0;
        const hasFigma = Boolean(toFigmaEmbedUrl(opt.figmaUrl));
        if (hasImages) {
          nextModes[opt.id] = 'images';
        } else if (hasFigma) {
          nextModes[opt.id] = 'figma';
        } else {
          nextModes[opt.id] = 'images';
        }
        nextFrames[opt.id] =
          opt.frameLinks.length > 0 ? opt.frameLinks[0].figmaUrl : opt.figmaUrl;
        nextImgIdx[opt.id] = 0;
      });

      setPreviewModeByOption(nextModes);
      setActiveFrameUrlByOption(nextFrames);
      setActiveImageIdxByOption(nextImgIdx);

      // 브라우저에 저장된 기존 투표 영수증 복원
      const receipt = DesignVoteService.getMyVoteReceipt(loadedPoll.id);
      if (receipt) {
        if (presetDeptNames.has(receipt.department)) {
          setSelectedDeptOption(receipt.department);
          setCustomDepartment('');
        } else {
          setSelectedDeptOption(CUSTOM_DEPT_VALUE);
          setCustomDepartment(receipt.department);
        }
        setVoterName(receipt.voterName);
        setSelectedOptionId(receipt.optionId);
        setComment(receipt.comment);
        setHasSubmitted(true);
        setIsEditingSubmittedVote(false);
      } else {
        setHasSubmitted(false);
        setIsEditingSubmittedVote(false);
      }
    },
    [presetDeptNames]
  );

  useEffect(() => {
    let cancelled = false;

    const fetchVotePageData = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setIsLoading(true);
      setErrorMessage('');

      try {
        if (!pollId) {
          const all = await DesignVoteService.listPolls();
          if (cancelled) return;
          setAvailablePolls(all);
          const openPolls = all.filter((p) => p.status === 'open');
          if (openPolls.length === 1) {
            onSelectPollId(openPolls[0].id);
            return;
          }
          setPoll(null);
          setIsLoading(false);
          return;
        }

        const loadedPoll = await DesignVoteService.getPollById(pollId);
        if (cancelled) return;

        if (!loadedPoll) {
          setPoll(null);
          setErrorMessage('요청하신 디자인 투표 페이지를 찾을 수 없습니다.');
          setIsLoading(false);
          return;
        }

        setPoll(loadedPoll);
        document.title = `${loadedPoll.title} | 디자인 시안 투표`;
        initializePollViewStates(loadedPoll);

        if (loadedPoll.showLiveResults) {
          const list = await DesignVoteService.listResponses(loadedPoll.id);
          if (!cancelled) {
            setResponses(list);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : '투표 정보를 불러오는 중 오류가 발생했습니다.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchVotePageData();

    return () => {
      cancelled = true;
    };
  }, [pollId, initializePollViewStates, onSelectPollId]);

  const resolvedDepartment =
    selectedDeptOption === CUSTOM_DEPT_VALUE
      ? customDepartment.trim()
      : selectedDeptOption.trim();

  const isPollClosed = useMemo(() => {
    if (!poll) return false;
    if (poll.status === 'closed') return true;
    if (poll.dueDate && todayKst > poll.dueDate) return true;
    return false;
  }, [poll, todayKst]);

  const voteStats = useMemo(() => {
    const total = responses.length;
    const countMap: Record<string, number> = {};
    responses.forEach((r) => {
      countMap[r.optionId] = (countMap[r.optionId] || 0) + 1;
    });
    return { total, countMap };
  }, [responses]);

  const handleCopyShareLink = async () => {
    if (!poll) return;
    const url = buildPublicVoteUrl(poll.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('아래 투표 링크를 복사해 주세요.', url);
    }
  };

  const handleChooseOption = (optionId: string) => {
    if (isPollClosed) return;
    if (hasSubmitted && !isEditingSubmittedVote) {
      setIsEditingSubmittedVote(true);
    }
    setSelectedOptionId(optionId);
    setFormNotice(null);
  };

  const handleSubmitVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poll) return;
    setFormNotice(null);

    if (isPollClosed) {
      setFormNotice({ type: 'error', text: '마감된 투표에는 참여할 수 없습니다.' });
      return;
    }
    if (!resolvedDepartment) {
      setFormNotice({ type: 'error', text: '소속 부서를 선택하거나 입력해 주세요.' });
      return;
    }
    if (!voterName.trim()) {
      setFormNotice({ type: 'error', text: '이름을 입력해 주세요.' });
      return;
    }
    if (!selectedOptionId) {
      setFormNotice({ type: 'error', text: '투표하실 디자인 시안(A안/B안)을 선택해 주세요.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await DesignVoteService.submitVote({
        pollId: poll.id,
        department: resolvedDepartment,
        voterName: voterName.trim(),
        optionId: selectedOptionId,
        comment: comment.trim(),
      });

      if (poll.showLiveResults) {
        const updatedList = await DesignVoteService.listResponses(poll.id);
        setResponses(updatedList);
      }

      setHasSubmitted(true);
      setIsEditingSubmittedVote(false);
      setFormNotice({
        type: 'success',
        text: '소중한 투표와 의견이 정상적으로 반영되었습니다.',
      });
    } catch (err) {
      setFormNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '투표 제출 중 오류가 발생했습니다.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderOptionViewer = (opt: DesignVoteOption) => {
    const hasImages = opt.images.length > 0;
    const activeFigmaRawUrl = activeFrameUrlByOption[opt.id] || opt.figmaUrl;
    const embedUrl = toFigmaEmbedUrl(activeFigmaRawUrl);
    const hasFigma = Boolean(embedUrl);
    const currentMode: OptionPreviewMode =
      previewModeByOption[opt.id] || (hasImages ? 'images' : 'figma');

    const imgIdx = Math.min(
      activeImageIdxByOption[opt.id] ?? 0,
      Math.max(opt.images.length - 1, 0)
    );
    const currentImage = opt.images[imgIdx];

    return (
      <div className="dv-option-viewer-wrap">
        {/* 뷰 모드 전환 탭 (시안 이미지 & Figma 인터랙티브 임베드 동시 지원) */}
        <div className="dv-viewer-toolbar">
          <div className="dv-viewer-mode-tabs">
            {hasImages && (
              <button
                type="button"
                className={`dv-mode-tab ${currentMode === 'images' ? 'is-active' : ''}`}
                onClick={() =>
                  setPreviewModeByOption((prev) => ({ ...prev, [opt.id]: 'images' }))
                }
              >
                <ImageIcon size={15} />
                <span>첨부 시안 ({opt.images.length})</span>
              </button>
            )}
            {hasFigma && (
              <button
                type="button"
                className={`dv-mode-tab ${currentMode === 'figma' ? 'is-active' : ''}`}
                onClick={() =>
                  setPreviewModeByOption((prev) => ({ ...prev, [opt.id]: 'figma' }))
                }
              >
                <Layers size={15} />
                <span>Figma 인터랙티브 뷰</span>
              </button>
            )}
          </div>

          <div className="dv-viewer-actions">
            {currentMode === 'images' && currentImage && (
              <button
                type="button"
                className="dv-icon-action-btn"
                onClick={() =>
                  setExpandedImageState({
                    optionBadge: opt.badge,
                    images: opt.images,
                    index: imgIdx,
                  })
                }
              >
                <Maximize2 size={15} />
                <span>크게 보기</span>
              </button>
            )}
            {currentMode === 'figma' && embedUrl && (
              <button
                type="button"
                className="dv-icon-action-btn"
                onClick={() =>
                  setExpandedFigmaState({
                    optionBadge: opt.badge,
                    optionTitle: opt.title,
                    figmaUrl: activeFigmaRawUrl,
                    embedUrl,
                  })
                }
              >
                <Maximize2 size={15} />
                <span>전체화면</span>
              </button>
            )}
            {opt.figmaUrl && (
              <a
                href={activeFigmaRawUrl || opt.figmaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dv-icon-action-btn dv-figma-link-btn"
              >
                <ExternalLink size={15} />
                <span>Figma 원본 열기</span>
              </a>
            )}
          </div>
        </div>

        {/* 1) 첨부 시안 이미지 모드 */}
        {currentMode === 'images' && hasImages && currentImage && (
          <div className="dv-image-stage-box">
            {opt.images.length > 1 && (
              <div className="dv-subframe-chips">
                {opt.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    className={`dv-subframe-chip ${idx === imgIdx ? 'is-active' : ''}`}
                    onClick={() =>
                      setActiveImageIdxByOption((prev) => ({ ...prev, [opt.id]: idx }))
                    }
                  >
                    {img.label}
                  </button>
                ))}
              </div>
            )}

            <div className="dv-image-canvas">
              <img
                src={currentImage.url}
                alt={`${opt.badge} - ${currentImage.label}`}
                className="dv-preview-img"
                onClick={() =>
                  setExpandedImageState({
                    optionBadge: opt.badge,
                    images: opt.images,
                    index: imgIdx,
                  })
                }
              />
              {opt.images.length > 1 && (
                <div className="dv-image-nav-bar">
                  <button
                    type="button"
                    className="dv-img-step-btn"
                    onClick={() =>
                      setActiveImageIdxByOption((prev) => ({
                        ...prev,
                        [opt.id]: (imgIdx - 1 + opt.images.length) % opt.images.length,
                      }))
                    }
                    aria-label="이전 시안 이미지"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span className="dv-img-step-counter">
                    {currentImage.label} ({imgIdx + 1} / {opt.images.length})
                  </span>
                  <button
                    type="button"
                    className="dv-img-step-btn"
                    onClick={() =>
                      setActiveImageIdxByOption((prev) => ({
                        ...prev,
                        [opt.id]: (imgIdx + 1) % opt.images.length,
                      }))
                    }
                    aria-label="다음 시안 이미지"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2) Figma 인터랙티브 임베드 모드 */}
        {currentMode === 'figma' && hasFigma && embedUrl && (
          <div className="dv-figma-stage-box">
            {opt.frameLinks.length > 0 && (
              <div className="dv-subframe-chips">
                {opt.frameLinks.map((frame) => (
                  <button
                    key={frame.id}
                    type="button"
                    className={`dv-subframe-chip ${
                      activeFigmaRawUrl === frame.figmaUrl ? 'is-active' : ''
                    }`}
                    onClick={() =>
                      setActiveFrameUrlByOption((prev) => ({
                        ...prev,
                        [opt.id]: frame.figmaUrl,
                      }))
                    }
                  >
                    {frame.label}
                  </button>
                ))}
              </div>
            )}
            <div className="dv-figma-iframe-container">
              <iframe
                key={embedUrl}
                src={embedUrl}
                title={`${opt.badge} Figma 인터랙티브 시안`}
                className="dv-figma-iframe"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* 시안 이미지와 Figma 링크가 모두 비어 있는 경우 */}
        {!hasImages && !hasFigma && (
          <div className="dv-empty-stage">
            <Layers size={28} />
            <p>등록된 시안 미리보기가 없습니다.</p>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="dv-public-shell">
        <div className="dv-public-loading">
          <Loader2 size={28} className="dv-spin" />
          <span>디자인 투표 시안을 불러오는 중입니다...</span>
        </div>
      </div>
    );
  }

  // pollId 없이 #/vote 로 접속했을 때 투표 선택 목록 표시
  if (!pollId && !poll) {
    const openPolls = availablePolls.filter((p) => p.status === 'open');
    return (
      <div className="dv-public-shell">
        <header className="dv-public-topbar">
          <div className="dv-public-topbar-inner">
            <div className="dv-brand-row">
              <span className="dv-team-pill">서비스기획팀</span>
              <span className="dv-brand-divider" />
              <span className="dv-portal-sub">디자인 시안 투표</span>
            </div>
            {isPortalAuthenticated && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onBackToPortal}
              >
                <ArrowLeft size={15} /> 업무포털 관리 화면
              </button>
            )}
          </div>
        </header>

        <main className="dv-public-main">
          <section className="dv-index-card">
            <h1 className="dv-public-title">진행중인 디자인 시안 투표</h1>
            {openPolls.length === 0 ? (
              <p className="dv-public-desc">현재 진행중인 디자인 시안 투표가 없습니다.</p>
            ) : (
              <div className="dv-index-list">
                {openPolls.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="dv-index-item"
                    onClick={() => onSelectPollId(item.id)}
                  >
                    <div className="dv-index-item-main">
                      <span className="dv-status-badge is-open">투표 진행중</span>
                      <strong className="dv-index-item-title">{item.title}</strong>
                      {item.description && (
                        <span className="dv-index-item-desc">{item.description}</span>
                      )}
                    </div>
                    <span className="btn btn-primary">시안 확인 및 투표</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    );
  }

  if (errorMessage || !poll) {
    return (
      <div className="dv-public-shell">
        <header className="dv-public-topbar">
          <div className="dv-public-topbar-inner">
            <div className="dv-brand-row">
              <span className="dv-team-pill">서비스기획팀</span>
              <span className="dv-brand-divider" />
              <span className="dv-portal-sub">디자인 시안 투표</span>
            </div>
            {isPortalAuthenticated && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onBackToPortal}
              >
                <ArrowLeft size={15} /> 업무포털 관리 화면
              </button>
            )}
          </div>
        </header>
        <main className="dv-public-main">
          <div className="dv-error-card">
            <AlertCircle size={32} />
            <h2>투표 페이지를 열 수 없습니다</h2>
            <p>{errorMessage || '유효하지 않은 투표 주소입니다.'}</p>
          </div>
        </main>
      </div>
    );
  }

  const chosenOption = poll.options.find((o) => o.id === selectedOptionId);

  return (
    <div className="dv-public-shell">
      {/* 상단 독립 헤더 (포털 비로그인 사용자에게 내부 메뉴 노출 없음) */}
      <header className="dv-public-topbar">
        <div className="dv-public-topbar-inner">
          <div className="dv-brand-row">
            <span className="dv-team-pill">서비스기획팀</span>
            <span className="dv-brand-divider" />
            <span className="dv-portal-sub">디자인 시안 투표</span>
          </div>

          <div className="dv-topbar-actions">
            {poll.figmaOverviewUrl && (
              <a
                href={poll.figmaOverviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <ExternalLink size={15} /> 전체 Figma 파일 열기
              </a>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCopyShareLink}
            >
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedLink ? '링크 복사됨' : '투표 링크 복사'}</span>
            </button>
            {isPortalAuthenticated && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onBackToPortal}
              >
                <ArrowLeft size={15} /> 포털 관리 화면
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="dv-public-main">
        {/* 1. 투표 타이틀 및 안내 영역 */}
        <section className="dv-hero-card">
          <div className="dv-hero-meta-row">
            <span className={`dv-status-badge ${isPollClosed ? 'is-closed' : 'is-open'}`}>
              {isPollClosed ? '투표 마감' : '투표 진행중'}
            </span>
            {poll.dueDate && (
              <span className="dv-due-text">마감 기한: {poll.dueDate}</span>
            )}
          </div>
          <h1 className="dv-public-title">{poll.title}</h1>
          {poll.description && <p className="dv-public-desc">{poll.description}</p>}
        </section>

        {/* 2. A안 / B안 디자인 시안 비교 영역 */}
        <section className="dv-compare-grid">
          {poll.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            const count = voteStats.countMap[opt.id] || 0;
            const share =
              voteStats.total > 0 ? Math.round((count / voteStats.total) * 100) : 0;
            const directionLines = parseDirectionLines(opt.summary);

            return (
              <article
                key={opt.id}
                className={`dv-option-card ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="dv-option-card-header">
                  <div className="dv-option-heading-group">
                    <span className={`dv-option-badge ${isSelected ? 'is-selected' : ''}`}>
                      {opt.badge}
                    </span>
                    <h2 className="dv-option-title">{opt.title}</h2>
                  </div>

                  {!isPollClosed && (
                    <button
                      type="button"
                      className={`btn ${
                        isSelected ? 'btn-primary' : 'btn-secondary'
                      } dv-pick-btn`}
                      onClick={() => handleChooseOption(opt.id)}
                    >
                      {isSelected ? (
                        <>
                          <Check size={16} />
                          <span>{opt.badge} 선택됨</span>
                        </>
                      ) : (
                        <span>{opt.badge} 선택</span>
                      )}
                    </button>
                  )}
                </div>

                {directionLines.length > 0 && (
                  <div className="dv-option-direction-box">
                    <ul className="dv-direction-list">
                      {directionLines.map((line, lineIdx) => (
                        <li key={`${opt.id}-dir-${lineIdx}`} className="dv-direction-item">
                          <span className="dv-direction-dot" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {renderOptionViewer(opt)}

                {poll.showLiveResults && (hasSubmitted || isPollClosed) && (
                  <div className="dv-option-live-tally">
                    <div className="dv-tally-label-row">
                      <span className="dv-tally-name">{opt.badge} 현재 득표</span>
                      <strong className="dv-tally-numbers">
                        {count}표 ({share}%)
                      </strong>
                    </div>
                    <svg
                      className="dv-bar-svg"
                      viewBox="0 0 100 8"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect className="dv-bar-track" x="0" y="0" width="100" height="8" rx="4" />
                      <rect
                        className={`dv-bar-fill ${isSelected ? 'is-selected' : ''}`}
                        x="0"
                        y="0"
                        width={share}
                        height="8"
                        rx="4"
                      />
                    </svg>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* 3. 투표 참여 폼 ([부서] [이름] [디자인 투표] [기타 의견]) */}
        <section className="dv-vote-form-card">
          <div className="dv-vote-form-header">
            <h2 className="dv-section-heading">디자인 시안 투표 참여</h2>
            {poll.showLiveResults && (
              <span className="dv-total-voters-pill">
                현재 총 {voteStats.total}명 참여
              </span>
            )}
          </div>

          {isPollClosed ? (
            <div className="dv-closed-banner">
              <Lock size={18} />
              <span>본 디자인 투표는 마감되었습니다. 참여해 주셔서 감사합니다.</span>
            </div>
          ) : hasSubmitted && !isEditingSubmittedVote ? (
            <div className="dv-submitted-box">
              <div className="dv-submitted-main">
                <CheckCircle2 size={24} className="dv-submitted-icon" />
                <div>
                  <h3 className="dv-submitted-title">투표 참여가 완료되었습니다</h3>
                  <p className="dv-submitted-summary">
                    <strong>{resolvedDepartment}</strong> · <strong>{voterName}</strong>님 —{' '}
                    <strong>{chosenOption ? `${chosenOption.badge} (${chosenOption.title})` : selectedOptionId}</strong> 선택
                  </p>
                  {comment && <p className="dv-submitted-comment">의견: {comment}</p>}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsEditingSubmittedVote(true);
                  setFormNotice(null);
                }}
              >
                투표 변경하기
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitVote} className="dv-form-body">
              {/* 1행: [부서] & [이름] */}
              <div className="dv-form-grid-2">
                <div className="form-group">
                  <label className="form-label dv-field-label">
                    <Building2 size={15} />
                    <span>부서 *</span>
                  </label>
                  <select
                    required
                    value={selectedDeptOption}
                    onChange={(e) => setSelectedDeptOption(e.target.value)}
                    className="form-select"
                  >
                    <option value="">소속 부서 선택</option>
                    {COMPANY_DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                    <option value={CUSTOM_DEPT_VALUE}>기타 부서 (직접 입력)</option>
                  </select>
                  {selectedDeptOption === CUSTOM_DEPT_VALUE && (
                    <input
                      type="text"
                      required
                      placeholder="소속 부서명 직접 입력"
                      value={customDepartment}
                      onChange={(e) => setCustomDepartment(e.target.value)}
                      className="form-input dv-custom-dept-input"
                    />
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label dv-field-label">
                    <UserIcon size={15} />
                    <span>이름 *</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="성명 입력"
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              {/* 2행: [디자인 투표] */}
              <div className="form-group">
                <label className="form-label dv-field-label">
                  <CheckCircle2 size={15} />
                  <span>디자인 투표 *</span>
                </label>
                <div className="dv-choice-radio-grid">
                  {poll.options.map((opt) => {
                    const checked = selectedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`dv-choice-card ${checked ? 'is-checked' : ''}`}
                        onClick={() => handleChooseOption(opt.id)}
                      >
                        <span className={`dv-choice-radio-dot ${checked ? 'is-checked' : ''}`}>
                          {checked && <Check size={14} />}
                        </span>
                        <div className="dv-choice-card-text">
                          <strong className="dv-choice-badge">{opt.badge}</strong>
                          <span className="dv-choice-title">{opt.title}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3행: [기타 의견] */}
              <div className="form-group">
                <label className="form-label dv-field-label">
                  <MessageSquare size={15} />
                  <span>기타 의견</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="선택하신 이유나 디자인 보완 의견이 있다면 자유롭게 작성해 주세요. (선택)"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="form-textarea"
                />
              </div>

              {formNotice && (
                <div
                  className={`dv-form-notice ${
                    formNotice.type === 'success' ? 'is-success' : 'is-error'
                  }`}
                >
                  {formNotice.type === 'success' ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  <span>{formNotice.text}</span>
                </div>
              )}

              <div className="dv-form-submit-row">
                {hasSubmitted && isEditingSubmittedVote && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setIsEditingSubmittedVote(false)}
                  >
                    취소
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary dv-submit-btn"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="dv-spin" />
                      <span>제출 중...</span>
                    </>
                  ) : hasSubmitted ? (
                    <>
                      <Check size={16} />
                      <span>투표 변경 저장</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      <span>투표 제출하기</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      </main>

      {/* 첨부 시안 이미지 확대 보기 모달 */}
      {expandedImageState && (
        <div
          className="modal-overlay"
          onClick={() => setExpandedImageState(null)}
        >
          <div
            className="modal-box dv-lightbox-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {expandedImageState.optionBadge} —{' '}
                {expandedImageState.images[expandedImageState.index]?.label}
              </h3>
              <div className="dv-lightbox-header-actions">
                <a
                  href={expandedImageState.images[expandedImageState.index]?.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} /> 새 탭에서 원본 열기
                </a>
                <button
                  type="button"
                  className="tasks-modal-close-btn"
                  onClick={() => setExpandedImageState(null)}
                  aria-label="닫기"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="dv-lightbox-body">
              <img
                src={expandedImageState.images[expandedImageState.index]?.url}
                alt={expandedImageState.images[expandedImageState.index]?.label}
                className="dv-lightbox-img"
              />
            </div>
            {expandedImageState.images.length > 1 && (
              <div className="modal-footer dv-lightbox-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    setExpandedImageState((prev) =>
                      prev
                        ? {
                            ...prev,
                            index:
                              (prev.index - 1 + prev.images.length) %
                              prev.images.length,
                          }
                        : null
                    )
                  }
                >
                  <ChevronLeft size={16} /> 이전 화면
                </button>
                <span className="dv-img-step-counter">
                  {expandedImageState.index + 1} / {expandedImageState.images.length}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    setExpandedImageState((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index + 1) % prev.images.length,
                          }
                        : null
                    )
                  }
                >
                  다음 화면 <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Figma 인터랙티브 임베드 전체화면 모달 */}
      {expandedFigmaState && (
        <div
          className="modal-overlay"
          onClick={() => setExpandedFigmaState(null)}
        >
          <div
            className="modal-box dv-figma-fullscreen-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {expandedFigmaState.optionBadge} — {expandedFigmaState.optionTitle}
              </h3>
              <div className="dv-lightbox-header-actions">
                <a
                  href={expandedFigmaState.figmaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} /> Figma에서 열기
                </a>
                <button
                  type="button"
                  className="tasks-modal-close-btn"
                  onClick={() => setExpandedFigmaState(null)}
                  aria-label="닫기"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="dv-figma-fullscreen-body">
              <iframe
                src={expandedFigmaState.embedUrl}
                title={`${expandedFigmaState.optionBadge} Figma 전체화면`}
                className="dv-figma-fullscreen-iframe"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
