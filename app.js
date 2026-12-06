import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, push, onValue, remove, update, get } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { getStorage, ref as sRef, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBZLTTjUUIBGZUa1OCpPck-_FI_JWZK4Es",
  authDomain: "atestados-765d6.firebaseapp.com",
  databaseURL: "https://atestados-765d6-default-rtdb.firebaseio.com/",
  projectId: "atestados-765d6",
  storageBucket: "atestados-765d6.appspot.com",
  messagingSenderId: "1035076967198",
  appId: "1:1035076967198:web:25d60eb4b404b393c5c70f"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const storage = getStorage(app);

const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho",
               "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const SAFRA_MESES = ["Abril","Maio","Junho","Julho","Agosto","Setembro",
                     "Outubro","Novembro","Dezembro","Janeiro","Fevereiro","Março"];

// =========================================================
// HELPERS
// =========================================================
function getMesInicioDashboard() {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = MESES[hoje.getMonth()]; // Mês atual real
  return { mes, ano };
}

function estaDentroSafra(mes, ano) {
  const mesIndex = MESES.indexOf(mes);
  if (mesIndex === -1) return false;
  ano = parseInt(ano);
  if (ano === 2026 && mesIndex >= 3) return true;
  if (ano === 2027 && mesIndex <= 3) return true;
  return false;
}

function preencherDataHoje() {
  const el = document.getElementById("data_cadastro");
  if (el) {
    const hoje = new Date();
    el.value = hoje.toISOString().split("T")[0];
  }
}

function getDiaSemana(dataStr) {
  if (!dataStr || dataStr === "—") return null;
  const partes = dataStr.includes("/")
    ? dataStr.split("/").reverse().join("-")
    : dataStr;
  const d = new Date(partes + "T12:00:00");
  return d.getDay(); // 0=Dom, 1=Seg, ..., 6=Sab
}

function badgeTipo(tipo) {
  if (!tipo) return "";

  const map = {
    "Médico": ["badge-tipo badge-medico", "🏥 Médico"],
    "Odontológico": ["badge-tipo badge-odonto", "🦷 Odonto"],
    "Exames": ["badge-tipo badge-exames", "🔬 Exames"],
    "Comparecimento": ["badge-tipo badge-comparecimento", "📋 Comparec."],
    "Retorno ao Trabalho": ["badge-tipo badge-retorno", "🔄 Retorno"],
    "Acidente": ["badge-tipo badge-acidente", "⚠️ Acidente"]
  };

  const [cls, label] = map[tipo] || ["badge-tipo", tipo];
  return `<span class="${cls}">${label}</span>`;
}

// =========================================================
// AUTH
// =========================================================
window.login = async function () {
  const email = document.getElementById("email").value;
  const senha = document.getElementById("senha").value;
  if (!email || !senha) return alert("Preencha todos os campos!");
  try {
    await signInWithEmailAndPassword(auth, email, senha);
    window.location.href = "dashboard.html";
  } catch (error) {
    const field = document.getElementById("login-error");
    const messages = {
      "auth/invalid-credential": "Confira o e-mail e a senha e tente de novo.",
      "auth/invalid-email": "Confira o endereço de e-mail.",
      "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco antes de tentar de novo.",
      "auth/network-request-failed": "A conexão falhou. Confira sua internet e tente de novo.",
    };
    field.textContent = messages[error.code] || "Não foi possível entrar. Tente de novo ou fale com o responsável pelo acesso.";
    field.hidden = false;
  }
};

document.getElementById("login-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  const error = document.getElementById("login-error");
  error.hidden = true;
  button.disabled = true;
  button.textContent = "Entrando…";
  try {
    await window.login();
  } finally {
    button.disabled = false;
    button.textContent = "Entrar";
  }
});

document.getElementById("toggle-password")?.addEventListener("click", (event) => {
  const button = event.currentTarget;
  const password = document.getElementById("senha");
  const visible = password.type === "password";
  password.type = visible ? "text" : "password";
  button.textContent = visible ? "Ocultar" : "Mostrar";
  button.setAttribute("aria-pressed", String(visible));
});

window.verificarAuth = () =>
  onAuthStateChanged(auth, (u) => {
    if (!u) { window.location.href = "login.html"; return; }
    atualizarSidebarUser(u);
    preencherDataHoje();
    const { mes, ano } = getMesInicioDashboard();
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setEl("mes", mes); setEl("ano", ano);
    setEl("filtro_mes", mes); setEl("filtro_ano", ano);
    setTimeout(() => { if (typeof listarFuncionarios === "function") listarFuncionarios(); }, 50);
  });

window.logout = () => signOut(auth).then(() => window.location.href = "login.html");

function atualizarSidebarUser(u) {
  const el = document.getElementById("userEmail");
  const av = document.getElementById("userInitial");
  if (el) el.textContent = u.email;
  if (av) av.textContent = u.email[0].toUpperCase();
}

// =========================================================
// MÁSCARAS
// =========================================================
window.mascaraCPF = function (input) {
  let v = input.value.replace(/\D/g, "").slice(0, 11);
  if (v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, "$1.$2.$3-$4");
  else if (v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{1,3})/, "$1.$2.$3");
  else if (v.length > 3) v = v.replace(/(\d{3})(\d{1,3})/, "$1.$2");
  input.value = v;
};

// =========================================================
// PARSE DIAS (suporte a horas ex: "4h" = "4h")
// =========================================================
function parseDias(val) {
  if (!val && val !== 0) return 0;
  const str = String(val).trim().toLowerCase();
  if (str.endsWith("h")) return str; // guarda como string "Xh"
  return Number(str) || 0;
}

