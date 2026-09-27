import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import Layout from "@/components/Layout";

import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import NewFinding from "@/pages/NewFinding";
import MyFindings from "@/pages/MyFindings";
import FindingDetail from "@/pages/FindingDetail";
import Assistant from "@/pages/Assistant";
import KnowledgeBase from "@/pages/KnowledgeBase";
import Reports from "@/pages/Reports";
import SettingsPage from "@/pages/Settings";
import Privacy from "@/pages/Privacy";

// Gate the /app section. While we're still checking the token we show nothing.
function Protected({ children }) {
  const { user } = useAuth();
  if (user === undefined) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#070A10] text-slate-500">
        <div className="animate-pulse">Loading…</div>
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/app" element={<Protected><Layout /></Protected>}>
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="new" element={<NewFinding />} />
            <Route path="findings" element={<MyFindings />} />
            <Route path="findings/:id" element={<FindingDetail />} />
            <Route path="assistant" element={<Assistant />} />
            <Route path="knowledge" element={<KnowledgeBase />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="privacy" element={<Privacy />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors theme="dark" />
    </AuthProvider>
  );
}

export default App;
