import { useState, useRef, useEffect } from "react";

const INITIAL_DATA = {
  erp: {
    fornitori: [
      { id: "F001", nome: "TechSupply Srl", settore: "IT Hardware", status: "attivo", ordini: 3 },
      { id: "F002", nome: "MetalPro SpA", settore: "Componenti", status: "attivo", ordini: 1 },
      { id: "F003", nome: "LogiStar", settore: "Logistica", status: "sospeso", ordini: 0 },
    ],
    ordini: [
      { id: "ORD-2024-001", fornitore: "TechSupply Srl", importo: 12400, status: "aperto", data: "15/11/2024" },
      { id: "ORD-2024-002", fornitore: "MetalPro SpA", importo: 8200, status: "spedito", data: "10/11/2024" },
      { id: "ORD-2024-003", fornitore: "LogiStar", importo: 3100, status: "chiuso", data: "28/10/2024" },
    ],
  },
  crm: {
    clienti: [
      { id: "C001", nome: "Alfa SpA", settore: "Manifatturiero", valore: 45000, status: "attivo" },
      { id: "C002", nome: "Beta Group", settore: "Retail", valore: 22000, status: "attivo" },
      { id: "C003", nome: "Gamma Srl", settore: "Servizi", valore: 18000, status: "in negoziazione" },
      { id: "C004", nome: "Delta Inc", settore: "Tech", valore: 67000, status: "attivo" },
    ],
    opportunita: [
      { id: "OPP-001", cliente: "Alfa SpA", valore: 45000, fase: "in trattativa", prob: 65 },
      { id: "OPP-002", cliente: "Beta Group", valore: 22000, fase: "proposta inviata", prob: 40 },
      { id: "OPP-003", cliente: "Delta Inc", valore: 31000, fase: "qualificazione", prob: 25 },
    ],
  },
  ticketing: {
    ticket: [
      { id: "TKT-101", cliente: "Alfa SpA", oggetto: "Errore report mensile", status: "aperto", priorita: "alta", riaperture: 2 },
      { id: "TKT-102", cliente: "Beta Group", oggetto: "Accesso portale", status: "chiuso", priorita: "bassa", riaperture: 0 },
      { id: "TKT-103", cliente: "Gamma Srl", oggetto: "Performance sistema", status: "in lavorazione", priorita: "media", riaperture: 1 },
      { id: "TKT-104", cliente: "Delta Inc", oggetto: "Integrazione API", status: "aperto", priorita: "alta", riaperture: 0 },
      { id: "TKT-105", cliente: "Alfa SpA", oggetto: "Formazione utenti", status: "aperto", priorita: "bassa", riaperture: 0 },
    ],
  },
};

const SYS = {
  ERP:       { color: "#38bdf8", bg: "rgba(56,189,248,0.07)", border: "rgba(56,189,248,0.18)", icon: "📦" },
  CRM:       { color: "#a78bfa", bg: "rgba(167,139,250,0.07)", border: "rgba(167,139,250,0.18)", icon: "👥" },
  TICKETING: { color: "#34d399", bg: "rgba(52,211,153,0.07)",  border: "rgba(52,211,153,0.18)",  icon: "🎫" },
};