// =========================================================
// ARQUIVO
// =========================================================
window.mostrarArquivo = function (input) {
  const div = document.getElementById("arquivo-selecionado");
  if (input.files && input.files[0]) {
    const file = input.files[0];
    const tamanhoMB = (file.size / (1024 * 1024)).toFixed(2);
    const icone = /\.pdf$/i.test(file.name) ? "📄" : "🖼️";
    div.innerHTML = `${icone} <strong>${file.name}</strong> <span style="color:#64748b;font-weight:400">(${tamanhoMB} MB)</span>`;
    div.style.display = "inline-flex";
    div.style.alignItems = "center";
    div.style.gap = "6px";
    // Alerta se muito grande
    if (file.size > 5 * 1024 * 1024) {
      div.style.background = "#fef2f2";
      div.style.borderColor = "#fca5a5";
      div.style.color = "#dc2626";
      div.innerHTML += ` <span style="color:#dc2626">⚠️ Arquivo muito grande! Máx 5MB</span>`;
    }
  } else {
    div.style.display = "none";
  }
};

// =========================================================
// SALVAR ATESTADO
// =========================================================
window.salvarAtestado = async function () {
  const mes = document.getElementById("mes").value;
  const ano = parseInt(document.getElementById("ano").value);

  if (!mes || !ano) return alert("Selecione Mês e Ano!");
  if (!estaDentroSafra(mes, ano)) return alert("Data fora da safra 2026-2027!");

  const chave = `${mes}_${ano}`;

  let dataCadastro = "";
  const inputData = document.getElementById("data_cadastro");
  if (inputData && inputData.value) {
    const p = inputData.value.split("-");
    dataCadastro = `${p[2]}/${p[1]}/${p[0]}`;
  }

  let dataRetorno = "";
  const inputRetorno = document.getElementById("data_retorno");
  if (inputRetorno && inputRetorno.value) {
    const p = inputRetorno.value.split("-");
    dataRetorno = `${p[2]}/${p[1]}/${p[0]}`;
  }

  const dados = {
    matricula: document.getElementById("matricula").value.trim(),
    nome: document.getElementById("nome").value.trim(),
    cpf: document.getElementById("cpf")?.value.trim() || "",
    cargo: document.getElementById("cargo")?.value.trim() || "",
    setor: document.getElementById("setor").value,
    regiao: document.getElementById("regiao")?.value.trim() || "",
    tipo_atestado: document.getElementById("tipo_atestado")?.value || "Médico",
    dias_afastamento: parseDias(document.getElementById("dias").value),
    atestados: Number(document.getElementById("atestado").value) || 0,
    cid: document.getElementById("cid")?.value.trim() || "",
    medico_crm: document.getElementById("medico_crm")?.value.trim() || "",
    data_cadastro: dataCadastro,
    data_retorno: dataRetorno,
    mes,
    ano,
    arquivo_url: "",
    arquivo_nome: "",
    arquivo_path: ""
  };

  if (!dados.matricula || !dados.nome || !dados.setor) {
    return alert("Preencha matrícula, nome e setor!");
  }

  const btnSalvar = document.querySelector(".btn-primary[onclick='salvarAtestado()']");

  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando...";
  }

  try {
    if (btnSalvar) btnSalvar.textContent = "Salvando registro...";

    await push(ref(db, "atestados/" + chave), dados);

    alert("✅ Registro salvo com sucesso!");

    limparFormulario();

    if (document.getElementById("lista")) {
      listarFuncionarios();
    }

  } catch (e) {
    alert("Erro ao salvar registro: " + e.message);

  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.innerHTML = `
        <svg viewBox="0 0 20 20" fill="none">
          <path d="M4 10l4 4 8-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg> Salvar Registro
      `;
    }
  }
};

