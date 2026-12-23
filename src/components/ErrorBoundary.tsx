import { Component, type ReactNode } from "react";

interface State {
  failed: boolean;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("GoLink error:", error);
  }

  reset = () => {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith("golink.session"))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    window.location.hash = "";
    window.location.reload();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div dir="rtl" className="min-h-screen flex items-center justify-center bg-teal-700 p-6">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
          <div className="text-5xl mb-3">🛵</div>
          <h1 className="text-xl font-extrabold text-slate-900">حدث خطأ غير متوقع</h1>
          <p className="mt-2 text-sm text-slate-500">لا تقلق، بياناتك محفوظة. اضغط لإعادة تشغيل التطبيق.</p>
          <button onClick={this.reset} className="mt-5 w-full rounded-2xl bg-teal-700 py-3 font-bold text-white active:scale-95">
            إعادة التشغيل
          </button>
        </div>
      </div>
    );
  }
}
