import { useState } from "react";
import {
  ComposedChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartTooltip, ResponsiveContainer, Cell, LabelList, ReferenceLine,
} from "recharts";

// ─── THEME ───────────────────────────────────────────────────────────────────
const T = {
  bg:       "#0a0f1e",
  surface:  "#111827",
  surface2: "#0d1525",
  border:   "#1e293b",
  border2:  "#0f172a",
  muted:    "#64748b",
  subtle:   "#94a3b8",
  text:     "#e2e8f0",
  heading:  "#f1f5f9",
  pos:      "#00e676",
  neg:      "#ff4444",
  anchor:   "#2979ff",
  neutral:  "#ffd740",
};

const HEADER_H = 82;
const fmt    = (v) => `$${Math.abs(Math.round(v)).toLocaleString()}`;
const fmtS   = (v) => v < 0 ? `(${fmt(v)})` : fmt(v);
const fmtK   = (v) => `$${Math.abs(Math.round(v / 1000))}K`;
const fmtKS  = (v) => v < 0 ? `(${fmtK(v)})` : fmtK(v);

// ─── RAW DATA FROM Q TAB ──────────────────────────────────────────────────────
const QUARTERS = ["1Q25", "2Q25", "3Q25", "4Q25", "1Q26"];

const IS_DATA = {
  revenue:     [793578.41, 523344.01, 629217.89, 447112.79, 517001.02],
  salary:      [134464.27, 165143.35, 213185.71, 206490.65, 152916.66],
  commissions: [81209.92,  103715.32, 29270.60,  41558.23,  46009.55],
  leadBonus:   [0,         9300,      11400,      10000,     5400],
  assocComm:   [238073.52, 157003.20, 188765.37,  134133.84, 142842.52],
  grossProfit: [339830.70, 88182.14,  186596.21,  54930.07,  169832.29],
  officeAlloc: [-103355.74,-115268.72,-114066.39,-115203.35,-106992.02],
  netProfit:   [236474.96, -27086.59, 72529.82,  -60273.28,  62840.27],
};

// ─── BRIDGE DATA (Q tab rows 19-47) ──────────────────────────────────────────
const BRIDGE_TRANSITIONS = [
  {
    from: "1Q25", to: "2Q25", fromVal: 236474.96, toVal: -27086.59,
    drivers: [
      { label: "Rev",   fullLabel: "∆ Revenue",     value: -270234.40 },
      { label: "Sal",   fullLabel: "∆ Salary",       value: -30679.08  },
      { label: "Comm",  fullLabel: "∆ Commissions",  value: -22505.40  },
      { label: "Bonus", fullLabel: "∆ Bonus",        value: -9300.00   },
      { label: "Assoc", fullLabel: "∆ Assoc Comm",   value:  81070.32  },
      { label: "OH",    fullLabel: "∆ Overhead",     value: -11912.99  },
    ],
  },
  {
    from: "2Q25", to: "3Q25", fromVal: -27086.59, toVal: 72529.82,
    drivers: [
      { label: "Rev",   fullLabel: "∆ Revenue",     value:  105873.88 },
      { label: "Sal",   fullLabel: "∆ Salary",       value: -48042.36  },
      { label: "Comm",  fullLabel: "∆ Commissions",  value:  74444.72  },
      { label: "Bonus", fullLabel: "∆ Bonus",        value: -2100.00   },
      { label: "Assoc", fullLabel: "∆ Assoc Comm",   value: -31762.16  },
      { label: "OH",    fullLabel: "∆ Overhead",     value:  1202.33   },
    ],
  },
  {
    from: "3Q25", to: "4Q25", fromVal: 72529.82, toVal: -60273.28,
    drivers: [
      { label: "Rev",   fullLabel: "∆ Revenue",     value: -182105.10 },
      { label: "Sal",   fullLabel: "∆ Salary",       value:   6695.06  },
      { label: "Comm",  fullLabel: "∆ Commissions",  value: -12287.63  },
      { label: "Bonus", fullLabel: "∆ Bonus",        value:   1400.00  },
      { label: "Assoc", fullLabel: "∆ Assoc Comm",   value:  54631.53  },
      { label: "OH",    fullLabel: "∆ Overhead",     value:  -1136.96  },
    ],
  },
  {
    from: "4Q25", to: "1Q26", fromVal: -60273.28, toVal: 62840.27,
    drivers: [
      { label: "Rev",   fullLabel: "∆ Revenue",     value:  69888.23 },
      { label: "Sal",   fullLabel: "∆ Salary",       value:  53573.99 },
      { label: "Comm",  fullLabel: "∆ Commissions",  value:  -4451.32 },
      { label: "Bonus", fullLabel: "∆ Bonus",        value:   4600.00 },
      { label: "Assoc", fullLabel: "∆ Assoc Comm",   value:  -8708.68 },
      { label: "OH",    fullLabel: "∆ Overhead",     value:   8211.33 },
    ],
  },
];

