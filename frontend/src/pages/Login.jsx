/* Login.jsx - black & white auth screen with a motion split layout. */
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { login, user, errText } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (user) navigate("/app/dashboard"); }, [user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      navigate("/app/dashboard");
    } catch (err) {
      toast.error(errText(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => { setEmail("admin@vulnassist.io"); setPassword("Admin@12345"); };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white text-neutral-900">
      {/* left: form */}
      <div className="flex flex-col justify-center px-6 sm:px-12 lg:px-20 py-12">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm mx-auto">
          <Link to="/" className="flex items-center gap-2.5 mb-10">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-neutral-900"><ShieldCheck className="h-5 w-5 text-white" /></div>
            <span className="font-display text-lg font-bold">VulnAssist</span>
          </Link>
          <h1 className="font-display text-3xl font-bold mb-2">Welcome back</h1>
          <p className="text-neutral-500 mb-8">Log in to continue analyzing your findings.</p>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <Label htmlFor="email" className="text-neutral-700">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                data-testid="login-email-input" className="mt-1.5 h-11" placeholder="you@example.com" />
            </div>
            <div>
              <Label htmlFor="password" className="text-neutral-700">Password</Label>
              <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                data-testid="login-password-input" className="mt-1.5 h-11" placeholder="••••••••" />
            </div>
            <Button type="submit" disabled={loading} data-testid="login-submit-btn"
              className="w-full h-11 bg-neutral-900 hover:bg-neutral-700 text-white rounded-full gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Log in <ArrowRight className="h-4 w-4" /></>}
            </Button>
          </form>

          <button onClick={fillDemo} data-testid="login-demo-fill-btn"
            className="mt-4 text-sm text-neutral-500 hover:text-neutral-900 link-underline">Use demo credentials</button>

          <p className="mt-8 text-sm text-neutral-500">
            No account? <Link to="/register" className="text-neutral-900 font-medium link-underline" data-testid="go-register-link">Create one</Link>
          </p>
        </motion.div>
      </div>

      {/* right: inverted panel */}
      <div className="hidden lg:flex section-dark relative overflow-hidden bg-dots items-center justify-center p-16">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7 }} className="max-w-md">
          <div className="font-mono text-xs text-neutral-500 mb-4">// evidence-driven reporting</div>
          <h2 className="font-display text-4xl font-bold leading-tight mb-6">Prove it, or find out what's missing.</h2>
          <p className="text-neutral-400 leading-relaxed">
            VulnAssist tells you what your evidence actually demonstrates, what the AI inferred, and exactly
            what proof you still need — then drafts a professional report you control.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
