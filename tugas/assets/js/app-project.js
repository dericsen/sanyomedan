import {
  clearEl,
  el,
  fetchProjectDetail,
  icon,
  normalizeSafeLaunchUrl,
  submitProjectReview,
  unlockProjectWithNfcTap,
} from './api.js';
import { renderGameVisualPlate } from './schematics.js';

const dom = {
  main: document.getElementById('project-main'),
  mobilePlaybar: document.getElementById('mobile-sticky-playbar'),
};

const state = {
  projectCode: '',
  detail: null,
  loading: true,
  notFound: false,
  error: null,
  tapNotice: null,
  selectedRating: 0,
  hoverRating: 0,
  visitorName: '',
  comment: '',
  submitting: false,
  formError: null,
  formSuccess: null,
  mobile3DEnabled: false,
  webglFailed: false,
  isDesktop: window.innerWidth >= 768,
};

let artifactController = null;
let stageModulePromise = null;

function formatMemberValue(raw) {
  if (!raw || String(raw).trim() === '' || String(raw).trim() === '-' || String(raw).trim() === '--') {
    return 'Not specified in catalog';
  }
  return String(raw);
}

function resolveProjectParams() {
  const params = new URLSearchParams(window.location.search);
  let code = (params.get('code') || '').trim();
  if (!code) {
    const match = window.location.pathname.match(/\/project\/([A-Za-z0-9_-]+)/i);
    if (match) {
      code = decodeURIComponent(match[1]);
    }
  }
  const tapToken = params.get('tap');
  const method = params.get('via') === 'qr' ? 'qr' : 'nfc';
  return { code, tapToken, method, hasTapOrVia: tapToken !== null || params.has('via') };
}

function disposeArtifact() {
  if (artifactController) {
    artifactController.dispose();
    artifactController = null;
  }
}

function renderArtifactBox(mountWrapper, project) {
  disposeArtifact();
  clearEl(mountWrapper);

  const shouldRender3D = (state.isDesktop || state.mobile3DEnabled) && !state.webglFailed;

  if (!shouldRender3D) {
    const box = el('div', { className: 'artifact-box-2d' }, [
      renderGameVisualPlate(project),
      el('div', {
        style: {
          pointerEvents: 'none',
          position: 'absolute',
          top: '0.75rem',
          left: '0.75rem',
          right: '0.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11px',
        },
        className: 'font-mono-tabular',
      }, [
        el('span', { className: 'chip-tag', style: { color: '#FF3B1D', fontWeight: '600' }, text: project.projectCode }),
        el('span', { className: 'chip-tag', style: { color: '#d4d4d4' }, text: project.inputMode }),
      ]),
      el('div', {
        style: {
          position: 'absolute',
          bottom: '0.625rem',
          left: '0.75rem',
          right: '0.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        },
      }, [
        el('span', {
          className: 'chip-tag font-mono-tabular truncate',
          style: { color: '#a3a3a3', pointerEvents: 'none' },
          text: project.category,
        }),
        !state.webglFailed
          ? el('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { minHeight: '38px', fontSize: '11px', padding: '0.375rem 0.75rem' },
              onClick: () => {
                state.mobile3DEnabled = true;
                void renderArtifactBox(mountWrapper, project);
              },
            }, [icon('box', { size: 14, color: '#FF3B1D' }), '3D Booth View'])
          : null,
      ]),
    ]);
    mountWrapper.appendChild(box);
    return;
  }

  const canvasWrap = el('div', { style: { width: '100%', height: '100%', cursor: 'grab' } });
  const box = el('div', { className: 'artifact-box-3d' }, [
    canvasWrap,
    el('div', {
      className: 'chip-tag font-mono-tabular',
      style: {
        pointerEvents: 'none',
        position: 'absolute',
        bottom: '0.75rem',
        left: '0.75rem',
        color: '#a3a3a3',
      },
      text: '3D Exhibition Kiosk · Drag to orbit',
    }),
    !state.isDesktop
      ? el('button', {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          style: {
            position: 'absolute',
            top: '0.75rem',
            right: '0.75rem',
            minHeight: '38px',
            fontSize: '11px',
            padding: '0.375rem 0.75rem',
            backgroundColor: 'rgba(11,11,13,0.9)',
          },
          onClick: () => {
            state.mobile3DEnabled = false;
            renderArtifactBox(mountWrapper, project);
          },
        }, [icon('layers', { size: 14, color: '#FF3B1D' }), '2D Card'])
      : null,
  ]);
  mountWrapper.appendChild(box);

  void (async () => {
    try {
      if (!stageModulePromise) stageModulePromise = import('./stage3d.js');
      const mod = await stageModulePromise;
      artifactController = mod.mountProjectArtifact3D(canvasWrap, project, () => {
        state.webglFailed = true;
        renderArtifactBox(mountWrapper, project);
      });
    } catch {
      state.webglFailed = true;
      renderArtifactBox(mountWrapper, project);
    }
  })();
}

