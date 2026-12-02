import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/** 9:16 DigProg explainer → waitlist (digprog.com) */
export const UGC_FPS = 30;
export const UGC_DURATION = 30 * 26; // ~26s covers VO + CTA hold
export const UGC_WIDTH = 1080;
export const UGC_HEIGHT = 1920;

const NAVY = "#102A56";
const ORANGE = "#FF8A3D";
const WHITE = "#FFFFFF";
const FONT = 'Manrope, system-ui, -apple-system, "Segoe UI", sans-serif';

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

const BrandMark: React.FC<{ size?: number }> = ({ size = 72 }) => (
  <Img
    src={staticFile("logo-dp.png")}
    style={{
      width: size,
      height: size,
      objectFit: "contain",
      borderRadius: size * 0.22,
    }}
  />
);

export const UGCWaitlistHook: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Timed to ~22s VO + CTA hold
  const scene =
    f < 4 * fps
      ? 0
      : f < 8 * fps
        ? 1
        : f < 13 * fps
          ? 2
          : f < 18 * fps
            ? 3
            : 4;

  const fade = (a: number, b: number) =>
    interpolate(f, [a, a + 6, b - 6, b], [0, 1, 1, 0], clamp);

  const s0 = fade(0, 4 * fps);
  const s1 = fade(4 * fps, 8 * fps);
  const s2 = fade(8 * fps, 13 * fps);
  const s3 = fade(13 * fps, 18 * fps);
  const s4 = fade(18 * fps, UGC_DURATION);

  return (
    <AbsoluteFill style={{ background: NAVY, fontFamily: FONT }}>
      <Audio src={staticFile("ugc-digprog-explain.mp3")} />

      {/* Top brand lockup */}
      <div
        style={{
          position: "absolute",
          top: 56,
          left: 48,
          right: 48,
          display: "flex",
          alignItems: "center",
          gap: 16,
          opacity: 0.98,
        }}
      >
        <BrandMark size={68} />
        <div>
          <div style={{ color: WHITE, fontWeight: 800, fontSize: 38, letterSpacing: -0.5 }}>
            DigProg
          </div>
          <div
            style={{
              color: ORANGE,
              fontSize: 15,
              fontWeight: 750,
              letterSpacing: 2.5,
            }}
          >
            BUSINESS EDUCATION
          </div>
        </div>
      </div>

      {/* 0 — What DigProg is */}
      {scene === 0 && (
        <AbsoluteFill
          style={{
            opacity: s0,
            justifyContent: "center",
            padding: "0 56px",
          }}
        >
          <div style={{ color: ORANGE, fontWeight: 800, fontSize: 24, marginBottom: 18 }}>
            WHAT IS DIGPROG?
          </div>
          <div
            style={{
              color: WHITE,
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: -1.2,
            }}
          >
            Business education
            <br />
            for beginners who
            <br />
            want to <span style={{ color: ORANGE }}>launch</span>.
          </div>
          <div
            style={{
              marginTop: 28,
              color: "rgba(247,250,255,0.72)",
              fontSize: 30,
              lineHeight: 1.35,
              fontWeight: 600,
            }}
          >
            Real offers. Real practice. Not guru theater.
          </div>
        </AbsoluteFill>
      )}

      {/* 1 — Not a binge course */}
      {scene === 1 && (
        <AbsoluteFill style={{ opacity: s1, padding: "220px 52px 120px" }}>
          <div
            style={{
              background: "rgba(255,255,255,0.08)",
              border: "2px solid rgba(255,255,255,0.14)",
              borderRadius: 28,
              padding: 40,
            }}
          >
            <div style={{ color: ORANGE, fontWeight: 800, fontSize: 22, marginBottom: 16 }}>
              NOT ANOTHER 40-HOUR COURSE
            </div>
            <div style={{ color: WHITE, fontSize: 46, fontWeight: 800, lineHeight: 1.22 }}>
              ~100 short lessons.
              <br />
              Quizzes that force practice.
            </div>
            <div
              style={{
                marginTop: 26,
                color: "rgba(247,250,255,0.72)",
                fontSize: 28,
                lineHeight: 1.4,
              }}
            >
              About 6 hours total. Built to finish — not binge.
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 2 — The method */}
      {scene === 2 && (
        <AbsoluteFill
          style={{
            opacity: s2,
            justifyContent: "center",
            padding: "0 48px",
          }}
        >
          <div
            style={{
              color: WHITE,
              fontSize: 40,
              fontWeight: 750,
              textAlign: "center",
              marginBottom: 28,
            }}
          >
            The DigProg method
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              alignItems: "center",
            }}
          >
            {[
              { t: "Customer", d: "Who pays?" },
              { t: "Offer", d: "What do they buy?" },
              { t: "Delivery", d: "How do you fulfill?" },
            ].map((row, i) => (
              <React.Fragment key={row.t}>
                <div
                  style={{
                    width: "90%",
                    background: ORANGE,
                    color: NAVY,
                    borderRadius: 18,
                    padding: "20px 24px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontWeight: 800, fontSize: 40 }}>{row.t}</span>
                  <span style={{ fontWeight: 700, fontSize: 24, opacity: 0.85 }}>{row.d}</span>
                </div>
                {i < 2 && (
                  <div style={{ color: WHITE, fontSize: 34, fontWeight: 700 }}>↓</div>
                )}
              </React.Fragment>
            ))}
          </div>
        </AbsoluteFill>
      )}

      {/* 3 — Core truth */}
      {scene === 3 && (
        <AbsoluteFill style={{ opacity: s3, padding: "240px 56px" }}>
          <div style={{ color: ORANGE, fontWeight: 800, fontSize: 24, marginBottom: 18 }}>
            CORE RULE
          </div>
          <div
            style={{
              color: WHITE,
              fontSize: 52,
              fontWeight: 800,
              lineHeight: 1.18,
              marginBottom: 28,
            }}
          >
            Interest is useful.
            <br />
            <span style={{ color: ORANGE }}>It is not paying demand.</span>
          </div>
          <div style={{ color: "rgba(247,250,255,0.75)", fontSize: 30, lineHeight: 1.4 }}>
            One sale beats a hundred compliments. DigProg trains that loop.
          </div>
        </AbsoluteFill>
      )}

      {/* 4 — CTA */}
      {scene === 4 && (
        <AbsoluteFill
          style={{
            opacity: s4,
            justifyContent: "center",
            alignItems: "center",
            padding: 56,
            textAlign: "center",
          }}
        >
          <BrandMark size={128} />
          <div
            style={{
              marginTop: 32,
              color: WHITE,
              fontSize: 52,
              fontWeight: 800,
              lineHeight: 1.15,
            }}
          >
            Join the DigProg
            <br />
            waitlist
          </div>
          <div
            style={{
              marginTop: 16,
              color: ORANGE,
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            30% early-bird
          </div>
          <div
            style={{
              marginTop: 36,
              background: WHITE,
              color: NAVY,
              fontWeight: 800,
              fontSize: 40,
              padding: "22px 40px",
              borderRadius: 18,
              letterSpacing: -0.5,
            }}
          >
            digprog.com
          </div>
          <div
            style={{
              marginTop: 24,
              color: "rgba(247,250,255,0.7)",
              fontSize: 26,
              fontWeight: 650,
            }}
          >
            Type it · bio link · start today
          </div>
        </AbsoluteFill>
      )}

      <div
        style={{
          position: "absolute",
          bottom: 44,
          left: 0,
          right: 0,
          textAlign: "center",
          color: "rgba(247,250,255,0.35)",
          fontSize: 18,
          fontWeight: 650,
          letterSpacing: 2,
        }}
      >
        DIGPROG · BUSINESS EDUCATION · digprog.com
      </div>
    </AbsoluteFill>
  );
};