window.limparFormulario = function () {
  ["matricula","nome","cpf","cargo","regiao","dias","atestado","cid","medico_crm","data_retorno"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const setor = document.getElementById("setor");
  if (setor) setor.value = "";
  const tipo = document.getElementById("tipo_atestado");
  if (tipo) tipo.value = "Médico";
  const arq = document.getElementById("arquivo_atestado");
  if (arq) arq.value = "";
  const arqDiv = document.getElementById("arquivo-selecionado");
  if (arqDiv) arqDiv.style.display = "none";
  preencherDataHoje();
};

// =========================================================
// LISTAR (Cadastro page)
// =========================================================
window.listarFuncionarios = function () {
  const mes = document.getElementById("filtro_mes")?.value || document.getElementById("mes")?.value;
  const ano = document.getElementById("filtro_ano")?.value || document.getElementById("ano")?.value;
  if (!mes || !ano) return;
  const chave = `${mes}_${ano}`;
  const filtroNome = (document.getElementById("filtro_nome")?.value || "").toLowerCase();
  const filtroTipo = document.getElementById("filtro_tipo")?.value || "";
  const filtroSetor = document.getElementById("filtro_setor_lista")?.value || "";

  onValue(ref(db, "atestados/" + chave), (snap) => {
    const dados = snap.val();
    const tbody = document.getElementById("lista");
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!dados) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:30px;color:var(--text-secondary,'#8892a4')">Nenhum registro para este período.</td></tr>`;
      return;
    }

    let entries = Object.entries(dados);
    if (filtroNome) entries = entries.filter(([,e]) => e.nome?.toLowerCase().includes(filtroNome));
    if (filtroTipo) entries = entries.filter(([,e]) => e.tipo_atestado === filtroTipo);
    if (filtroSetor) entries = entries.filter(([,e]) => e.setor === filtroSetor);

    if (entries.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:30px;color:var(--text-secondary,'#8892a4')">Nenhum resultado para os filtros.</td></tr>`;
      return;
    }

    entries.forEach(([id, e]) => {
      const tr = document.createElement("tr");
      tr.id = `row-${id}`;
      const temDoc = !!e.arquivo_url;
      tr.innerHTML = `
        <td class="col-matricula">${e.matricula}</td>
        <td class="col-nome">${e.nome}</td>
        <td class="col-setor">${e.setor}</td>
        <td class="col-regiao">${e.regiao || "—"}</td>
        <td class="col-tipo">${badgeTipo(e.tipo_atestado)}</td>
        <td class="col-dias">${e.dias_afastamento || 0}</td>
        <td class="col-atestados">${e.atestados || 0}</td>
        <td class="col-cid">${e.cid || "—"}</td>
        <td class="col-data">${e.data_cadastro || "—"}</td>
        <td>
          <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
          ${temDoc
            ? `<button class="btn-action btn-doc btn-doc-view" title="Visualizar documento" data-url="${e.arquivo_url.replace(/"/g,'&quot;')}" data-nome="${(e.arquivo_nome||'documento').replace(/"/g,'&quot;')}" onclick="verDocumento(this)">👁 Ver</button><a class="btn-action btn-doc btn-doc-download" href="${e.arquivo_url}" download="${e.arquivo_nome||'atestado'}" target="_blank" title="Baixar documento">⬇ Baixar</a>`
            : `<span class="btn-action btn-no-doc" title="Sem documento anexado" style="font-size:.7rem">📎 —</span>`
          }
          <button class="btn-action btn-edit" onclick="iniciarEdicaoInline('${chave}','${id}')"><svg width="12" height="12" viewBox="0 0 20 20" fill="none"><path d="M14.7 3.3a1 1 0 011.4 1.4L6 14.8l-3 .8.8-3 10.9-9.3z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Editar</button>
          <button class="btn-action btn-delete" onclick="excluir('${chave}','${id}')"><svg width="12" height="12" viewBox="0 0 20 20" fill="none"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>Excluir</button>
          </div>
        </td>`;
      tbody.appendChild(tr);
    });

    verificarAlertas(entries.map(([,e]) => e));
  });
};

// =========================================================
// ALERTAS AUTOMÁTICOS
// =========================================================
function verificarAlertas(lista) {
  const container = document.getElementById("alertasContainer");
  if (!container) return;

  const alertas = [];

  // Agrupa por funcionário (matrícula)
  const porFunc = {};
  lista.forEach(e => {
    const key = e.matricula || e.nome;
    if (!porFunc[key]) porFunc[key] = { nome: e.nome, registros: [], totalDias: 0, totalAtestados: 0 };
    porFunc[key].registros.push(e);
    porFunc[key].totalDias += e.dias_afastamento || 0;
    porFunc[key].totalAtestados += e.atestados || 0;
  });

  Object.values(porFunc).forEach(f => {
    // Muitos atestados (>= 3 no mês)
    if (f.totalAtestados >= 3) {
      alertas.push({
        tipo: "alerta-muitos",
        icon: "🔴",
        titulo: `${f.nome} — Muitos atestados`,
        desc: `${f.totalAtestados} atestados e ${f.totalDias} dias de afastamento no período.`
      });
    }
    // Afastamento longo (>= 10 dias)
    if (f.totalDias >= 10) {
      alertas.push({
        tipo: "alerta-longo",
        icon: "🟠",
        titulo: `${f.nome} — Afastamento prolongado`,
        desc: `Acumula ${f.totalDias} dias de afastamento no período. Atenção redobrada.`
      });
    }
    // Atestado em segunda ou sexta
    f.registros.forEach(r => {
      const dia = getDiaSemana(r.data_cadastro);
      if (dia === 1 || dia === 5) {
        const nomeDia = dia === 1 ? "Segunda-feira" : "Sexta-feira";
        alertas.push({
          tipo: "alerta-suspeito",
          icon: "⚠️",
          titulo: `${f.nome} — Atestado em ${nomeDia}`,
          desc: `Registro de ${r.dias_afastamento || 0} dia(s) em ${r.data_cadastro}. Padrão suspeito de folga.`
        });
      }
    });
  });

  if (alertas.length === 0) { container.innerHTML = ""; return; }

  container.innerHTML = `
    <div class="card" style="border-left:3px solid #dc2626">
      <div class="card-header">
        <h3>⚠️ Alertas Automáticos</h3>
        <span class="badge-alert">${alertas.length}</span>
      </div>
      ${alertas.map(a => `
        <div class="alerta-item ${a.tipo}">
          <span class="alerta-icon">${a.icon}</span>
          <div class="alerta-texto">
            <strong>${a.titulo}</strong>
            <span>${a.desc}</span>
          </div>
        </div>`).join("")}
    </div>`;
}

