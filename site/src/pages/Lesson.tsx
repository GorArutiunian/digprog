import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { MemberSignIn } from "../components/MemberSignIn";
import { findLesson } from "../data/catalog";
import { fetchLessonMedia } from "../lib/access";
import type { MediaResult } from "../lib/access";
import {
  getLessonProgress,
  loadProgress,
  saveProgress,
  upsertLesson,
} from "../lib/progress";
import "./Lesson.css";

type QuizQ = {
  prompt: string;
  choices: { id: string; text: string }[];
  correct: string;
  feedback: string;
};

export function Lesson() {
  const { lessonId = "" } = useParams();
  const lesson = useMemo(() => findLesson(lessonId), [lessonId]);

  const [progress, setProgress] = useState(() => loadProgress());
  const lp = getLessonProgress(progress, lessonId);
  const videoRef = useRef<HTMLVideoElement>(null);

  const questions: QuizQ[] = lesson?.lesson.quiz?.questions ?? [];
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState<Record<number, boolean>>({});
  const [quizFinished, setQuizFinished] = useState(lp.quizDone);

  // A videoSrc that starts with "/" is a public file shipped with the site (the L001 demo).
  // Anything else lives in the private bucket and needs signed links from the server.
  const needsSignedMedia = Boolean(
    lesson?.lesson.hasVideo && lesson.lesson.videoSrc && !lesson.lesson.videoSrc.startsWith("/"),
  );
  const [media, setMedia] = useState<{
    id: string;
    result: MediaResult;
    captionsUrl: string | null;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!needsSignedMedia) return;
    const controller = new AbortController();
    let captionsUrl: string | null = null;
    fetchLessonMedia(lessonId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.status === "ok" && result.media.captions) {
        captionsUrl = URL.createObjectURL(new Blob([result.media.captions], { type: "text/vtt" }));
      }
      setMedia({ id: lessonId, result, captionsUrl });
    });
    return () => {
      controller.abort();
      if (captionsUrl) URL.revokeObjectURL(captionsUrl);
    };
  }, [lessonId, needsSignedMedia, attempt]);

  if (!lesson) return <Navigate to="/app/learn" replace />;

  const { lesson: L, level } = lesson;
  const q = questions[qIndex];

  function persist(next: ReturnType<typeof loadProgress>) {
    saveProgress(next);
    setProgress(next);
  }

  function markVideoWatched() {
    const next = upsertLesson(progress, L.id, {
      videoWatched: true,
      completed: Boolean(lp.quizDone && true),
    });
    // completion: video + quiz for hasVideo; quiz-only preview doesn't complete without video
    const cur = getLessonProgress(next, L.id);
    next.lessons[L.id] = {
      ...cur,
      completed: L.hasVideo ? cur.videoWatched && cur.quizDone : cur.quizDone,
    };
    persist(next);
  }

  function submitCurrent() {
    if (!q || !answers[qIndex]) return;
    setSubmitted((s) => ({ ...s, [qIndex]: true }));
  }

  function nextQuestion() {
    if (qIndex < questions.length - 1) {
      setQIndex((i) => i + 1);
      return;
    }
    const correct = questions.reduce(
      (n, qq, i) => n + (answers[i] === qq.correct ? 1 : 0),
      0,
    );
    const next = upsertLesson(progress, L.id, {
      quizDone: true,
      quizCorrect: correct,
      quizTotal: questions.length,
      videoWatched: L.hasVideo ? getLessonProgress(progress, L.id).videoWatched : true,
    });
    const cur = getLessonProgress(next, L.id);
    next.lessons[L.id] = {
      ...cur,
      completed: L.hasVideo ? cur.videoWatched && true : true,
    };
    persist(next);
    setQuizFinished(true);
  }

  function retryQuestion() {
    setAnswers((a) => {
      const copy = { ...a };
      delete copy[qIndex];
      return copy;
    });
    setSubmitted((s) => {
      const copy = { ...s };
      delete copy[qIndex];
      return copy;
    });
  }

  const signed = needsSignedMedia && media?.id === lessonId ? media : null;
  const video =
    !needsSignedMedia
      ? { url: L.videoSrc, poster: L.posterSrc, captions: L.captionsSrc }
      : signed?.result.status === "ok"
        ? { url: signed.result.media.video, poster: signed.result.media.poster, captions: signed.captionsUrl }
        : { url: null, poster: null, captions: null };

  const idxInLevel = level.lessons.findIndex((x) => x.id === L.id);
  const nextLesson = level.lessons[idxInLevel + 1];

  return (
    <div className="lesson">
      <div className="lesson-top">
        <Link to="/app/learn" className="lesson-back">
          ← All levels
        </Link>
        <div>
          <p className="lesson-kicker">
            Level {level.level} · {level.title}
          </p>
          <h1>
            {L.id} · {L.title}
          </h1>
          <p className="lesson-objective">
            <strong>Objective:</strong> {L.learningObjective}
          </p>
        </div>
      </div>

      <div className="lesson-grid">
        <section className="lesson-main">
          {L.hasVideo && L.videoSrc ? (
            video.url ? (
              <div className="lesson-player">
                <video
                  key={video.url}
                  ref={videoRef}
                  className="lesson-video"
                  poster={video.poster ?? undefined}
                  controls
                  playsInline
                  preload="metadata"
                  onEnded={markVideoWatched}
                >
                  <source src={video.url} type="video/mp4" />
                  {video.captions && (
                    <track kind="captions" src={video.captions} srcLang="en" label="English" default />
                  )}
                </video>
                <div className="lesson-player-meta">
                  <span>{L.durationLabel}</span>
                  <button type="button" onClick={markVideoWatched}>
                    Mark video watched
                  </button>
                </div>
              </div>
            ) : signed === null ? (
              <div className="lesson-pending">
                <p>Loading video…</p>
              </div>
            ) : signed.result.status === "error" ? (
              <div className="lesson-pending">
                <h2>Video unavailable</h2>
                <p>{signed.result.message}</p>
                <button type="button" className="lesson-cta" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </button>
              </div>
            ) : signed.result.status === "ok" ? null : (
              <MemberSignIn reason={signed.result.status} />
            )
          ) : (
            <div className="lesson-pending">
              <h2>Video pending (Sargis)</h2>
              <p>{L.contentSummary}</p>
              <p>
                Narration / Remotion still to shoot. You can preview the practice quiz below while
                the video is in production.
              </p>
            </div>
          )}

          <article className="lesson-summary">
            <h2>What this lesson covers</h2>
            <p>{L.contentSummary}</p>
            {L.personalAttachment && (
              <p className="lesson-attach">
                Personal attachment: <strong>{L.personalAttachment.title}</strong>
              </p>
            )}
          </article>
        </section>

        <aside className="lesson-side">
          <div className="lesson-status">
            <div className={lp.videoWatched || !L.hasVideo ? "on" : ""}>
              {L.hasVideo ? "Video" : "Video (later)"}
            </div>
            <div className={lp.quizDone ? "on" : ""}>Practice</div>
            <div className={lp.completed ? "on" : ""}>Complete</div>
          </div>

          <div className="lesson-practice">
            <h2>Practice</h2>
            {!questions.length && (
              <p className="muted">Quiz content ships with this lesson in a later build.</p>
            )}

            {!!questions.length && !quizFinished && q && (
              <>
                <p className="lesson-q-meta">
                  Question {qIndex + 1} of {questions.length}
                </p>
                <h3>{q.prompt}</h3>
                <fieldset disabled={!!submitted[qIndex]}>
                  {q.choices.map((c) => (
                    <label key={c.id} className="lesson-choice">
                      <input
                        type="radio"
                        name={`q-${qIndex}`}
                        checked={answers[qIndex] === c.id}
                        onChange={() => setAnswers((a) => ({ ...a, [qIndex]: c.id }))}
                      />
                      <span>{c.text}</span>
                    </label>
                  ))}
                </fieldset>
                {!submitted[qIndex] ? (
                  <button
                    type="button"
                    className="lesson-cta"
                    disabled={!answers[qIndex]}
                    onClick={submitCurrent}
                  >
                    Submit
                  </button>
                ) : (
                  <div
                    className={`lesson-feedback ${
                      answers[qIndex] === q.correct ? "ok" : "bad"
                    }`}
                  >
                    <p>
                      <strong>{answers[qIndex] === q.correct ? "Correct" : "Not quite"}</strong>
                    </p>
                    <p>{q.feedback}</p>
                    <div className="lesson-feedback-actions">
                      <button type="button" onClick={retryQuestion}>
                        Retry
                      </button>
                      <button type="button" className="lesson-cta" onClick={nextQuestion}>
                        {qIndex < questions.length - 1 ? "Next" : "Finish practice"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {quizFinished && (
              <div className="lesson-done-box">
                <h3>Practice complete</h3>
                <p>
                  Score: {getLessonProgress(progress, L.id).quizCorrect}/
                  {getLessonProgress(progress, L.id).quizTotal || questions.length}
                </p>
                {lp.completed ? (
                  <p className="ok-text">Lesson marked complete on this device.</p>
                ) : (
                  <p className="muted">Watch the video to fully complete this lesson.</p>
                )}
                {nextLesson && (
                  <Link className="lesson-cta linkish" to={`/app/learn/${nextLesson.id}`}>
                    Next: {nextLesson.id}
                  </Link>
                )}
                <Link className="lesson-ghost" to="/app/learn">
                  Back to levels
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
