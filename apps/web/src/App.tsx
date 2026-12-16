import { type FormEvent, useEffect, useState } from "react";
import { LayoutDashboard, Users, FolderKanban, CheckSquare, Bell, ShieldCheck, Plus, LogOut, CalendarDays, Files, KeyRound, ClipboardCheck, Copy, ExternalLink, BarChart3, type LucideIcon } from "lucide-react";

const API = "http://localhost:4000";
type User = { id: string; name: string; role: "ADMIN" | "EQUIPE" | "CLIENTE" };
type Item = { id: string; name?: string; title?: string; status?: string; contactName?: string | null; phone?: string | null; whatsapp?: string | null; dueAt?: string | null; startsAt?: string; readAt?: string | null; body?: string; description?: string; clientResponse?: string | null; label?: string; username?: string | null; originalName?: string; mimeType?: string; membershipId?: string; email?: string; role?: string; action?: string; resourceType?: string; clientId?: string | null; createdAt?: string; versionNumber?: string; requestType?: string; staffResponse?: string | null; timestampSeconds?: string | null; xPercent?: string | null; yPercent?: string | null };
type Portal = { clients: Item[]; projects: Item[]; approvals: Item[]; requests: Item[]; files: Item[] };
type Report = { clients: number; projects: number; tasks: number; files: number; approvals: number; tasksByStatus: { status: string; value: number }[] };
type Page = "Visão geral" | "Privacidade" | "Relatórios" | "Clientes" | "Projetos" | "Tarefas" | "Agenda" | "Solicitações" | "Notificações" | "Aprovações" | "Arquivos" | "Cofre" | "Administração" | "Portal do cliente";
export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("Visão geral");
  const [clients, setClients] = useState<Item[]>([]);
  const [projects, setProjects] = useState<Item[]>([]);
  const [tasks, setTasks] = useState<Item[]>([]);
  const [requests, setRequests] = useState<Item[]>([]);
  const [events, setEvents] = useState<Item[]>([]);
  const [notifications, setNotifications] = useState<Item[]>([]);
  const [approvals, setApprovals] = useState<Item[]>([]);
  const [files, setFiles] = useState<Item[]>([]);
  const [fileComments, setFileComments] = useState<Record<string, Item[]>>({});
  const [fileVersions, setFileVersions] = useState<Record<string, Item[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [mediaMetadata, setMediaMetadata] = useState<Record<string, { timestamp: string; x: string; y: string }>>({});
  const [taskComments, setTaskComments] = useState<Record<string, Item[]>>({});
  const [taskCommentDrafts, setTaskCommentDrafts] = useState<Record<string, string>>({});
  const [vault, setVault] = useState<Item[]>([]);
  const [portal, setPortal] = useState<Portal>({ clients: [], projects: [], approvals: [], requests: [], files: [] });
  const [audit, setAudit] = useState<Item[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [privacyRequests, setPrivacyRequests] = useState<Item[]>([]);
  const [members, setMembers] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [register, setRegister] = useState(false);
  const [form, setForm] = useState({ organization: "", name: "", email: "", password: "" });
  const [modal, setModal] = useState<"client" | "project" | "task" | "event" | null>(null);
  const [value, setValue] = useState("");
  const [dateValue, setDateValue] = useState("");
  const [projectClientId, setProjectClientId] = useState("");
  const [taskProjectId, setTaskProjectId] = useState("");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientWhatsapp, setClientWhatsapp] = useState("");
  const [clientNotes, setClientNotes] = useState("");
  const [approvalTitle, setApprovalTitle] = useState("");
  const [approvalProjectId, setApprovalProjectId] = useState("");
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestClientId, setRequestClientId] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"EQUIPE" | "CLIENTE">("EQUIPE");
  const [inviteClient, setInviteClient] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [vaultLabel, setVaultLabel] = useState("");
  const [vaultUser, setVaultUser] = useState("");
  const [vaultSecret, setVaultSecret] = useState("");
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [upload, setUpload] = useState<File | null>(null);
  const [uploadProjectId, setUploadProjectId] = useState("");
  const [inviteToken, setInviteToken] = useState(new URLSearchParams(window.location.search).get("invite") || "");
  const [acceptName, setAcceptName] = useState("");
  const [acceptPassword, setAcceptPassword] = useState("");

  async function api(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    if (init.body !== undefined && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
    const response = await fetch(API + path, { ...init, credentials: "include", headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
    return data;
  }
  async function refresh() {
    try {
      const me = await api("/api/me");
      const current: User = { id: me.userId, name: me.name, role: me.role };
      setUser(current);
      if (current.role === "CLIENTE") {
        setPage("Portal do cliente");
        setPortal(await api("/api/portal"));
        return;
      }
      const [c, p, t, ev, n, a, f, rep, reqs] = await Promise.all([
        api("/api/clients"), api("/api/projects"), api("/api/tasks"),
        api("/api/calendar"), api("/api/notifications"), api("/api/approvals"), api("/api/files"), api("/api/reports/summary"), api("/api/requests")
      ]);
      setClients(c); setProjects(p); setTasks(t); setEvents(ev); setNotifications(n); setApprovals(a); setFiles(f); setReport(rep); setRequests(reqs);
      if (current.role === "ADMIN") { const [v, m] = await Promise.all([api("/api/vault"), api("/api/members")]); setVault(v); setMembers(m); }
    } catch { setUser(null); }
  }
  useEffect(() => { void refresh(); }, []);
  async function auth(e: FormEvent) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      if (register) {
        await api("/auth/register", { method: "POST", body: JSON.stringify(form) });
        setRegister(false); setMessage("Organização criada. Agora entre com seu e-mail e senha.");
      } else {
        await api("/auth/login", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) });
        await refresh();
      }
    } catch (x) { setError(x instanceof Error ? x.message : "Erro de autenticação."); }
  }
  async function acceptInvitation(e: FormEvent) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      await api("/public/invitations/accept", { method: "POST", body: JSON.stringify({ token: inviteToken, name: acceptName, password: acceptPassword }) });
      setInviteToken(""); window.history.replaceState({}, "", window.location.pathname);
      setMessage("Convite aceito. Agora entre com o e-mail convidado e a senha definida.");
    } catch (x) { setError(x instanceof Error ? x.message : "Não foi possível aceitar o convite."); }
  }
  async function createItem() {
    if (!modal || !value.trim()) return;
    if (modal === "event" && !dateValue) { setError("Informe a data e o horário do evento."); return; }
    try {
      const path = modal === "client" ? "clients" : modal === "project" ? "projects" : modal === "task" ? "tasks" : "calendar";
      const body = modal === "task" ? { title: value, projectId: taskProjectId || undefined, dueAt: taskDueAt ? new Date(taskDueAt).toISOString() : undefined } : modal === "event" ? { title: value, startsAt: new Date(dateValue).toISOString() } : modal === "project" ? { name: value, clientId: projectClientId || undefined } : modal === "client" ? { name: value, contactName: clientContact || undefined, phone: clientPhone || undefined, whatsapp: clientWhatsapp || undefined, notes: clientNotes || undefined } : { name: value };
      await api("/api/" + path, { method: "POST", body: JSON.stringify(body) });
      setModal(null); setValue(""); setDateValue(""); setProjectClientId(""); setTaskProjectId(""); setTaskDueAt(""); setClientContact(""); setClientPhone(""); setClientWhatsapp(""); setClientNotes(""); await refresh();
    } catch (x) { setError(x instanceof Error ? x.message : "Erro ao salvar."); }
  }
  async function updateTask(id: string, status: string) {
    try { await api("/api/tasks/" + id + "/status", { method: "PATCH", body: JSON.stringify({ status }) }); await refresh(); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro ao atualizar tarefa."); }
  }
  async function createInvite(e: FormEvent) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      const data = await api("/api/invitations", { method: "POST", body: JSON.stringify({ email: inviteEmail, role: inviteRole, ...(inviteRole === "CLIENTE" && inviteClient ? { clientId: inviteClient } : {}) }) });
      const link = window.location.origin + window.location.pathname + "?invite=" + encodeURIComponent(data.token);
      setInviteLink(link);
      try { await navigator.clipboard.writeText(link); setMessage("Convite criado e copiado. Se necessário, copie também o link exibido abaixo."); }
      catch { setMessage("Convite criado. Copie o link exibido abaixo e envie-o manualmente por um canal seguro."); }
      setInviteEmail(""); setInviteClient("");
    } catch (x) { setError(x instanceof Error ? x.message : "Erro ao criar convite."); }
  }
  async function saveVault(e: FormEvent) {
    e.preventDefault();
    try { await api("/api/vault", { method: "POST", body: JSON.stringify({ label: vaultLabel, username: vaultUser || undefined, secret: vaultSecret }) }); setVaultLabel(""); setVaultUser(""); setVaultSecret(""); await refresh(); setMessage("Credencial armazenada criptografada."); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro no cofre."); }
  }
  async function revealSecret(id: string) {
    try { const data = await api("/api/vault/" + id + "/reveal"); setRevealed(old => ({ ...old, [id]: data.secret })); }
    catch (x) { setError(x instanceof Error ? x.message : "Não foi possível revelar."); }
  }
  async function loadTaskComments(id: string) { try { const rows = await api("/api/tasks/" + id + "/comments"); setTaskComments(old => ({ ...old, [id]: rows })); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar comentários da tarefa."); } }
  async function addTaskComment(id: string) { const body = taskCommentDrafts[id]?.trim(); if (!body) return; try { await api("/api/tasks/" + id + "/comments", { method: "POST", body: JSON.stringify({ body }) }); setTaskCommentDrafts(old => ({ ...old, [id]: "" })); await loadTaskComments(id); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao comentar tarefa."); } }
  async function downloadFileVersion(fileId: string, versionId: string, versionNumber: string) { try { const response = await fetch(API + "/api/files/" + fileId + "/versions/" + versionId + "/download", { credentials: "include" }); if (!response.ok) throw new Error("Versão indisponível"); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "versao-" + versionNumber; link.click(); URL.revokeObjectURL(url); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao baixar versão."); } }
  async function loadFileVersions(id: string) { try { const rows = await api("/api/files/" + id + "/versions"); setFileVersions(old => ({ ...old, [id]: rows })); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar versões."); } }
  async function uploadFileVersion(id: string, file: File) { const form = new FormData(); form.set("file", file); try { await api("/api/files/" + id + "/versions", { method: "POST", body: form }); await loadFileVersions(id); setMessage("Nova versão armazenada."); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao enviar versão."); } }
  async function loadFileComments(id: string) { try { const rows = await api("/api/files/" + id + "/comments"); setFileComments(old => ({ ...old, [id]: rows })); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar comentários."); } }
  async function addFileComment(id: string) { const body = commentDrafts[id]?.trim(); if (!body) return; const meta = mediaMetadata[id] || { timestamp: "", x: "", y: "" }; try { await api("/api/files/" + id + "/comments", { method: "POST", body: JSON.stringify({ body, ...(meta.timestamp ? { timestampSeconds: Number(meta.timestamp) } : {}), ...(meta.x ? { xPercent: Number(meta.x) } : {}), ...(meta.y ? { yPercent: Number(meta.y) } : {}) }) }); setCommentDrafts(old => ({ ...old, [id]: "" })); await loadFileComments(id); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao comentar arquivo."); } }
  async function downloadPortalFile(id: string, name: string) { try { const response = await fetch(API + "/api/files/" + id + "/portal-download", { credentials: "include" }); if (!response.ok) throw new Error("Arquivo indisponível"); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao baixar arquivo."); } }
  async function uploadFile(e: FormEvent) {
    e.preventDefault(); if (!upload) return;
    const data = new FormData(); data.set("file", upload); if (uploadProjectId) data.set("projectId", uploadProjectId);
    try { await api("/api/files", { method: "POST", body: data }); setUpload(null); setUploadProjectId(""); await refresh(); setMessage("Arquivo armazenado localmente."); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro no upload."); }
  }
  async function createClientRequest(e: FormEvent) { e.preventDefault(); try { await api("/api/portal/requests", { method: "POST", body: JSON.stringify({ clientId: requestClientId || portal.clients[0]?.id, title: requestTitle, description: requestDescription || undefined }) }); setRequestTitle(""); setRequestDescription(""); setPortal(await api("/api/portal")); setMessage("Solicitação enviada para a equipe."); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao enviar solicitação."); } }
  async function updateClientRequest(id: string, status: string) { const staffResponse = window.prompt("Resposta para o cliente (opcional):") || ""; try { await api("/api/requests/" + id, { method: "PATCH", body: JSON.stringify({ status, staffResponse }) }); await refresh(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao atualizar solicitação."); } }
  async function createApproval(e: FormEvent) { e.preventDefault(); try { await api("/api/approvals", { method: "POST", body: JSON.stringify({ title: approvalTitle, projectId: approvalProjectId || undefined }) }); setApprovalTitle(""); setApprovalProjectId(""); await refresh(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao criar aprovação."); } }
  async function exportPersonalData() { try { const data = await api("/api/privacy/export"); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "meus-dados-lgpd.json"; link.click(); URL.revokeObjectURL(url); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao exportar dados."); } }
  async function requestPrivacy(type: string) { try { await api("/api/privacy/requests", { method: "POST", body: JSON.stringify({ requestType: type }) }); setMessage("Solicitação registrada para análise do administrador."); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao registrar solicitação."); } }
  async function loadPrivacyRequests() { try { setPrivacyRequests(await api("/api/privacy/requests")); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar solicitações LGPD."); } }
  async function resolvePrivacy(id: string) { const resolutionNote = window.prompt("Descreva como esta solicitação foi atendida (mínimo 10 caracteres):"); if (!resolutionNote) return; try { await api("/api/privacy/requests/" + id + "/resolve", { method: "PATCH", body: JSON.stringify({ resolutionNote }) }); await loadPrivacyRequests(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao resolver solicitação."); } }
  async function loadAudit() { try { setAudit(await api("/api/audit")); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar auditoria."); } }
  async function loadMembers() { try { setMembers(await api("/api/members")); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao carregar equipe."); } }
  async function changeRole(id: string, role: string) { try { await api("/api/members/" + id + "/role", { method: "PATCH", body: JSON.stringify({ role }) }); await loadMembers(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao alterar permissão."); } }
  async function removeMember(id: string) { if (!window.confirm("Remover o acesso desta pessoa à organização?")) return; try { await api("/api/members/" + id, { method: "DELETE" }); await loadMembers(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao remover acesso."); } }
  async function resetMemberPassword(id: string) { const password = window.prompt("Nova senha (mínimo 12 caracteres):"); if (!password) return; try { await api("/api/members/" + id + "/password", { method: "PATCH", body: JSON.stringify({ password }) }); setMessage("Senha redefinida e sessões encerradas."); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao redefinir senha."); } }
  async function loadPage(next: Page) {
    setPage(next); setError(""); setMessage("");
    try { if (next === "Administração" && user?.role === "ADMIN") await Promise.all([loadAudit(), loadMembers()]);
      if (next === "Privacidade" && user?.role === "ADMIN") await loadPrivacyRequests(); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro."); }
  }
  async function markRead(id: string) {
    try { await api("/api/notifications/" + id + "/read", { method: "PATCH" }); await refresh(); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro."); }
  }
  async function decideApproval(id: string, status: "APPROVED" | "REJECTED") { try { await api("/api/approvals/" + id, { method: "PATCH", body: JSON.stringify({ status }) }); await refresh(); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao decidir aprovação."); } }
  async function respondApproval(id: string, response: "APPROVED" | "CHANGES_REQUESTED") {
    try { await api("/api/portal/approvals/" + id + "/respond", { method: "POST", body: JSON.stringify({ response }) }); setPortal(await api("/api/portal")); }
    catch (x) { setError(x instanceof Error ? x.message : "Erro."); }
  }
  if (inviteToken) return <main className="auth"><form className="auth-card" onSubmit={acceptInvitation}><div className="logo">ID<span>.</span></div><p className="eyebrow">CONVITE DE ACESSO</p><h1>Entre na sua equipe</h1><label>Seu nome<input required value={acceptName} onChange={e => setAcceptName(e.target.value)} /></label><label>Crie uma senha (mínimo 12 caracteres)<input type="password" minLength={12} required value={acceptPassword} onChange={e => setAcceptPassword(e.target.value)} /></label>{error && <p className="notice">{error}</p>}<button className="primary">Aceitar convite</button></form></main>;
  if (!user) return <main className="auth"><form className="auth-card" onSubmit={auth}><div className="logo">ID<span>.</span></div><p className="eyebrow">PLATAFORMA DE GESTÃO</p><h1>{register ? "Crie sua agência" : "Bem-vindo de volta"}</h1>{register && <><label>Nome da agência<input required value={form.organization} onChange={e => setForm({ ...form, organization: e.target.value })} /></label><label>Seu nome<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label></>}<label>E-mail<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>Senha<input type="password" minLength={register ? 12 : 1} required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="notice">{error}</p>}{message && <p className="success">{message}</p>}<button className="primary">{register ? "Criar organização" : "Entrar"}</button><button type="button" className="link" onClick={() => { setRegister(!register); setError(""); }}>{register ? "Já tenho acesso" : "Criar primeira organização"}</button><small>Ambiente local · sem cobrança · sem serviços pagos</small></form></main>;

  const nav: [Page, LucideIcon][] = user.role === "CLIENTE"
    ? [["Portal do cliente", LayoutDashboard], ["Aprovações", ClipboardCheck], ["Privacidade", ShieldCheck]]
    : [["Visão geral", LayoutDashboard], ["Privacidade", ShieldCheck], ["Relatórios", BarChart3], ["Clientes", Users], ["Projetos", FolderKanban], ["Tarefas", CheckSquare], ["Agenda", CalendarDays], ["Solicitações", ClipboardCheck], ["Aprovações", ClipboardCheck], ["Arquivos", Files], ["Notificações", Bell], ...(user.role === "ADMIN" ? [["Cofre", KeyRound] as [Page, LucideIcon], ["Administração", ShieldCheck] as [Page, LucideIcon]] : [])];
  return <div className="shell"><aside><div className="logo">ID<span>.</span></div><p className="eyebrow">WORKSPACE</p><strong>Minha agência</strong><nav>{nav.map(([label, Icon]) => <button className={page === label ? "selected" : ""} key={label} onClick={() => void loadPage(label)}><Icon size={17} />{label}</button>)}</nav><footer><b>{user.name}</b><button title="Sair" onClick={async () => { await api("/auth/logout", { method: "POST" }); setUser(null); }}><LogOut size={17} /></button></footer></aside>
    <main className="content"><header><div><p className="eyebrow">AGÊNCIA / WORKSPACE</p><h1>{page}</h1></div></header>{error && <p className="notice">{error}</p>}{message && <p className="success">{message}</p>}
      {page === "Visão geral" && <><section className="hero"><p className="eyebrow">PAINEL DE CONTROLE</p><h2>Organize o trabalho.<br/><em>Tenha clareza do todo.</em></h2><p>Clientes, projetos e entregas em um só lugar.</p></section><section className="stats">{[["CLIENTES", clients.length], ["PROJETOS", projects.length], ["TAREFAS", tasks.length]].map(([label, count]) => <article key={label}><small>{label}</small><strong>{count}</strong></article>)}</section><section className="panel"><h2>Próximas tarefas</h2>{tasks.filter(t => t.status !== "DONE").slice(0, 5).map(t => <div className="item" key={t.id}><strong>{t.title}</strong><small>{t.status || "TODO"}</small></div>)}</section></>}
      {page === "Privacidade" && <><section className="panel"><h2>Seus dados pessoais</h2><p>Exporte os dados pessoais associados à sua conta.</p><button className="primary" onClick={() => void exportPersonalData()}>Exportar meus dados (JSON)</button><div className="actions"><button className="secondary" onClick={() => void requestPrivacy("ACCESS")}>Solicitar acesso</button><button className="secondary" onClick={() => void requestPrivacy("CORRECTION")}>Solicitar correção</button><button className="secondary" onClick={() => void requestPrivacy("DELETION")}>Solicitar exclusão</button></div></section>{user.role === "ADMIN" && <section className="panel"><h2>Solicitações LGPD</h2>{privacyRequests.map(r => <div className="item" key={r.id}><strong>{r.requestType}</strong><small>{r.status} · {r.createdAt || ""}</small>{r.status === "OPEN" && <button className="secondary" onClick={() => void resolvePrivacy(r.id)}>Marcar como resolvida</button>}</div>)}</section>}</>}
      {page === "Relatórios" && report && <section className="panel"><h2>Resumo operacional</h2><section className="stats">{[["CLIENTES", report.clients], ["PROJETOS", report.projects], ["TAREFAS", report.tasks], ["ARQUIVOS", report.files], ["APROVAÇÕES", report.approvals]].map(([label, value]) => <article key={label}><small>{label}</small><strong>{value}</strong></article>)}</section><h2>Tarefas por etapa</h2>{report.tasksByStatus.map(row => <div className="item" key={row.status}><strong>{row.status}</strong><small>{row.value} tarefa(s)</small></div>)}</section>}
      {page === "Clientes" && <section className="panel"><div className="panel-head"><h2>Clientes</h2><button className="primary" onClick={() => setModal("client")}><Plus size={16}/> Novo cliente</button></div>{clients.map(i => <div className="item" key={i.id}><strong>{i.name}</strong><small>{i.contactName || i.phone || ""} {i.whatsapp && <a href={"https://wa.me/" + i.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent("Olá, " + (i.contactName || i.name || "tudo bem") + "!")} target="_blank" rel="noreferrer">WhatsApp <ExternalLink size={12}/></a>}</small></div>)}</section>}
      {page === "Projetos" && <section className="panel"><div className="panel-head"><h2>Projetos</h2><button className="primary" onClick={() => setModal("project")}><Plus size={16}/> Novo projeto</button></div>{projects.map(i => <div className="item" key={i.id}><strong>{i.name}</strong><small>{i.status}</small></div>)}</section>}
      {page === "Tarefas" && <section className="panel"><div className="panel-head"><h2>Quadro de tarefas</h2><button className="primary" onClick={() => setModal("task")}><Plus size={16}/> Nova tarefa</button></div><div className="kanban">{(["TODO", "IN_PROGRESS", "REVIEW", "BLOCKED", "DONE"] as const).map(status => <div className="kanban-col" key={status}><h3>{({ TODO: "A fazer", IN_PROGRESS: "Em andamento", REVIEW: "Em revisão", BLOCKED: "Bloqueadas", DONE: "Concluídas" })[status]}</h3>{tasks.filter(t => t.status === status).map(t => <article className="task-card" key={t.id}><strong>{t.title}</strong>{t.dueAt && <small>Prazo: {new Date(t.dueAt).toLocaleString("pt-BR")}</small>}<button className="secondary" onClick={() => void loadTaskComments(t.id)}>Comentários</button>{taskComments[t.id] && <div className="file-comments">{taskComments[t.id].map(c => <p key={c.id}>{c.body}</p>)}<input value={taskCommentDrafts[t.id] || ""} onChange={e => setTaskCommentDrafts(old => ({ ...old, [t.id]: e.target.value }))} placeholder="Adicionar comentário"/><button className="secondary" onClick={() => void addTaskComment(t.id)}>Comentar</button></div>}<select value={t.status} onChange={e => void updateTask(t.id, e.target.value)}><option value="TODO">A fazer</option><option value="IN_PROGRESS">Em andamento</option><option value="REVIEW">Em revisão</option><option value="DONE">Concluída</option><option value="BLOCKED">Bloqueada</option></select></article>)}</div>)}</div></section>}
      {page === "Solicitações" && <section className="panel"><h2>Solicitações dos clientes</h2>{requests.map(r => <div className="item" key={r.id}><strong>{r.title}</strong><small>{r.status} · {r.description || ""}</small><div className="actions"><button className="secondary" onClick={() => void updateClientRequest(r.id, "IN_PROGRESS")}>Em andamento</button><button className="primary" onClick={() => void updateClientRequest(r.id, "COMPLETED")}>Concluir</button><button className="secondary" onClick={() => void updateClientRequest(r.id, "DECLINED")}>Recusar</button></div></div>)}</section>}
      {page === "Agenda" && <section className="panel"><div className="panel-head"><h2>Agenda da equipe</h2><button className="primary" onClick={() => setModal("event")}><Plus size={16}/> Novo evento</button></div>{events.map(e => <div className="item" key={e.id}><strong>{e.title}</strong><small>{e.startsAt ? new Date(e.startsAt).toLocaleString("pt-BR") : ""}</small></div>)}<h2>Prazos de tarefas</h2>{tasks.filter(t => t.dueAt).sort((a,b) => new Date(a.dueAt || "").getTime() - new Date(b.dueAt || "").getTime()).map(t => <div className="item" key={t.id}><strong>{t.title}</strong><small>{t.dueAt ? new Date(t.dueAt).toLocaleString("pt-BR") : ""}</small></div>)}</section>}
      {page === "Aprovações" && (user.role === "CLIENTE" ? <section className="panel"><h2>Projetos compartilhados</h2>{portal.projects.map(p => <div className="item" key={p.id}><strong>{p.name}</strong><small>{p.status}</small></div>)}<h2>Solicitações de aprovação</h2>{portal.approvals.map(a => <div className="item" key={a.id}><strong>{a.title}</strong><small>{a.status}</small><div className="actions"><button className="primary" onClick={() => void respondApproval(a.id, "APPROVED")}>Aprovar</button><button className="secondary" onClick={() => void respondApproval(a.id, "CHANGES_REQUESTED")}>Solicitar ajustes</button></div></div>)}</section> : <section className="panel"><div className="panel-head"><h2>Aprovações</h2></div><form className="stack-form" onSubmit={createApproval}><input required placeholder="Título da aprovação" value={approvalTitle} onChange={e => setApprovalTitle(e.target.value)}/><select required value={approvalProjectId} onChange={e => setApprovalProjectId(e.target.value)}><option value="">Vincular a um projeto</option>{projects.filter(p => p.clientId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="primary">Enviar para aprovação</button><small>Selecione um projeto associado a um cliente para disponibilizar a aprovação no portal.</small></form>{approvals.map(a => <div className="item" key={a.id}><strong>{a.title}</strong><small>{a.status} {a.clientResponse ? " · Retorno: " + a.clientResponse : ""}</small>{a.status === "PENDING" && <div className="actions"><button className="primary" onClick={() => void decideApproval(a.id, "APPROVED")}>Aprovar internamente</button><button className="secondary" onClick={() => void decideApproval(a.id, "REJECTED")}>Rejeitar</button></div>}</div>)}</section>)}
      {page === "Arquivos" && <section className="panel"><div className="panel-head"><h2>Arquivos do projeto</h2></div><form className="inline-form" onSubmit={uploadFile}><select value={uploadProjectId} onChange={e => setUploadProjectId(e.target.value)}><option value="">Arquivo geral da agência</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4,video/webm" onChange={e => setUpload(e.target.files?.[0] || null)}/><button className="primary" disabled={!upload}>Enviar arquivo</button><small>Máximo 15 MB · imagens, PDF e vídeo · armazenamento local</small></form>{files.map(f => <div className="item" key={f.id}><strong>{f.originalName}</strong><small>{f.projectId ? projects.find(p => p.id === f.projectId)?.name || "Projeto" : "Geral"} · {f.mimeType} · <a href={API + "/api/files/" + f.id + "/download"} onClick={async e => { e.preventDefault(); try { const response = await fetch(API + "/api/files/" + f.id + "/download", { credentials: "include" }); if (!response.ok) throw new Error("Falha no download"); const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = f.originalName || "arquivo"; a.click(); URL.revokeObjectURL(url); } catch (x) { setError(x instanceof Error ? x.message : "Erro"); } }}>Baixar</a></small><button className="secondary" onClick={() => void loadFileVersions(f.id)}>Versões</button><input type="file" aria-label="Enviar nova versão" onChange={e => { const selected = e.target.files?.[0]; if (selected) void uploadFileVersion(f.id, selected); }}/>{fileVersions[f.id]?.map(v => <div className="version-row" key={v.id}><small>Versão {v.versionNumber} · {v.createdAt ? new Date(v.createdAt).toLocaleString("pt-BR") : ""}</small><button className="secondary" onClick={() => void downloadFileVersion(f.id, v.id, v.versionNumber || "arquivo")}>Baixar versão</button></div>)}<button className="secondary" onClick={() => void loadFileComments(f.id)}>Comentários</button>{fileComments[f.id] && <div className="file-comments">{fileComments[f.id].map(c => <p key={c.id}>{c.body}<small>{c.timestampSeconds ? " · " + c.timestampSeconds + " s" : ""}{c.xPercent ? " · X " + c.xPercent + "%" : ""}{c.yPercent ? " · Y " + c.yPercent + "%" : ""}</small></p>)}<div className="marker-fields"><input type="number" min="0" step="0.1" placeholder="Tempo (s), para vídeo" value={mediaMetadata[f.id]?.timestamp || ""} onChange={e => setMediaMetadata(old => ({ ...old, [f.id]: { timestamp: e.target.value, x: old[f.id]?.x || "", y: old[f.id]?.y || "" } }))}/><input type="number" min="0" max="100" step="0.1" placeholder="X (%) imagem" value={mediaMetadata[f.id]?.x || ""} onChange={e => setMediaMetadata(old => ({ ...old, [f.id]: { timestamp: old[f.id]?.timestamp || "", x: e.target.value, y: old[f.id]?.y || "" } }))}/><input type="number" min="0" max="100" step="0.1" placeholder="Y (%) imagem" value={mediaMetadata[f.id]?.y || ""} onChange={e => setMediaMetadata(old => ({ ...old, [f.id]: { timestamp: old[f.id]?.timestamp || "", x: old[f.id]?.x || "", y: e.target.value } }))}/></div><input value={commentDrafts[f.id] || ""} onChange={e => setCommentDrafts(old => ({ ...old, [f.id]: e.target.value }))} placeholder="Adicionar comentário"/><button className="secondary" onClick={() => void addFileComment(f.id)}>Comentar</button></div>}</div>)}</section>}
      {page === "Notificações" && <section className="panel"><h2>Notificações internas</h2>{notifications.map(n => <div className="item" key={n.id}><strong>{n.title}</strong><small>{n.body}</small>{!n.readAt && <button className="secondary" onClick={() => void markRead(n.id)}>Marcar como lida</button>}</div>)}</section>}
      {page === "Cofre" && user.role === "ADMIN" && <section className="panel"><h2>Cofre de credenciais</h2><form className="stack-form" onSubmit={saveVault}><input placeholder="Nome da credencial" required value={vaultLabel} onChange={e => setVaultLabel(e.target.value)}/><input placeholder="Usuário (opcional)" value={vaultUser} onChange={e => setVaultUser(e.target.value)}/><input type="password" placeholder="Senha ou segredo" required value={vaultSecret} onChange={e => setVaultSecret(e.target.value)}/><button className="primary">Salvar criptografado</button></form>{vault.map(v => <div className="item" key={v.id}><strong>{v.label}</strong><small>{v.username || "Sem usuário"}</small><button className="secondary" onClick={() => void revealSecret(v.id)}>Revelar</button>{revealed[v.id] && <p className="secret">{revealed[v.id]}</p>}</div>)}</section>}
      {page === "Administração" && user.role === "ADMIN" && <><section className="panel"><h2>Convidar pessoas</h2><form className="stack-form" onSubmit={createInvite}><input type="email" placeholder="E-mail da pessoa" required value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}/><select value={inviteRole} onChange={e => setInviteRole(e.target.value as "EQUIPE" | "CLIENTE")}><option value="EQUIPE">Equipe</option><option value="CLIENTE">Cliente</option></select>{inviteRole === "CLIENTE" && <select required value={inviteClient} onChange={e => setInviteClient(e.target.value)}><option value="">Selecione o cliente</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}<button className="primary">Gerar convite</button><small>Sem envio de e-mail: compartilhe o link manualmente por um canal seguro.</small>{inviteLink && <p className="invite-link">{inviteLink}</p>}</form></section><section className="panel"><h2>Equipe e permissões</h2>{members.map(m => <div className="item member-row" key={m.membershipId}><div><strong>{m.name}</strong><small>{m.email}</small></div><select value={m.role} onChange={e => void changeRole(m.membershipId || "", e.target.value)}><option value="ADMIN">Administrador</option><option value="EQUIPE">Equipe</option><option value="CLIENTE">Cliente</option></select><button className="secondary" onClick={() => void resetMemberPassword(m.membershipId || "")}>Redefinir senha</button><button className="secondary" onClick={() => void removeMember(m.membershipId || "")}>Remover acesso</button></div>)}</section><section className="panel"><h2>Notificação para a equipe</h2><form className="stack-form" onSubmit={async e => { e.preventDefault(); const formElement = e.currentTarget; const formData = new FormData(formElement); try { await api("/api/notifications/broadcast", { method: "POST", body: JSON.stringify({ title: String(formData.get("title") || ""), body: String(formData.get("body") || "") }) }); formElement.reset(); setMessage("Notificação enviada para os membros da organização."); } catch (x) { setError(x instanceof Error ? x.message : "Erro ao enviar notificação."); } }}><input name="title" placeholder="Título" required/><textarea name="body" placeholder="Mensagem" required rows={3}/><button className="primary">Enviar notificação interna</button></form></section><section className="panel"><div className="panel-head"><h2>Auditoria recente</h2><button className="secondary" onClick={() => void loadAudit()}><Copy size={14}/> Atualizar</button></div>{audit.map(a => <div className="item" key={a.id}><strong>{a.action || a.title || a.name || a.status || a.id}</strong><small>{a.resourceType || ""} · {a.id}</small></div>)}</section></>}
      {page === "Portal do cliente" && user.role === "CLIENTE" && <section className="panel"><h2>Solicitar um serviço</h2><form className="stack-form" onSubmit={createClientRequest}><select value={requestClientId || portal.clients[0]?.id || ""} onChange={e => setRequestClientId(e.target.value)} required>{portal.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input required placeholder="Título da solicitação" value={requestTitle} onChange={e => setRequestTitle(e.target.value)}/><textarea rows={3} placeholder="Descreva o que precisa" value={requestDescription} onChange={e => setRequestDescription(e.target.value)}/><button className="primary">Enviar solicitação</button></form><h2>Suas solicitações</h2>{portal.requests.map(r => <div className="item" key={r.id}><strong>{r.title}</strong><small>{r.status} · {r.staffResponse || r.description || ""}</small></div>)}<h2>Arquivos compartilhados</h2>{portal.files.map(file => <div className="item" key={file.id}><strong>{file.originalName}</strong><small>{file.mimeType}</small><button className="secondary" onClick={() => void downloadPortalFile(file.id, file.originalName || "arquivo")}>Baixar arquivo</button></div>)}<h2>Seus projetos</h2>{portal.projects.map(p => <div className="item" key={p.id}><strong>{p.name}</strong><small>{p.description}</small></div>)}<h2>Suas aprovações</h2>{portal.approvals.map(a => <div className="item" key={a.id}><strong>{a.title}</strong><small>{a.status}</small><div className="actions"><button className="primary" onClick={() => void respondApproval(a.id, "APPROVED")}>Aprovar</button><button className="secondary" onClick={() => void respondApproval(a.id, "CHANGES_REQUESTED")}>Solicitar ajustes</button></div></div>)}</section>}
    </main>
    {modal && <div className="overlay"><section className="dialog"><button className="close" onClick={() => setModal(null)}>×</button><h2>Novo {modal === "client" ? "cliente" : modal === "project" ? "projeto" : modal === "task" ? "tarefa" : "evento"}</h2><input autoFocus value={value} onChange={e => setValue(e.target.value)} placeholder="Nome ou título"/>{modal === "client" && <><input value={clientContact} onChange={e => setClientContact(e.target.value)} placeholder="Pessoa de contato (opcional)"/><input value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="Telefone (opcional)"/><input value={clientWhatsapp} onChange={e => setClientWhatsapp(e.target.value)} placeholder="WhatsApp com DDI e DDD (ex.: 5511999999999)"/><textarea rows={3} value={clientNotes} onChange={e => setClientNotes(e.target.value)} placeholder="Observações (opcional)"/></>}{modal === "task" && <><select value={taskProjectId} onChange={e => setTaskProjectId(e.target.value)}><option value="">Tarefa sem projeto</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="datetime-local" value={taskDueAt} onChange={e => setTaskDueAt(e.target.value)}/></>}{modal === "project" && <select value={projectClientId} onChange={e => setProjectClientId(e.target.value)}><option value="">Projeto interno (sem cliente)</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}{modal === "event" && <input type="datetime-local" required value={dateValue} onChange={e => setDateValue(e.target.value)}/>}<button className="primary" onClick={() => void createItem()}>Salvar</button></section></div>}
  </div>;
}