function buildFullBridge() {
  const items = [];
  BRIDGE_TRANSITIONS.forEach((t, ti) => {
    if (ti === 0) {
      // 1Q25 opening anchor: positive, base=0, bar=value
      items.push({ label: t.from, displayLabel: t.from, value: t.fromVal, type: "anchor", base: 0, bar: t.fromVal, running: t.fromVal });
    }
    let running = t.fromVal;
    t.drivers.forEach(d => {
      const base = d.value >= 0 ? running : running + d.value;
      running += d.value;
      items.push({
        label: d.label + `__${ti}`,
        displayLabel: d.fullLabel,
        xLabel: d.label,
        value: d.value, type: d.value >= 0 ? "pos" : "neg",
        base, bar: Math.abs(d.value), running, transition: ti,
      });
    });
    // Closing anchor: base at min(0, toVal) so bar spans from base to toVal
    const anchorBase = t.toVal >= 0 ? 0 : t.toVal;
    const anchorBar  = Math.abs(t.toVal);
    items.push({
      label: t.to, displayLabel: t.to, value: t.toVal, type: "anchor",
      base: anchorBase, bar: anchorBar, running: t.toVal, isNegAnchor: t.toVal < 0,
    });
  });
  return items;
}

// ─── BRIDGE TOOLTIP ───────────────────────────────────────────────────────────
function BridgeTooltip({ active, payload, label, bridge }) {
  if (!active || !payload?.length) return null;
  const d = bridge.find(x => x.label === label);
  if (!d) return null;
  const color = d.type === "anchor" ? T.anchor : d.value >= 0 ? T.pos : T.neg;
  const transLabels = ["1Q25→2Q25", "2Q25→3Q25", "3Q25→4Q25", "4Q25→1Q26"];
  return (
    <div style={{
      background: "#080d1a", border: `1px solid ${color}44`, borderRadius: 8,
      padding: "12px 16px", fontFamily: "'IBM Plex Mono',monospace", fontSize: 12,
      boxShadow: "0 8px 32px #00000099", minWidth: 190, pointerEvents: "none",
    }}>
      <div style={{ color, fontWeight: 700, marginBottom: 8 }}>{d.displayLabel}</div>
      {d.type === "anchor" ? (
        <>
          <div style={{ color: T.muted, fontSize: 10, letterSpacing: "0.08em", marginBottom: 2 }}>NET PROFIT</div>
          <div style={{ color, fontWeight: 700, fontSize: 20 }}>{fmtS(d.value)}</div>
        </>
      ) : (
        <>
          <div style={{ color: T.muted, fontSize: 10, letterSpacing: "0.08em", marginBottom: 2 }}>IMPACT</div>
          <div style={{ color, fontWeight: 700, fontSize: 20 }}>
            {d.value > 0 ? "+" : ""}{fmtS(d.value)}
          </div>
          <div style={{ borderTop: `1px solid ${T.border}`, marginTop: 10, paddingTop: 10 }}>
            <div style={{ color: T.muted, fontSize: 10, letterSpacing: "0.08em", marginBottom: 2 }}>RUNNING TOTAL</div>
            <div style={{ color: T.subtle, fontSize: 14, fontWeight: 600 }}>{fmtS(d.running)}</div>
          </div>
          <div style={{ marginTop: 8, color: T.muted, fontSize: 10 }}>
            {transLabels[d.transition]} transition
          </div>
        </>
      )}
    </div>
  );
}

