import React, { useState, useEffect } from 'react';
import { Star, Send, MessageSquare, AlertTriangle, CheckCircle } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function ReviewsPage() {
  const [data, setData] = useState({ total_reviews: 0, average_rating: 0, distribution: {}, reviews: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [role, setRole] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/v1/reviews');
      setData(res);
    } catch (e) {
      setError(e.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/reviews', {
        method: 'POST',
        body: JSON.stringify({
          author_name: authorName.trim(),
          role_or_company: role.trim(),
          rating,
          comment: comment.trim(),
        }),
      });
      setAuthorName('');
      setRole('');
      setRating(5);
      setComment('');
      setNotice({ type: 'success', text: 'Feedback saved. Thank you for reviewing Scoutly AI.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const displayStars = hoverRating || rating;

  return (
    <div className="max-w-5xl mx-auto py-14 sm:py-20 space-y-12 animate-fade-in">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">Reviews &amp; Feedback</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
          Share product feedback and ratings
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          All ratings and reviews below are real submissions stored in your backend database. No placeholder testimonials are displayed.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Rating Summary + Form */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-semibold">{data.average_rating.toFixed(1)}</div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {data.total_reviews} {data.total_reviews === 1 ? 'review' : 'reviews'}
                </div>
              </div>
              <div className="flex items-center space-x-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${n <= Math.round(data.average_rating) ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = data.distribution?.[String(n)] || 0;
                const pct = data.total_reviews > 0 ? Math.round((count / data.total_reviews) * 100) : 0;
                return (
                  <div key={n} className="flex items-center gap-2">
                    <span className="w-6 font-mono text-slate-500">{n}★</span>
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-[#182235] overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-6 text-right font-mono text-slate-400">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-4"
          >
            <h2 className="text-sm font-semibold">Leave a review</h2>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-500">Your rating</label>
              <div className="flex items-center space-x-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={`Rate ${n} stars`}
                    onMouseEnter={() => setHoverRating(n)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(n)}
                    className="p-0.5"
                  >
                    <Star
                      className={`w-5 h-5 transition ${n <= displayStars ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Name *</label>
                <input
                  required
                  minLength={2}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Role / Company</label>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[11px] text-slate-500 mb-1">Feedback *</label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What worked well? What should we improve?"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
              />
            </div>

            {notice && (
              <div className={`p-2.5 rounded-lg text-xs flex items-center space-x-2 ${
                notice.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
              }`}>
                {notice.type === 'success' ? <CheckCircle className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                <span>{notice.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] text-xs font-medium inline-flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit review'}</span>
            </button>
          </form>
        </div>

        {/* Submitted Reviews List */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-sm font-semibold">Recent submissions</h2>

          {error && (
            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => <div key={i} className="h-24 rounded-xl bg-slate-100 dark:bg-[#111827] animate-pulse" />)}
            </div>
          ) : data.reviews.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-[#273449] text-center space-y-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <MessageSquare className="w-5 h-5 mx-auto text-slate-400" />
              <p>No reviews submitted yet. Be the first to share feedback using the form.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{rev.author_name}</div>
                      {rev.role_or_company && (
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{rev.role_or_company}</div>
                      )}
                    </div>
                    <div className="flex items-center space-x-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${n <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                  <div className="text-[10px] font-mono text-slate-400">
                    {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : ''}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