// =========================================================
// EDIÇÃO INLINE
// =========================================================
window.iniciarEdicaoInline = function (chave, id) {
  const row = document.getElementById(`row-${id}`);
  const g = (cls) => row.querySelector(`.${cls}`)?.innerText || "";
  const matricula = g("col-matricula"), nome = g("col-nome"), setor = g("col-setor");
  const dias = g("col-dias"), atestados = g("col-atestados"), cid = g("col-cid");
  let dataAtual = g("col-data");
  let dataFmt = "";
  if (dataAtual && dataAtual !== "—") {
    const p = dataAtual.split("/");
    if (p.length === 3) dataFmt = `${p[2]}-${p[1]}-${p[0]}`;
  }
  const setorOpts = ["ADM","AGRICOLA","OFICINA","INDUSTRIA"].map(s =>
    `<option value="${s}" ${setor === s ? "selected" : ""}>${s}</option>`).join("");
  const tipoOpts = ["Médico","Odontológico","Exames","Retorno ao Trabalho","Acidente"].map(t =>
    `<option value="${t}">${t}</option>`).join("");

  row.querySelector(".col-matricula").innerHTML = `<input class="edit-input" id="edit-matricula-${id}" value="${matricula}">`;
  row.querySelector(".col-nome").innerHTML = `<input class="edit-input" id="edit-nome-${id}" value="${nome}">`;
  row.querySelector(".col-setor").innerHTML = `<select class="edit-input" id="edit-setor-${id}">${setorOpts}</select>`;
  row.querySelector(".col-tipo").innerHTML = `<select class="edit-input" id="edit-tipo-${id}" style="width:130px">${tipoOpts}</select>`;
  row.querySelector(".col-dias").innerHTML = `<input type="number" class="edit-input" id="edit-dias-${id}" value="${dias}" style="width:60px">`;
  row.querySelector(".col-atestados").innerHTML = `<input type="number" class="edit-input" id="edit-atestados-${id}" value="${atestados}" style="width:60px">`;
  row.querySelector(".col-cid").innerHTML = `<input class="edit-input" id="edit-cid-${id}" value="${cid === "—" ? "" : cid}" style="width:70px">`;
  row.querySelector(".col-data").innerHTML = `<input type="date" class="edit-input" id="edit-data-${id}" value="${dataFmt}" style="width:130px">`;
  row.lastElementChild.innerHTML = `
    <button class="btn-action btn-confirm" onclick="confirmarEdicaoInline('${chave}','${id}')">Salvar</button>
    <button class="btn-action btn-cancel" onclick="listarFuncionarios()">Cancelar</button>`;
};

window.confirmarEdicaoInline = function (chave, id) {
  let dataSalva = "—";
  const editData = document.getElementById(`edit-data-${id}`)?.value;
  if (editData) {
    const p = editData.split("-");
    if (p.length === 3) dataSalva = `${p[2]}/${p[1]}/${p[0]}`;
  }
  const dados = {
    matricula: document.getElementById(`edit-matricula-${id}`)?.value || "",
    nome: document.getElementById(`edit-nome-${id}`)?.value || "",
    setor: document.getElementById(`edit-setor-${id}`)?.value || "",
    tipo_atestado: document.getElementById(`edit-tipo-${id}`)?.value || "Médico",
    dias_afastamento: Number(document.getElementById(`edit-dias-${id}`)?.value) || 0,
    atestados: Number(document.getElementById(`edit-atestados-${id}`)?.value) || 0,
    cid: document.getElementById(`edit-cid-${id}`)?.value || "",
    data_cadastro: dataSalva
  };
  update(ref(db, `atestados/${chave}/${id}`), dados)
    .then(() => { alert("Atualizado!"); listarFuncionarios(); })
    .catch(e => alert("Erro: " + e.message));
};

window.excluir = async (chave, id) => {
  if (!confirm("Deseja excluir este registro e o documento anexado?")) return;
  try {
    const snap = await get(ref(db, `atestados/${chave}/${id}`));
    if (snap.exists()) {
      const dados = snap.val();
      if (dados.arquivo_path) {
        try { await deleteObject(sRef(storage, dados.arquivo_path)); } catch (_) {}
      }
    }
    await remove(ref(db, `atestados/${chave}/${id}`));
    alert("Registro excluído!");
  } catch (e) {
    alert("Erro: " + e.message);
  }
};

