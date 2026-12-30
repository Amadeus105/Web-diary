import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    // Для украшений: сломались, значит просто не показываем
    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <div style={{
        display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", minHeight:"60vh",
        padding:"40px 20px", textAlign:"center",
      }}>
        <div style={{ fontSize:"56px", marginBottom:"16px" }}>😵</div>
        <h2 style={{
          color:"var(--text-color)", fontWeight:"800",
          fontSize:"22px", margin:"0 0 10px",
        }}>
          Что-то пошло не так
        </h2>
        <p style={{
          color:"var(--text-color)", opacity:0.45,
          fontSize:"14px", margin:"0 0 24px", maxWidth:"400px",
        }}>
          Произошла неожиданная ошибка. Попробуй обновить страницу.
        </p>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding:"10px 24px", borderRadius:"12px", border:"none",
            background:"linear-gradient(135deg,#7c3aed,#5b21b6)",
            color:"white", fontWeight:"700", fontSize:"14px",
            cursor:"pointer",
          }}
        >
          🔄 Обновить страницу
        </button>
        {process.env.NODE_ENV === "development" && (
          <pre style={{
            marginTop:"24px", padding:"16px", borderRadius:"10px",
            background:"rgba(239,68,68,0.08)", border:"1px solid rgba(239,68,68,0.2)",
            color:"#ef4444", fontSize:"11px", textAlign:"left",
            maxWidth:"600px", overflow:"auto",
          }}>
            {this.state.error?.toString()}
          </pre>
        )}
      </div>
    );
  }
}

export default ErrorBoundary;
