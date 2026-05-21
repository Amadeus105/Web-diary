const STYLES = `
@keyframes shimmer {
  0%   { background-position: -600px 0; }
  100% { background-position:  600px 0; }
}
.sk {
  background: linear-gradient(
    90deg,
    var(--skeleton-base, rgba(128,128,128,0.12)) 25%,
    var(--skeleton-shine, rgba(128,128,128,0.22)) 50%,
    var(--skeleton-base, rgba(128,128,128,0.12)) 75%
  );
  background-size: 600px 100%;
  animation: shimmer 1.4s infinite linear;
  border-radius: 8px;
}
`;

const S = ({ w = "100%", h = "16px", r = "8px", style = {} }) => (
  <div className="sk" style={{ width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />
);

/* ── Card skeleton (for grid items) ── */
export const CardSkeleton = () => (
  <div style={{
    borderRadius: "16px",
    border: "1px solid var(--block-border)",
    background: "var(--block-bg)",
    overflow: "hidden",
  }}>
    <S h="130px" r="0" />
    <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "7px" }}>
      <S h="13px" w="80%" />
      <S h="11px" w="45%" />
    </div>
  </div>
);

/* ── Grid of card skeletons ── */
export const CardGridSkeleton = ({ count = 6 }) => (
  <>
    <style>{STYLES}</style>
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
      gap: "12px",
    }}>
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  </>
);

/* ── Stat pill skeleton ── */
export const StatPillSkeleton = () => (
  <>
    <style>{STYLES}</style>
    <div style={{
      background: "var(--block-bg)",
      borderRadius: "16px",
      border: "1px solid var(--block-border)",
      padding: "18px 22px",
      display: "flex", alignItems: "center", gap: "14px",
    }}>
      <S w="44px" h="44px" r="12px" />
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
        <S h="24px" w="50px" />
        <S h="12px" w="80px" />
      </div>
    </div>
  </>
);

/* ── ChromaGrid placeholder (3 cards in a row) ── */
export const ChromaGridSkeleton = ({ columns = 3 }) => (
  <>
    <style>{STYLES}</style>
    <div style={{
      display: "grid",
      gridTemplateColumns: `repeat(${columns}, 1fr)`,
      gap: "10px",
    }}>
      {Array.from({ length: columns * 2 }).map((_, i) => (
        <div key={i} style={{
          borderRadius: "12px",
          border: "1px solid var(--block-border)",
          overflow: "hidden",
        }}>
          <S h="100px" r="0" />
          <div style={{ padding: "8px", display: "flex", flexDirection: "column", gap: "5px" }}>
            <S h="11px" w="75%" />
            <S h="10px" w="50%" />
          </div>
        </div>
      ))}
    </div>
  </>
);

/* ── Profile header skeleton ── */
export const ProfileHeaderSkeleton = () => (
  <>
    <style>{STYLES}</style>
    <div style={{
      background: "var(--block-bg)",
      borderRadius: "20px",
      border: "1px solid var(--block-border)",
      padding: "28px",
      marginBottom: "20px",
      display: "flex", alignItems: "flex-start", gap: "20px",
    }}>
      <S w="80px" h="80px" r="50%" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
        <S h="24px" w="200px" />
        <S h="14px" w="140px" />
        <div style={{ display: "flex", gap: "12px", marginTop: "4px" }}>
          <S h="20px" w="60px" />
          <S h="20px" w="60px" />
          <S h="20px" w="60px" />
        </div>
      </div>
    </div>
  </>
);

/* ── Activity feed skeleton ── */
export const ActivitySkeleton = ({ count = 3 }) => (
  <>
    <style>{STYLES}</style>
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{
          background: "var(--block-bg)",
          borderRadius: "16px",
          border: "1px solid var(--block-border)",
          overflow: "hidden",
        }}>
          <S h="60px" r="0" />
          <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <S h="12px" w="60px" />
            <S h="13px" w="85%" />
            <S h="11px" w="50%" />
          </div>
        </div>
      ))}
    </div>
  </>
);

export default S;
