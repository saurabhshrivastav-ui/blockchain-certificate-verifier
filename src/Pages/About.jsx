import { memo } from "react";

const About = memo(function About() {
  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2>About CertChain</h2>
        <p>AI-powered certificate verification built on blockchain trust</p>
      </div>

      <div className="card about-card">
        <div className="about-section">
          <h3><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>search</span> What is CertChain?</h3>
          <p>
            CertChain is an intelligent certificate verification platform that combines
            <strong> OCR (Optical Character Recognition)</strong> and
            <strong> AI-powered analysis</strong> to detect fake or forged certificates.
            Simply upload an image or PDF of any certificate, and our system will extract
            the text, analyze it for authenticity indicators, and provide a detailed report.
          </p>
        </div>

        <div className="about-section">
          <h3><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>settings</span> How It Works</h3>
          <div className="about-steps">
            <div className="about-step">
              <span className="about-step-number">1</span>
              <div>
                <h4>Upload</h4>
                <p>Upload a certificate image (JPG, PNG, WEBP) or PDF file</p>
              </div>
            </div>
            <div className="about-step">
              <span className="about-step-number">2</span>
              <div>
                <h4>OCR Extraction</h4>
                <p>Tesseract.js runs entirely in your browser to extract all text from the certificate</p>
              </div>
            </div>
            <div className="about-step">
              <span className="about-step-number">3</span>
              <div>
                <h4>AI Analysis</h4>
                <p>The extracted text is sent to Llama AI for intelligent forensic analysis</p>
              </div>
            </div>
            <div className="about-step">
              <span className="about-step-number">4</span>
              <div>
                <h4>Detailed Report</h4>
                <p>Get a comprehensive verdict with confidence score, red flags, and recommendations</p>
              </div>
            </div>
          </div>
        </div>

        <div className="about-section">
          <h3><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>shield</span> What We Detect</h3>
          <div className="about-grid">
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>spellcheck</span></span>
              <p>Spelling & grammar errors</p>
            </div>
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>account_balance</span></span>
              <p>Fake institution names</p>
            </div>
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>text_fields</span></span>
              <p>Text quality & consistency</p>
            </div>
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>calendar_today</span></span>
              <p>Missing dates or IDs</p>
            </div>
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>flag</span></span>
              <p>Suspicious text patterns</p>
            </div>
            <div className="about-grid-item">
              <span><span className="material-symbols-rounded icon-md" style={{ color: 'var(--color-accent)' }}>draw</span></span>
              <p>Missing signatures or seals</p>
            </div>
          </div>
        </div>

        <div className="about-section">
          <h3><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>build</span> Technology Stack</h3>
          <div className="about-tech">
            <span className="about-tech-badge">React</span>
            <span className="about-tech-badge">Vite</span>
            <span className="about-tech-badge">Tesseract.js (OCR)</span>
            <span className="about-tech-badge">PDF.js</span>
            <span className="about-tech-badge">Groq API</span>
            <span className="about-tech-badge">Llama 3.3 70B</span>
            <span className="about-tech-badge">Blockchain</span>
          </div>
        </div>

        <div className="about-section">
          <h3><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>code</span> Created By</h3>
          <p>
            This website was created by <strong>Ritesh Rawat</strong>.
          </p>
        </div>

        <div className="about-section about-disclaimer">
          <p>
            <span className="material-symbols-rounded icon-sm" style={{ marginRight: '6px', color: 'var(--color-accent)' }}>warning</span> <strong>Disclaimer:</strong> CertChain provides AI-based analysis for informational
            purposes only. Results should not be considered as legal proof. Always verify
            certificates through official issuing authorities.
          </p>
        </div>
      </div>
    </div>
  );
});

export default About;
