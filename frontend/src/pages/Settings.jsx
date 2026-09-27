/* Settings.jsx - profile/report branding, data retention, export & deletion. */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Save, Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function SettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get("/settings").then((r) => setS(r.data)); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put("/settings", {
        author_name: s.author_name, contact_email: s.contact_email, retention_days: Number(s.retention_days),
      });
      setS(data);
      toast.success("Settings saved");
    } catch (e) { toast.error(errText(e)); } finally { setSaving(false); }
  };

  const exportData = async () => {
    try {
      const { data } = await api.get("/account/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "vulnassist-export.json"; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error(errText(e)); }
  };

  const deleteFindings = async () => {
    try { const { data } = await api.delete("/account/findings"); toast.success(`Deleted ${data.deleted_findings} findings`); }
    catch (e) { toast.error(errText(e)); }
  };

  const deleteAccount = async () => {
    try { await api.delete("/account"); toast.success("Account deleted"); logout(); navigate("/"); }
    catch (e) { toast.error(errText(e)); }
  };

  if (!s) return <div className="grid place-items-center h-48 text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="max-w-2xl space-y-6" data-testid="settings-page">
      <div>
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <p className="text-neutral-500 mt-1">Report branding, data retention and your data.</p>
      </div>

      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <h2 className="font-display font-semibold">Report Branding</h2>
        <div>
          <Label className="text-neutral-700">Author name</Label>
          <Input value={s.author_name || ""} onChange={(e) => setS({ ...s, author_name: e.target.value })} className="mt-1.5 h-11" data-testid="settings-author-input" />
        </div>
        <div>
          <Label className="text-neutral-700">Contact email</Label>
          <Input value={s.contact_email || ""} onChange={(e) => setS({ ...s, contact_email: e.target.value })} className="mt-1.5 h-11" data-testid="settings-contact-input" />
        </div>
        <div>
          <Label className="text-neutral-700">Data retention (days)</Label>
          <Input type="number" value={s.retention_days ?? 90} onChange={(e) => setS({ ...s, retention_days: e.target.value })} className="mt-1.5 h-11 w-40" data-testid="settings-retention-input" />
          <p className="text-xs text-neutral-400 mt-1">Your preferred retention period for findings.</p>
        </div>
        <Button onClick={save} disabled={saving} data-testid="settings-save-btn" className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
        </Button>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <h2 className="font-display font-semibold">Your Data</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={exportData} data-testid="export-data-btn" className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2">
            <Download className="h-4 w-4" /> Export my data
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" data-testid="delete-findings-btn" className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2">
                <Trash2 className="h-4 w-4" /> Delete all findings
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all findings?</AlertDialogTitle>
                <AlertDialogDescription>This permanently deletes every finding and chat in your account. This cannot be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={deleteFindings} data-testid="confirm-delete-findings">Delete all</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>

      <section className="rounded-xl border border-red-200 bg-red-50/50 p-6 space-y-3">
        <h2 className="font-display font-semibold text-red-700">Danger Zone</h2>
        <p className="text-sm text-neutral-600">Delete your account and all associated data permanently.</p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" data-testid="delete-account-btn" className="rounded-full gap-2"><Trash2 className="h-4 w-4" /> Delete account</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>This permanently removes your account, findings and chats. This cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={deleteAccount} data-testid="confirm-delete-account">Delete account</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  );
}