function buildRatingSection() {
  const { project, reviews, hasReviewed, ratedOtherProjectCode, ratingLimitMode, canRate, tapUnlockExpiresAt } = state.detail;
  const blockedByOtherBooth = Boolean(ratedOtherProjectCode) && !hasReviewed;
  const isRatingLocked = !canRate && !hasReviewed && !blockedByOtherBooth;

  // Left: Score + 5..1 distribution
  const scoreHeader =
    project.ratingCount === 0
      ? el('div', { style: { padding: '0.5rem 0' } }, [
          el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem' } }, [1, 2, 3, 4, 5].map(() => icon('star', { size: 20, color: '#525252' }))),
          el('p', {
            style: { margin: '0.75rem 0 0', fontSize: '1rem', fontWeight: '500', color: '#e5e5e5' },
            text: 'No ratings yet — Be the first to review this project.',
          }),
        ])
      : el('div', { style: { display: 'flex', alignItems: 'center', gap: '1.25rem' } }, [
          el('div', {}, [
            el('div', {
              className: 'font-display tabular-nums',
              style: { fontSize: '2.75rem', fontWeight: '700', color: '#F4F4F0', lineHeight: '1' },
              text: Number(project.avgRating).toFixed(1),
            }),
            el('p', { className: 'font-mono-tabular', style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' }, text: 'out of 5.0' }),
          ]),
          el('div', { style: { borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '1.25rem' } }, [
            el('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } }, [1, 2, 3, 4, 5].map((s) => {
              const filled = Number(project.avgRating || 0) >= s - 0.35;
              return icon('star', { size: 20, color: filled ? '#FF3B1D' : '#404040', fill: filled ? '#FF3B1D' : 'none' });
            })),
            el('p', {
              className: 'font-mono-tabular',
              style: { margin: '0.5rem 0 0', fontSize: '0.875rem', color: '#d4d4d4' },
              text: `Based on ${project.ratingCount} ${project.ratingCount === 1 ? 'visitor review' : 'visitor reviews'}`,
            }),
          ]),
        ]);

  const barsList = el('div', { style: { marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' } }, [5, 4, 3, 2, 1].map((lvl) => {
    const count = (project.distribution && project.distribution[lvl]) || 0;
    const pct = project.ratingCount > 0 ? Math.round((count / project.ratingCount) * 100) : 0;
    return el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem' } }, [
      el('span', { className: 'font-mono-tabular', style: { width: '3rem', color: '#d4d4d4', flexShrink: '0' }, text: `${lvl} star` }),
      el('div', { className: 'dist-bar-track' }, [
        el('div', { className: 'dist-bar-fill', style: { width: `${pct}%` } }),
      ]),
      el('span', { className: 'font-mono-tabular', style: { width: '3.5rem', textAlign: 'right', color: '#a3a3a3', flexShrink: '0' }, text: `${count} (${pct}%)` }),
    ]);
  }));

  const leftCol = el('div', { className: 'rating-col-left' }, [
    el('div', { className: 'expo-surface-inset', style: { padding: '1.25rem' } }, [scoreHeader, barsList]),
  ]);

  // Right: Form or Lock/Already-Reviewed Card
  let rightContent;
  if (hasReviewed) {
    rightContent = el('div', { className: 'expo-surface-inset', style: { padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.5rem', height: '100%' } }, [
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
        el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#34d399' } }, [
          icon('checkCircle', { size: 16, color: '#34d399' }),
          el('span', { text: 'Rating Recorded · 1 Per Device' }),
        ]),
        el('h3', { className: 'font-display', style: { margin: '0', fontSize: '1.375rem', fontWeight: '700', color: '#F4F4F0' }, text: 'Thank you — your rating from this device has been saved' }),
        el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4', lineHeight: '1.6' } }, [
          'Your evaluation for ',
          el('span', { style: { fontWeight: '600', color: '#ffffff' }, text: project.title }),
          ` (${project.projectCode}) is recorded. Each device can only submit 1 rating${ratingLimitMode === 'global' ? ' across the entire exhibition' : ' for this booth'}.`,
        ]),
        state.formSuccess
          ? el('div', { role: 'status', className: 'notice-banner is-success' }, [
              icon('checkCircle', { size: 16, color: '#34d399' }),
              el('span', { text: state.formSuccess }),
            ])
          : null,
      ]),
      el('div', { className: 'font-mono-tabular', style: { borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.25rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#737373' } }, [
        el('span', { text: `Booth ${project.projectCode}` }),
        el('span', { text: 'Duplicate submissions disabled' }),
      ]),
    ]);
  } else if (blockedByOtherBooth) {
    rightContent = el('div', { className: 'expo-surface-inset', style: { padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.5rem', height: '100%' } }, [
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
        el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#fbbf24' } }, [
          icon('lock', { size: 16, color: '#fbbf24' }),
          el('span', { text: '1 Rating Per Device Limit' }),
        ]),
        el('h3', { className: 'font-display', style: { margin: '0', fontSize: '1.375rem', fontWeight: '700', color: '#F4F4F0' }, text: 'This device has already used its exhibition rating' }),
        el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4', lineHeight: '1.6' } }, [
          'Your device has already submitted a rating for ',
          el('span', { className: 'font-mono-tabular', style: { fontWeight: '600', color: '#ffffff' }, text: ratedOtherProjectCode }),
          '. To keep voting fair, only 1 rating per device is allowed across all booths.',
        ]),
      ]),
      el('div', { className: 'font-mono-tabular', style: { borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.25rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#737373' } }, [
        el('span', { text: 'You can still play this game!' }),
        el('span', { text: `Booth ${project.projectCode}` }),
      ]),
    ]);
  } else if (isRatingLocked) {
    rightContent = el('div', { className: 'expo-surface-inset', style: { padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.5rem', height: '100%' } }, [
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
        el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#FF3B1D' } }, [
          icon('lock', { size: 16, color: '#FF3B1D' }),
          el('span', { text: 'Booth Verification Required (NFC / QR)' }),
        ]),
        el('h3', { className: 'font-display', style: { margin: '0', fontSize: '1.375rem', fontWeight: '700', color: '#F4F4F0' }, text: 'Tap NFC or scan the booth QR code to rate' }),
        el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4', lineHeight: '1.6' } }, [
          'To ensure ratings only come from visitors who have tried the game on-site, rating and feedback submission for ',
          el('span', { style: { fontWeight: '600', color: '#ffffff' }, text: project.title }),
          ' requires tapping the booth NFC card or scanning the booth QR code.',
        ]),
        state.tapNotice && state.tapNotice.type === 'error'
          ? el('div', { role: 'alert', className: 'notice-banner is-error' }, [
              icon('alertCircle', { size: 16, color: '#fb7185' }),
              el('span', { text: state.tapNotice.text }),
            ])
          : null,
      ]),
      el('div', { style: { borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.25rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.875rem', color: '#e5e5e5' } }, [
          icon('smartphone', { size: 16, color: '#FF3B1D' }),
          el('span', { text: `Tap the NFC card or scan the QR poster at ${project.picName}'s booth after playing.` }),
        ]),
        el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#737373' }, text: `Booth ${project.projectCode}` }),
      ]),
    ]);
  } else {
    const activeStar = state.hoverRating || state.selectedRating;
    const starBtns = [1, 2, 3, 4, 5].map((starVal) => {
      const filled = activeStar >= starVal;
      return el('button', {
        type: 'button',
        className: `star-picker-btn ${filled ? 'is-active' : ''}`,
        disabled: state.submitting,
        'aria-label': `Rate ${starVal} out of 5 stars`,
        onMouseEnter: () => {
          state.hoverRating = starVal;
          renderPage();
        },
        onMouseLeave: () => {
          state.hoverRating = 0;
          renderPage();
        },
        onClick: () => {
          state.selectedRating = starVal;
          renderPage();
        },
      }, [icon('star', { size: 20, color: filled ? '#FF3B1D' : 'currentColor', fill: filled ? '#FF3B1D' : 'none' })]);
    });

    const nameInput = el('input', {
      id: 'visitor-name',
      type: 'text',
      maxLength: '60',
      value: state.visitorName,
      disabled: state.submitting,
      placeholder: 'Exhibition Visitor',
      className: 'input-field',
      style: { marginTop: '0.375rem' },
    });
    nameInput.addEventListener('input', (e) => {
      state.visitorName = e.target.value;
    });

    const commentArea = el('textarea', {
      id: 'visitor-feedback',
      rows: '3',
      maxLength: '1500',
      disabled: state.submitting,
      placeholder: 'Share what you liked about gameplay, controls, visuals, or difficulty...',
      className: 'input-field',
      style: { marginTop: '0.375rem' },
    });
    commentArea.value = state.comment;
    const charCounter = el('span', {
      className: 'font-mono-tabular',
      style: { fontSize: '0.75rem', color: '#737373' },
      text: `${state.comment.length} / 1500 chars`,
    });
    commentArea.addEventListener('input', (e) => {
      state.comment = e.target.value;
      charCounter.textContent = `${state.comment.length} / 1500 chars`;
    });

    const submitOnlyBtn = el('button', {
      type: 'button',
      className: 'btn btn-outline btn-sm',
      style: { width: '100%', height: '42px', backgroundColor: '#18181C' },
      disabled: state.submitting || state.selectedRating === 0,
      text: state.submitting ? 'Submitting...' : 'Submit Rating',
      onClick: async () => {
        state.formError = null;
        state.formSuccess = null;
        if (state.selectedRating < 1 || state.selectedRating > 5) {
          state.formError = 'Please select a rating from 1 to 5 stars first.';
          renderPage();
          return;
        }
        state.submitting = true;
        renderPage();
        try {
          state.detail = await submitProjectReview(project.projectCode, {
            visitorName: state.visitorName.trim() || 'Exhibition Visitor',
            rating: state.selectedRating,
            comment: state.comment.trim(),
          });
          state.formSuccess = 'Your star rating has been recorded.';
          if (state.comment.trim()) state.comment = '';
        } catch (err) {
          state.formError = err instanceof Error ? err.message : 'Unable to submit rating.';
        } finally {
          state.submitting = false;
          renderPage();
        }
      },
    });

    const form = el('form', {
      className: 'expo-surface-inset',
      style: { padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' },
      onSubmit: async (e) => {
        e.preventDefault();
        state.formError = null;
        state.formSuccess = null;
        if (state.selectedRating < 1 || state.selectedRating > 5) {
          state.formError = 'Please select a star rating (1–5) before submitting feedback.';
          renderPage();
          return;
        }
        if (state.comment.trim().length < 5) {
          state.formError = 'Please write at least 5 characters of feedback about your experience.';
          renderPage();
          return;
        }
        state.submitting = true;
        renderPage();
        try {
          state.detail = await submitProjectReview(project.projectCode, {
            visitorName: state.visitorName.trim() || 'Exhibition Visitor',
            rating: state.selectedRating,
            comment: state.comment.trim(),
          });
          state.comment = '';
          state.visitorName = '';
          state.selectedRating = 0;
          state.formSuccess = 'Thank you — your rating and feedback are now live.';
        } catch (err) {
          state.formError = err instanceof Error ? err.message : 'Unable to submit feedback.';
        } finally {
          state.submitting = false;
          renderPage();
        }
      },
    }, [
      (state.tapNotice && state.tapNotice.type === 'success') || tapUnlockExpiresAt
        ? el('div', { role: 'status', className: 'notice-banner is-success', style: { fontSize: '0.75rem' } }, [
            icon('checkCircle', { size: 16, color: '#34d399' }),
            el('span', {
              text:
                state.tapNotice && state.tapNotice.type === 'success'
                  ? state.tapNotice.text
                  : `Booth pass active for ${project.projectCode}. Each device can submit 1 final rating.`,
            }),
          ])
        : null,
      el('div', {}, [
        el('label', { style: { display: 'block', fontSize: '0.875rem', fontWeight: '500', color: '#e5e5e5' }, text: '1. Rate your experience (1 to 5 stars)' }),
        el('div', { style: { marginTop: '0.625rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } }, [
          ...starBtns,
          el('span', {
            className: 'font-mono-tabular',
            style: { marginLeft: '0.25rem', fontSize: '0.75rem', color: '#a3a3a3' },
            text: state.selectedRating > 0 ? `${state.selectedRating} / 5 selected` : 'Select stars',
          }),
        ]),
      ]),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' } }, [
        el('div', {}, [
          el('label', { for: 'visitor-name', style: { display: 'block', fontSize: '0.75rem', fontWeight: '500', color: '#d4d4d4' }, text: 'Visitor Name (optional)' }),
          nameInput,
        ]),
        el('div', { style: { display: 'flex', alignItems: 'flex-end' } }, [submitOnlyBtn]),
      ]),
      el('div', {}, [
        el('label', { for: 'visitor-feedback', style: { display: 'block', fontSize: '0.75rem', fontWeight: '500', color: '#d4d4d4' }, text: '2. Write feedback for the developers' }),
        commentArea,
      ]),
      el('p', {
        style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' },
        text: 'Note: Each device can only submit 1 final rating — include any written comment before submitting.',
      }),
      state.formError
        ? el('div', { role: 'alert', className: 'notice-banner is-error' }, [
            icon('alertCircle', { size: 16, color: '#fb7185' }),
            el('span', { text: state.formError }),
          ])
        : null,
      state.formSuccess
        ? el('div', { role: 'status', className: 'notice-banner is-success' }, [
            icon('checkCircle', { size: 16, color: '#34d399' }),
            el('span', { text: state.formSuccess }),
          ])
        : null,
      el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.25rem' } }, [
        charCounter,
        el('button', {
          type: 'submit',
          className: 'btn btn-light btn-md',
          disabled: state.submitting,
        }, [icon('send', { size: 16 }), state.submitting ? 'Submitting...' : 'Submit Feedback']),
      ]),
    ]);

    rightContent = form;
  }

  const rightCol = el('div', { className: 'rating-col-right' }, [rightContent]);

  // Written Feedback Feed
  const writtenReviews = reviews.filter((r) => String(r.comment || '').trim().length > 0);
  const feedBody =
    writtenReviews.length === 0
      ? el('p', { style: { margin: '0.75rem 0 0', fontSize: '0.875rem', color: '#a3a3a3' }, text: 'No written feedback submitted yet. Play the game below and share your thoughts above.' })
      : el(
          'div',
          { className: 'reviews-feed-grid' },
          writtenReviews.map((rev) =>
            el('article', { className: 'expo-surface-inset', style: { padding: '1rem' } }, [
              el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
                el('span', { style: { fontSize: '0.875rem', fontWeight: '600', color: '#ffffff' }, text: rev.visitorName }),
                el(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
                  [1, 2, 3, 4, 5].map((s) =>
                    icon('star', { size: 14, color: s <= rev.rating ? '#FF3B1D' : '#404040', fill: s <= rev.rating ? '#FF3B1D' : 'none' })
                  )
                ),
              ]),
              el('p', {
                style: { margin: '0.5rem 0 0', fontSize: '0.875rem', color: '#d4d4d4', lineHeight: '1.6', whiteSpace: 'pre-line' },
                text: rev.comment,
              }),
              el('p', {
                className: 'font-mono-tabular',
                style: { margin: '0.625rem 0 0', fontSize: '0.75rem', color: '#737373' },
                text: new Date(rev.createdAt).toLocaleString(),
              }),
            ])
          )
        );

  return el('section', { 'aria-labelledby': 'rating-feedback-heading', className: 'expo-panel', style: { padding: '1.5rem' } }, [
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1.25rem' } }, [
      el('div', {}, [
        el('p', { className: 'hero-eyebrow font-mono-tabular', text: `Visitor Evaluation · ${project.projectCode}` }),
        el('h2', { id: 'rating-feedback-heading', className: 'section-title', text: 'Player Ratings & Feedback' }),
      ]),
      el('p', {
        className: 'font-mono-tabular',
        style: { margin: '0', fontSize: '0.875rem', color: '#a3a3a3' },
        text: `${project.ratingCount} ${project.ratingCount === 1 ? 'submitted rating' : 'submitted ratings'}`,
      }),
    ]),
    el('div', { className: 'rating-grid' }, [leftCol, rightCol]),
    el('div', { style: { marginTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.5rem' } }, [
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: '600', color: '#e5e5e5' } }, [
        icon('messageSquare', { size: 16, color: '#FF3B1D' }),
        el('h3', { style: { margin: '0', fontSize: '0.875rem' }, text: `Visitor Feedback (${writtenReviews.length})` }),
      ]),
      feedBody,
    ]),
  ]);
}

