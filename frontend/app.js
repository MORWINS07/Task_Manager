const authSection = document.querySelector("#authSection");
const taskSection = document.querySelector("#taskSection");
const registerForm = document.querySelector("#registerForm");
const loginForm = document.querySelector("#loginForm");
const taskForm = document.querySelector("#taskForm");
const tasksContainer = document.querySelector("#tasks");
const messageBox = document.querySelector("#message");
const logoutButton = document.querySelector("#logoutButton");
const refreshButton = document.querySelector("#refreshButton");
const completedFilter = document.querySelector("#completedFilter");
const limitInput = document.querySelector("#limitInput");
const previousButton = document.querySelector("#previousButton");
const nextButton = document.querySelector("#nextButton");

let token = localStorage.getItem("taskManagerToken");
let skip = 0;

function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.remove("hidden");
  messageBox.style.background = isError ? "#ffe8e8" : "#e8f6ee";
  messageBox.style.color = isError ? "#782323" : "#1e5d37";
}

function clearMessage() {
  messageBox.textContent = "";
  messageBox.classList.add("hidden");
}

function setAuthenticated(isAuthenticated) {
  authSection.classList.toggle("hidden", isAuthenticated);
  taskSection.classList.toggle("hidden", !isAuthenticated);
  logoutButton.classList.toggle("hidden", !isAuthenticated);
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (
    !headers.has("Content-Type") &&
    !(options.body instanceof FormData) &&
    !(options.body instanceof URLSearchParams)
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "Request failed");
  }
  return data;
}

async function loadTasks() {
  clearMessage();
  const limit = Number(limitInput.value || 10);
  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  if (completedFilter.value !== "") {
    params.set("completed", completedFilter.value);
  }

  const tasks = await api(`/tasks?${params.toString()}`);
  renderTasks(tasks);
  previousButton.disabled = skip === 0;
  nextButton.disabled = tasks.length < limit;
}

function renderTasks(tasks) {
  if (!tasks.length) {
    tasksContainer.innerHTML = '<p class="empty">No tasks found.</p>';
    return;
  }

  tasksContainer.innerHTML = tasks
    .map(
      (task) => `
        <article class="task ${task.completed ? "completed" : ""}">
          <h3>${escapeHtml(task.title)}</h3>
          <p>${escapeHtml(task.description || "No description")}</p>
          <div class="task-actions">
            <button type="button" data-action="toggle" data-id="${task.id}" data-completed="${task.completed}">
              ${task.completed ? "Mark open" : "Complete"}
            </button>
            <button type="button" class="secondary" data-action="delete" data-id="${task.id}">Delete</button>
          </div>
        </article>
      `
    )
    .join("");
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return map[char];
  });
}

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(registerForm);
  try {
    await api("/register", {
      method: "POST",
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password"),
      }),
    });
    registerForm.reset();
    showMessage("Account created. You can log in now.");
  } catch (error) {
    showMessage(error.message, true);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(loginForm);
  const body = new URLSearchParams();
  body.set("username", form.get("username"));
  body.set("password", form.get("password"));

  try {
    const data = await api("/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    token = data.access_token;
    localStorage.setItem("taskManagerToken", token);
    loginForm.reset();
    setAuthenticated(true);
    await loadTasks();
  } catch (error) {
    showMessage(error.message, true);
  }
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(taskForm);
  try {
    await api("/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: form.get("title"),
        description: form.get("description") || null,
      }),
    });
    taskForm.reset();
    skip = 0;
    await loadTasks();
    showMessage("Task created.");
  } catch (error) {
    showMessage(error.message, true);
  }
});

tasksContainer.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  try {
    if (button.dataset.action === "toggle") {
      await api(`/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify({ completed: button.dataset.completed !== "true" }),
      });
      showMessage("Task updated.");
    }
    if (button.dataset.action === "delete") {
      await api(`/tasks/${id}`, { method: "DELETE" });
      showMessage("Task deleted.");
    }
    await loadTasks();
  } catch (error) {
    showMessage(error.message, true);
  }
});

logoutButton.addEventListener("click", () => {
  token = null;
  localStorage.removeItem("taskManagerToken");
  setAuthenticated(false);
  tasksContainer.innerHTML = "";
  clearMessage();
});

refreshButton.addEventListener("click", () => loadTasks().catch((error) => showMessage(error.message, true)));
completedFilter.addEventListener("change", () => {
  skip = 0;
  loadTasks().catch((error) => showMessage(error.message, true));
});
limitInput.addEventListener("change", () => {
  skip = 0;
  loadTasks().catch((error) => showMessage(error.message, true));
});
previousButton.addEventListener("click", () => {
  skip = Math.max(0, skip - Number(limitInput.value || 10));
  loadTasks().catch((error) => showMessage(error.message, true));
});
nextButton.addEventListener("click", () => {
  skip += Number(limitInput.value || 10);
  loadTasks().catch((error) => showMessage(error.message, true));
});

setAuthenticated(Boolean(token));
if (token) {
  loadTasks().catch(() => {
    token = null;
    localStorage.removeItem("taskManagerToken");
    setAuthenticated(false);
    showMessage("Session expired. Please log in again.", true);
  });
}
