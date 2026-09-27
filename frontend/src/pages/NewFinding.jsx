/* NewFinding.jsx - the primary submission flow (black & white, animated). */
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ImagePlus, Video, X, ChevronDown, ShieldAlert, Loader2, ScanSearch, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function NewFinding() {
  const navigate = useNavigate();
  const imgInput = useRef();
  const vidInput = useRef();

  const [target, setTarget] = useState("");
  const [targetType, setTargetType] = useState("url");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState([]); // {file, url}
  const [videos, setVideos] = useState([]); // {file}
  const [advOpen, setAdvOpen] = useState(false);
  const [adv, setAdv] = useState({ http_request: "", http_response: "", headers: "", curl: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");

  const addImages = (files) => {
    const arr = Array.from(files).map((file) => ({ file, url: URL.createObjectURL(file) }));
    setImages((p) => [...p, ...arr]);
  };
  const addVideos = (files) => setVideos((p) => [...p, ...Array.from(files).map((file) => ({ file }))]);

  const removeImage = (i) => setImages((p) => p.filter((_, idx) => idx !== i));
  const removeVideo = (i) => setVideos((p) => p.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!target.trim()) return toast.error("Enter the authorized target.");
    if (!description.trim()) return toast.error("Describe what you found.");
    setBusy(true);
    try {
      setStage("Creating finding…");
      const { data: finding } = await api.post("/findings", {
        target, target_type: targetType, description, advanced: adv,
      });
      if (finding.secret_warnings?.length) {
        toast.warning("Possible sensitive credentials detected in your text — review before sharing the report.");
      }
      const all = [...images.map((i) => i.file), ...videos.map((v) => v.file)];
      for (let k = 0; k < all.length; k++) {
        setStage(`Uploading evidence ${k + 1}/${all.length}…`);
        const fd = new FormData();
        fd.append("file", all[k]);
        await api.post(`/findings/${finding.finding_id}/evidence`, fd);
      }
      setStage("Starting AI analysis…");
      await api.post(`/findings/${finding.finding_id}/analyze`);
      toast.success("Finding submitted for analysis");
      navigate(`/app/findings/${finding.finding_id}`);
    } catch (e) {
      toast.error(errText(e));
      setBusy(false);
      setStage("");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6" data-testid="new-finding-page">
      <div>
        <h1 className="font-display text-3xl font-bold">New Finding</h1>
        <p className="text-neutral-500 mt-1">Describe what you discovered and attach your evidence.</p>
      </div>

      {/* authorization notice */}
      <div className="flex items-start gap-3 rounded-xl border border-neutral-900 bg-neutral-900 text-white p-4">
        <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
        <p className="text-sm leading-relaxed">
          Only analyze systems you are <strong>authorized</strong> to test. This tool documents and reports evidence;
          it does not scan or attack targets.
        </p>
      </div>

      {/* target */}
      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <h2 className="font-display font-semibold">Target</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Label className="text-neutral-700">Target Domain / URL</Label>
            <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="https://example.com"
              data-testid="target-url-input" className="mt-1.5 h-11" />
          </div>
          <div>
            <Label className="text-neutral-700">Type</Label>
            <Select value={targetType} onValueChange={setTargetType}>
              <SelectTrigger className="mt-1.5 h-11" data-testid="target-type-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="url">Website / URL</SelectItem>
                <SelectItem value="api">API endpoint</SelectItem>
                <SelectItem value="app">Application</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* description */}
      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-3">
        <h2 className="font-display font-semibold">What did you find?</h2>
        <p className="text-sm text-neutral-500">Write naturally — English, Hindi or Hinglish. No need to know the vulnerability name.</p>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5}
          data-testid="finding-description-textarea"
          placeholder="e.g. I changed the user ID from 101 to 102 and I could see another user's information." />
      </section>

      {/* screenshots */}
      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <h2 className="font-display font-semibold">Upload Screenshots / Photos</h2>
        <div onClick={() => imgInput.current.click()} data-testid="screenshot-upload-dropzone"
          className="cursor-pointer rounded-xl border-2 border-dashed border-neutral-300 hover:border-neutral-900 transition-colors p-8 text-center">
          <ImagePlus className="h-7 w-7 text-neutral-400 mx-auto mb-2" />
          <p className="text-sm text-neutral-600">Click to add PNG, JPG, WEBP or PDF</p>
          <input ref={imgInput} type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" multiple hidden
            onChange={(e) => addImages(e.target.files)} />
        </div>
        {images.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {images.map((img, i) => (
              <div key={i} className="relative group rounded-lg overflow-hidden border border-neutral-200 aspect-video bg-neutral-50">
                {img.file.type.includes("pdf")
                  ? <div className="h-full grid place-items-center text-neutral-400"><FileText className="h-6 w-6" /></div>
                  : <img src={img.url} alt="" className="h-full w-full object-cover" />}
                <button onClick={() => removeImage(i)} data-testid={`remove-image-${i}`}
                  className="absolute top-1 right-1 rounded-full bg-neutral-900/80 p-1 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* video */}
      <section className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <h2 className="font-display font-semibold">Upload Screen Recording / Video</h2>
        <div onClick={() => vidInput.current.click()} data-testid="video-upload-dropzone"
          className="cursor-pointer rounded-xl border-2 border-dashed border-neutral-300 hover:border-neutral-900 transition-colors p-8 text-center">
          <Video className="h-7 w-7 text-neutral-400 mx-auto mb-2" />
          <p className="text-sm text-neutral-600">Click to add MP4, MOV, WEBM (max 200MB)</p>
          <input ref={vidInput} type="file" accept="video/*" multiple hidden onChange={(e) => addVideos(e.target.files)} />
        </div>
        {videos.map((v, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-neutral-200 px-4 py-2.5">
            <div className="flex items-center gap-2 text-sm text-neutral-700 truncate">
              <Video className="h-4 w-4 text-neutral-400" /> {v.file.name}
            </div>
            <button onClick={() => removeVideo(i)} data-testid={`remove-video-${i}`} className="text-neutral-400 hover:text-neutral-900"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </section>

      {/* advanced */}
      <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <button onClick={() => setAdvOpen((o) => !o)} data-testid="advanced-evidence-toggle"
          className="w-full flex items-center justify-between p-6">
          <div className="text-left">
            <h2 className="font-display font-semibold">Advanced Evidence <span className="text-neutral-400 font-normal text-sm">(optional)</span></h2>
            <p className="text-sm text-neutral-500">HTTP request/response, headers, cURL, notes.</p>
          </div>
          <ChevronDown className={`h-5 w-5 text-neutral-400 transition-transform ${advOpen ? "rotate-180" : ""}`} />
        </button>
        {advOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="px-6 pb-6 space-y-3">
            {[
              ["HTTP Request", "http_request", "GET /api/users/102 HTTP/1.1\nHost: example.com"],
              ["HTTP Response", "http_response", "HTTP/1.1 200 OK ..."],
              ["Headers", "headers", "Authorization: Bearer ..."],
              ["cURL", "curl", "curl 'https://example.com/...'"],
              ["Additional Notes", "notes", "Anything else relevant to reproduction."],
            ].map(([label, key, ph]) => (
              <div key={key}>
                <Label className="text-neutral-700">{label}</Label>
                <Textarea rows={2} value={adv[key]} onChange={(e) => setAdv((a) => ({ ...a, [key]: e.target.value }))}
                  data-testid={`adv-${key}`} placeholder={ph} className="mt-1.5 font-mono text-xs" />
              </div>
            ))}
          </motion.div>
        )}
      </section>

      <div className="flex items-center gap-3 sticky bottom-4">
        <Button onClick={submit} disabled={busy} data-testid="analyze-finding-submit-btn"
          className="flex-1 h-12 bg-neutral-900 hover:bg-neutral-700 text-white rounded-full gap-2 shadow-lg">
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {stage || "Working…"}</> : <><ScanSearch className="h-4 w-4" /> Analyze Finding</>}
        </Button>
      </div>
    </div>
  );
}