const SYSTEM_PROMPT = `Sei un livello AI enterprise che si interfaccia con 3 sistemi aziendali: ERP (fornitori e ordini), CRM (clienti e opportunità), TICKETING (ticket supporto).

DATI MOCK DISPONIBILI:
ERP Fornitori: TechSupply Srl (F001, attivo), MetalPro SpA (F002, attivo), LogiStar (F003, sospeso)
ERP Ordini: ORD-2024-001 (TechSupply €12.400, aperto), ORD-2024-002 (MetalPro €8.200, spedito), ORD-2024-003 (LogiStar €3.100, chiuso)
CRM Clienti: Alfa SpA (C001), Beta Group (C002), Gamma Srl (C003), Delta Inc (C004)
CRM Opportunità: OPP-001 (Alfa SpA €45.000, in trattativa, 65%), OPP-002 (Beta Group €22.000, proposta inviata, 40%), OPP-003 (Delta Inc €31.000, qualificazione, 25%)
TICKETING: TKT-101 (Alfa SpA, aperto, alta priorità, 2 riaperture), TKT-102 (Beta Group, chiuso), TKT-103 (Gamma Srl, in lavorazione, media), TKT-104 (Delta Inc, aperto, alta), TKT-105 (Alfa SpA, aperto, bassa)

Rispondi SOLO con JSON valido, nessun testo prima o dopo:
{
  "intent": "Descrizione breve intento (max 8 parole)",
  "confidence": 0.92,
  "actions": [
    {
      "id": "a1",
      "system": "ERP",
      "type": "READ",
      "label": "Etichetta breve",
      "description": "Descrizione azione dettagliata",
      "preview": { "campo": "valore" },
      "requires_approval": false,
      "risk": "low"
    }
  ],
  "summary": "Una frase che descrive il risultato finale"
}
type può essere: READ, CREATE, UPDATE, NOTIFY. system: ERP, CRM o TICKETING. Massimo 4 azioni. requires_approval: true se ci sono rischi o importi elevati.`;

const PROMPTS = [
  "Mostrami gli ordini aperti con TechSupply e i ticket ad alta priorità di Alfa SpA",
  "Il TKT-101 è stato riaperto 2 volte: apri un problema di livello 2 e notifica il responsabile",
  "Aggiorna OPP-002 a 'in trattativa' e aumenta la probabilità al 60%",
  "Registra un nuovo ordine da €9.500 per MetalPro e collegalo all'opportunità Delta Inc",
];

