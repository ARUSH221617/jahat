export default function Loading() {
  return (
    <div
      className="student-loading"
      role="status"
      aria-label="در حال دریافت اطلاعات"
    >
      <div
        className="pulse"
        aria-hidden="true"
        style={{ inlineSize: "min(56%, 320px)", blockSize: 34 }}
      />
      <div
        className="pulse"
        aria-hidden="true"
        style={{ blockSize: "clamp(150px, 27vw, 260px)" }}
      />
      <div className="tiles" aria-hidden="true">
        <div className="pulse" style={{ blockSize: 108 }} />
        <div className="pulse" style={{ blockSize: 108 }} />
      </div>
    </div>
  );
}
