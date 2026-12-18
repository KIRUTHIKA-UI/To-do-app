const API = "/api";
let token = localStorage.getItem("taskflow_token");
let tasks = [];
let currentFilter = "All";
let editingTaskId = null;
let isRegister = false;

const $ = id => document.getElementById(id);
const authView = $("authView"), appView = $("appView"), authForm = $("authForm");
const taskDialog = $("taskDialog"), taskForm = $("taskForm");

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(API + path, { ...options, headers });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) {
    if (response.status === 401 && token) logout();
    throw new Error(data.detail || "Something went wrong. Please try again.");
  }
  return data;
}

function showAuth() {
  authView.classList.remove("hidden");
  appView.classList.add("hidden");
  taskDialog.classList.add("hidden");
}
function showApp(user) {
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  $("welcomeName").textContent = user.name.split(" ")[0];
  $("sideName").textContent = user.name;
  $("avatar").textContent = user.name.charAt(0).toUpperCase();
  loadTasks();
}
function setAuthMode(register) {
  isRegister = register;
  $("authTitle").textContent = register ? "Create your account" : "Welcome back";
  $("authSubtitle").textContent = register ? "Set up your personal workspace." : "Sign in to manage your day.";
  $("nameLabel").classList.toggle("hidden", !register);
  $("name").required = register;
  $("password").autocomplete = register ? "new-password" : "current-password";
  $("authSubmit").textContent = register ? "Create account" : "Sign in";
  $("switchText").textContent = register ? "Already have an account?" : "New to TaskFlow?";
  $("switchAuth").textContent = register ? "Sign in" : "Create an account";
  $("authMessage").textContent = "";
}
$("switchAuth").addEventListener("click", () => setAuthMode(!isRegister));

authForm.addEventListener("submit", async e => {
  e.preventDefault();
  $("authMessage").textContent = "";
  $("authSubmit").disabled = true;
  try {
    const body = { email: $("email").value.trim(), password: $("password").value };
    if (isRegister) {
      body.name = $("name").value.trim();
      await request("/register", { method: "POST", body: JSON.stringify(body) });
      setAuthMode(false);
      $("email").value = body.email;
      $("authMessage").style.color = "#27865a";
      $("authMessage").textContent = "Account created. Please sign in.";
    } else {
      const result = await request("/login", { method: "POST", body: JSON.stringify(body) });
      token = result.access_token;
      localStorage.setItem("taskflow_token", token);
      showApp({ name: result.name, email: result.email });
    }
  } catch (err) {
    $("authMessage").style.color = "#c44747";
    $("authMessage").textContent = err.message;
  } finally { $("authSubmit").disabled = false; }
});

async function start() {
  if (!token) return showAuth();
  try { showApp(await request("/me")); }
  catch { token = null; localStorage.removeItem("taskflow_token"); showAuth(); }
}
function logout() {
  token = null; tasks = [];
  localStorage.removeItem("taskflow_token");
  showAuth();
}
$("logout").addEventListener("click", logout);

