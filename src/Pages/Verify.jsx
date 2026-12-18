import { useState, useRef, useEffect, useCallback, memo } from "react";
import { analyzeCertificate } from "../services/aiCertificateAnalyzer";

const Verify = memo(function Verify() {
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState("");
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(""); // "ocr" | "ai"
  const [ocrProgress, setOcrProgress] = useState(0);
  const [stageText, setStageText] = useState("");
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [showRawText, setShowRawText] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  // Pick up file passed from Store page
  useEffect(() => {
    const raw = sessionStorage.getItem("certchain_scan_file");
    if (raw) {
      sessionStorage.removeItem("certchain_scan_file");
      try {
        const { name, type, data } = JSON.parse(raw);
        fetch(data)
          .then((r) => r.blob())
          .then((blob) => {
            const f = new File([blob], name, { type });
            setFile(f);
          });
      } catch {
        // ignore
      }
    }
  }, []);

  const handleVerify = async () => {
    setError("");
    setAiAnalysis(null);
    setShowRawText(false);

    // If a file is uploaded, use OCR + AI analysis
    if (file) {
      setLoading(true);
      setLoadingStage("ocr");
      setOcrProgress(0);
      setResult("");
      try {
        const analysis = await analyzeCertificate(
          file,
          (progress) => {
            setOcrProgress(progress);
          },
          (stage) => {
            setStageText(stage);
            if (stage === "AI analyzing extracted text...") {
              setLoadingStage("ai");
            }
          }
        );
        setAiAnalysis(analysis);

        if (analysis.verdict === "LIKELY_AUTHENTIC") {
          setResult("valid");
        } else if (analysis.verdict === "LIKELY_FAKE") {
          setResult("invalid");
        } else if (analysis.verdict === "SUSPICIOUS") {
          setResult("suspicious");
        } else {
          setResult("unknown");
        }
      } catch (err) {
        setError(err.message);
        setResult("");
      } finally {
        setLoading(false);
        setLoadingStage("");
        setOcrProgress(0);
        setStageText("");
      }
      return;
    }

    // Fallback: verify by certificate ID
    if (certId) {
      if (certId === "12345") {
        setResult("valid");
      } else {
        setResult("invalid");
      }
    }
  };

  const handleFile = (selectedFile) => {
    if (selectedFile) {
      setFile(selectedFile);
      setAiAnalysis(null);
      setResult("");
      setError("");
    }
  };

  const handleFileChange = (e) => {
    handleFile(e.target.files[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    handleFile(droppedFile);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragging(false);
  };

  const removeFile = () => {
    setFile(null);
    setAiAnalysis(null);
    setResult("");
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const getFileIcon = (type) => {
    if (type.startsWith("image/")) return <span className="material-symbols-rounded">image</span>;
    if (type === "application/pdf") return <span className="material-symbols-rounded">description</span>;
    if (type.includes("word") || type.includes("document")) return <span className="material-symbols-rounded">edit_note</span>;
    return <span className="material-symbols-rounded">attach_file</span>;
  };

  const getVerdictInfo = (verdict) => {
    switch (verdict) {
      case "LIKELY_AUTHENTIC":
        return { emoji: <span className="material-symbols-rounded filled">check_circle</span>, label: "Likely Authentic", className: "verdict-authentic" };
      case "LIKELY_FAKE":
        return { emoji: <span className="material-symbols-rounded filled">cancel</span>, label: "Likely Fake", className: "verdict-fake" };
      case "SUSPICIOUS":
        return { emoji: <span className="material-symbols-rounded filled">warning</span>, label: "Suspicious", className: "verdict-suspicious" };
      default:
        return { emoji: <span className="material-symbols-rounded filled">help</span>, label: "Unable to Determine", className: "verdict-unknown" };
    }
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2>Verify Certificate</h2>
        <p>Upload a certificate to analyze its authenticity using AI</p>
      </div>

      <div className="card">
        <div className="form-group">
          <label htmlFor="certId">Certificate ID</label>
          <input
            id="certId"
            type="text"
            placeholder="e.g. 12345"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
          />
        </div>

        <div className="divider">
          <span className="divider-text">OR</span>
        </div>

        <div className="form-group">
          <label>Upload Certificate for AI Analysis</label>
          <div
            className={`upload-zone ${dragging ? "upload-zone-active" : ""} ${file ? "upload-zone-has-file" : ""}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => !file && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,application/pdf"
              onChange={handleFileChange}
              className="upload-input"
            />

            {file ? (
              <div className="upload-preview">
                <div className="upload-file-info">
                  <span className="upload-file-icon">{getFileIcon(file.type)}</span>
                  <div className="upload-file-details">
                    <span className="upload-file-name">{file.name}</span>
                    <span className="upload-file-size">{formatFileSize(file.size)}</span>
                  </div>
                </div>
                <button
                  className="upload-remove"
                  onClick={(e) => { e.stopPropagation(); removeFile(); }}
                  aria-label="Remove file"
                >
                  ✕
                </button>
              </div>
            ) : (
              <div className="upload-placeholder">
                <span className="upload-icon"><span className="material-symbols-rounded icon-xl" style={{ color: 'var(--color-accent)' }}>smart_toy</span></span>
                <p className="upload-text">
                  Drag & drop your certificate here, or <span className="upload-browse">browse</span>
                </p>
                <p className="upload-hint">Images (JPG, PNG, WEBP) or PDF — AI will analyze authenticity</p>
              </div>
            )}
          </div>
        </div>

        <button
          className="btn btn-primary btn-full"
          onClick={handleVerify}
          disabled={loading || (!file && !certId)}
        >
          {loading ? (
            <>
              <span className="spinner"></span>
              {loadingStage === "ai"
                ? "AI Analyzing..."
                : stageText || `Running OCR... ${ocrProgress}%`}
            </>
          ) : (
            file ? <><span className="material-symbols-rounded icon-sm">search</span> Scan & Analyze with OCR + AI</> : "Verify Certificate"
          )}
        </button>

        {/* OCR Progress Bar */}
        {loading && (
          <div className="ocr-progress-section fade-in">
            <div className="ocr-stage-indicator">
              <div className={`ocr-stage ${loadingStage !== "ai" ? "active" : "done"}`}>
                <span className="ocr-stage-icon">{loadingStage === "ai" ? <span className="material-symbols-rounded filled" style={{color: '#22c55e'}}>check_circle</span> : <span className="material-symbols-rounded">hourglass_empty</span>}</span>
                <span>OCR Text Extraction</span>
              </div>
              <div className="ocr-stage-arrow">→</div>
              <div className={`ocr-stage ${loadingStage === "ai" ? "active" : ""}`}>
                <span className="ocr-stage-icon">{loadingStage === "ai" ? <span className="material-symbols-rounded">hourglass_empty</span> : <span className="material-symbols-rounded">radio_button_unchecked</span>}</span>
                <span>AI Analysis</span>
              </div>
            </div>
            {stageText && (
              <p className="ocr-stage-text">{stageText}</p>
            )}
            {loadingStage !== "ai" && (
              <div className="ocr-progress-bar">
                <div className="ocr-progress-fill" style={{ width: `${ocrProgress}%` }}></div>
              </div>
            )}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="result result-invalid">
            <p><span className="material-symbols-rounded icon-sm" style={{ marginRight: '4px', color: 'var(--color-accent)' }}>warning</span> {error}</p>
          </div>
        )}

        {/* Simple ID-based result (no AI) */}
        {result && !aiAnalysis && !error && (
          <div className={`result ${result === "valid" ? "result-valid" : "result-invalid"}`}>
            {result === "valid"
              ? <><span className="material-symbols-rounded filled" style={{color: '#22c55e', marginRight: '6px'}}>check_circle</span> Certificate is VALID</>
              : <><span className="material-symbols-rounded filled" style={{color: '#ef4444', marginRight: '6px'}}>cancel</span> Certificate is INVALID</>}
          </div>
        )}

        {/* AI Analysis Results */}
        {aiAnalysis && (
          <div className="ai-results fade-in">
            {/* Verdict Banner */}
            <div className={`ai-verdict ${getVerdictInfo(aiAnalysis.verdict).className}`}>
              <span className="ai-verdict-emoji">
                {getVerdictInfo(aiAnalysis.verdict).emoji}
              </span>
              <div className="ai-verdict-text">
                <h3>{getVerdictInfo(aiAnalysis.verdict).label}</h3>
                <p>Confidence: {aiAnalysis.confidenceScore}%</p>
              </div>
              <div className="ai-confidence-bar">
                <div
                  className="ai-confidence-fill"
                  style={{ width: `${aiAnalysis.confidenceScore}%` }}
                ></div>
              </div>
            </div>

            {/* Certificate Info */}
            <div className="ai-section">
              <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>assignment</span> Certificate Information</h4>
              <div className="ai-info-grid">
                <div className="ai-info-item">
                  <span className="ai-info-label">Type</span>
                  <span className="ai-info-value">{aiAnalysis.certificateType || "N/A"}</span>
                </div>
                {aiAnalysis.holderInfo?.name && aiAnalysis.holderInfo.name !== "Unknown" && (
                  <div className="ai-info-item">
                    <span className="ai-info-label">Holder</span>
                    <span className="ai-info-value">{aiAnalysis.holderInfo.name}</span>
                  </div>
                )}
                {aiAnalysis.holderInfo?.course_or_program && aiAnalysis.holderInfo.course_or_program !== "Unknown" && (
                  <div className="ai-info-item">
                    <span className="ai-info-label">Course / Program</span>
                    <span className="ai-info-value">{aiAnalysis.holderInfo.course_or_program}</span>
                  </div>
                )}
                {aiAnalysis.holderInfo?.date_issued && aiAnalysis.holderInfo.date_issued !== "Unknown" && (
                  <div className="ai-info-item">
                    <span className="ai-info-label">Date Issued</span>
                    <span className="ai-info-value">{aiAnalysis.holderInfo.date_issued}</span>
                  </div>
                )}
                {aiAnalysis.holderInfo?.certificate_id && aiAnalysis.holderInfo.certificate_id !== "Unknown" && (
                  <div className="ai-info-item">
                    <span className="ai-info-label">Certificate ID</span>
                    <span className="ai-info-value">{aiAnalysis.holderInfo.certificate_id}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Issuer Info */}
            {aiAnalysis.issuerInfo && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>account_balance</span> Issuer Details</h4>
                <div className="ai-info-grid">
                  {aiAnalysis.issuerInfo.organization && aiAnalysis.issuerInfo.organization !== "Unknown" && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Organization</span>
                      <span className="ai-info-value">{aiAnalysis.issuerInfo.organization}</span>
                    </div>
                  )}
                  <div className="ai-info-item">
                    <span className="ai-info-label">Document Checks</span>
                    <span className="ai-info-value ai-features">
                      {aiAnalysis.issuerInfo.officialLanguage && <span className="ai-badge ai-badge-green">Official Language ✓</span>}
                      {aiAnalysis.issuerInfo.hasSerialOrId && <span className="ai-badge ai-badge-green">Has ID/Serial ✓</span>}
                      {aiAnalysis.issuerInfo.hasDateInfo && <span className="ai-badge ai-badge-green">Has Date ✓</span>}
                      {!aiAnalysis.issuerInfo.officialLanguage && <span className="ai-badge ai-badge-red">Informal Language</span>}
                      {!aiAnalysis.issuerInfo.hasSerialOrId && <span className="ai-badge ai-badge-red">No ID/Serial</span>}
                      {!aiAnalysis.issuerInfo.hasDateInfo && <span className="ai-badge ai-badge-red">No Date</span>}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* OCR Text Quality */}
            {aiAnalysis.ocrAnalysis && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>text_fields</span> OCR Text Analysis</h4>
                <div className="ai-info-grid">
                  <div className="ai-info-item">
                    <span className="ai-info-label">Text Quality</span>
                    <span className="ai-info-value">
                      <span className={`ai-badge ${aiAnalysis.ocrAnalysis.textQuality === "HIGH" ? "ai-badge-green" : aiAnalysis.ocrAnalysis.textQuality === "MEDIUM" ? "ai-badge-yellow" : "ai-badge-red"}`}>
                        {aiAnalysis.ocrAnalysis.textQuality}
                      </span>
                    </span>
                  </div>
                  {aiAnalysis.ocrConfidence !== undefined && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">OCR Confidence</span>
                      <span className="ai-info-value">{aiAnalysis.ocrConfidence.toFixed(1)}%</span>
                    </div>
                  )}
                  {aiAnalysis.ocrWordCount !== undefined && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Words Detected</span>
                      <span className="ai-info-value">{aiAnalysis.ocrWordCount} words / {aiAnalysis.ocrLineCount} lines</span>
                    </div>
                  )}
                  {aiAnalysis.ocrPages > 1 && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Pages Scanned</span>
                      <span className="ai-info-value">
                        {aiAnalysis.ocrPages} pages
                        {aiAnalysis.totalPdfPages > aiAnalysis.ocrPages
                          ? ` (of ${aiAnalysis.totalPdfPages} total)`
                          : ""}
                      </span>
                    </div>
                  )}
                  {aiAnalysis.ocrAnalysis.textQualityNote && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Note</span>
                      <span className="ai-info-value">{aiAnalysis.ocrAnalysis.textQualityNote}</span>
                    </div>
                  )}
                </div>
                {aiAnalysis.ocrAnalysis.spellingErrors?.length > 0 && (
                  <div className="ai-indicators" style={{ marginTop: "var(--space-3)" }}>
                    <p className="ai-indicator-label negative">Spelling Errors Found</p>
                    <ul className="ai-indicator-list">
                      {aiAnalysis.ocrAnalysis.spellingErrors.map((err, i) => (
                        <li key={i} className="ai-indicator-item negative"><span><span className="material-symbols-rounded icon-sm">spellcheck</span></span> {err}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiAnalysis.ocrAnalysis.suspiciousPatterns?.length > 0 && (
                  <div className="ai-indicators" style={{ marginTop: "var(--space-3)" }}>
                    <p className="ai-indicator-label negative">Suspicious Patterns</p>
                    <ul className="ai-indicator-list">
                      {aiAnalysis.ocrAnalysis.suspiciousPatterns.map((p, i) => (
                        <li key={i} className="ai-indicator-item negative"><span><span className="material-symbols-rounded icon-sm">flag</span></span> {p}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Extracted Fields */}
            {aiAnalysis.extractedFields && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>article</span> Extracted Certificate Fields</h4>
                <div className="ai-info-grid">
                  {aiAnalysis.extractedFields.title && aiAnalysis.extractedFields.title !== "Unknown" && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Title</span>
                      <span className="ai-info-value">{aiAnalysis.extractedFields.title}</span>
                    </div>
                  )}
                  {aiAnalysis.extractedFields.signatures?.length > 0 && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Signatories</span>
                      <span className="ai-info-value">{aiAnalysis.extractedFields.signatures.join(", ")}</span>
                    </div>
                  )}
                  {aiAnalysis.extractedFields.dates?.length > 0 && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Dates Found</span>
                      <span className="ai-info-value">{aiAnalysis.extractedFields.dates.join(", ")}</span>
                    </div>
                  )}
                  {aiAnalysis.extractedFields.identifiers?.length > 0 && (
                    <div className="ai-info-item">
                      <span className="ai-info-label">Identifiers</span>
                      <span className="ai-info-value">{aiAnalysis.extractedFields.identifiers.join(", ")}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Authenticity Indicators */}
            {aiAnalysis.authenticityIndicators && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>verified_user</span> Authenticity Indicators</h4>
                {aiAnalysis.authenticityIndicators.positive?.length > 0 && (
                  <div className="ai-indicators">
                    <p className="ai-indicator-label positive">Positive Signals</p>
                    <ul className="ai-indicator-list">
                      {aiAnalysis.authenticityIndicators.positive.map((item, i) => (
                        <li key={i} className="ai-indicator-item positive">
                          <span><span className="material-symbols-rounded icon-sm" style={{color: '#22c55e'}}>check_circle</span></span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiAnalysis.authenticityIndicators.negative?.length > 0 && (
                  <div className="ai-indicators">
                    <p className="ai-indicator-label negative">Red Flags</p>
                    <ul className="ai-indicator-list">
                      {aiAnalysis.authenticityIndicators.negative.map((item, i) => (
                        <li key={i} className="ai-indicator-item negative">
                          <span><span className="material-symbols-rounded icon-sm">flag</span></span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Detailed Analysis */}
            {aiAnalysis.detailedAnalysis && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>analytics</span> Detailed Analysis</h4>
                <p className="ai-analysis-text">{aiAnalysis.detailedAnalysis}</p>
              </div>
            )}

            {/* Recommendations */}
            {aiAnalysis.recommendations?.length > 0 && (
              <div className="ai-section">
                <h4><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>lightbulb</span> Recommendations</h4>
                <ul className="ai-recommendations">
                  {aiAnalysis.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Raw OCR Text (collapsible) */}
            {aiAnalysis.ocrRawText && (
              <div className="ai-section">
                <button
                  className="ocr-toggle-btn"
                  onClick={() => setShowRawText(!showRawText)}
                >
                  <h4 style={{ margin: 0 }}><span className="material-symbols-rounded icon-md" style={{ marginRight: '8px', color: 'var(--color-accent)' }}>text_fields</span> {showRawText ? "Hide" : "Show"} Raw OCR Text</h4>
                  <span className="ocr-toggle-arrow">{showRawText ? "▲" : "▼"}</span>
                </button>
                {showRawText && (
                  <pre className="ocr-raw-text">{aiAnalysis.ocrRawText}</pre>
                )}
              </div>
            )}

            <p className="ai-disclaimer">
              <span className="material-symbols-rounded icon-sm" style={{ marginRight: '6px', color: 'var(--color-accent)' }}>warning</span> This AI analysis is for informational purposes only. Always verify certificates through official channels.
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

export default Verify;
