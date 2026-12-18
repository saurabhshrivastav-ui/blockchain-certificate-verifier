import { useState, useRef, useEffect, useCallback, useMemo, memo } from "react";
import { useNavigate } from "react-router-dom";
import {
  saveCert,
  getAllCerts,
  deleteCert,
  clearAllCerts,
  getStorageEstimate,
  migrateLegacyStorage,
} from "../services/certDB";
import { getDeviceId, getDeviceInfo } from "../services/deviceInfo";

const Store = memo(function Store() {
  const [certs, setCerts] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [viewCert, setViewCert] = useState(null);
  const [viewUrl, setViewUrl] = useState(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest"); // newest | oldest | name | size
  const [loading, setLoading] = useState(true);
  const [storageInfo, setStorageInfo] = useState({ usage: 0, quota: 0 });
  const [showDevicePanel, setShowDevicePanel] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  const deviceId = getDeviceId();
  const deviceInfo = getDeviceInfo();

  // --- Load certificates + migrate legacy data on mount ---
  const refreshCerts = useCallback(async () => {
    const all = await getAllCerts();
    setCerts(all);
    const est = await getStorageEstimate();
    setStorageInfo(est);
  }, []);

  useEffect(() => {
    (async () => {
      await migrateLegacyStorage();
      await refreshCerts();
      setLoading(false);
    })();
  }, [refreshCerts]);

  // --- Add certificate to IndexedDB ---
  const addCertificate = async (file) => {
    const newCert = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name: file.name,
      type: file.type,
      size: file.size,
      blob: file, // store the raw File/Blob — no base64
      uploadedAt: new Date().toISOString(),
    };
    await saveCert(newCert);
    await refreshCerts();
  };

  const handleFiles = (files) => {
    Array.from(files).forEach((file) => {
      if (file.type.startsWith("image/") || file.type === "application/pdf") {
        addCertificate(file);
      }
    });
  };

  const handleFileChange = (e) => {
    handleFiles(e.target.files);
    e.target.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragging(false);
  };

  const removeCert = async (id) => {
    await deleteCert(id);
    if (viewCert?.id === id) closeViewer();
    await refreshCerts();
  };

  const handleClearAll = async () => {
    await clearAllCerts();
    setConfirmClear(false);
    closeViewer();
    await refreshCerts();
  };

  // --- Viewer helpers (create object URL from blob) ---
  const openViewer = (cert) => {
    if (viewUrl) URL.revokeObjectURL(viewUrl);
    const url = URL.createObjectURL(cert.blob);
    setViewCert(cert);
    setViewUrl(url);
  };

  const closeViewer = () => {
    if (viewUrl) URL.revokeObjectURL(viewUrl);
    setViewCert(null);
    setViewUrl(null);
  };

  // --- Scan: pass file to Verify page ---
  const scanCert = (cert) => {
    const reader = new FileReader();
    reader.onload = () => {
      sessionStorage.setItem(
        "certchain_scan_file",
        JSON.stringify({
          name: cert.name,
          type: cert.type,
          data: reader.result,
        })
      );
      navigate("/verify");
    };
    reader.readAsDataURL(cert.blob);
  };

  // --- Helpers ---
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  };

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const getFileIcon = (type) => {
    if (type.startsWith("image/")) return <span className="material-symbols-rounded">image</span>;
    if (type === "application/pdf") return <span className="material-symbols-rounded">description</span>;
    return <span className="material-symbols-rounded">attach_file</span>;
  };

  const totalStoredSize = certs.reduce((sum, c) => sum + c.size, 0);

  const storagePercent =
    storageInfo.quota > 0
      ? Math.min(((storageInfo.usage / storageInfo.quota) * 100), 100).toFixed(1)
      : 0;

  // --- Sorting (memoized to avoid re-sorting on every render) ---
  const sortedCerts = useMemo(() => [...certs].sort((a, b) => {
    switch (sortBy) {
      case "oldest":
        return new Date(a.uploadedAt) - new Date(b.uploadedAt);
      case "name":
        return a.name.localeCompare(b.name);
      case "size":
        return b.size - a.size;
      default: // newest
        return new Date(b.uploadedAt) - new Date(a.uploadedAt);
    }
  }), [certs, sortBy]);

  const filtered = useMemo(() => sortedCerts.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  ), [sortedCerts, search]);

  // --- Thumbnail URL cache ---
  const [thumbUrls, setThumbUrls] = useState({});
  useEffect(() => {
    const urls = {};
    certs.forEach((c) => {
      if (c.type.startsWith("image/") && c.blob) {
        urls[c.id] = URL.createObjectURL(c.blob);
      }
    });
    setThumbUrls(urls);
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  }, [certs]);

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="page-header">
          <h2>Certificate Store</h2>
          <p>Loading your certificates…</p>
        </div>
        <div className="card store-card" style={{ textAlign: "center", padding: "var(--space-12)" }}>
          <span className="spinner" style={{ width: 32, height: 32 }}></span>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2>Certificate Store</h2>
        <p>Securely stored on this device — your certificates never leave your browser</p>
      </div>

      {/* ===== Device Info Bar ===== */}
      <div className="store-device-bar">
        <div className="store-device-bar-left">
          <span className="material-symbols-rounded filled" style={{ color: "var(--color-accent)", fontSize: 20 }}>devices</span>
          <div className="store-device-bar-info">
            <span className="store-device-label">{deviceInfo.deviceType}</span>
            <span className="store-device-id">ID: {deviceId}</span>
          </div>
        </div>
        <div className="store-device-bar-right">
          <button
            className="store-device-toggle"
            onClick={() => setShowDevicePanel(!showDevicePanel)}
            title="Show device details"
          >
            <span className="material-symbols-rounded icon-sm">{showDevicePanel ? "expand_less" : "expand_more"}</span>
          </button>
        </div>
      </div>

      {/* Expandable device details panel */}
      {showDevicePanel && (
        <div className="store-device-panel anim-stagger" style={{ animationDelay: "0.05s" }}>
          <div className="store-device-grid">
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>web</span>
              <div>
                <span className="store-device-item-label">Browser</span>
                <span className="store-device-item-value">{deviceInfo.browser}</span>
              </div>
            </div>
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>computer</span>
              <div>
                <span className="store-device-item-label">Operating System</span>
                <span className="store-device-item-value">{deviceInfo.os}</span>
              </div>
            </div>
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>aspect_ratio</span>
              <div>
                <span className="store-device-item-label">Screen Resolution</span>
                <span className="store-device-item-value">{deviceInfo.resolution}</span>
              </div>
            </div>
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>schedule</span>
              <div>
                <span className="store-device-item-label">Timezone</span>
                <span className="store-device-item-value">{deviceInfo.timezone}</span>
              </div>
            </div>
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>memory</span>
              <div>
                <span className="store-device-item-label">CPU Cores</span>
                <span className="store-device-item-value">{deviceInfo.cores}</span>
              </div>
            </div>
            <div className="store-device-item">
              <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>language</span>
              <div>
                <span className="store-device-item-label">Language</span>
                <span className="store-device-item-value">{deviceInfo.language}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== Storage Stats ===== */}
      <div className="store-stats-bar">
        <div className="store-stat">
          <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>folder</span>
          <span>{certs.length} certificate{certs.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="store-stat">
          <span className="material-symbols-rounded icon-sm" style={{ color: "var(--color-accent)" }}>database</span>
          <span>{formatFileSize(totalStoredSize)} used</span>
        </div>
        {storageInfo.quota > 0 && (
          <div className="store-stat store-stat-bar-wrap">
            <div className="store-stat-bar">
              <div
                className="store-stat-bar-fill"
                style={{ width: `${storagePercent}%` }}
              />
            </div>
            <span className="store-stat-bar-label">{storagePercent}% of {formatFileSize(storageInfo.quota)}</span>
          </div>
        )}
        {certs.length > 0 && (
          <button
            className="store-clear-btn"
            onClick={() => setConfirmClear(true)}
            title="Clear all certificates"
          >
            <span className="material-symbols-rounded icon-sm">delete_sweep</span>
          </button>
        )}
      </div>

      {/* ===== Main Card ===== */}
      <div className="card store-card">
        {/* Upload area */}
        <div
          className={`store-upload-zone ${dragging ? "store-upload-active" : ""}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,application/pdf"
            multiple
            onChange={handleFileChange}
            className="upload-input"
          />
          <div className="store-upload-content">
            <span className="store-upload-icon">
              <span className="material-symbols-rounded icon-2xl" style={{ color: "var(--color-accent)" }}>cloud_upload</span>
            </span>
            <h3>Upload Certificates</h3>
            <p>Drag & drop files here or click to browse</p>
            <span className="store-upload-formats">JPG, PNG, WEBP, PDF — Stored locally via IndexedDB</span>
          </div>
        </div>

        {/* Search & Sort toolbar */}
        {certs.length > 0 && (
          <div className="store-toolbar">
            <div className="store-search">
              <span className="store-search-icon">
                <span className="material-symbols-rounded icon-sm">search</span>
              </span>
              <input
                type="text"
                placeholder="Search certificates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="store-sort">
              <span className="material-symbols-rounded icon-sm" style={{ opacity: 0.6 }}>sort</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name A–Z</option>
                <option value="size">Largest First</option>
              </select>
            </div>
          </div>
        )}

        {/* Certificate grid */}
        {certs.length === 0 ? (
          <div className="store-empty">
            <span className="store-empty-icon">
              <span className="material-symbols-rounded icon-2xl" style={{ color: "var(--color-accent)" }}>folder_open</span>
            </span>
            <h3>No certificates stored yet</h3>
            <p>Upload your certificates above to get started.<br/>Files are stored securely in your browser — they never leave this device.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="store-empty">
            <span className="store-empty-icon">
              <span className="material-symbols-rounded icon-2xl" style={{ color: "var(--color-accent)" }}>search_off</span>
            </span>
            <h3>No matching certificates</h3>
            <p>Try a different search term</p>
          </div>
        ) : (
          <div className="store-grid">
            {filtered.map((cert) => (
              <div key={cert.id} className="store-cert-card">
                <div className="store-cert-preview" onClick={() => openViewer(cert)}>
                  {cert.type.startsWith("image/") && thumbUrls[cert.id] ? (
                    <img src={thumbUrls[cert.id]} alt={cert.name} />
                  ) : (
                    <div className="store-cert-pdf-icon">
                      <span className="material-symbols-rounded icon-xl" style={{ color: "var(--color-accent)" }}>description</span>
                    </div>
                  )}
                </div>
                <div className="store-cert-info">
                  <div className="store-cert-name" title={cert.name}>
                    <span className="store-cert-type-icon">{getFileIcon(cert.type)}</span>
                    {cert.name}
                  </div>
                  <div className="store-cert-meta">
                    <span>{formatFileSize(cert.size)}</span>
                    <span>{formatDate(cert.uploadedAt)}</span>
                  </div>
                </div>
                <div className="store-cert-actions">
                  <button className="store-btn store-btn-scan" onClick={() => scanCert(cert)} title="Scan & Verify">
                    <span className="material-symbols-rounded icon-sm">search</span> Scan
                  </button>
                  <button className="store-btn store-btn-view" onClick={() => openViewer(cert)} title="View">
                    <span className="material-symbols-rounded icon-sm">visibility</span> View
                  </button>
                  <button className="store-btn store-btn-delete" onClick={() => removeCert(cert.id)} title="Delete">
                    <span className="material-symbols-rounded icon-sm">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        {certs.length > 0 && (
          <div className="store-footer">
            <span className="material-symbols-rounded icon-sm" style={{ marginRight: 4, opacity: 0.5 }}>lock</span>
            {certs.length} certificate{certs.length !== 1 ? "s" : ""} · stored locally on device {deviceId}
          </div>
        )}
      </div>

      {/* ===== View modal ===== */}
      {viewCert && viewUrl && (
        <div className="store-modal-overlay" onClick={closeViewer}>
          <div className="store-modal" onClick={(e) => e.stopPropagation()}>
            <div className="store-modal-header">
              <h3>{viewCert.name}</h3>
              <button className="store-modal-close" onClick={closeViewer}>✕</button>
            </div>
            <div className="store-modal-body">
              {viewCert.type.startsWith("image/") ? (
                <img src={viewUrl} alt={viewCert.name} />
              ) : (
                <iframe src={viewUrl} title={viewCert.name} className="store-modal-pdf" />
              )}
            </div>
            <div className="store-modal-footer">
              <button
                className="store-btn store-btn-scan"
                onClick={() => {
                  closeViewer();
                  scanCert(viewCert);
                }}
              >
                <span className="material-symbols-rounded icon-sm">search</span> Scan & Verify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Confirm clear modal ===== */}
      {confirmClear && (
        <div className="store-modal-overlay" onClick={() => setConfirmClear(false)}>
          <div className="store-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <span className="material-symbols-rounded" style={{ fontSize: 48, color: "var(--color-error)", marginBottom: 8 }}>warning</span>
            <h3>Clear All Certificates?</h3>
            <p>This will permanently delete {certs.length} certificate{certs.length !== 1 ? "s" : ""} from this device. This action cannot be undone.</p>
            <div className="store-confirm-actions">
              <button className="btn btn-secondary" onClick={() => setConfirmClear(false)}>Cancel</button>
              <button className="store-btn store-btn-delete" style={{ flex: "none", padding: "var(--space-3) var(--space-6)" }} onClick={handleClearAll}>
                <span className="material-symbols-rounded icon-sm">delete_forever</span> Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default Store;
