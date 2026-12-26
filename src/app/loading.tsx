export default function AppLoading() {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card fallback-loading" role="status" aria-live="polite">
        <span className="fallback-spinner" aria-hidden="true" />
        <p>Memuat Jalantara…</p>
      </div>
    </main>
  );
}
