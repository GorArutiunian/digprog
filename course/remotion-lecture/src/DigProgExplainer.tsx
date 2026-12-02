import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/** DigProg 9:16 brand explainer → waitlist (digprog.com) */
export const DP_EXPLAIN_FPS = 30;
export const DP_EXPLAIN_DURATION = 30 * 28; // VO ~25s + CTA hold
export const DP_EXPLAIN_WIDTH = 1080;
export const DP_EXPLAIN_HEIGHT = 1920;

const NAVY = "#102A56";
const NAVY_DEEP = "#0B1730";
const ORANGE = "#FF8A3D";
const WHITE = "#FFFFFF";
const MUTED = "rgba(247,250,255,0.72)";
const FONT =
  'Figtree, Manrope, system-ui, -apple-system, "Segoe UI", sans-serif';

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

const spr = (f: number, fps: number, delay = 0, stiff = 110) =>
  spring({
    frame: Math.max(0, f - delay),
    fps,
    config: { damping: 16, stiffness: stiff, mass: 0.7 },
  });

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

const Atmosphere: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 0.55 + Math.sin(f / 28) * 0.12;
  const nodes = [];
  for (let i = 0; i < 22; i++) {
    const seed = i * 47.1;
    const x = (seed * 17) % 1080;
    const baseY = (seed * 11) % 1920;
    const speed = 0.28 + (i % 5) * 0.12;
    const y = (baseY + f * speed + 2400) % 2100 - 80;
    const drift = x + Math.sin((f + seed) / 36) * (10 + (i % 6) * 4);
    const size = 2 + (i % 4);
    nodes.push(
      <div
        key={i}
        style={{
          position: "absolute",
          left: drift,
          top: y,
          width: size,
          height: size,
          borderRadius: "50%",
          background: i % 3 === 0 ? ORANGE : "rgba(126,166,255,0.9)",
          opacity: 0.18 + (i % 4) * 0.06,
        }}
      />,
    );
  }
  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `
            radial-gradient(ellipse 90% 55% at 50% -5%, rgba(255,138,61,${0.22 * pulse}), transparent 58%),
            radial-gradient(ellipse 70% 45% at 110% 70%, rgba(36,87,230,0.28), transparent 55%),
            radial-gradient(ellipse 60% 40% at -10% 40%, rgba(255,138,61,0.12), transparent 50%),
            linear-gradient(180deg, ${NAVY} 0%, ${NAVY_DEEP} 100%)
          `,
        }}
      />
      {nodes}
    </>
  );
};

const TopBrand: React.FC<{ opacity?: number }> = ({ opacity = 1 }) => (
  <div
    style={{
      position: "absolute",
      top: 52,
      left: 44,
      right: 44,
      display: "flex",
      alignItems: "center",
      gap: 14,
      opacity,
    }}
  >
    <BrandMark size={64} />
    <div>
      <div
        style={{
          color: WHITE,
          fontWeight: 800,
          fontSize: 36,
          letterSpacing: -0.6,
          lineHeight: 1,
        }}
      >
        DigProg
      </div>
      <div
        style={{
          marginTop: 6,
          color: ORANGE,
          fontSize: 14,
          fontWeight: 750,
          letterSpacing: 2.4,
        }}
      >
        BUSINESS EDUCATION
      </div>
    </div>
  </div>
);