// Abre o documento do atestado em nova aba (visualizar/baixar)
window.verDocumento = function (btn) {
  const url  = typeof btn === "string" ? btn  : btn.dataset.url;
  const nome = typeof btn === "string" ? ""   : btn.dataset.nome;
  if (!url) return alert("Nenhum documento anexado neste registro.");
  const isImg = /\.(jpg|jpeg|png|gif|webp)/i.test(nome || url);
  const isPDF = /\.pdf/i.test(nome || url);
  const existing = document.getElementById("doc-modal");
  if (existing) existing.remove();
  const modal = document.createElement("div");
  modal.id = "doc-modal";
  modal.style.cssText = `position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:20px`;
  modal.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;max-width:900px;width:100%;max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 25px 50px rgba(0,0,0,.5)">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #334155">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:1.2rem">${isPDF ? "📄" : "🖼️"}</span>
          <strong style="color:#f1f5f9;font-size:.95rem">${nome || "Documento"}</strong>
        </div>
        <div style="display:flex;gap:8px">
          <a href="${url}" download="${nome || 'atestado'}" target="_blank"
             style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:.82rem;cursor:pointer;text-decoration:none;display:flex;align-items:center;gap:6px">
            ⬇️ Baixar
          </a>
          <a href="${url}" target="_blank"
             style="background:#0f172a;color:var(--text-secondary,'#8892a4');border:1px solid #334155;border-radius:8px;padding:8px 14px;font-size:.82rem;cursor:pointer;text-decoration:none">
            🔗 Abrir
          </a>
          <button onclick="document.getElementById('doc-modal').remove()"
                  style="background:#0f172a;color:var(--text-secondary,'#8892a4');border:1px solid #334155;border-radius:8px;padding:8px 14px;font-size:.82rem;cursor:pointer">
            ✕ Fechar
          </button>
        </div>
      </div>
      <div style="flex:1;overflow:auto;padding:20px;display:flex;align-items:center;justify-content:center;min-height:300px">
        ${isImg
          ? `<img src="${url}" style="max-width:100%;max-height:70vh;border-radius:8px;object-fit:contain">`
          : isPDF
          ? `<iframe src="${url}" style="width:100%;height:70vh;border:none;border-radius:8px"></iframe>`
          : `<div style="text-align:center;color:var(--text-secondary,'#8892a4')"><p style="font-size:2rem;margin-bottom:12px">📎</p><p>${nome}</p><a href="${url}" target="_blank" style="color:#3b82f6;margin-top:8px;display:block">Clique para abrir o arquivo</a></div>`
        }
      </div>
    </div>`;
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  document.body.appendChild(modal);
};

// =========================================================
// DASHBOARD
// =========================================================
let charts = {};

window.initDashboard = function () {
  onAuthStateChanged(auth, (u) => {
    if (!u) { window.location.href = "login.html"; return; }
    atualizarSidebarUser(u);
    const { mes, ano } = getMesInicioDashboard();
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setEl("mes", mes); setEl("ano", ano);
    setTimeout(() => carregarDashboard(), 50);
  });
};

window.carregarDashboard = function () {
  const mes = document.getElementById("mes")?.value;
  const ano = document.getElementById("ano")?.value;
  if (!mes || !ano) return;
  const chave = `${mes}_${ano}`;

  onValue(ref(db, "atestados/" + chave), (snap) => {
    const dados = snap.val();
    Object.values(charts).forEach(c => { try { c.destroy(); } catch (e) {} });
    charts = {};

    const lista = dados ? Object.values(dados) : [];

    // KPIs
    const totalDias = lista.reduce((s, e) => s + (e.dias_afastamento || 0), 0);
    const totalAtestados = lista.reduce((s, e) => s + (e.atestados || 0), 0);
    document.getElementById("kpi-total").textContent = totalAtestados;
    document.getElementById("kpi-dias").textContent = totalDias;
    document.getElementById("kpi-funcionarios").textContent = new Set(lista.map(e => e.matricula)).size;

    // Alertas contagem
    let qtdAlertas = 0;
    const porFunc = {};
    lista.forEach(e => {
      const key = e.matricula;
      if (!porFunc[key]) porFunc[key] = { totalDias: 0, totalAtestados: 0, registros: [] };
      porFunc[key].totalDias += e.dias_afastamento || 0;
      porFunc[key].totalAtestados += e.atestados || 0;
      porFunc[key].registros.push(e);
    });
    Object.values(porFunc).forEach(f => {
      if (f.totalAtestados >= 3) qtdAlertas++;
      if (f.totalDias >= 10) qtdAlertas++;
      f.registros.forEach(r => {
        const dia = getDiaSemana(r.data_cadastro);
        if (dia === 1 || dia === 5) qtdAlertas++;
      });
    });
    document.getElementById("kpi-alertas").textContent = qtdAlertas;

    // Mostrar painel de alertas
    const cardAlertas = document.getElementById("card-alertas");
    const listaAlertas = document.getElementById("lista-alertas");
    const badgeAlertas = document.getElementById("badge-alertas");
    if (cardAlertas && listaAlertas && qtdAlertas > 0) {
      cardAlertas.style.display = "block";
      badgeAlertas.textContent = qtdAlertas;
      let html = "";
      Object.entries(porFunc).forEach(([,f]) => {
        if (f.totalAtestados >= 3)
          html += `<div class="alerta-item alerta-muitos"><span class="alerta-icon">🔴</span><div class="alerta-texto"><strong>Muitos atestados</strong><span>Funcionário com ${f.totalAtestados} atestados no mês.</span></div></div>`;
        if (f.totalDias >= 10)
          html += `<div class="alerta-item alerta-longo"><span class="alerta-icon">🟠</span><div class="alerta-texto"><strong>Afastamento longo</strong><span>${f.totalDias} dias acumulados no período.</span></div></div>`;
        f.registros.forEach(r => {
          const dia = getDiaSemana(r.data_cadastro);
          if (dia === 1 || dia === 5)
            html += `<div class="alerta-item alerta-suspeito"><span class="alerta-icon">⚠️</span><div class="alerta-texto"><strong>${r.nome} — ${dia === 1 ? "Segunda" : "Sexta"}-feira</strong><span>Atestado em ${r.data_cadastro} (padrão suspeito).</span></div></div>`;
        });
      });
      listaAlertas.innerHTML = html || "<p style='color:var(--text-secondary,'#8892a4');font-size:.85rem'>Nenhum alerta.</p>";
    } else if (cardAlertas) {
      cardAlertas.style.display = "none";
    }

    if (!dados) return;

    const COLORS = ["#00d4ff","#7c3aed","#2ed573","#ffa502","#ff4757","#a78bfa","#38bdf8","#f472b6"];

    const darkScales = {
      y: { beginAtZero: true, grid: { color: "rgba(255,255,255,0.05)", drawBorder: false }, ticks: { color: "#8892a4", font: { size: 11 } } },
      x: { grid: { display: false }, ticks: { color: "#8892a4", font: { size: 11 } } }
    };
    const darkLegend = { labels: { color: "#8892a4", padding: 16, font: { size: 11 }, boxWidth: 12 } };

    const mkBar = (ctx, labels, data, label) => {
      if (!ctx) return null;
      return new Chart(ctx, {
        type: "bar",
        data: { labels, datasets: [{ label, data,
          backgroundColor: "rgba(0,212,255,0.7)",
          hoverBackgroundColor: "#00d4ff",
          borderRadius: 6, borderSkipped: false }] },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { backgroundColor: "#0d1220", titleColor: "#e8edf5", bodyColor: "#8892a4", borderColor: "rgba(0,212,255,0.2)", borderWidth: 1 } },
          scales: darkScales
        }
      });
    };

    const mkDoughnut = (ctx, labels, data) => {
      if (!ctx) return null;
      return new Chart(ctx, {
        type: "doughnut",
        data: { labels, datasets: [{ data, backgroundColor: COLORS, borderWidth: 2, borderColor: "#0d1220", hoverBorderColor: "#0d1220" }] },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: "bottom", labels: darkLegend.labels }, tooltip: { backgroundColor: "#0d1220", titleColor: "#e8edf5", bodyColor: "#8892a4", borderColor: "rgba(255,255,255,0.1)", borderWidth: 1 } },
          cutout: "62%"
        }
      });
    };

    // Ranking Geral
    const ranking = [...lista].sort((a,b) => (b.dias_afastamento||0) - (a.dias_afastamento||0)).slice(0,10);
    charts.geral = mkBar(document.getElementById("chartGeral"),
      ranking.map(e => e.nome?.split(" ")[0] || e.matricula),
      ranking.map(e => e.dias_afastamento||0), "Dias");

    // Setor
    const setoresC = {};
    lista.forEach(e => setoresC[e.setor] = (setoresC[e.setor]||0) + 1);
    charts.setor = mkDoughnut(document.getElementById("chartSetor"), Object.keys(setoresC), Object.values(setoresC));

    // Tipos
    const tiposC = {};
    lista.forEach(e => { const t = e.tipo_atestado||"Médico"; tiposC[t] = (tiposC[t]||0) + 1; });
    charts.tipos = mkDoughnut(document.getElementById("chartTipos"), Object.keys(tiposC), Object.values(tiposC));

    // Dias da semana
    const nomesDias = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
    const diasC = [0,0,0,0,0,0,0];
    lista.forEach(e => { const d = getDiaSemana(e.data_cadastro); if (d !== null) diasC[d]++; });
    const ctxDias = document.getElementById("chartDiasSemana");
    if (ctxDias) {
      charts.dias = new Chart(ctxDias, {
        type: "bar",
        data: {
          labels: nomesDias,
          datasets: [{
            label: "Atestados",
            data: diasC,
            backgroundColor: diasC.map((_,i) => (i===1||i===5) ? "rgba(255,71,87,0.75)" : "rgba(124,58,237,0.7)"),
            hoverBackgroundColor: diasC.map((_,i) => (i===1||i===5) ? "#ff4757" : "#7c3aed"),
            borderRadius: 6, borderSkipped: false
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false },
            tooltip: { backgroundColor: "#0d1220", titleColor: "#e8edf5", bodyColor: "#8892a4", borderColor: "rgba(255,255,255,0.1)", borderWidth: 1,
              callbacks: { title: (i) => i[0].label + (([1,5].includes(i[0].dataIndex)) ? " ⚠️" : "") } }
          },
          scales: darkScales
        }
      });
    }

    // Setores individuais
    [["chartADM","ADM"],["chartAgricola","AGRICOLA"],["chartOficina","OFICINA"],["chartIndustria","INDUSTRIA"]].forEach(([id,setor]) => {
      const filtrados = lista.filter(e => e.setor === setor)
        .sort((a,b) => (b.dias_afastamento||0) - (a.dias_afastamento||0)).slice(0,5);
      const ctx = document.getElementById(id);
      if (!ctx) return;
      if (filtrados.length > 0) {
        charts[id] = mkBar(ctx, filtrados.map(e => e.nome?.split(" ")[0] || e.matricula), filtrados.map(e => e.dias_afastamento||0), "Dias");
      } else {
        ctx.parentElement.innerHTML = `<p style="text-align:center;color:var(--text-secondary,'#8892a4');padding:40px 0;font-size:.85rem">Sem dados neste período</p>`;
      }
    });
  });
};

// =========================================================
// FUNCIONÁRIOS (linha do tempo + lista consolidada)
// =========================================================
window.initFuncionarios = function () {
  onAuthStateChanged(auth, (u) => {
    if (!u) { window.location.href = "login.html"; return; }
    atualizarSidebarUser(u);
    carregarListaConsolidada();
  });
};

async function carregarTodosDados() {
  const todos = {};
  for (const mes of SAFRA_MESES) {
    for (const ano of [2026, 2027]) {
      if (!estaDentroSafra(mes, ano)) continue;
      const chave = `${mes}_${ano}`;
      const snap = await get(ref(db, "atestados/" + chave));
      if (snap.exists()) {
        Object.entries(snap.val()).forEach(([id, e]) => {
          const key = e.matricula || e.nome;
          if (!todos[key]) todos[key] = { nome: e.nome, matricula: e.matricula, setor: e.setor, cpf: e.cpf||"", regiao: e.regiao||"", registros: [] };
          todos[key].registros.push({ ...e, chave, id, mes, ano });
        });
      }
    }
  }
  return todos;
}

window.buscarFuncionario = async function () {
  const nome = document.getElementById("busca_nome").value.toLowerCase();
  const cpf = document.getElementById("busca_cpf").value;
  const setor = document.getElementById("busca_setor").value;
  const todos = await carregarTodosDados();

  const resultados = Object.values(todos).filter(f => {
    const matchNome = !nome || f.nome?.toLowerCase().includes(nome) || f.matricula?.toLowerCase().includes(nome);
    const matchCPF = !cpf || f.cpf?.includes(cpf.replace(/\D/g,""));
    const matchSetor = !setor || f.setor === setor;
    return matchNome && matchCPF && matchSetor;
  });

  if (resultados.length === 0) {
    alert("Nenhum funcionário encontrado com esses filtros.");
    document.getElementById("timeline-container").style.display = "none";
    return;
  }

  const f = resultados[0]; // Primeiro resultado
  const totalDias = f.registros.reduce((s,r) => s+(r.dias_afastamento||0), 0);
  const totalAtest = f.registros.reduce((s,r) => s+(r.atestados||0), 0);

  document.getElementById("timeline-nome").textContent = f.nome;
  document.getElementById("timeline-info").textContent = `Matrícula: ${f.matricula} — ${f.setor}`;
  document.getElementById("badge-total-dias").textContent = `${totalDias} dias`;
  document.getElementById("badge-total-atestados").textContent = `${totalAtest} atestados`;

  const timeline = document.getElementById("timeline");
  timeline.innerHTML = f.registros.length === 0
    ? `<p style="color:var(--text-secondary,'#8892a4');text-align:center;padding:24px">Sem registros na safra.</p>`
    : f.registros.map(r => `
      <div class="timeline-item">
        <div class="timeline-dot"></div>
        <div class="timeline-month">${r.mes}/${r.ano}</div>
        <div class="timeline-content">
          <strong>${r.dias_afastamento||0} dia(s) — ${r.tipo_atestado||"Médico"}</strong>
          <span>${r.atestados||0} atestado(s) • ${r.data_cadastro||"—"} ${r.cid ? "• CID: "+r.cid : ""} ${r.data_retorno ? "• Término: "+r.data_retorno : ""}</span>
        </div>
        <div class="timeline-badges">
          ${badgeTipo(r.tipo_atestado)}
          ${r.arquivo_url
            ? `<button class="btn-action btn-doc" data-url="${r.arquivo_url.replace(/"/g,'&quot;')}" data-nome="${(r.arquivo_nome||'documento').replace(/"/g,'&quot;')}" onclick="verDocumento(this)" style="margin-left:6px">📎 Doc</button>`
            : ""}
        </div>
      </div>`).join("");

  document.getElementById("timeline-container").style.display = "block";
  document.getElementById("timeline-container").scrollIntoView({ behavior: "smooth" });
};

async function carregarListaConsolidada() {
  const todos = await carregarTodosDados();
  const tbody = document.getElementById("lista-funcionarios");
  if (!tbody) return;

  const lista = Object.values(todos).sort((a,b) => {
    const da = a.registros.reduce((s,r) => s+(r.dias_afastamento||0), 0);
    const db2 = b.registros.reduce((s,r) => s+(r.dias_afastamento||0), 0);
    return db2 - da;
  });

  document.getElementById("total-registros-label").textContent = `${lista.length} funcionário(s) na safra`;

  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--text-secondary,'#8892a4')">Nenhum registro na safra.</td></tr>`;
    return;
  }

  tbody.innerHTML = lista.map(f => {
    const totalDias = f.registros.reduce((s,r) => s+(r.dias_afastamento||0), 0);
    const totalAtest = f.registros.reduce((s,r) => s+(r.atestados||0), 0);
    let status = `<span class="status-normal">Normal</span>`;
    if (totalDias >= 10 || totalAtest >= 3) status = `<span class="status-critico">⚠️ Crítico</span>`;
    else if (totalDias >= 5 || totalAtest >= 2) status = `<span class="status-atencao">Atenção</span>`;
    return `<tr>
      <td>${f.matricula}</td>
      <td><strong>${f.nome}</strong></td>
      <td>${f.setor}</td>
      <td>${f.regiao||"—"}</td>
      <td>${f.cpf||"—"}</td>
      <td><strong>${totalDias}</strong></td>
      <td>${totalAtest}</td>
      <td>${status}</td>
      <td><button class="btn-action btn-view" onclick="verTimeline('${f.matricula}')"><svg width="12" height="12" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.6"/><path d="M10 7v4l2.5 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Ver histórico</button></td>
    </tr>`;
  }).join("");
}

