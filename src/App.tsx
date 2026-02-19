import { useState, useEffect } from "react";
import { 
  Search, 
  Send, 
  Database, 
  CheckCircle2, 
  ExternalLink, 
  Loader2, 
  Plus, 
  LayoutDashboard,
  FileText,
  Settings,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { findLeads, generatePitch, Lead } from "./services/geminiService";

interface LeadWithPitch extends Lead {
  pitch?: string;
  status: 'new' | 'pitching' | 'saved';
}

export default function App() {
  const [serviceDesc, setServiceDesc] = useState("Logo design, brand identity, and social media graphics for tech startups.");
  const [leads, setLeads] = useState<LeadWithPitch[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(localStorage.getItem("spreadsheetId"));
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setIsAuthenticated(true);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth/status");
      const data = await res.json();
      setIsAuthenticated(data.isAuthenticated);
    } catch (e) {
      console.error("Auth check failed", e);
    }
  };

  const handleConnect = async () => {
    try {
      const res = await fetch("/api/auth/url");
      const { url } = await res.json();
      window.open(url, 'oauth_popup', 'width=600,height=700');
    } catch (e) {
      setError("Failed to get auth URL");
    }
  };

  const handleCreateSheet = async () => {
    setIsCreatingSheet(true);
    try {
      const res = await fetch("/api/sheets/create", { method: "POST" });
      const data = await res.json();
      if (data.spreadsheetId) {
        setSpreadsheetId(data.spreadsheetId);
        localStorage.setItem("spreadsheetId", data.spreadsheetId);
      } else {
        throw new Error(data.error || "Failed to create sheet");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const handleFindLeads = async () => {
    setIsSearching(true);
    setError(null);
    try {
      const newLeads = await findLeads(serviceDesc);
      setLeads(newLeads.map(l => ({ ...l, status: 'new' })));
    } catch (e) {
      setError("Failed to find leads. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleGeneratePitch = async (index: number) => {
    const lead = leads[index];
    setLeads(prev => prev.map((l, i) => i === index ? { ...l, status: 'pitching' } : l));
    try {
      const pitch = await generatePitch(lead, serviceDesc);
      setLeads(prev => prev.map((l, i) => i === index ? { ...l, pitch, status: 'new' } : l));
    } catch (e) {
      setError("Failed to generate pitch");
      setLeads(prev => prev.map((l, i) => i === index ? { ...l, status: 'new' } : l));
    }
  };

  const handleSaveToSheet = async (index: number) => {
    if (!spreadsheetId) {
      setError("Please create or set a Google Sheet first.");
      return;
    }
    const lead = leads[index];
    try {
      const res = await fetch("/api/sheets/append", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spreadsheetId,
          range: "Sheet1!A:E",
          values: [
            new Date().toISOString(),
            lead.companyName,
            lead.website,
            lead.pitch || "No pitch generated",
            "Contacted"
          ]
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setLeads(prev => prev.map((l, i) => i === index ? { ...l, status: 'saved' } : l));
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans">
      {/* Header */}
      <header className="border-b border-[#141414] p-6 flex justify-between items-center bg-white/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#141414] rounded-full flex items-center justify-center text-white">
            <LayoutDashboard size={20} />
          </div>
          <div>
            <h1 className="font-serif italic text-xl leading-none">LeadGen Agent</h1>
            <p className="text-[10px] uppercase tracking-widest opacity-50 mt-1">Graphic Design Outreach</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {!isAuthenticated ? (
            <button 
              onClick={handleConnect}
              className="px-4 py-2 bg-[#141414] text-white rounded-full text-xs font-medium hover:bg-opacity-90 transition-all flex items-center gap-2"
            >
              <Database size={14} />
              Connect Google Sheets
            </button>
          ) : (
            <div className="flex items-center gap-3">
              {!spreadsheetId ? (
                <button 
                  onClick={handleCreateSheet}
                  disabled={isCreatingSheet}
                  className="px-4 py-2 border border-[#141414] rounded-full text-xs font-medium hover:bg-[#141414] hover:text-white transition-all flex items-center gap-2"
                >
                  {isCreatingSheet ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  Create Leads Sheet
                </button>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-100 text-green-800 rounded-full text-[10px] font-bold uppercase tracking-wider border border-green-200">
                  <CheckCircle2 size={12} />
                  Sheet Connected
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Controls */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#141414] p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
            <h2 className="font-serif italic text-lg mb-4 flex items-center gap-2">
              <Settings size={18} />
              Service Configuration
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] uppercase tracking-widest opacity-50 block mb-2">My Design Services</label>
                <textarea 
                  value={serviceDesc}
                  onChange={(e) => setServiceDesc(e.target.value)}
                  className="w-full bg-[#f5f5f5] border border-[#141414]/10 rounded-xl p-4 text-sm focus:outline-none focus:border-[#141414] transition-all min-h-[120px]"
                  placeholder="Describe your graphic design services..."
                />
              </div>
              <button 
                onClick={handleFindLeads}
                disabled={isSearching}
                className="w-full py-4 bg-[#141414] text-white rounded-xl font-medium hover:bg-opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSearching ? <Loader2 className="animate-spin" size={18} /> : <Search size={18} />}
                Find New Leads
              </button>
            </div>
          </section>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3 text-red-700 text-sm"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <p>{error}</p>
            </motion.div>
          )}

          {spreadsheetId && (
            <div className="p-4 border border-[#141414]/10 rounded-xl bg-white/30 text-[10px] font-mono break-all">
              <span className="opacity-50 block mb-1 uppercase tracking-widest">Active Spreadsheet ID</span>
              {spreadsheetId}
            </div>
          )}
        </div>

        {/* Leads List */}
        <div className="lg:col-span-8">
          <div className="bg-white border border-[#141414] rounded-2xl overflow-hidden shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
            <div className="p-6 border-b border-[#141414] flex justify-between items-center bg-[#fcfcfc]">
              <h2 className="font-serif italic text-xl flex items-center gap-2">
                <FileText size={20} />
                Prospect Pipeline
              </h2>
              <span className="text-[10px] font-mono bg-[#141414] text-white px-2 py-1 rounded">
                {leads.length} LEADS FOUND
              </span>
            </div>

            <div className="divide-y divide-[#141414]/10">
              <AnimatePresence mode="popLayout">
                {leads.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-20 text-center"
                  >
                    <div className="w-16 h-16 bg-[#f5f5f5] rounded-full flex items-center justify-center mx-auto mb-4 opacity-50">
                      <Search size={24} />
                    </div>
                    <p className="text-sm opacity-50">No leads found yet. Use the search tool to find prospects.</p>
                  </motion.div>
                ) : (
                  leads.map((lead, idx) => (
                    <motion.div 
                      key={lead.companyName}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="p-6 hover:bg-[#fcfcfc] transition-colors group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold text-lg">{lead.companyName}</h3>
                            <a 
                              href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} 
                              target="_blank" 
                              rel="noreferrer"
                              className="text-[#141414]/30 hover:text-[#141414] transition-colors"
                            >
                              <ExternalLink size={14} />
                            </a>
                          </div>
                          <p className="text-xs opacity-60 max-w-md">{lead.description}</p>
                        </div>
                        <div className="flex gap-2">
                          {lead.status === 'saved' ? (
                            <div className="flex items-center gap-1 text-green-600 text-[10px] font-bold uppercase tracking-wider">
                              <CheckCircle2 size={14} />
                              Saved
                            </div>
                          ) : (
                            <>
                              <button 
                                onClick={() => handleGeneratePitch(idx)}
                                disabled={lead.status === 'pitching'}
                                className="px-3 py-1.5 border border-[#141414] rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-[#141414] hover:text-white transition-all disabled:opacity-50"
                              >
                                {lead.status === 'pitching' ? <Loader2 size={12} className="animate-spin" /> : 'Draft Pitch'}
                              </button>
                              <button 
                                onClick={() => handleSaveToSheet(idx)}
                                className="px-3 py-1.5 bg-[#141414] text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-opacity-80 transition-all"
                              >
                                Save to Sheet
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-[#f5f5f5] p-4 rounded-xl border border-[#141414]/5">
                          <span className="text-[9px] uppercase tracking-widest opacity-40 block mb-2 font-bold">Opportunity Analysis</span>
                          <p className="text-xs leading-relaxed italic opacity-80">"{lead.reason}"</p>
                        </div>
                        {lead.pitch && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-indigo-50 p-4 rounded-xl border border-indigo-100 relative"
                          >
                            <span className="text-[9px] uppercase tracking-widest text-indigo-400 block mb-2 font-bold">Generated Pitch</span>
                            <p className="text-[11px] leading-relaxed text-indigo-900 whitespace-pre-wrap">{lead.pitch}</p>
                            <button 
                              onClick={() => navigator.clipboard.writeText(lead.pitch!)}
                              className="absolute top-3 right-3 text-indigo-300 hover:text-indigo-600 transition-colors"
                              title="Copy to clipboard"
                            >
                              <Send size={12} />
                            </button>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto p-8 border-t border-[#141414]/10 mt-12 flex justify-between items-center">
        <p className="text-[10px] uppercase tracking-[0.2em] opacity-30 font-bold">© 2026 LEADGEN AI AGENT / BUILT FOR DESIGNERS</p>
        <div className="flex gap-6 opacity-30 text-[10px] uppercase tracking-widest font-bold">
          <span>Privacy</span>
          <span>Terms</span>
          <span>Support</span>
        </div>
      </footer>
    </div>
  );
}