function formatTime(d) {
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function PulsingDot({ color = "#38bdf8", size = 6 }) {
  return (
    <span style={{
      width: size, height: size, borderRadius: "50%", background: color,
      boxShadow: `0 0 ${size}px ${color}`, display: "inline-block", flexShrink: 0,
    }} />
  );
}

function StatusDot({ status }) {
  const map = { attivo: "#34d399", sospeso: "#f59e0b", "in negoziazione": "#a78bfa", aperto: "#38bdf8", chiuso: "#94a3b8", "in lavorazione": "#f59e0b", spedito: "#a78bfa" };
  return <PulsingDot color={map[status] || "#94a3b8"} size={5} />;
}

function SystemCard({ sysKey, data, active, onClick }) {
  const s = SYS[sysKey];
  const metrics = {
    ERP: [
      { val: data.erp.fornitori.length, label: "Fornitori" },
      { val: data.erp.ordini.filter(o => o.status === "aperto").length, label: "Ordini aperti" },
    ],
    CRM: [
      { val: data.crm.clienti.length, label: "Clienti" },
      { val: data.crm.opportunita.length, label: "Opportunità" },
    ],
    TICKETING: [
      { val: data.ticketing.ticket.filter(t => t.status === "aperto").length, label: "Aperti" },
      { val: data.ticketing.ticket.filter(t => t.priorita === "alta").length, label: "Alta priorità" },
    ],
  }[sysKey];

  return (
    <div onClick={onClick} style={{
      background: active ? s.bg : "rgba(255,255,255,0.015)",
      border: `1px solid ${active ? s.border : "rgba(255,255,255,0.05)"}`,
      borderRadius: 10, padding: 12, cursor: "pointer",
      transition: "all 0.2s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8, fontSize: 14,
          background: s.bg, border: `1px solid ${s.border}`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>{s.icon}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: "#e2e8f0" }}>{sysKey}</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: "#94a3b8", marginTop: 1 }}>
            {{ ERP: "ordini · fornitori", CRM: "clienti · opportunità", TICKETING: "supporto · incidenti" }[sysKey]}
          </div>
        </div>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: sysKey === "CRM" ? "#f59e0b" : "#34d399",
          boxShadow: `0 0 6px ${sysKey === "CRM" ? "#f59e0b" : "#34d399"}`,
        }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {metrics.map((m, i) => (
          <div key={i} style={{ background: "rgba(0,0,0,0.25)", borderRadius: 6, padding: "6px 8px" }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 17, fontWeight: 500, color: s.color, lineHeight: 1, marginBottom: 2 }}>{m.val}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>{m.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DataTable({ sysKey, data }) {
  const rows = {
    ERP: data.erp.ordini.map(o => ({ id: o.id, label: o.fornitore, value: `€${o.importo.toLocaleString("it-IT")}`, status: o.status })),
    CRM: data.crm.clienti.map(c => ({ id: c.id, label: c.nome, value: `€${c.valore.toLocaleString("it-IT")}`, status: c.status })),
    TICKETING: data.ticketing.ticket.map(t => ({ id: t.id, label: t.cliente, value: t.oggetto.substring(0, 18) + (t.oggetto.length > 18 ? "…" : ""), status: t.status })),
  }[sysKey];
  return (
    <div style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, overflow: "hidden" }}>
      <div style={{ padding: "6px 12px", fontSize: 10, fontFamily: "'JetBrains Mono', monospace", color: "#64748b", letterSpacing: 1, borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        {sysKey} · RECORDS
      </div>
      {rows.map((r, i) => (
        <div key={r.id} style={{
          padding: "5px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6,
          borderBottom: i < rows.length - 1 ? "1px solid rgba(255,255,255,0.03)" : "none",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
            <StatusDot status={r.status} />
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: "#64748b", whiteSpace: "nowrap" }}>{r.id}</span>
          </div>
          <span style={{ fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function ActionItem({ action, state }) {
  const s = SYS[action.system] || SYS.ERP;
  const TYPE_COLOR = { READ: "#64748b", CREATE: "#38bdf8", UPDATE: "#f59e0b", DELETE: "#ef4444", NOTIFY: "#a78bfa" };
  return (
    <div style={{
      background: state === "done" ? "rgba(52,211,153,0.04)" : s.bg,
      border: `1px solid ${state === "done" ? "rgba(52,211,153,0.2)" : s.border}`,
      borderRadius: 8, padding: "10px 12px", display: "flex", gap: 10, alignItems: "flex-start",
      opacity: state === "done" ? 0.75 : 1,
      transition: "all 0.3s",
    }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center", flexShrink: 0 }}>
        <div style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fontWeight: 500,
          background: s.bg, color: s.color, border: `1px solid ${s.border}`,
          borderRadius: 4, padding: "1px 5px", whiteSpace: "nowrap",
        }}>{action.system}</div>
        <div style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9,
          color: TYPE_COLOR[action.type] || "#64748b",
        }}>{action.type}</div>
      </div>
      <div style={{ flex: 1, overflow: "hidden" }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 600, color: "#e2e8f0", marginBottom: 2 }}>{action.label}</div>
        <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>{action.description}</div>
        {action.preview && Object.keys(action.preview).length > 0 && (
          <div style={{ marginTop: 6, background: "rgba(0,0,0,0.3)", borderRadius: 5, padding: "5px 8px" }}>
            {Object.entries(action.preview).slice(0, 3).map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: 5, fontFamily: "'JetBrains Mono', monospace", fontSize: 10 }}>
                <span style={{ color: "#64748b" }}>{k}:</span>
                <span style={{ color: "#94a3b8" }}>{String(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{
        width: 20, height: 20, borderRadius: "50%", flexShrink: 0, marginTop: 1,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10,
        background: state === "done" ? "rgba(52,211,153,0.15)" : state === "running" ? "rgba(56,189,248,0.15)" : "rgba(255,255,255,0.04)",
        border: `1px solid ${state === "done" ? "rgba(52,211,153,0.3)" : state === "running" ? "rgba(56,189,248,0.3)" : "rgba(255,255,255,0.08)"}`,
        color: state === "done" ? "#34d399" : state === "running" ? "#38bdf8" : "#94a3b8",
        fontFamily: "'JetBrains Mono', monospace",
      }}>
        {state === "done" ? "✓" : state === "running" ? "↻" : "·"}
      </div>
    </div>
  );
}

export default function App() {
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState("idle");
  const [plan, setPlan] = useState(null);
  const [actionStates, setActionStates] = useState({});
  const [history, setHistory] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [activeSystem, setActiveSystem] = useState(null);
  const inputRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, phase, plan]);

  const submit = async () => {
    if (!input.trim() || phase !== "idle") return;
    const msg = input.trim();
    setInput("");
    setPhase("parsing");
    setHistory(h => [...h, { role: "user", text: msg, ts: new Date() }]);
    try {
      const res = await fetch("/api/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: msg }],
        }),
      });
      const data = await res.json();
      console.log(data);
      const raw = data.content.map(b => b.text || "").join("");
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      setPlan(parsed);
      setActionStates({});
      setPhase("plan");
    } catch {
      setPhase("error");
      setTimeout(() => setPhase("idle"), 2000);
    }
  };

  const confirm = async () => {
    setPhase("executing");
    for (const action of plan.actions) {
      setActionStates(s => ({ ...s, [action.id]: "running" }));
      await new Promise(r => setTimeout(r, 700 + Math.random() * 500));
      setActionStates(s => ({ ...s, [action.id]: "done" }));
    }
    setAuditLog(l => [{
      id: `AUD-${Date.now()}`,
      ts: new Date(),
      intent: plan.intent,
      n: plan.actions.length,
      systems: [...new Set(plan.actions.map(a => a.system))],
    }, ...l]);
    setHistory(h => [...h, { role: "ai", text: plan.summary, n: plan.actions.length, ts: new Date() }]);
    setPhase("done");
    setTimeout(() => { setPhase("idle"); setPlan(null); setActionStates({}); }, 1600);
  };

  const cancel = () => {
    setHistory(h => [...h, { role: "sys", text: "Operazione annullata.", ts: new Date() }]);
    setPhase("idle"); setPlan(null); setActionStates({});
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&family=JetBrains+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        html,body,#root{height:100%;overflow:hidden;}
        body{background:#05091a;color:#e2e8f0;font-family:'DM Sans',sans-serif;}
        ::-webkit-scrollbar{width:3px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.07);border-radius:2px;}
        @keyframes blink{0%,80%,100%{opacity:.25;transform:scale(.75);}40%{opacity:1;transform:scale(1);}}
        @keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
        @keyframes fadein{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}
        .anim-in{animation:fadein .25s ease-out both;}
        .spin{animation:spin .8s linear infinite;display:inline-block;}
        .prompt-btn:hover{background:rgba(56,189,248,0.06)!important;border-color:rgba(56,189,248,0.2)!important;color:#e2e8f0!important;}
        .sys-card:hover{background:rgba(255,255,255,0.03)!important;}
        .send-btn:hover:not(:disabled){background:#60ccff!important;}
        .send-btn:disabled{background:rgba(56,189,248,0.15)!important;cursor:not-allowed;}
        .confirm-btn:hover{background:#60ccff!important;}
        .cancel-btn:hover{background:rgba(255,255,255,0.07)!important;}
      `}</style>

      <div style={{ display: "grid", gridTemplateColumns: "260px 1fr 272px", gridTemplateRows: "52px 1fr", height: "100vh", overflow: "hidden" }}>

        {/* ── HEADER ── */}
        <div style={{
          gridColumn: "1/-1", background: "rgba(8,14,32,0.97)",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
          display: "flex", alignItems: "center", padding: "0 20px", gap: 12,
          backdropFilter: "blur(16px)",
        }}>
          <div style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 17, letterSpacing: "-0.5px", color: "#fff" }}>
            INTENT<span style={{ color: "#38bdf8" }}>.</span>AI
          </div>
          <div style={{ width: 1, height: 18, background: "rgba(255,255,255,0.07)" }} />
          <span style={{ fontSize: 11, color: "#64748b" }}>Enterprise AI Layer · Demo</span>
          <div style={{ display: "flex", gap: 6, marginLeft: "auto", alignItems: "center" }}>
            {["ERP online", "CRM sync", "TICKETING live"].map((label, i) => (
              <div key={label} style={{
                display: "flex", alignItems: "center", gap: 5,
                background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 20, padding: "3px 9px",
                fontSize: 10, color: "#94a3b8", fontFamily: "'JetBrains Mono',monospace",
              }}>
                <PulsingDot color={i === 1 ? "#f59e0b" : i === 2 ? "#a78bfa" : "#34d399"} size={5} />
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* ── LEFT: SISTEMI ── */}
        <div style={{ background: "#070c1e", borderRight: "1px solid rgba(255,255,255,0.04)", overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: "#64748b", letterSpacing: "1.5px", textTransform: "uppercase", padding: "0 2px" }}>
            Sistemi connessi
          </div>
          {["ERP", "CRM", "TICKETING"].map(sys => (
            <div key={sys} className="sys-card" style={{ transition: "all .2s" }}>
              <SystemCard sysKey={sys} data={INITIAL_DATA} active={activeSystem === sys} onClick={() => setActiveSystem(s => s === sys ? null : sys)} />
            </div>
          ))}
          {activeSystem && (
            <div className="anim-in">
              <DataTable sysKey={activeSystem} data={INITIAL_DATA} />
            </div>
          )}
          <div style={{ flex: 1 }} />
          <div style={{ padding: "10px 0 0", borderTop: "1px solid rgba(255,255,255,0.04)", fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: "#94a3b8" }}>
            v0.1 · mock data · demo
          </div>
        </div>

        {/* ── CENTER: CHAT ── */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", background: "#05091a", position: "relative" }}>

          {/* Dot grid */}
          <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.025) 1px,transparent 1px)", backgroundSize: "28px 28px", pointerEvents: "none" }} />

          <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14, position: "relative", zIndex: 1 }}>

            {/* Empty state */}
            {history.length === 0 && phase === "idle" && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: "40px 20px", textAlign: "center" }} className="anim-in">
                <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>⚡</div>
                <div>
                  <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 700, color: "#e2e8f0", marginBottom: 8 }}>Cosa vuoi fare?</div>
                  <div style={{ fontSize: 13, color: "#94a3b8", maxWidth: 340, lineHeight: 1.6 }}>
                    Descrivi in linguaggio naturale un'operazione su ERP, CRM o Ticketing. Il sistema interpreta l'intento e pianifica le azioni.
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7, width: "100%", maxWidth: 460 }}>
                  {PROMPTS.map((p, i) => (
                    <button key={i} className="prompt-btn" onClick={() => { setInput(p); inputRef.current?.focus(); }} style={{
                      background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 8, padding: "9px 13px", fontSize: 12, color: "#64748b",
                      cursor: "pointer", textAlign: "left", fontFamily: "'DM Sans',sans-serif", transition: "all .15s",
                    }}>{p}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {history.map((msg, i) => (
              <div key={i} className="anim-in" style={{ display: "flex", flexDirection: "column", gap: 3, alignSelf: msg.role === "user" ? "flex-end" : msg.role === "sys" ? "center" : "flex-start", maxWidth: "78%" }}>
                {msg.role === "ai" && (
                  <div style={{ fontSize: 10, color: "#64748b", fontFamily: "'JetBrains Mono',monospace", paddingLeft: 2 }}>
                    ✓ {msg.n} azioni eseguite
                  </div>
                )}
                <div style={{
                  padding: "9px 13px", borderRadius: 10, fontSize: 13, lineHeight: 1.5,
                  background: msg.role === "user" ? "rgba(56,189,248,0.1)" : msg.role === "sys" ? "rgba(245,158,11,0.07)" : "rgba(255,255,255,0.04)",
                  border: `1px solid ${msg.role === "user" ? "rgba(56,189,248,0.2)" : msg.role === "sys" ? "rgba(245,158,11,0.14)" : "rgba(255,255,255,0.07)"}`,
                  color: msg.role === "sys" ? "#94a3b8" : "#cbd5e1",
                  fontFamily: msg.role === "sys" ? "'JetBrains Mono',monospace" : "'DM Sans',sans-serif",
                  fontSize: msg.role === "sys" ? 11 : 13,
                }}>{msg.text}</div>
                <div style={{ fontSize: 10, color: "#94a3b8", fontFamily: "'JetBrains Mono',monospace", padding: "0 2px", textAlign: msg.role === "user" ? "right" : "left" }}>
                  {formatTime(msg.ts)}
                </div>
              </div>
            ))}

            {/* Parsing */}
            {phase === "parsing" && (
              <div className="anim-in" style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 14px", background: "rgba(56,189,248,0.05)", border: "1px solid rgba(56,189,248,0.13)", borderRadius: 10, alignSelf: "flex-start", fontSize: 11, color: "#64748b", fontFamily: "'JetBrains Mono',monospace" }}>
                <div style={{ display: "flex", gap: 3 }}>
                  {[0, 1, 2].map(j => (
                    <div key={j} style={{ width: 5, height: 5, background: "#38bdf8", borderRadius: "50%", animation: `blink 1.4s infinite ${j * 0.2}s` }} />
                  ))}
                </div>
                Analisi intento in corso...
              </div>
            )}

            {/* Error */}
            {phase === "error" && (
              <div className="anim-in" style={{ padding: "9px 13px", background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.15)", borderRadius: 8, fontSize: 11, color: "#f87171", fontFamily: "'JetBrains Mono',monospace", alignSelf: "flex-start" }}>
                ✕ Errore nell'elaborazione. Riprova.
              </div>
            )}

            {/* Plan */}
            {(phase === "plan" || phase === "executing" || phase === "done") && plan && (
              <div className="anim-in" style={{ background: "rgba(10,17,38,0.9)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, overflow: "hidden", alignSelf: "stretch", maxWidth: 620 }}>
                {/* Plan header */}
                <div style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 13 }}>⚡</span>
                  <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 13, fontWeight: 700, color: "#e2e8f0", flex: 1 }}>{plan.intent}</div>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#34d399", background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.18)", borderRadius: 4, padding: "2px 6px" }}>
                    {Math.round(plan.confidence * 100)}% conf.
                  </div>
                </div>

                {/* Approval warning */}
                {plan.actions.some(a => a.requires_approval) && phase === "plan" && (
                  <div style={{ margin: "0 12px", marginTop: 10, padding: "7px 11px", background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.18)", borderRadius: 6, fontSize: 11, color: "#f59e0b", fontFamily: "'JetBrains Mono',monospace" }}>
                    ⚠ Alcune azioni richiedono approvazione esplicita
                  </div>
                )}

                {/* Actions */}
                <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 7 }}>
                  {plan.actions.map(a => (
                    <ActionItem key={a.id} action={a} state={actionStates[a.id]} />
                  ))}
                </div>

                {/* Footer */}
                <div style={{ padding: "10px 14px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, fontSize: 11, color: "#64748b", fontStyle: "italic" }}>{plan.summary}</div>
                  {phase === "plan" && (
                    <>
                      <button className="cancel-btn" onClick={cancel} style={{ border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", borderRadius: 7, padding: "6px 12px", fontSize: 12, cursor: "pointer", fontFamily: "'DM Sans',sans-serif", transition: "all .15s" }}>
                        Annulla
                      </button>
                      <button className="confirm-btn" onClick={confirm} style={{ background: "#38bdf8", color: "#05091a", border: "none", borderRadius: 7, padding: "6px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'DM Sans',sans-serif", transition: "all .15s" }}>
                        Esegui →
                      </button>
                    </>
                  )}
                  {phase === "executing" && (
                    <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "'JetBrains Mono',monospace" }}>
                      <span className="spin">↻</span> in esecuzione...
                    </span>
                  )}
                  {phase === "done" && (
                    <span style={{ fontSize: 11, color: "#34d399", fontFamily: "'JetBrains Mono',monospace" }}>✓ completato</span>
                  )}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{ padding: "14px 20px", background: "rgba(7,12,28,0.95)", borderTop: "1px solid rgba(255,255,255,0.04)", backdropFilter: "blur(12px)", position: "relative", zIndex: 1 }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 8,
              background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)",
              borderRadius: 10, padding: "9px 12px",
              outline: "none", transition: "border-color .2s",
            }}>
              <span style={{ color: "#38bdf8", fontSize: 14, fontFamily: "'JetBrains Mono',monospace", flexShrink: 0 }}>›</span>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && submit()}
                placeholder="Descrivi cosa vuoi fare sui sistemi aziendali..."
                disabled={phase !== "idle"}
                style={{
                  flex: 1, background: "transparent", border: "none", outline: "none",
                  fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "#e2e8f0",
                  caretColor: "#38bdf8",
                }}
              />
              <button className="send-btn" onClick={submit} disabled={phase !== "idle" || !input.trim()} style={{
                width: 28, height: 28, borderRadius: 7, background: "#38bdf8", border: "none",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#05091a", fontSize: 14, cursor: "pointer", fontWeight: 700,
                transition: "all .15s", flexShrink: 0,
              }}>→</button>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 6, paddingLeft: 2 }}>
              <span style={{ fontSize: 10, color: "#94a3b8", fontFamily: "'JetBrains Mono',monospace" }}>↵ invio per eseguire</span>
              <span style={{ fontSize: 10, color: "#94a3b8", fontFamily: "'JetBrains Mono',monospace" }}>Claude API integrata</span>
            </div>
          </div>
        </div>

        {/* ── RIGHT: AUDIT ── */}
        <div style={{ background: "#070c1e", borderLeft: "1px solid rgba(255,255,255,0.04)", overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: "#64748b", letterSpacing: "1.5px", textTransform: "uppercase", padding: "0 2px" }}>
            Audit Trail
          </div>

          {auditLog.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: "40px 0", color: "#94a3b8", textAlign: "center" }}>
              <span style={{ fontSize: 22 }}>📋</span>
              <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", lineHeight: 1.6 }}>Nessuna operazione<br />registrata</span>
            </div>
          ) : auditLog.map(e => (
            <div key={e.id} className="anim-in" style={{ background: "rgba(255,255,255,0.018)", border: "1px solid rgba(255,255,255,0.055)", borderRadius: 8, padding: "10px 11px", display: "flex", flexDirection: "column", gap: 5 }}>
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#64748b" }}>{formatTime(e.ts)}</div>
              <div style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.4 }}>{e.intent}</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {e.systems.map(sys => (
                  <span key={sys} style={{
                    fontFamily: "'JetBrains Mono',monospace", fontSize: 9,
                    background: SYS[sys]?.bg, color: SYS[sys]?.color, border: `1px solid ${SYS[sys]?.border}`,
                    borderRadius: 4, padding: "1px 5px",
                  }}>{sys}</span>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#34d399", fontFamily: "'JetBrains Mono',monospace" }}>
                <PulsingDot color="#34d399" size={4} />
                {e.n} azioni · completato
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