async function loadTasks() {
  try { tasks = await request("/tasks"); renderTasks(); }
  catch (err) { $("taskList").innerHTML = `<div class="empty-state">${escapeHTML(err.message)}</div>`; }
}
function renderTasks() {
  $("totalCount").textContent = tasks.length;
  $("pendingCount").textContent = tasks.filter(t => t.status === "Pending").length;
  $("progressCount").textContent = tasks.filter(t => t.status === "In Progress").length;
  $("completedCount").textContent = tasks.filter(t => t.status === "Completed").length;
  $("listTitle").textContent = currentFilter === "All" ? "All tasks" : currentFilter + " tasks";
  const search = $("searchInput").value.toLowerCase();
  let visible = tasks.filter(t => (currentFilter === "All" || t.status === currentFilter) &&
    (t.title.toLowerCase().includes(search) || (t.description || "").toLowerCase().includes(search)));
  const sort = $("sortSelect").value;
  visible.sort((a,b) => sort === "due" ? (a.due_date || "9999").localeCompare(b.due_date || "9999") :
    sort === "priority" ? ["High","Medium","Low"].indexOf(a.priority)-["High","Medium","Low"].indexOf(b.priority) : b.id-a.id);
  if (!visible.length) {
    $("taskList").innerHTML = `<div class="empty-state"><strong>${tasks.length ? "No matching tasks" : "Your workspace is clear"}</strong>${tasks.length ? "Try another search or filter." : "Create your first task to get started."}</div>`;
    return;
  }
  $("taskList").innerHTML = visible.map(t => `
    <article class="task-row">
      <div class="task-main">
        <div class="task-title-line"><h3>${escapeHTML(t.title)}</h3>
          <span class="pill priority-${t.priority.toLowerCase()}">${t.priority}</span>
          <span class="pill ${t.status === "Completed" ? "status-completed" : "status"}">${escapeHTML(t.status)}</span>
        </div>
        ${t.description ? `<p class="task-description">${escapeHTML(t.description)}</p>` : ""}
        <div class="task-meta"><span>▣ ${t.due_date ? formatDate(t.due_date) : "No due date"}</span></div>
      </div>
      <div class="task-actions">
        <button class="small-btn" data-action="status" data-id="${t.id}">${t.status === "Completed" ? "Reopen" : "Update status"}</button>
        <button class="small-btn" data-action="edit" data-id="${t.id}">Edit</button>
        <button class="small-btn danger" data-action="delete" data-id="${t.id}">Delete</button>
      </div>
    </article>`).join("");
}
function formatDate(value) {
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, {day:"numeric",month:"short",year:"numeric"});
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("taskList").addEventListener("click", async e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id), action = btn.dataset.action;
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  if (action === "edit") openTaskDialog(task);
  if (action === "delete" && confirm(`Delete "${task.title}"?`)) {
    try { await request(`/tasks/${id}`, {method:"DELETE"}); await loadTasks(); }
    catch (err) { alert(err.message); }
  }
  if (action === "status") {
    const next = task.status === "Pending" ? "In Progress" : task.status === "In Progress" ? "Completed" : "Pending";
    try { await request(`/tasks/${id}`, {method:"PUT", body:JSON.stringify({...task,status:next})}); await loadTasks(); }
    catch (err) { alert(err.message); }
  }
});
function openTaskDialog(task = null) {
  editingTaskId = task ? task.id : null;
  taskForm.reset();
  $("dialogTitle").textContent = task ? "Edit task" : "Create a task";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskPriority").value = task?.priority || "Medium";
  $("taskStatus").value = task?.status || "Pending";
  $("taskDate").value = task?.due_date || "";
  $("taskMessage").textContent = "";
  taskDialog.classList.remove("hidden");
  $("taskTitle").focus();
}
function closeTaskDialog() { taskDialog.classList.add("hidden"); }
$("addTaskBtn").addEventListener("click", () => openTaskDialog());
$("closeDialog").addEventListener("click", closeTaskDialog);
$("cancelDialog").addEventListener("click", closeTaskDialog);
taskDialog.addEventListener("click", e => { if (e.target === taskDialog) closeTaskDialog(); });
taskForm.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    title: $("taskTitle").value.trim(),
    description: $("taskDescription").value.trim(),
    priority: $("taskPriority").value,
    status: $("taskStatus").value,
    due_date: $("taskDate").value || null
  };
  try {
    if (editingTaskId) await request(`/tasks/${editingTaskId}`, {method:"PUT",body:JSON.stringify(body)});
    else await request("/tasks", {method:"POST",body:JSON.stringify(body)});
    closeTaskDialog(); await loadTasks();
  } catch (err) { $("taskMessage").textContent = err.message; }
});
document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(x => x.classList.remove("active"));
  btn.classList.add("active"); currentFilter = btn.dataset.filter; renderTasks();
}));
$("searchInput").addEventListener("input", renderTasks);
$("sortSelect").addEventListener("change", renderTasks);
start();