window.verTimeline = async function (matricula) {
  document.getElementById("busca_nome").value = matricula;
  document.getElementById("busca_cpf").value = "";
  document.getElementById("busca_setor").value = "";
  await buscarFuncionario();
};

// =========================================================
// RELATÓRIOS (CORRIGIDO)
// =========================================================

window.initRelatorios = function () {
  onAuthStateChanged(auth, (u) => {
    if (!u) {
      window.location.href = "login.html";
      return;
    }
    atualizarSidebarUser(u);
  });
};

// 🔥 CORRIGIDO: não usa mais rel_mes / rel_ano (que não existem no HTML)
async function carregarDadosRelatorio() {
  const setor = document.getElementById("rel_setor")?.value || "";
  let todos = [];

  for (const m of SAFRA_MESES) {
    for (const a of [2026, 2027]) {
      if (!estaDentroSafra(m, a)) continue;

      const snap = await get(ref(db, `atestados/${m}_${a}`));

      if (snap.exists()) {
        todos.push(
          ...Object.values(snap.val()).map(e => ({
            ...e,
            mes: m,
            ano: a
          }))
        );
      }
    }
  }

  if (setor) {
    todos = todos.filter(e => e.setor === setor);
  }

  return todos;
}

// =========================================================
// PREVIEW
// =========================================================
window.gerarPreview = async function () {
  const dados = await carregarDadosRelatorio();

  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const setor = document.getElementById("rel_setor").value;

  if (!inicio || !fim) {
    return alert("Selecione a data inicial e final!");
  }

  const dataInicio = new Date(inicio);
  const dataFim = new Date(fim);
  dataFim.setHours(23, 59, 59, 999);

  // 🔥 TRATAMENTO DE DATA (evita erro com formato dd/mm/yyyy)
  const parseData = (dataStr) => {
    if (!dataStr) return null;

    if (dataStr.includes("/")) {
      const [d, m, a] = dataStr.split("/");
      return new Date(`${a}-${m}-${d}`);
    }

    return new Date(dataStr);
  };

  const filtrados = dados.filter(e => {
    const dataReg = parseData(e.data_cadastro);

    if (!dataReg) return false;
    if (dataReg < dataInicio || dataReg > dataFim) return false;
    if (setor && e.setor !== setor) return false;

    return true;
  });

  const titulo = `Relatório Previna-se Atestados — ${inicio} até ${fim} ${setor ? "• " + setor : ""}`;

  document.getElementById("preview-titulo").textContent = titulo;
  document.getElementById("preview-info").textContent = `${filtrados.length} registro(s)`;

  // =========================================================
  // 🔥 SUMÁRIO (CARDS)
  // =========================================================
  const totalDias = filtrados.reduce((s,e) => s+(e.dias_afastamento||0), 0);
  const totalAtest = filtrados.reduce((s,e) => s+(e.atestados||0), 0);
  const funcUnicos = new Set(filtrados.map(e => e.matricula)).size;

  const sumario = document.getElementById("relatorio-sumario");

  if (sumario) {
    sumario.innerHTML = `
      <div class="sumario-item">
        <div class="sumario-valor">${filtrados.length}</div>
        <div class="sumario-label">Registros</div>
      </div>

      <div class="sumario-item">
        <div class="sumario-valor">${totalDias}</div>
        <div class="sumario-label">Dias Afastamento</div>
      </div>

      <div class="sumario-item">
        <div class="sumario-valor">${totalAtest}</div>
        <div class="sumario-label">Qtd Atestados</div>
      </div>

      <div class="sumario-item">
        <div class="sumario-valor">${funcUnicos}</div>
        <div class="sumario-label">Funcionários</div>
      </div>
    `;
  }

  // =========================================================
  // TABELA
  // =========================================================
  const tbody = document.getElementById("preview-body");

  tbody.innerHTML =
    filtrados.length === 0
      ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-secondary,'#8892a4')">Nenhum dado encontrado.</td></tr>`
      : filtrados
          .map(
            e => `<tr>
        <td>${e.matricula}</td>
        <td>${e.nome}</td>
        <td>${e.setor}</td>
        <td>${e.regiao || "—"}</td>
        <td>${e.tipo_atestado || "—"}</td>
        <td>${e.dias_afastamento || 0}</td>
        <td>${e.atestados || 0}</td>
        <td>${e.cid || "—"}</td>
        <td>${e.data_cadastro || "—"}</td>
      </tr>`
          )
          .join("");

  document.getElementById("preview-section").style.display = "block";
};

