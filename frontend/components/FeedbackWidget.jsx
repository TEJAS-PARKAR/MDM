import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import {
  MessageSquareHeart,
  X,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  User,
  Briefcase,
  MessageSquare,
  Lightbulb
} from 'lucide-react';

const RECIPIENT_EMAIL = 'tejas.parkar23@pccoepune.org';

// FormSubmit.co endpoint — sends email directly from the browser.
// First submission triggers a one-time confirmation email to the recipient.
// After confirming, all future submissions auto-deliver.
const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${RECIPIENT_EMAIL}`;

const OCCUPATION_SUGGESTIONS = [
  'Student',
  'Educator',
  'Researcher',
  'Artist',
  'Developer',
  'Storyteller'
];

export function openFeedbackModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-feedback-modal'));
  }
}

export default function FeedbackWidget() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [feedback, setFeedback] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  const nameInputRef = useRef(null);

  // Listen for global open triggers (e.g. header/footer buttons)
  useEffect(() => {
    const handleOpen = () => {
      setErrorMsg('');
      setIsOpen(true);
    };
    window.addEventListener('open-feedback-modal', handleOpen);
    return () => window.removeEventListener('open-feedback-modal', handleOpen);
  }, []);

  // Body scroll lock, modal flag for stage hotkeys, Escape key, focus
  useEffect(() => {
    if (!isOpen) {
      delete document.body.dataset.modalOpen;
      document.body.style.overflow = '';
      return;
    }

    document.body.dataset.modalOpen = 'true';
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      delete document.body.dataset.modalOpen;
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const resetForm = () => {
    setName('');
    setOccupation('');
    setFeedback('');
    setSuggestions('');
    setErrorMsg('');
    setSubmittedResult(null);
  };

  const handleClose = () => {
    setIsOpen(false);
    setErrorMsg('');
  };

  /**
   * Sends feedback email via FormSubmit.co (browser → FormSubmit → recipient inbox).
   * Returns { sent: boolean, note: string }
   */
  const sendViaFormSubmit = async (formData) => {
    try {
      const res = await fetch(FORMSUBMIT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          _subject: `[AI Kamishibai Feedback] ${formData.name} (${formData.occupation})`,
          _template: 'table',
          _captcha: 'false',
          Name: formData.name,
          Occupation: formData.occupation,
          Feedback: formData.feedback,
          Suggestions: formData.suggestions || 'None provided',
          'Page Context': formData.page_context || 'App',
          'Submitted At': new Date().toLocaleString()
        })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && String(data.success).toLowerCase() === 'true') {
        return { sent: true, note: `Email delivered to ${RECIPIENT_EMAIL}.` };
      }

      // FormSubmit returns success:"false" when the email hasn't been confirmed yet
      return {
        sent: false,
        note: data.message || `FormSubmit responded with HTTP ${res.status}.`
      };
    } catch (err) {
      return { sent: false, note: err.message || 'Network error reaching email service.' };
    }
  };

  /**
   * Saves feedback to the backend (local JSONL persistence).
   * Returns { saved: boolean, data: object|null, note: string }
   */
  const saveToBackend = async (formData) => {
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { saved: true, data, note: 'Saved to server.' };
      }
      return { saved: false, data: null, note: data.detail || 'Server save failed.' };
    } catch (err) {
      return { saved: false, data: null, note: err.message || 'Could not reach server.' };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !occupation.trim() || feedback.trim().length < 3) {
      setErrorMsg('Please enter your name, occupation, and at least a brief feedback note.');
      return;
    }

    setIsSubmitting(true);

    const formData = {
      name: name.trim(),
      occupation: occupation.trim(),
      feedback: feedback.trim(),
      suggestions: suggestions.trim(),
      page_context: router.asPath
    };

    // Fire both in parallel: backend save + email delivery
    const [backendResult, emailResult] = await Promise.all([
      saveToBackend(formData),
      sendViaFormSubmit(formData)
    ]);

    setIsSubmitting(false);

    // At least one must succeed
    if (!backendResult.saved && !emailResult.sent) {
      setErrorMsg(
        'Could not submit feedback. Please check your internet connection and try again.'
      );
      return;
    }

    setSubmittedResult({
      submission_id: backendResult.data?.submission_id || '',
      recipient: RECIPIENT_EMAIL,
      email_sent: emailResult.sent,
      email_note: emailResult.note,
      backend_saved: backendResult.saved
    });
  };

  return (
    <>
      {/* Persistent Floating Feedback Trigger */}
      <button
        type="button"
        onClick={() => {
          setErrorMsg('');
          setIsOpen(true);
        }}
        aria-label="Open Feedback Form"
        className="fixed bottom-5 right-5 z-40 group flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1d100a]/95 hover:bg-[#2a170e] border border-amber-500/50 hover:border-amber-400 text-amber-200 hover:text-white shadow-xl shadow-black/70 backdrop-blur-md transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0"
      >
        <MessageSquareHeart className="w-4 h-4 text-amber-400 transition-transform duration-200 group-hover:scale-110" />
        <span className="text-xs font-semibold tracking-wide">Feedback</span>
      </button>

      {/* Modal Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#180e09] border border-amber-800/70 shadow-2xl overflow-hidden animate-modal-panel">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-[#28160d] to-[#1b0f09] border-b border-amber-900/60">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl brass-bracket flex items-center justify-center text-amber-950 shadow">
                  <MessageSquareHeart className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="feedback-modal-title"
                    className="font-serif font-bold text-base text-amber-100"
                  >
                    Share Your Feedback
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close feedback modal"
                className="p-2 rounded-lg bg-black/30 hover:bg-black/60 text-amber-300 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 max-h-[82vh] overflow-y-auto">
              {submittedResult ? (
                /* ───── SUCCESS SCREEN ───── */
                <div className="text-center space-y-4 py-3 animate-panel-reveal">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-950/70 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-serif font-bold text-lg text-amber-100">
                      Thank You for Your Feedback!
                    </h3>
                    <p className="text-xs text-amber-200/80 leading-relaxed">
                      {submittedResult.email_sent ? (
                        <>
                          Your feedback has been recorded successfully.
                        </>
                      ) : (
                        <>
                          Your feedback has been recorded
                          {submittedResult.submission_id && (
                            <>
                              {' '}
                              (ID:{' '}
                              <code className="text-amber-300">
                                {submittedResult.submission_id}
                              </code>
                              )
                            </>
                          )}
                          . The email service may need a one-time activation — please
                          check <strong className="text-amber-300">{submittedResult.recipient}</strong> for
                          a confirmation email from FormSubmit and click the link to
                          activate future email delivery.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2 rounded-xl bg-black/40 hover:bg-black/60 border border-amber-800/60 text-amber-200 text-xs font-semibold transition-colors"
                    >
                      Send Another
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        handleClose();
                      }}
                      className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors shadow"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                /* ───── FEEDBACK FORM ───── */
                <form onSubmit={handleSubmit} className="space-y-4">
                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                      <p className="flex-1">{errorMsg}</p>
                    </div>
                  )}

                  {/* Name */}
                  <div>
                    <label
                      htmlFor="fb-name"
                      className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 mb-1.5"
                    >
                      <User className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Name <span className="text-amber-500">*</span>
                      </span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="fb-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-amber-900/60 text-sm text-amber-100 placeholder-amber-700/80 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition-colors"
                    />
                  </div>

                  {/* Occupation */}
                  <div>
                    <label
                      htmlFor="fb-occupation"
                      className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 mb-1.5"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Occupation <span className="text-amber-500">*</span>
                      </span>
                    </label>
                    <input
                      id="fb-occupation"
                      type="text"
                      required
                      maxLength={120}
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      placeholder="e.g. Student, Educator, Developer, Artist..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-amber-900/60 text-sm text-amber-100 placeholder-amber-700/80 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition-colors"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {OCCUPATION_SUGGESTIONS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setOccupation(item)}
                          className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${occupation.toLowerCase() === item.toLowerCase()
                            ? 'bg-amber-600/80 border-amber-400 text-white font-medium'
                            : 'bg-black/30 border-amber-900/50 text-amber-300/80 hover:border-amber-600 hover:text-amber-100'
                            }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Feedback */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="fb-feedback"
                        className="flex items-center gap-1.5 text-xs font-semibold text-amber-200"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          Feedback <span className="text-amber-500">*</span>
                        </span>
                      </label>
                      <span className="text-[10px] text-amber-500/70">
                        {feedback.length}/4000
                      </span>
                    </div>
                    <textarea
                      id="fb-feedback"
                      rows={3}
                      required
                      maxLength={4000}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="How was your experience with the storytelling, audio, and stage UI?"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-amber-900/60 text-sm text-amber-100 placeholder-amber-700/80 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition-colors resize-y leading-relaxed"
                    />
                  </div>

                  {/* Suggestions */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="fb-suggestions"
                        className="flex items-center gap-1.5 text-xs font-semibold text-amber-200"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          Suggestions{' '}
                          <span className="text-[11px] font-normal text-amber-400/70">
                            (optional)
                          </span>
                        </span>
                      </label>
                      <span className="text-[10px] text-amber-500/70">
                        {suggestions.length}/4000
                      </span>
                    </div>
                    <textarea
                      id="fb-suggestions"
                      rows={2}
                      maxLength={4000}
                      value={suggestions}
                      onChange={(e) => setSuggestions(e.target.value)}
                      placeholder="Any new stories, art styles, or features you would like to see?"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-amber-900/60 text-sm text-amber-100 placeholder-amber-700/80 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition-colors resize-y leading-relaxed"
                    />
                  </div>

                  {/* Submit Row */}
                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-4 py-2.5 rounded-xl bg-black/30 hover:bg-black/50 border border-amber-900/50 text-amber-300 text-xs font-semibold transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white text-xs font-bold tracking-wide shadow-lg shadow-amber-950/70 border border-amber-400/50 disabled:opacity-50 disabled:pointer-events-none transition-colors"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Feedback</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
