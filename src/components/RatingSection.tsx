import { useState } from 'react';
import { CheckCircle2, AlertCircle, Star, MessageSquare, Send, Lock, Smartphone } from 'lucide-react';
import type { ProjectDetailResponse } from '../types/exhibition.ts';
import { submitProjectReview } from '../lib/api.ts';

interface RatingSectionProps {
  detail: ProjectDetailResponse;
  onUpdated: (nextDetail: ProjectDetailResponse) => void;
  tapNotice?: { type: 'success' | 'error'; text: string } | null;
}

export function RatingSection({ detail, onUpdated, tapNotice }: RatingSectionProps) {
  const { project, reviews, hasReviewed, ratedOtherProjectCode, ratingLimitMode, canRate } = detail;
  const blockedByOtherBooth = Boolean(ratedOtherProjectCode) && !hasReviewed;
  const isRatingLocked = !canRate && !hasReviewed && !blockedByOtherBooth;

  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [visitorName, setVisitorName] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeStar = hoverRating || selectedRating;

  const handleSubmitRatingOnly = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (selectedRating < 1 || selectedRating > 5) {
      setErrorMsg('Please select a rating from 1 to 5 stars first.');
      return;
    }

    setSubmitting(true);
    try {
      const next = await submitProjectReview(project.projectCode, {
        visitorName: visitorName.trim() || 'Exhibition Visitor',
        rating: selectedRating,
        comment: comment.trim(),
      });
      onUpdated(next);
      setSuccessMsg('Your star rating has been recorded.');
      if (comment.trim()) {
        setComment('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit rating.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!hasReviewed && (selectedRating < 1 || selectedRating > 5)) {
      setErrorMsg('Please select a star rating (1–5) before submitting feedback.');
      return;
    }
    if (comment.trim().length < 5) {
      setErrorMsg('Please write at least 5 characters of feedback about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      const next = await submitProjectReview(project.projectCode, {
        visitorName: visitorName.trim() || 'Exhibition Visitor',
        rating: selectedRating || 5,
        comment: comment.trim(),
      });
      onUpdated(next);
      setComment('');
      setVisitorName('');
      setSelectedRating(0);
      setSuccessMsg('Thank you — your rating and feedback are now live.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="rating-feedback-heading"
      className="expo-panel rounded-sm p-4 sm:p-8"
    >
      <div className="flex flex-col gap-2 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#FF3B1D]">
            Visitor Evaluation · {project.projectCode}
          </p>
          <h2
            id="rating-feedback-heading"
            className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0]"
          >
            Player Ratings &amp; Feedback
          </h2>
        </div>
        <p className="text-sm text-neutral-400 font-mono-tabular">
          {project.ratingCount} {project.ratingCount === 1 ? 'submitted rating' : 'submitted ratings'}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Average Score & 5-to-1 Distribution */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="p-5 rounded-sm expo-surface-inset">
            {project.ratingCount === 0 ? (
              <div className="py-2">
                <div className="flex items-center gap-2 text-neutral-600">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} className="h-5 w-5" aria-hidden="true" />
                  ))}
                </div>
                <p className="mt-3 text-base font-medium text-neutral-200">
                  No ratings yet — Be the first to review this project.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-5">
                <div>
                  <div className="font-display text-4xl sm:text-5xl font-bold text-[#F4F4F0] tabular-nums">
                    {project.avgRating?.toFixed(1)}
                  </div>
                  <p className="mt-1 text-xs text-neutral-400 font-mono-tabular">out of 5.0</p>
                </div>
                <div className="border-l border-white/10 pl-5">
                  <div className="flex items-center gap-1" aria-label={`Average rating ${project.avgRating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-5 w-5 ${
                          (project.avgRating ?? 0) >= star - 0.35
                            ? 'fill-[#FF3B1D] text-[#FF3B1D]'
                            : 'text-neutral-700'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-neutral-300 font-mono-tabular">
                    Based on {project.ratingCount}{' '}
                    {project.ratingCount === 1 ? 'visitor review' : 'visitor reviews'}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              {([5, 4, 3, 2, 1] as const).map((starLevel) => {
                const count = project.distribution[starLevel] ?? 0;
                const pct =
                  project.ratingCount > 0 ? Math.round((count / project.ratingCount) * 100) : 0;
                return (
                  <div key={starLevel} className="flex items-center gap-3 text-xs">
                    <span className="w-12 font-mono-tabular text-neutral-300 shrink-0">
                      {starLevel} star
                    </span>
                    <div className="flex-1 h-2 rounded-none bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-[#FF3B1D] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-14 text-right font-mono-tabular text-neutral-400 shrink-0">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Submit Rating & Feedback Form (Locked until NFC tap or when device rating limit reached) */}
        <div className="lg:col-span-7">
          {hasReviewed ? (
            <div className="p-6 sm:p-8 rounded-sm expo-surface-inset flex flex-col justify-between gap-6 h-full">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-xs font-mono-tabular uppercase tracking-widest text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Rating Recorded · 1 Per Device</span>
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0]">
                  Thank you — your rating from this device has been saved
                </h3>

                <p className="text-sm text-neutral-300 leading-relaxed max-w-xl">
                  Your evaluation for <span className="font-semibold text-white">{project.title}</span> ({project.projectCode}) is recorded. Each device can only submit 1 rating{ratingLimitMode === 'global' ? ' across the entire exhibition' : ' for this booth'}.
                </p>

                {successMsg && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                    <span>{successMsg}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 pt-5 flex items-center justify-between text-xs font-mono-tabular text-neutral-500">
                <span>Booth {project.projectCode}</span>
                <span>Duplicate submissions disabled</span>
              </div>
            </div>
          ) : blockedByOtherBooth ? (
            <div className="p-6 sm:p-8 rounded-sm expo-surface-inset flex flex-col justify-between gap-6 h-full">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-xs font-mono-tabular uppercase tracking-widest text-amber-400">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>1 Rating Per Device Limit</span>
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0]">
                  This device has already used its exhibition rating
                </h3>

                <p className="text-sm text-neutral-300 leading-relaxed max-w-xl">
                  Your device has already submitted a rating for{' '}
                  <span className="font-mono-tabular font-semibold text-white">{ratedOtherProjectCode}</span>. To keep voting fair, only 1 rating per device is allowed across all booths.
                </p>
              </div>

              <div className="border-t border-white/10 pt-5 flex items-center justify-between text-xs font-mono-tabular text-neutral-500">
                <span>You can still play this game!</span>
                <span>Booth {project.projectCode}</span>
              </div>
            </div>
          ) : isRatingLocked ? (
            <div className="p-6 sm:p-8 rounded-sm expo-surface-inset flex flex-col justify-between gap-6 h-full">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-xs font-mono-tabular uppercase tracking-widest text-[#FF3B1D]">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Booth Verification Required (NFC / QR)</span>
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0]">
                  Tap NFC or scan the booth QR code to rate
                </h3>

                <p className="text-sm text-neutral-300 leading-relaxed max-w-xl">
                  To ensure ratings only come from visitors who have tried the game on-site, rating and feedback submission for{' '}
                  <span className="font-semibold text-white">{project.title}</span> requires tapping the booth NFC card or scanning the booth QR code.
                </p>

                {tapNotice?.type === 'error' && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
                    <span>{tapNotice.text}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-neutral-200">
                  <Smartphone className="h-4 w-4 text-[#FF3B1D] shrink-0" aria-hidden="true" />
                  <span>Tap the NFC card or scan the QR poster at {project.picName}&apos;s booth after playing.</span>
                </div>
                <span className="text-xs font-mono-tabular text-neutral-500 shrink-0">
                  Booth {project.projectCode}
                </span>
              </div>
            </div>
          ) : (
          <form
            onSubmit={handleSubmitFeedback}
            className="p-5 sm:p-6 rounded-sm expo-surface-inset space-y-5"
          >
            {(tapNotice?.type === 'success' || detail.tapUnlockExpiresAt) && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-sm border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                <span>
                  {tapNotice?.type === 'success'
                    ? tapNotice.text
                    : `Booth pass active for ${project.projectCode}. Each device can submit 1 final rating.`}
                </span>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-neutral-200">
                1. Rate your experience (1 to 5 stars)
              </label>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const isFilled = activeStar >= starValue;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      disabled={submitting || hasReviewed}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setSelectedRating(starValue)}
                      aria-label={`Rate ${starValue} out of 5 stars`}
                      className={`inline-flex items-center justify-center h-12 w-12 sm:h-11 sm:w-11 rounded-sm border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isFilled
                          ? 'bg-[#FF3B1D]/15 border-[#FF3B1D] text-[#FF3B1D]'
                          : 'bg-[#131316] border-white/15 text-neutral-500 hover:border-white/40 hover:text-neutral-200'
                      }`}
                    >
                      <Star
                        className={`h-5 w-5 ${isFilled ? 'fill-[#FF3B1D] text-[#FF3B1D]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
                <span className="ml-1 sm:ml-2 text-xs font-mono-tabular text-neutral-400">
                  {selectedRating > 0 ? `${selectedRating} / 5 selected` : 'Select stars'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="visitor-name" className="block text-xs font-medium text-neutral-300">
                  Visitor Name (optional)
                </label>
                <input
                  id="visitor-name"
                  type="text"
                  maxLength={60}
                  value={visitorName}
                  disabled={submitting}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Exhibition Visitor"
                  className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#131316] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={submitting || hasReviewed || selectedRating === 0}
                  onClick={handleSubmitRatingOnly}
                  className="w-full h-[42px] px-4 py-2 rounded-sm border border-white/25 bg-[#18181C] text-[#F4F4F0] text-sm font-semibold hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Rating'}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="visitor-feedback" className="block text-xs font-medium text-neutral-300">
                2. Write feedback for the developers
              </label>
              <textarea
                id="visitor-feedback"
                rows={3}
                maxLength={1500}
                value={comment}
                disabled={submitting}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what you liked about gameplay, controls, visuals, or difficulty..."
                className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#131316] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
              />
            </div>

            <p className="text-xs text-neutral-400">
              Note: Each device can only submit 1 final rating — include any written comment before submitting.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pt-1">
              <span className="text-xs text-neutral-500 font-mono-tabular">
                {comment.length} / 1500 chars
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
          )}
        </div>
      </div>

      {/* Visitor Reviews Feed */}
      <div className="mt-8 border-t border-white/10 pt-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-neutral-200">
          <MessageSquare className="h-4 w-4 text-[#FF3B1D]" aria-hidden="true" />
          <h3>Visitor Feedback ({reviews.filter((r) => r.comment.trim().length > 0).length})</h3>
        </div>

        {reviews.filter((r) => r.comment.trim().length > 0).length === 0 ? (
          <p className="mt-3 text-sm text-neutral-400">
            No written feedback submitted yet. Play the game below and share your thoughts above.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews
              .filter((r) => r.comment.trim().length > 0)
              .map((review) => (
                <article
                  key={review.id}
                  className="p-4 rounded-sm expo-surface-inset"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-white">
                      {review.visitorName}
                    </span>
                    <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= review.rating ? 'fill-[#FF3B1D] text-[#FF3B1D]' : 'text-neutral-700'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
                    {review.comment}
                  </p>
                  <p className="mt-2.5 text-xs font-mono-tabular text-neutral-500">
                    {new Date(review.createdAt).toLocaleString()}
                  </p>
                </article>
              ))}
          </div>
        )}
      </div>
    </section>
  );
}