// =========================================================
// EXPORTAR CSV
// =========================================================
window.exportarCSV = async function () {
  const dados = await carregarDadosRelatorio();

  const inicio = document.getElementById("dataInicio").value;
  const fim = document.getElementById("dataFim").value;
  const setor = document.getElementById("rel_setor").value;

  if (!inicio || !fim) {
    return alert("Selecione a data inicial e final!");
  }

  const dataInicio = new Date(inicio);
  const dataFim = new Date(fim);
  dataFim.setHours(23, 59, 59, 999);

  const parseData = (dataStr) => {
    if (!dataStr) return null;

    if (dataStr.includes("/")) {
      const [d, m, a] = dataStr.split("/");
      return new Date(`${a}-${m}-${d}`);
    }

    return new Date(dataStr);
  };

  const filtrados = dados.filter(e => {
    const dataReg = parseData(e.data_cadastro);

    if (!dataReg) return false;
    if (dataReg < dataInicio || dataReg > dataFim) return false;
    if (setor && e.setor !== setor) return false;

    return true;
  });

  if (filtrados.length === 0) {
    return alert("Nenhum dado para exportar.");
  }

  const header = [
    "Matricula",
    "Nome",
    "CPF",
    "Cargo",
    "Setor",
    "Regiao",
    "Tipo",
    "Dias",
    "Atestados",
    "CID",
    "Medico_Laboratorio",
    "Data_Atestado",
    "Data_Termino"
  ].join(";");

  const rows = filtrados.map(e =>
    [
      e.matricula,
      e.nome,
      e.cpf || "",
      e.cargo || "",
      e.setor,
      e.regiao || "",
      e.tipo_atestado || "",
      e.dias_afastamento || 0,
      e.atestados || 0,
      e.cid || "",
      e.medico_crm || "",
      e.data_cadastro || "",
      e.data_retorno || ""
    ].join(";")
  );

  const csv = "\uFEFF" + [header, ...rows].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `PrevinaSe_Atestados_${inicio}_a_${fim}.csv`;
  a.click();

  URL.revokeObjectURL(url);
};

// =========================================================
// IMPRIMIR
// =========================================================
window.imprimirRelatorio = async function () {
  await gerarPreview();
  setTimeout(() => window.print(), 300);
};