function renderPage() {
  clearEl(dom.main);
  clearEl(dom.mobilePlaybar);
  dom.mobilePlaybar.classList.add('hidden');

  if (state.loading) {
    dom.main.appendChild(
      el('div', { className: 'container', style: { paddingTop: '3rem', paddingBottom: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' } }, [
        el('div', { className: 'expo-panel', style: { height: '2rem', width: '12rem' } }),
        el('div', { className: 'expo-panel', style: { height: '24rem' } }),
        el('div', { className: 'expo-panel', style: { height: '20rem' } }),
      ])
    );
    return;
  }

  if (state.notFound || !state.detail) {
    dom.main.appendChild(
      el('div', { className: 'container', style: { maxWidth: '48rem', paddingTop: '5rem', paddingBottom: '5rem', textAlign: 'center' } }, [
        icon('alertTriangle', { size: 40, color: '#FF3B1D' }),
        el('h1', { className: 'font-display', style: { marginTop: '1rem', fontSize: '1.875rem', fontWeight: '700', color: '#ffffff' }, text: 'Project Not Found' }),
        el('p', { style: { marginTop: '0.5rem', color: '#a3a3a3' }, text: state.error || `No visible exhibition project matches code "${state.projectCode}".` }),
        el('a', { href: 'index.html', className: 'btn btn-light btn-md', style: { marginTop: '1.5rem' } }, [
          icon('arrowLeft', { size: 16 }),
          'Return to Exhibition Catalog',
        ]),
      ])
    );
    return;
  }

  const { project } = state.detail;
  const safeUrl = normalizeSafeLaunchUrl(project.launchUrl);
  document.title = `${project.projectCode} · ${project.title} — Sanyo Exhibition`;

  const topHeader = el('div', { className: 'detail-header' }, [
    el('div', {}, [
      el('a', { href: 'index.html', style: { display: 'inline-flex', alignItems: 'center', gap: '0.5rem', minHeight: '40px', fontSize: '0.75rem', fontWeight: '600', color: '#d4d4d4' } }, [
        icon('arrowLeft', { size: 14 }),
        'Back to Exhibition Catalog',
      ]),
      el('div', { className: 'font-mono-tabular', style: { marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#a3a3a3' } }, [
        el('span', { style: { color: '#FF3B1D', fontWeight: '600' }, text: project.projectCode }),
        el('span', { 'aria-hidden': 'true', text: '·' }),
        el('span', { text: `Excel ID ${project.excelId}` }),
        el('span', { 'aria-hidden': 'true', text: '·' }),
        el('span', { text: project.category }),
        el('span', { 'aria-hidden': 'true', text: '·' }),
        el('span', { text: project.inputMode }),
      ]),
      el('h1', { className: 'font-display', style: { margin: '0.5rem 0 0', fontSize: 'clamp(1.625rem, 3vw, 3rem)', fontWeight: '700', color: '#F4F4F0' }, text: project.title }),
    ]),
    safeUrl
      ? el('a', { href: safeUrl, target: '_blank', rel: 'noopener noreferrer', className: 'btn btn-accent btn-lg detail-play-desktop' }, [
          icon('gamepad', { size: 16 }),
          'Launch & Play Game',
          icon('externalLink', { size: 16 }),
        ])
      : el('div', {
          className: 'expo-panel font-mono-tabular',
          style: { padding: '0.625rem 1rem', fontSize: '0.75rem', color: '#a3a3a3', width: 'fit-content' },
          text: 'Play link not provided in catalog',
        }),
  ]);

  const artifactMount = el('div');
  const accessPanel = el('div', { className: 'expo-panel', style: { padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
    el('h3', { className: 'font-display', style: { margin: '0', fontSize: '1.125rem', fontWeight: '700', color: '#F4F4F0' }, text: 'Access & Launch' }),
    ...(safeUrl
      ? [
          el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4' }, text: 'Open the playable build in a new browser tab to test controls, gameplay, and audio before rating.' }),
          el('a', { href: safeUrl, target: '_blank', rel: 'noopener noreferrer', className: 'btn btn-light btn-md', style: { width: '100%' } }, [
            'Open Game Destination',
            icon('externalLink', { size: 16 }),
          ]),
          el('p', { className: 'font-mono-tabular break-all', style: { margin: '0', fontSize: '0.75rem', color: '#737373' }, text: `Source URL: ${project.rawLink}` }),
        ]
      : [
          el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#e5e5e5', fontWeight: '500' }, text: 'No playable destination URL was included in the Excel source for this entry.' }),
          el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' }, text: `Visit the physical booth for ${project.projectCode} (${project.picName}) to try the live build on-site.` }),
        ]),
  ]);

  const descPanel = el('div', { className: 'expo-panel', style: { padding: '1.75rem' } }, [
    el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '0.1em' } }, [
      icon('fileText', { size: 16, color: '#FF3B1D' }),
      el('h2', { id: 'project-dossier-heading', style: { margin: '0', fontSize: '0.75rem' }, text: 'Game Description' }),
    ]),
    project.description && project.description.trim()
      ? el('div', { style: { marginTop: '1rem', fontSize: '1rem', color: '#e5e5e5', lineHeight: '1.65', whiteSpace: 'pre-line', maxWidth: '65ch' }, text: project.description })
      : el('p', { style: { marginTop: '1rem', fontSize: '0.875rem', fontStyle: 'italic', color: '#737373' }, text: 'No written description provided in the catalog submission.' }),
  ]);

  const records = [
    ['Project Code / Excel ID', `${project.projectCode} (Row ${project.excelRow} · ID ${project.excelId})`, 'font-mono-tabular', '#ffffff'],
    ['Game Title (Judul Game)', project.title, '', '#ffffff'],
    ['Person In Charge (Name)', project.picName, '', '#ffffff'],
    ['NIM PIC', project.nimPic, 'font-mono-tabular', '#e5e5e5'],
    ['NIM Anggota 1', formatMemberValue(project.nimMember1), 'font-mono-tabular', '#d4d4d4'],
    ['NIM Anggota 2', formatMemberValue(project.nimMember2), 'font-mono-tabular', '#d4d4d4'],
    ['Input / Control Profile', project.inputMode, '', '#e5e5e5'],
  ];

  const metaPanel = el('div', { className: 'expo-panel', style: { padding: '1.75rem' } }, [
    el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '0.1em' } }, [
      icon('users', { size: 16, color: '#FF3B1D' }),
      el('h3', { style: { margin: '0', fontSize: '0.75rem' }, text: 'Catalog Record & Development Team' }),
    ]),
    el(
      'dl',
      { className: 'dl-records' },
      records.map(([label, val, cls, color]) =>
        el('div', { className: 'dl-row' }, [
          el('dt', { text: label }),
          el('dd', { className: cls, style: { color, fontWeight: label.includes('Title') ? '600' : '400' }, text: val }),
        ])
      )
    ),
  ]);

  const dossierSection = el('section', { 'aria-labelledby': 'project-dossier-heading', className: 'dossier-grid' }, [
    el('div', { className: 'dossier-col-left', style: { display: 'flex', flexDirection: 'column', gap: '1.5rem' } }, [artifactMount, accessPanel]),
    el('div', { className: 'dossier-col-right', style: { display: 'flex', flexDirection: 'column', gap: '1.5rem' } }, [descPanel, metaPanel]),
  ]);

  dom.main.appendChild(
    el('div', { className: 'container', style: { paddingTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' } }, [
      topHeader,
      buildRatingSection(),
      dossierSection,
    ])
  );

  renderArtifactBox(artifactMount, project);

  if (safeUrl) {
    dom.mobilePlaybar.classList.remove('hidden');
    dom.mobilePlaybar.appendChild(
      el('a', { href: safeUrl, target: '_blank', rel: 'noopener noreferrer', className: 'btn btn-accent', style: { width: '100%', height: '44px', fontSize: '0.875rem' } }, [
        icon('gamepad', { size: 16 }),
        'Launch & Play Game',
        icon('externalLink', { size: 16 }),
      ])
    );
  }
}

