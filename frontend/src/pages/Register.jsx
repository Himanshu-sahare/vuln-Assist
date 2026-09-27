/* Register.jsx - create account (black & white). */
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";

export default function Register() {
  const { register, user, errText } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (user) navigate("/app/dashboard"); }, [user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");
    setLoading(true);
    try {
      await register(name, email, password);
      toast.success("Account created");
      navigate("/app/dashboard");
    } catch (err) {
      toast.error(errText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white text-neutral-900">
      <div className="hidden lg:flex section-dark relative overflow-hidden bg-dots items-center justify-center p-16 order-1">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7 }} className="max-w-md">
          <div className="font-mono text-xs text-neutral-500 mb-4">// from suspicion to submission</div>
          <h2 className="font-display text-4xl font-bold leading-tight mb-6">Report like a professional from day one.</h2>
          <p className="text-neutral-400 leading-relaxed">
            Describe what you found in your own words. We classify it, map CWE/OWASP, estimate CVSS severity,
            and generate an editable report you can export in seconds.
          </p>
        </motion.div>
      </div>

      <div className="flex flex-col justify-center px-6 sm:px-12 lg:px-20 py-12 order-2">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm mx-auto">
          <Link to="/" className="flex items-center gap-2.5 mb-10">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-neutral-900"><ShieldCheck className="h-5 w-5 text-white" /></div>
            <span className="font-display text-lg font-bold">VulnAssist</span>
          </Link>
          <h1 className="font-display text-3xl font-bold mb-2">Create your account</h1>
          <p className="text-neutral-500 mb-8">Start documenting authorized findings.</p>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <Label htmlFor="name" className="text-neutral-700">Name</Label>
              <Input id="name" required value={name} onChange={(e) => setName(e.target.value)}
                data-testid="register-name-input" className="mt-1.5 h-11" placeholder="Jane Researcher" />
            </div>
            <div>
              <Label htmlFor="email" className="text-neutral-700">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                data-testid="register-email-input" className="mt-1.5 h-11" placeholder="you@example.com" />
            </div>
            <div>
              <Label htmlFor="password" className="text-neutral-700">Password</Label>
              <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                data-testid="register-password-input" className="mt-1.5 h-11" placeholder="At least 8 characters" />
            </div>
            <Button type="submit" disabled={loading} data-testid="register-submit-btn"
              className="w-full h-11 bg-neutral-900 hover:bg-neutral-700 text-white rounded-full gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create account <ArrowRight className="h-4 w-4" /></>}
            </Button>
          </form>

          <p className="mt-8 text-sm text-neutral-500">
            Already have an account? <Link to="/login" className="text-neutral-900 font-medium link-underline" data-testid="go-login-link">Log in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
