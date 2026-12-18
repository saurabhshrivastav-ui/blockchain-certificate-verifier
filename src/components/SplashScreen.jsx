import { useState, useEffect, memo } from "react";

/**
 * Animated splash / intro screen.
 * Shows a blockchain-themed loading animation, then fades out
 * and calls `onFinished` so the parent can unmount it.
 */
const SplashScreen = memo(function SplashScreen({ onFinished }) {
  const [phase, setPhase] = useState("enter"); // enter → hold → exit

  useEffect(() => {
    // After entrance animations finish, hold briefly then exit
    const holdTimer = setTimeout(() => setPhase("exit"), 2400);
    const doneTimer = setTimeout(() => onFinished(), 3200);
    return () => {
      clearTimeout(holdTimer);
      clearTimeout(doneTimer);
    };
  }, [onFinished]);

  return (
    <div className={`splash splash--${phase}`}>
      {/* Background grid / subtle pattern */}
      <div className="splash__grid" />

      {/* Animated chain links ring */}
      <div className="splash__ring">
        {[...Array(8)].map((_, i) => (
          <span
            key={i}
            className="splash__ring-dot"
            style={{ "--i": i }}
          />
        ))}
      </div>

      {/* Central icon + wordmark */}
      <div className="splash__center">
        <div className="splash__icon">
          <span className="material-symbols-rounded filled">link</span>
        </div>
        <h1 className="splash__title">CertChain</h1>
        <p className="splash__tagline">AI-Powered Blockchain Certificate Verification</p>
      </div>

      {/* Bottom loading bar */}
      <div className="splash__loader">
        <div className="splash__loader-bar" />
      </div>
    </div>
  );
});

export default SplashScreen;