function BridgeLabel({ x, y, width, height, index, bridge }) {
  const d = bridge[index];
  if (!d) return null;
  const color = d.type === "anchor" ? T.anchor : d.value >= 0 ? T.pos : T.neg;
  const label = d.type === "anchor"
    ? (d.isNegAnchor ? `(${fmtK(d.value)})` : fmtK(d.value))
    : `${d.value > 0 ? "+" : ""}${fmtKS(d.value)}`;
  // Positive bars: label above (y is top of bar) → y - 10
  // Negative driver bars: bar floats down from base, y is top of visible bar, label goes below → y + height + 14
  // Negative anchors: bar goes downward from zero, y is at zero line, label goes below bar bottom → y + height + 14
  const yPos = (d.isNegAnchor || d.value < 0) ? y + height + 14 : y - 10;
  return (
    <text x={x + width / 2} y={yPos} textAnchor="middle"
      fill={color} fontSize={10} fontFamily="'IBM Plex Mono',monospace" fontWeight="700">
      {label}
    </text>
  );
}

// ─── BRIDGE CHART ─────────────────────────────────────────────────────────────
function BridgeChart() {
  const bridge = buildFullBridge();
  const [hovIdx, setHovIdx] = useState(null);

  const allRunning = bridge.map(d => d.type === "anchor" ? d.value : d.running);
  const allTops    = bridge.map(d => d.base + (d.value >= 0 || d.type === "anchor" ? d.bar : 0));
  const chartMin   = Math.floor((Math.min(...allRunning) - 40000) / 50000) * 50000;
  const chartMax   = Math.ceil((Math.max(...allTops, ...allRunning) + 60000) / 50000) * 50000;

  return (
    <div style={{ width: "100%" }}>
      {/* KPI STRIP */}
      <div style={{
        position: "sticky", top: HEADER_H, zIndex: 50,
        display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10,
        paddingBottom: 16, paddingTop: 4, background: T.bg,
        boxShadow: "0 6px 20px #000000aa",
      }}>
        {QUARTERS.map((q, i) => {
          const v = IS_DATA.netProfit[i];
          const color = v >= 0 ? T.pos : T.neg;
          return (
            <div key={q} style={{
              background: T.surface, border: `1px solid ${T.border}`,
              borderTop: `3px solid ${color}`, borderRadius: 8, padding: "12px 16px",
            }}>
              <div style={{ color: T.muted, fontSize: 10, letterSpacing: "0.08em" }}>{q} NET PROFIT</div>
              <div style={{ color, fontSize: 20, fontWeight: 700, marginTop: 6 }}>{fmtS(v)}</div>
            </div>
          );
        })}
      </div>

      {/* WATERFALL CHART */}
      <div style={{
        background: T.surface, borderRadius: 12, border: `1px solid ${T.border}`,
        padding: "24px 8px 16px 0", marginTop: 4,
      }}>
        <div style={{ color: T.subtle, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", paddingLeft: 32, marginBottom: 8 }}>
          FULL YoY NET PROFIT BRIDGE · 1Q25 → 1Q26 · ALL DRIVERS · HOVER BARS FOR DETAIL
        </div>
        <div style={{ display: "flex", gap: 20, paddingLeft: 32, marginBottom: 12 }}>
          {[
            { color: T.anchor, label: "Net profit" },
            { color: T.pos,    label: "Positive driver" },
            { color: T.neg,    label: "Negative driver" },
          ].map(({ color, label }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0 }} />
              <span style={{ color: T.muted, fontSize: 10, letterSpacing: "0.06em" }}>{label}</span>
            </div>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={480}>
          <ComposedChart data={bridge} margin={{ top: 36, right: 20, left: 10, bottom: 20 }}
            onMouseLeave={() => setHovIdx(null)}>
            <CartesianGrid stroke={T.border} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={({ x, y, payload, index }) => {
                const d = bridge[index];
                const isAnchor = d?.type === "anchor";
                const lbl = isAnchor ? (d?.displayLabel || payload.value) : (d?.xLabel || payload.value);
                if (!isAnchor) {
                  return (
                    <g transform={`translate(${x},${y})`}>
                      <text textAnchor="middle" dy={13}
                        fill={T.subtle} fontSize={11} fontFamily="'IBM Plex Mono',monospace" fontWeight="600">
                        {lbl}
                      </text>
                    </g>
                  );
                }
                const isYoY = lbl === "1Q25" || lbl === "1Q26";
                const pillColor = isYoY ? T.neutral : T.anchor;
                const textColor = isYoY ? T.neutral : T.anchor;
                return (
                  <g transform={`translate(${x},${y})`}>
                    <rect x={-28} y={2} width={56} height={22} rx={4}
                      fill={pillColor} fillOpacity={isYoY ? 0.25 : 0.18} />
                    <text textAnchor="middle" dy={17}
                      fill={textColor} fontSize={14} fontFamily="'IBM Plex Mono',monospace" fontWeight="700">
                      {lbl}
                    </text>
                  </g>
                );
              }}
              axisLine={false} tickLine={false} interval={0} height={36}
            />
            <YAxis
              tickFormatter={v => `$${(v / 1000).toFixed(0)}K`}
              tick={{ fill: T.muted, fontSize: 11, fontFamily: "'IBM Plex Mono',monospace" }}
              axisLine={false} tickLine={false} width={60}
              domain={[chartMin, chartMax]}
            />
            <RechartTooltip
              content={props => <BridgeTooltip {...props} bridge={bridge} />}
              cursor={{ fill: "#ffffff05" }}
            />
            <ReferenceLine y={0} stroke={T.neutral} strokeWidth={1.5} strokeDasharray="4 6" strokeOpacity={0.5} />
            <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="bar" stackId="wf" radius={[4, 4, 0, 0]}
              isAnimationActive animationDuration={500}
              onMouseEnter={(_, i) => setHovIdx(i)}>
              {bridge.map((d, i) => (
                <Cell key={i}
                  fill={d.type === "anchor" ? T.anchor : d.value >= 0 ? T.pos : T.neg}
                  opacity={hovIdx === null || hovIdx === i ? 1 : 0.25}
                />
              ))}
              <LabelList content={props => <BridgeLabel {...props} bridge={bridge} />} />
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* DRIVER BREAKDOWN CARDS */}
      <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
        {BRIDGE_TRANSITIONS.map((t, ti) => {
          const delta = t.toVal - t.fromVal;
          return (
            <div key={ti} style={{
              background: T.surface, border: `1px solid ${T.border}`,
              borderRadius: 10, padding: "14px 16px",
            }}>
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                marginBottom: 10, paddingBottom: 8, borderBottom: `1px solid ${T.border}`,
              }}>
                <span style={{ color: T.neutral, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em" }}>
                  {t.from} → {t.to}
                </span>
                <span style={{ color: delta >= 0 ? T.pos : T.neg, fontSize: 12, fontWeight: 700 }}>
                  {delta >= 0 ? "+" : ""}{fmtS(delta)}
                </span>
              </div>
              {t.drivers.map((d, di) => (
                <div key={di} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "4px 0", borderBottom: `1px solid ${T.border2}`, fontSize: 11,
                }}>
                  <span style={{ color: T.subtle }}>{d.fullLabel}</span>
                  <span style={{ color: d.value >= 0 ? T.pos : T.neg, fontWeight: 600 }}>
                    {d.value >= 0 ? "+" : ""}{fmtS(d.value)}
                  </span>
                </div>
              ))}
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                paddingTop: 8, fontSize: 12, fontWeight: 700,
              }}>
                <span style={{ color: T.text }}>{t.to} Net Profit</span>
                <span style={{ color: t.toVal >= 0 ? T.pos : T.neg }}>{fmtS(t.toVal)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── INCOME STATEMENT ─────────────────────────────────────────────────────────
const IS_COL = `180px repeat(5, 1fr)`;

function ISColHeader() {
  return (
    <div style={{
      position: "sticky", top: HEADER_H, zIndex: 50,
      display: "grid", gridTemplateColumns: IS_COL,
      padding: "12px 20px", background: "#0b1628",
      border: `1px solid ${T.border}`, borderBottom: `2px solid ${T.border}`,
      borderRadius: "10px 10px 0 0", boxShadow: "0 4px 16px #000000aa",
    }}>
      <div style={{ color: T.text, fontSize: 11, fontWeight: 700, letterSpacing: "0.1em" }}>LINE ITEM</div>
      {QUARTERS.map(q => {
        const isYoY = q === "1Q25" || q === "1Q26";
        return (
          <div key={q} style={{ display: "flex", justifyContent: "flex-end" }}>
            <span style={{
              fontSize: 11, fontWeight: 700, letterSpacing: "0.08em",
              color: isYoY ? T.neutral : T.anchor,
              background: isYoY ? `${T.neutral}25` : `${T.anchor}25`,
              padding: "3px 10px", borderRadius: 4,
            }}>{q}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── YOY COMMENTARY DATA ──────────────────────────────────────────────────────
const TAILWINDS = [
  { name: "Salary efficiency",       note: "Headcount rationalized from 3Q25 peak — base wages down $81K despite similar BDA count.",   amt:  81558 },
  { name: "Commissions normalised",  note: "Variable comp returned to expected levels after the 2Q25 timing spike of $104K.",            amt:  35200 },
  { name: "Overhead held flat",      note: "Office allocation marginally lower YoY despite team growth across the year.",                amt:   4364 },
];
const HEADWINDS = [
  { name: "Revenue decline",         note: "Production still 35% below 1Q25 peak — the primary drag on net profit YoY.",                amt: -276578 },
  { name: "Assoc. commissions",      note: "Tracks revenue closely — fell $95K YoY, amplifying the top-line compression.",              amt:  -95231 },
  { name: "Lead bonus introduced",   note: "Zero in 1Q25, now a recurring cost line — small but structural.",                           amt:   -5400 },
];

const YOY_COL = `1.5fr 1fr 1fr`;

function ISTableInner({ col, qIdxs, hovNote, setHovNote }) {
  const gm = qIdxs.map(i => (IS_DATA.grossProfit[i] / IS_DATA.revenue[i]) * 100);
  const nm = qIdxs.map(i => (IS_DATA.netProfit[i]   / IS_DATA.revenue[i]) * 100);

  const Row = ({ label, dataKey, isRev, isSubtotal, isMetric, note, rowId }) => {
    const values = qIdxs.map(i => IS_DATA[dataKey][i]);
    return (
      <div
        onMouseEnter={() => note && setHovNote(rowId)}
        onMouseLeave={() => setHovNote(null)}
        style={{
          display: "grid", gridTemplateColumns: col,
          padding: isMetric ? "13px 20px" : isSubtotal ? "10px 20px" : "8px 20px",
          background: hovNote === rowId ? "#1a2540" : isMetric ? "#141e33" : isSubtotal ? T.surface2 : "transparent",
          borderBottom: `1px solid ${T.border2}`,
          borderLeft: isMetric ? `4px solid ${T.anchor}` : isSubtotal ? `4px solid ${T.muted}` : "4px solid transparent",
          cursor: note ? "help" : "default", position: "relative", transition: "background 0.12s",
        }}>
        <div style={{ color: isMetric ? T.heading : isSubtotal ? T.text : T.subtle, fontSize: isMetric ? 14 : 13, fontWeight: isMetric || isSubtotal ? 700 : 400, display: "flex", alignItems: "center", gap: 6 }}>
          {label}{note && <span style={{ color: T.muted, fontSize: 10 }}>●</span>}
        </div>
        {values.map((v, i) => {
          let color = T.subtle;
          if (isMetric) color = v >= 0 ? T.anchor : T.neg;
          else if (isSubtotal) color = v >= 0 ? T.text : T.neg;
          return (
            <div key={i} style={{ textAlign: "right", fontSize: isMetric ? 14 : 13, fontWeight: isMetric || isSubtotal ? 700 : 400, color }}>
              {v < 0 ? `(${fmt(v)})` : fmt(v)}
            </div>
          );
        })}
        {hovNote === rowId && note && (
          <div style={{ position: "absolute", left: 20, top: "110%", zIndex: 300, background: "#080d1a", border: `1px solid ${T.anchor}44`, borderRadius: 8, padding: "12px 16px", fontSize: 12, color: T.subtle, maxWidth: 500, lineHeight: 1.7, boxShadow: "0 8px 32px #00000099", fontFamily: "'IBM Plex Mono',monospace", pointerEvents: "none" }}>
            <span style={{ color: T.anchor, fontWeight: 700, marginRight: 8 }}>▸</span>{note}
          </div>
        )}
      </div>
    );
  };

  const MRow = ({ label, vals }) => (
    <div style={{ display: "grid", gridTemplateColumns: col, padding: "6px 20px", background: T.surface2, borderBottom: `1px solid ${T.border}`, borderLeft: "4px solid transparent" }}>
      <div style={{ color: T.muted, fontSize: 11, fontStyle: "italic" }}>{label}</div>
      {vals.map((v, i) => <div key={i} style={{ textAlign: "right", fontSize: 11, color: v >= 0 ? T.pos : T.neg, fontWeight: 600 }}>{v.toFixed(1)}%</div>)}
    </div>
  );

  return (
    <>
      <SectionLabel label="REVENUE" col={col} n={qIdxs.length} />
      <Row label="BDA Revenue" dataKey="revenue" isRev note="Top-line production from BDA headcount. 1Q25 peak ($794K) driven by strong January pipeline. 4Q25 trough ($447K) reflects mid-year headcount and seasonal softness." rowId="revenue" />
      <SectionLabel label="DIRECT COSTS" col={col} n={qIdxs.length} />
      <Row label="BDA Salary" dataKey="salary" note="Fixed base wages for BDAs. Scaled significantly in 3Q25 as headcount grew from 11 to 20 BDAs — revenue did not keep pace, compressing margins." rowId="salary" />
      <Row label="BDA Commissions" dataKey="commissions" note="Variable comp tied to production. 2Q25 spike ($104K) despite lower revenue reflects a timing lag in commission payments from prior-period closings." rowId="comm" />
      <Row label="BDA Lead Bonus" dataKey="leadBonus" note="Performance bonuses for BDA leads. Zero in 1Q25; escalated through the year as team structure matured." rowId="bonus" />
      <Row label="Assoc. Commissions" dataKey="assocComm" note="Referral and associated commissions — tracks revenue closely at ~30%. Largest single cost line after salary." rowId="assocComm" />
      <SectionLabel label="GROSS PROFIT" col={col} n={qIdxs.length} />
      <Row label="BDA Gross Profit" dataKey="grossProfit" isRev isSubtotal rowId="gp" />
      <MRow label="Gross margin %" vals={gm} />
      <SectionLabel label="OVERHEAD" col={col} n={qIdxs.length} />
      <Row label="Office Allocation" dataKey="officeAlloc" note="Fixed overhead allocation — nearly flat at ~$115K/quarter regardless of revenue. Amplifies losses in weak quarters." rowId="officeAlloc" />
      <SectionLabel label="NET PROFIT" col={col} n={qIdxs.length} />
      <Row label="BDA Net Profit" dataKey="netProfit" isRev isMetric rowId="np" />
      <MRow label="Net margin %" vals={nm} />
    </>
  );
}

function SectionLabel({ label, col, n }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: col, padding: "8px 20px 6px", background: T.surface2, borderBottom: `1px solid ${T.border}` }}>
      <div style={{ color: T.neutral, fontSize: 12, fontWeight: 700, letterSpacing: "0.16em" }}>{label}</div>
      {Array(n).fill(0).map((_, i) => <div key={i} />)}
    </div>
  );
}

function CommentaryPanel() {
  const np1 = IS_DATA.netProfit[0];
  const np2 = IS_DATA.netProfit[4];
  const delta = np2 - np1;
  const marginDelta = ((np2 / IS_DATA.revenue[4]) - (np1 / IS_DATA.revenue[0])) * 100;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Scorecard */}
      <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "14px 16px" }}>
        <div style={{ color: T.subtle, fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", marginBottom: 10 }}>YoY SCORECARD · 1Q25 vs 1Q26</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 8, alignItems: "center", textAlign: "center" }}>
          <div>
            <div style={{ color: T.muted, fontSize: 9, letterSpacing: "0.1em", marginBottom: 4 }}>1Q25</div>
            <div style={{ color: T.anchor, fontSize: 22, fontWeight: 700 }}>{fmt(np1)}</div>
          </div>
          <div style={{ color: T.border, fontSize: 18 }}>→</div>
          <div>
            <div style={{ color: T.muted, fontSize: 9, letterSpacing: "0.1em", marginBottom: 4 }}>1Q26</div>
            <div style={{ color: T.anchor, fontSize: 22, fontWeight: 700 }}>{fmt(np2)}</div>
          </div>
        </div>
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: T.muted, fontSize: 10, letterSpacing: "0.1em" }}>NET CHANGE</span>
          <span style={{ color: delta >= 0 ? T.pos : T.neg, fontSize: 14, fontWeight: 700 }}>{delta < 0 ? `(${fmt(delta)})` : `+${fmt(delta)}`}</span>
        </div>
        <div style={{ marginTop: 6, display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: T.muted, fontSize: 10, letterSpacing: "0.1em" }}>MARGIN COMPRESSION</span>
          <span style={{ color: marginDelta >= 0 ? T.pos : T.neg, fontSize: 14, fontWeight: 700 }}>{marginDelta.toFixed(1)}pp</span>
        </div>
      </div>

      {/* Tailwinds */}
      <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, overflow: "hidden" }}>
        <div style={{ padding: "8px 14px", borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: T.pos, flexShrink: 0 }} />
          <span style={{ color: T.pos, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em" }}>TAILWINDS · 1Q25 → 1Q26</span>
        </div>
        {TAILWINDS.map((d, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "10px 14px", borderBottom: `1px solid ${T.border2}`, borderLeft: `3px solid ${T.pos}`, gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.text, marginBottom: 4 }}>{d.name}</div>
              <div style={{ fontSize: 11, color: T.subtle, lineHeight: 1.6 }}>{d.note}</div>
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: T.pos, whiteSpace: "nowrap", paddingTop: 2 }}>+{fmtK(d.amt)}</div>
          </div>
        ))}
      </div>

      {/* Headwinds */}
      <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, overflow: "hidden" }}>
        <div style={{ padding: "8px 14px", borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: T.neg, flexShrink: 0 }} />
          <span style={{ color: T.neg, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em" }}>HEADWINDS · 1Q25 → 1Q26</span>
        </div>
        {HEADWINDS.map((d, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "10px 14px", borderBottom: `1px solid ${T.border2}`, borderLeft: `3px solid ${T.neg}`, gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.text, marginBottom: 4 }}>{d.name}</div>
              <div style={{ fontSize: 11, color: T.subtle, lineHeight: 1.6 }}>{d.note}</div>
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: T.neg, whiteSpace: "nowrap", paddingTop: 2 }}>({fmtK(d.amt)})</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function IncomeStatement() {
  const [hovNote, setHovNote] = useState(null);
  const [view, setView]       = useState("yoy");

  return (
    <div style={{ width: "100%" }}>
      {/* TOGGLE */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[{ id: "yoy", label: "YoY VIEW" }, { id: "all", label: "ALL QUARTERS" }].map(v => (
          <button key={v.id} onClick={() => setView(v.id)} style={{
            padding: "7px 18px", borderRadius: 6, border: `1px solid ${view === v.id ? T.anchor : T.border}`,
            cursor: "pointer", fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, fontWeight: 700,
            letterSpacing: "0.1em", transition: "all 0.15s",
            background: view === v.id ? T.anchor : "transparent",
            color: view === v.id ? "#fff" : T.muted,
          }}>{v.label}</button>
        ))}
      </div>

      {view === "yoy" ? (
        /* YoY SPLIT VIEW */
        <div style={{ display: "grid", gridTemplateColumns: "58% 42%", gap: 14 }}>
          <div>
            <div style={{ display: "grid", gridTemplateColumns: YOY_COL, padding: "10px 20px", background: "#0b1628", border: `1px solid ${T.border}`, borderBottom: `2px solid ${T.border}`, borderRadius: "10px 10px 0 0", boxShadow: "0 4px 16px #000000aa" }}>
              <div style={{ color: T.text, fontSize: 11, fontWeight: 700, letterSpacing: "0.1em" }}>LINE ITEM</div>
              {["1Q25", "1Q26"].map(q => (
                <div key={q} style={{ display: "flex", justifyContent: "flex-end" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: T.neutral, background: `${T.neutral}25`, padding: "3px 10px", borderRadius: 4 }}>{q}</span>
                </div>
              ))}
            </div>
            <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderTop: "none", borderRadius: "0 0 10px 10px", overflow: "hidden" }}>
              <ISTableInner col={YOY_COL} qIdxs={[0, 4]} hovNote={hovNote} setHovNote={setHovNote} />
            </div>
          </div>
          <CommentaryPanel />
        </div>
      ) : (
        /* ALL QUARTERS VIEW */
        <div>
          <ISColHeader />
          <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderTop: "none", borderRadius: "0 0 10px 10px", overflow: "hidden" }}>
            <ISTableInner col={IS_COL} qIdxs={[0, 1, 2, 3, 4]} hovNote={hovNote} setHovNote={setHovNote} />
          </div>
        </div>
      )}

      <div style={{ marginTop: 12, color: T.muted, fontSize: 11, letterSpacing: "0.06em" }}>
        ● HOVER ANY LINE ITEM FOR VARIANCE COMMENTARY · ALL FIGURES USD · PARENTHESES DENOTE LOSSES
      </div>
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("is");

  return (
    <div style={{
      minHeight: "100vh", background: T.bg, color: T.text,
      fontFamily: "'IBM Plex Mono',monospace",
      padding: "0 28px 60px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;700&family=Syne:wght@700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body, #root { background: #0a0f1e; width: 100%; }
        ::-webkit-scrollbar { width: 4px; background: #0a0f1e; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 4px; }
      `}</style>

      {/* STICKY HEADER */}
      <div style={{
        position: "sticky", top: 0, zIndex: 100, height: HEADER_H,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: T.bg, borderBottom: `1px solid ${T.border}`, marginBottom: 20,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <div style={{ width: 6, height: 28, background: T.anchor, borderRadius: 2 }} />
            <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 26, fontWeight: 900, letterSpacing: "-0.02em", color: T.heading }}>
              BDA ANALYTICS
            </div>
          </div>
          <div style={{ color: T.muted, fontSize: 11, letterSpacing: "0.16em", paddingLeft: 16 }}>
            BRANCH PROFITABILITY · 1Q25 – 1Q26 · USD
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { id: "is",     label: "INCOME STATEMENT" },
            { id: "bridge", label: "NET PROFIT BRIDGE" },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "11px 24px", borderRadius: 8, border: "none", cursor: "pointer",
              fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, fontWeight: 700,
              letterSpacing: "0.1em", transition: "all 0.18s",
              background: tab === t.id ? T.anchor : T.surface,
              color: tab === t.id ? "#fff" : T.subtle,
              boxShadow: tab === t.id ? `0 0 24px ${T.anchor}55` : "none",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      {tab === "is"     && <IncomeStatement />}
      {tab === "bridge" && <BridgeChart />}

      <div style={{
        marginTop: 40, paddingTop: 14, borderTop: `1px solid ${T.border}`,
        display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8,
      }}>
        <div style={{ color: T.border, fontSize: 11 }}>BDA ANALYTICS · BRANCH PROFITABILITY · FOR INTERNAL USE</div>
        <div style={{ color: T.border, fontSize: 11 }}>BUILT WITH REACT + RECHARTS</div>
      </div>
    </div>
  );
}