export const DigProgExplainer: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beat map tuned to punchier Ava VO (~25s)
  const t0 = 0;
  const t1 = Math.round(4.2 * fps);
  const t2 = Math.round(9.0 * fps);
  const t3 = Math.round(14.2 * fps);
  const t4 = Math.round(19.0 * fps);
  const t5 = Math.round(23.2 * fps);

  const scene =
    f < t1 ? 0 : f < t2 ? 1 : f < t3 ? 2 : f < t4 ? 3 : f < t5 ? 4 : 5;

  const sceneLocal = (start: number) => f - start;

  const exitOpacity = (end: number) =>
    interpolate(f, [end - 8, end], [1, 0], { ...clamp, easing: easeOut });
  const enterOpacity = (start: number) =>
    interpolate(f, [start, start + 10], [0, 1], { ...clamp, easing: easeOut });

  const sceneOpacity = (start: number, end: number) =>
    Math.min(enterOpacity(start), exitOpacity(end));

  const pillRows = [
    { t: "Customer", d: "Who pays?" },
    { t: "Offer", d: "What do they buy?" },
    { t: "Delivery", d: "How do you fulfill?" },
  ];

  return (
    <AbsoluteFill style={{ background: NAVY_DEEP, fontFamily: FONT }}>
      <Audio src={staticFile("ugc-digprog-explain.mp3")} />
      <Atmosphere />
      <TopBrand
        opacity={interpolate(f, [0, 12], [0, 1], { ...clamp, easing: easeOut })}
      />

      {/* 0 — HOOK */}
      {scene === 0 && (
        <AbsoluteFill
          style={{
            opacity: sceneOpacity(t0, t1),
            justifyContent: "center",
            padding: "0 52px",
          }}
        >
          <div
            style={{
              transform: `translateY(${(1 - spr(sceneLocal(t0), fps, 0, 130)) * 36}px)`,
              opacity: spr(sceneLocal(t0), fps, 0, 130),
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "rgba(255,138,61,0.16)",
                border: `1px solid rgba(255,138,61,0.45)`,
                color: ORANGE,
                fontWeight: 800,
                fontSize: 22,
                letterSpacing: 1.5,
                padding: "10px 16px",
                borderRadius: 999,
                marginBottom: 22,
              }}
            >
              STOP COLLECTING ADVICE
            </div>
            <div
              style={{
                color: WHITE,
                fontSize: 62,
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: -1.4,
              }}
            >
              Ruthless simple
              <br />
              path to{" "}
              <span style={{ color: ORANGE }}>launch.</span>
            </div>
            <div
              style={{
                marginTop: 26,
                color: MUTED,
                fontSize: 30,
                lineHeight: 1.35,
                fontWeight: 600,
                maxWidth: 920,
                opacity: spr(sceneLocal(t0), fps, 8),
                transform: `translateY(${(1 - spr(sceneLocal(t0), fps, 8)) * 18}px)`,
              }}
            >
              DigProg is business education for beginners who want to launch for
              real.
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 1 — NOT 40 HOURS */}
      {scene === 1 && (
        <AbsoluteFill
          style={{
            opacity: sceneOpacity(t1, t2),
            padding: "210px 48px 100px",
          }}
        >
          <div
            style={{
              transform: `scale(${0.92 + spr(sceneLocal(t1), fps, 0, 120) * 0.08})`,
              opacity: spr(sceneLocal(t1), fps, 0, 120),
              background:
                "linear-gradient(160deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04))",
              border: "1px solid rgba(255,255,255,0.16)",
              borderRadius: 30,
              padding: "42px 36px",
              boxShadow: "0 30px 80px rgba(0,0,0,0.28)",
            }}
          >
            <div
              style={{
                color: ORANGE,
                fontWeight: 800,
                fontSize: 22,
                letterSpacing: 1.2,
                marginBottom: 18,
              }}
            >
              NOT ANOTHER 40-HOUR COURSE
            </div>
            <div
              style={{
                color: WHITE,
                fontSize: 48,
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: -1,
              }}
            >
              ~100 short lessons.
              <br />
              Quizzes that{" "}
              <span style={{ color: ORANGE }}>force practice.</span>
            </div>
            <div
              style={{
                marginTop: 28,
                display: "flex",
                gap: 12,
                flexWrap: "wrap",
                opacity: spr(sceneLocal(t1), fps, 10),
              }}
            >
              {["~6 hours total", "Built to finish", "Not binge"].map((chip) => (
                <div
                  key={chip}
                  style={{
                    background: "rgba(255,138,61,0.14)",
                    border: "1px solid rgba(255,138,61,0.35)",
                    color: WHITE,
                    fontWeight: 700,
                    fontSize: 22,
                    padding: "12px 16px",
                    borderRadius: 14,
                  }}
                >
                  {chip}
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 2 — METHOD */}
      {scene === 2 && (
        <AbsoluteFill
          style={{
            opacity: sceneOpacity(t2, t3),
            justifyContent: "center",
            padding: "0 44px",
          }}
        >
          <div
            style={{
              color: WHITE,
              fontSize: 38,
              fontWeight: 750,
              textAlign: "center",
              marginBottom: 28,
              opacity: spr(sceneLocal(t2), fps, 0),
              transform: `translateY(${(1 - spr(sceneLocal(t2), fps, 0)) * 20}px)`,
            }}
          >
            The DigProg method
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              alignItems: "center",
            }}
          >
            {pillRows.map((row, i) => {
              const p = spr(sceneLocal(t2), fps, 6 + i * 7, 130);
              return (
                <React.Fragment key={row.t}>
                  <div
                    style={{
                      width: "92%",
                      background: ORANGE,
                      color: NAVY,
                      borderRadius: 20,
                      padding: "22px 26px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      opacity: p,
                      transform: `translateY(${(1 - p) * 28}px) scale(${0.96 + p * 0.04})`,
                      boxShadow: "0 16px 40px rgba(255,138,61,0.28)",
                    }}
                  >
                    <span style={{ fontWeight: 800, fontSize: 40 }}>{row.t}</span>
                    <span style={{ fontWeight: 700, fontSize: 24, opacity: 0.85 }}>
                      {row.d}
                    </span>
                  </div>
                  {i < 2 && (
                    <div
                      style={{
                        color: WHITE,
                        fontSize: 30,
                        fontWeight: 800,
                        opacity: spr(sceneLocal(t2), fps, 10 + i * 7),
                      }}
                    >
                      ↓
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </AbsoluteFill>
      )}

      {/* 3 — CORE RULE */}
      {scene === 3 && (
        <AbsoluteFill
          style={{
            opacity: sceneOpacity(t3, t4),
            padding: "230px 52px",
          }}
        >
          <div
            style={{
              opacity: spr(sceneLocal(t3), fps, 0),
              transform: `translateY(${(1 - spr(sceneLocal(t3), fps, 0)) * 24}px)`,
            }}
          >
            <div
              style={{
                color: ORANGE,
                fontWeight: 800,
                fontSize: 22,
                letterSpacing: 1.4,
                marginBottom: 18,
              }}
            >
              CORE RULE
            </div>
            <div
              style={{
                color: WHITE,
                fontSize: 54,
                fontWeight: 800,
                lineHeight: 1.14,
                letterSpacing: -1.1,
                marginBottom: 26,
              }}
            >
              Interest is useful.
              <br />
              <span style={{ color: ORANGE }}>It is not paying demand.</span>
            </div>
            <div
              style={{
                color: MUTED,
                fontSize: 30,
                lineHeight: 1.4,
                fontWeight: 600,
                opacity: spr(sceneLocal(t3), fps, 10),
              }}
            >
              One sale beats a hundred compliments. DigProg trains that loop.
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 4 — WAITLIST TEASE */}
      {scene === 4 && (
        <AbsoluteFill
          style={{
            opacity: sceneOpacity(t4, t5),
            justifyContent: "center",
            padding: "0 52px",
          }}
        >
          <div
            style={{
              opacity: spr(sceneLocal(t4), fps, 0),
              transform: `scale(${0.94 + spr(sceneLocal(t4), fps, 0) * 0.06})`,
              textAlign: "center",
            }}
          >
            <div
              style={{
                color: ORANGE,
                fontWeight: 800,
                fontSize: 24,
                letterSpacing: 1.5,
                marginBottom: 18,
              }}
            >
              EARLY ACCESS
            </div>
            <div
              style={{
                color: WHITE,
                fontSize: 56,
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: -1.2,
              }}
            >
              Lock{" "}
              <span style={{ color: ORANGE }}>30%</span>
              <br />
              early-bird
            </div>
            <div
              style={{
                marginTop: 22,
                color: MUTED,
                fontSize: 28,
                fontWeight: 650,
              }}
            >
              No charge today. Waitlist only.
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* 5 — CTA */}
      {scene === 5 && (
        <AbsoluteFill
          style={{
            opacity: enterOpacity(t5),
            justifyContent: "center",
            alignItems: "center",
            padding: 52,
            textAlign: "center",
          }}
        >
          <div
            style={{
              opacity: spr(sceneLocal(t5), fps, 0, 120),
              transform: `translateY(${(1 - spr(sceneLocal(t5), fps, 0, 120)) * 30}px)`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <BrandMark size={120} />
            <div
              style={{
                marginTop: 28,
                color: WHITE,
                fontSize: 52,
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: -1,
              }}
            >
              Join the DigProg
              <br />
              waitlist
            </div>
            <div
              style={{
                marginTop: 28,
                background: WHITE,
                color: NAVY,
                fontWeight: 800,
                fontSize: 42,
                padding: "22px 42px",
                borderRadius: 18,
                letterSpacing: -0.6,
                boxShadow: "0 18px 50px rgba(255,138,61,0.25)",
                transform: `scale(${0.96 + spr(sceneLocal(t5), fps, 8) * 0.04})`,
              }}
            >
              digprog.com
            </div>
            <div
              style={{
                marginTop: 22,
                color: ORANGE,
                fontSize: 28,
                fontWeight: 800,
                opacity: spr(sceneLocal(t5), fps, 12),
              }}
            >
              Type it · start today
            </div>
          </div>
        </AbsoluteFill>
      )}

      <div
        style={{
          position: "absolute",
          bottom: 42,
          left: 0,
          right: 0,
          textAlign: "center",
          color: "rgba(247,250,255,0.34)",
          fontSize: 17,
          fontWeight: 650,
          letterSpacing: 2,
        }}
      >
        DIGPROG · digprog.com
      </div>
    </AbsoluteFill>
  );
};
