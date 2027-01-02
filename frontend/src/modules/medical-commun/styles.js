// styles.js — l'apparence de la maquette (couleurs, boutons, tableaux, fenêtres…)
// Tout est limité à la classe .med pour ne rien casser ailleurs.

const CLAIR = '--card:#fff;--tx:#17252f;--mu:#5d7080;--bd:#dbe5ea;--bl:#12467a;--gr:#12a05c;--gl:#e3f6ec;--bll:#e4eefa;--ok:#0d7a45;--wa:#5b3fb0;--wb:#ece6fb;--ba:#b3261e;--sep:#111;';
const SOMBRE = '--card:#17252f;--tx:#e6eef3;--mu:#9bb0bf;--bd:#2a3c49;--bl:#2c6db5;--gl:#12392a;--bll:#172f4a;--ok:#4cd08a;--wa:#c5b3ff;--wb:#2b2348;--ba:#ff8a80;--sep:#8fa6b5;';

const CSS = `
.med{${CLAIR}color:var(--tx);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
@media(prefers-color-scheme:dark){.med{${SOMBRE}}}
:root[data-theme="dark"] .med{${SOMBRE}}
:root[data-theme="light"] .med{${CLAIR}}
.med{color-scheme:light}
@media(prefers-color-scheme:dark){.med{color-scheme:dark}}
:root[data-theme="dark"] .med{color-scheme:dark}
:root[data-theme="light"] .med{color-scheme:light}
.med *{box-sizing:border-box}
.med h2,.med h3{margin:0}.med h3{margin-top:14px}
.med .mu{color:var(--mu);font-size:13px}
.med label{display:block;font-size:13px;font-weight:600;margin:12px 0 4px}
.med input,.med select{width:100%;padding:9px 11px;border:1px solid var(--bd);border-radius:8px;background:var(--card);color:var(--tx);font:inherit}
.med .btn{background:var(--gr);color:#fff;border:0;padding:9px 16px;border-radius:8px;font:inherit;font-weight:600;cursor:pointer}
.med .btn.s{background:var(--bll);color:var(--bl)}
.med .btn.sm{padding:4px 10px;font-size:13px}
.med .btn.sm{white-space:nowrap}.med td[data-noclick] .btn.sm{font-size:clamp(11px,1.05vw,13px);padding:4px clamp(6px,0.8vw,10px)}
.med .btn.w{width:100%;margin-top:18px}
.med .tools{display:flex;gap:10px;margin:14px 0;flex-wrap:wrap}
.med .tools input{flex:1;min-width:150px;max-width:320px}
.med .tabs{display:flex;gap:6px;margin-top:12px;border-bottom:1px solid var(--bd);overflow-x:auto}
.med .tabs button{background:none;border:0;padding:9px 14px;cursor:pointer;color:var(--mu);border-bottom:3px solid transparent;white-space:nowrap;font:inherit}
.med .tabs button.on{color:var(--bl);border-color:var(--gr);font-weight:700}
.med .tw{overflow-x:auto;background:var(--card);border:1px solid var(--bd);border-radius:12px}
.med table{border-collapse:collapse;width:100%;min-width:560px}
.med th{background:var(--bll);color:var(--bl);text-align:left;font-size:13px;padding:10px 12px}
.med td{padding:10px 12px;border-top:1px solid var(--sep);word-break:break-word}
.med .personnel-table .rt{min-width:900px;table-layout:fixed}
.med .personnel-table .rt th:nth-child(1),.med .personnel-table .rt td:nth-child(1){width:70px}
.med .personnel-table .rt th:nth-child(2),.med .personnel-table .rt td:nth-child(2){width:130px}
.med .personnel-table .rt th:nth-child(3),.med .personnel-table .rt td:nth-child(3){width:105px}
.med .personnel-table .rt th:nth-child(4),.med .personnel-table .rt td:nth-child(4){width:150px}
.med .personnel-table .rt th:nth-child(5),.med .personnel-table .rt td:nth-child(5){width:95px}
.med .personnel-table .rt th:nth-child(6),.med .personnel-table .rt td:nth-child(6){width:145px}
.med .personnel-table .rt th:nth-child(7),.med .personnel-table .rt td:nth-child(7){width:90px}
.med .personnel-table .rt th:last-child,.med .personnel-table .rt td:last-child{width:95px}
.med .personnel-table .rt td:nth-child(1),.med .personnel-table .rt td:nth-child(5),.med .personnel-table .rt td:nth-child(6),.med .personnel-table .rt td:nth-child(7),.med .personnel-table .rt td:last-child{word-break:normal;overflow-wrap:normal;white-space:nowrap}
.med .personnel-table .rt td:last-child .btn{white-space:nowrap;min-width:88px}
.med .personnel-table .rt td:last-child{cursor:default}
.med .personnel-table .rt td:last-child .btn{cursor:pointer;transition:background .2s ease,border-color .2s ease,transform .2s ease,box-shadow .2s ease}
.med .personnel-table .rt td:last-child .btn:hover,.med .personnel-table .rt td:last-child .btn:focus-visible{background:#d9eaf8;border-color:#a9c9e5;transform:translateY(-2px);box-shadow:0 5px 12px rgba(18,70,122,.18);outline:none}
.med input[aria-invalid="true"]{border-color:var(--ba);box-shadow:0 0 0 3px rgba(179,38,30,.1)}
.med td[data-l="Date"],.med td[data-l="Heure"],.med td[data-l="Naissance"]{white-space:nowrap}
.med tr.cl{cursor:pointer}.med tr.cl:hover td{background:var(--gl)}
.med .b{padding:2px 9px;border-radius:20px;font-size:12px;font-weight:600;background:var(--bll);color:var(--bl);white-space:nowrap}
.med .b.ok{background:var(--gl);color:var(--ok)}.med .b.wa{background:var(--wb);color:var(--wa)}.med .b.ba{background:#fde4e2;color:var(--ba)}
.med .ro{background:var(--wb);color:var(--wa);padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;align-self:center}
.med .er{background:#fde4e2;color:var(--ba);padding:9px 12px;border-radius:8px;margin:0 0 12px;font-size:14px}
.med .er.wa{background:var(--wb);color:var(--wa)}
.med .empty{padding:26px;text-align:center;color:var(--mu)}
.med .cell-value{min-width:0;overflow-wrap:anywhere;text-align:left}
.med .kv{display:grid;grid-template-columns:140px 1fr;gap:6px 12px;margin:12px 0}
.med .kv span:nth-child(odd){color:var(--mu)}
.ov.med{position:fixed;inset:0;background:#0008;display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999}
.med .md{background:var(--card);color:var(--tx);border-radius:14px;padding:22px;max-width:520px;width:100%;max-height:90vh;overflow:auto}
.med .paper{background:#fff;color:#000;border:1px solid var(--bd);padding:20px;border-radius:8px}
.med .paper .kv span{color:#000}.med .paper .mu{color:#555}.med .paper th{background:#e4eefa;color:#12467a}.med .paper td{border-color:#000}
.med .paper table{min-width:0;table-layout:fixed}.med .paper th,.med .paper td{overflow-wrap:anywhere;word-break:break-word}.med .paper th:nth-child(2){width:24%}
.med .hm{display:flex;align-items:center;gap:8px}.med .hm select{width:auto;flex:1}.med .hm span{color:var(--mu);font-size:13px}
@media(max-width:700px){
.med .btn{min-height:42px}.med .btn.sm{min-height:38px}
.med input,.med select{font-size:16px;min-height:42px}
.med .kv{grid-template-columns:110px 1fr}
.med .rt{min-width:0}.med .rt tr:first-child{display:none}
.med .personnel-table .rt{min-width:0!important;width:100%;table-layout:fixed!important}
.med .personnel-table .rt th,.med .personnel-table .rt td{width:auto!important;overflow-wrap:anywhere;word-break:normal;white-space:normal!important}
.med .personnel-table .rt td:last-child .btn{min-width:0}
.med .kv{grid-template-columns:minmax(0,110px) minmax(0,1fr);gap:6px 10px}
.med .rt tr{display:block;padding:8px 0;border-top:1px solid var(--sep)}
.med .rt td{display:grid;grid-template-columns:minmax(6.5rem,32%) minmax(0,1fr);align-items:start;gap:12px;text-align:left;border:0;padding:7px 14px}
.med .rt td::before{content:attr(data-l);color:var(--mu);font-size:12px;text-align:left;min-width:0}
.med .rt td:not([data-l]){grid-template-columns:minmax(0,1fr)}.med .rt td:not([data-l])::before{content:none}
.med .personnel-table .rt td:last-child{justify-items:start}
.ov.med{align-items:flex-end;padding:0}
.med .md{max-width:none;border-radius:16px 16px 0 0;max-height:92dvh}}
@media print{body *{visibility:hidden}.med-print,.med-print *{visibility:visible}
.med-print{position:fixed;left:0;top:0;width:100%;border:0}.noprint{display:none!important}.ov.med{position:static;background:none}}
`;

export function injecterStyles() {
  if (document.getElementById('med-styles')) return;
  const s = document.createElement('style');
  s.id = 'med-styles';
  s.textContent = CSS;
  document.head.appendChild(s);
}
