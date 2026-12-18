import { memo } from "react";
import { Link } from "react-router-dom";

const Home = memo(function Home() {
  return (
    <div className="hero">
      <span className="hero-badge anim-stagger" style={{ animationDelay: "0.1s" }}><span className="material-symbols-rounded icon-sm" style={{ marginRight: '6px' }}>link</span> Powered by Blockchain</span>

      <h1 className="anim-stagger" style={{ animationDelay: "0.2s" }}>Verify Certificates with AI & Blockchain</h1>

      <p className="hero-subtitle anim-stagger" style={{ animationDelay: "0.35s" }}>
        Upload any certificate — our AI scans the text with OCR and detects
        fakes instantly. Tamper-proof verification you can trust.
      </p>

      <div className="hero-actions anim-stagger" style={{ animationDelay: "0.5s" }}>
        <Link to="/verify">
          <button className="btn btn-primary btn-glow"><span className="material-symbols-rounded">search</span> Verify Certificate</button>
        </Link>
        <Link to="/store">
          <button className="btn btn-secondary"><span className="material-symbols-rounded">folder</span> Store Certificates</button>
        </Link>
        <Link to="/about">
          <button className="btn btn-secondary">Learn More</button>
        </Link>
      </div>

      <div className="features">
        <div className="feature-item anim-stagger" style={{ animationDelay: "0.6s" }}>
          <span className="feature-icon"><span className="material-symbols-rounded filled">lock</span></span>
          <h3>Secure</h3>
          <p>Tamper-proof records on the blockchain</p>
        </div>
        <div className="feature-item anim-stagger" style={{ animationDelay: "0.7s" }}>
          <span className="feature-icon"><span className="material-symbols-rounded filled">bolt</span></span>
          <h3>Instant</h3>
          <p>Verify certificates in seconds</p>
        </div>
        <div className="feature-item anim-stagger" style={{ animationDelay: "0.8s" }}>
          <span className="feature-icon"><span className="material-symbols-rounded filled">smart_toy</span></span>
          <h3>AI-Powered</h3>
          <p>OCR + LLM analysis for fraud detection</p>
        </div>
      </div>
    </div>
  );
});

export default Home;