async function init() {
  const { code, tapToken, method, hasTapOrVia } = resolveProjectParams();
  state.projectCode = code;

  if (!code) {
    state.loading = false;
    state.notFound = true;
    state.error = 'Missing project code in URL.';
    renderPage();
    return;
  }

  if (hasTapOrVia) {
    const cleanUrl = `project.html?code=${encodeURIComponent(code)}`;
    window.history.replaceState({}, '', cleanUrl);
  }

  renderPage();

  try {
    if (tapToken) {
      try {
        const unlocked = await unlockProjectWithNfcTap(code, tapToken, method);
        state.detail = unlocked;
        state.tapNotice = {
          type: 'success',
          text:
            method === 'qr'
              ? `QR booth pass verified — rating is now unlocked for ${unlocked.project.projectCode}.`
              : `NFC booth pass verified — rating is now unlocked for ${unlocked.project.projectCode}.`,
        };
        state.loading = false;
        renderPage();
        return;
      } catch (tapErr) {
        state.tapNotice = {
          type: 'error',
          text:
            tapErr instanceof Error
              ? tapErr.message
              : 'Invalid booth token. Please tap the NFC card or scan the QR code at this booth.',
        };
      }
    }

    state.detail = await fetchProjectDetail(code);
  } catch (err) {
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      state.notFound = true;
    } else {
      state.error = err instanceof Error ? err.message : 'Unable to load project.';
    }
  } finally {
    state.loading = false;
    renderPage();
  }

  const mq = window.matchMedia('(min-width: 768px)');
  mq.addEventListener('change', (e) => {
    if (e.matches !== state.isDesktop) {
      state.isDesktop = e.matches;
      renderPage();
    }
  });
}

void init();
