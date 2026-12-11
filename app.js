const STORAGE_KEY = "employee_message_templates_v1";

const DEFAULT_DATA = {
  employees: [
  ]
};

// מוודא שהמבנה של הנתונים תקין (למשל עובד בלי רשימת תבניות)
function normalizeState(data) {
  const employees = Array.isArray(data?.employees) ? data.employees : [];
  return {
    employees: employees
      .filter((emp) => emp && typeof emp === "object")
      .map((emp, i) => ({
        ...emp,
        id: emp.id || "emp-" + Date.now() + "-" + i,
        name: String(emp.name ?? ""),
        templates: Array.isArray(emp.templates) ? emp.templates : []
      }))
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
    return normalizeState(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast("לא ניתן לשמור את השינויים בדפדפן");
  }
}

let state = loadState();
let activeEmployeeId = null;
let renamingEmployeeId = null;
let deletingEmployeeId = null;
let lastFocusedEl = null;
let toastTimer = null;

// אלמנטים ב-DOM
const homeView = document.getElementById("homeView");
const workspaceView = document.getElementById("workspaceView");
const notesGrid = document.getElementById("notesGrid");
const addEmployeeForm = document.getElementById("addEmployeeForm");
const newEmployeeNameInput = document.getElementById("newEmployeeName");

const backHomeBtn = document.getElementById("backHomeBtn");
const employeeTitle = document.getElementById("employeeTitle");
const openAddTemplateBtn = document.getElementById("openAddTemplateBtn");
const searchTemplatesInput = document.getElementById("searchTemplatesInput");
const categoriesContainer = document.getElementById("categoriesContainer");

const templateModal = document.getElementById("templateModal");
const templateForm = document.getElementById("templateForm");
const categorySelect = document.getElementById("categorySelect");
const customCategoryGroup = document.getElementById("customCategoryGroup");
const customCategoryInput = document.getElementById("customCategoryInput");
const templateDescriptionInput = document.getElementById("templateDescriptionInput");
const templateTextInput = document.getElementById("templateTextInput");
const cancelModalBtn = document.getElementById("cancelModalBtn");

const renameModal = document.getElementById("renameModal");
const renameForm = document.getElementById("renameForm");
const renameInput = document.getElementById("renameInput");
const cancelRenameBtn = document.getElementById("cancelRenameBtn");

const confirmModal = document.getElementById("confirmModal");
const confirmMessage = document.getElementById("confirmMessage");
const cancelConfirmBtn = document.getElementById("cancelConfirmBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

const toastEl = document.getElementById("toast");

// חיווי קופץ. אפשר להוסיף כפתור פעולה (למשל "ביטול") שמבצע onAction
function showToast(message, options = {}) {
  const { actionLabel, onAction, duration } = options;

  toastEl.textContent = message;
  toastEl.classList.toggle("has-action", Boolean(actionLabel && onAction));

  if (actionLabel && onAction) {
    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = "toast-action";
    actionBtn.textContent = actionLabel;
    actionBtn.addEventListener("click", () => {
      hideToast();
      onAction();
    });
    toastEl.appendChild(actionBtn);
  }

  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration ?? (actionLabel ? 6000 : 1800));
}

function hideToast() {
  clearTimeout(toastTimer);
  toastEl.classList.remove("show");
}

function getActiveEmployee() {
  return state.employees.find((emp) => emp.id === activeEmployeeId) || null;
}

// פתיחה וסגירה כלליות של מודאלים (כולל החזרת הפוקוס)
function openModalEl(modal, focusEl) {
  lastFocusedEl = document.activeElement;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  if (focusEl) focusEl.focus();
}

function closeModalEl(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  if (lastFocusedEl && document.contains(lastFocusedEl)) {
    lastFocusedEl.focus();
  }
  lastFocusedEl = null;
}

// רינדור פתקוני העובדים בעמוד הבית
function renderEmployeesHome() {
  notesGrid.innerHTML = "";

  state.employees.forEach((emp) => {
    const note = document.createElement("div");
    note.className = "sticky-note";
    note.dataset.id = emp.id;

    const count = emp.templates.length;
    const countLabel =
      count === 0 ? "אין תבניות עדיין" : count === 1 ? "תבנית אחת" : `${count} תבניות`;

    const safeName = escapeHtml(emp.name);

    note.innerHTML = `
      <button type="button" class="note-main" aria-label="פתח עמוד תבניות של ${safeName}">
        <span class="note-pin"></span>
        <span class="note-name">${safeName}</span>
        <span class="note-meta">${countLabel}</span>
      </button>
      <div class="note-actions">
        <button type="button" class="note-action rename-btn" title="שינוי שם" aria-label="שינוי שם של ${safeName}">✎</button>
        <button type="button" class="note-action danger delete-note-btn" title="מחק עובד" aria-label="מחק את ${safeName}">✕</button>
      </div>
    `;

    note
      .querySelector(".note-main")
      .addEventListener("click", () => openEmployeeWorkspace(emp.id));
    note
      .querySelector(".rename-btn")
      .addEventListener("click", () => openRenameModal(emp.id));
    note
      .querySelector(".delete-note-btn")
      .addEventListener("click", () => openDeleteEmployeeConfirm(emp.id));

    notesGrid.appendChild(note);
  });
}

function openEmployeeWorkspace(employeeId) {
  activeEmployeeId = employeeId;
  const emp = getActiveEmployee();
  if (!emp) return;

  employeeTitle.textContent = `תבניות הודעה — ${emp.name}`;
  searchTemplatesInput.value = "";
  homeView.classList.add("hidden");
  workspaceView.classList.add("active");
  renderWorkspace();
}

function goHome() {
  activeEmployeeId = null;
  workspaceView.classList.remove("active");
  homeView.classList.remove("hidden");
  renderEmployeesHome();
}

// רינדור קטגוריות ותבניות בעמוד העובד
function renderWorkspace() {
  const emp = getActiveEmployee();
  if (!emp) return;

  const query = searchTemplatesInput.value.trim().toLowerCase();
  const filtered = emp.templates.filter(
    (tpl) =>
      tpl.text.toLowerCase().includes(query) ||
      tpl.category.toLowerCase().includes(query) ||
      String(tpl.description || "").toLowerCase().includes(query)
  );

  categoriesContainer.innerHTML = "";

  if (filtered.length === 0) {
    categoriesContainer.innerHTML = `
      <div class="empty-state">
        אין תבניות להצגה. לחצו על <strong>"+ הוסף תבנית"</strong> כדי ליצור תבנית חדשה.
      </div>
    `;
    return;
  }

  // קיבוץ לפי קטגוריה תוך שמירת סדר ההופעה
  const grouped = new Map();
  filtered.forEach((tpl) => {
    if (!grouped.has(tpl.category)) {
      grouped.set(tpl.category, []);
    }
    grouped.get(tpl.category).push(tpl);
  });

  grouped.forEach((templates, categoryName) => {
    const section = document.createElement("section");
    section.className = "category-section";

    const header = document.createElement("div");
    header.className = "category-header";
    header.innerHTML = `
      <h3 class="category-title">${escapeHtml(categoryName)}</h3>
      <span class="category-badge">${templates.length}</span>
    `;

    const list = document.createElement("div");
    list.className = "templates-list";

    templates.forEach((tpl) => {
      const item = document.createElement("div");
      item.className = "template-item";
      item.tabIndex = 0;
      item.title = "לחצו להעתקת התבנית";

      const descriptionHtml = tpl.description
        ? `<span class="template-desc">${escapeHtml(String(tpl.description))}</span>`
        : "";

      item.innerHTML = `
        <div class="template-body">
          ${descriptionHtml}
          <span class="template-text">${escapeHtml(tpl.text)}</span>
        </div>
        <div class="template-actions">
          <span class="copy-hint">לחץ להעתקה</span>
          <button
            type="button"
            class="delete-btn"
            title="מחק תבנית"
            aria-label="מחק תבנית"
          >✕</button>
        </div>
      `;

      // העתקה בלחיצה על התבנית
      item.addEventListener("click", async () => {
        await copyTextToClipboard(tpl.text);
        showToast("התבנית הועתקה ללוח");
      });

      item.addEventListener("keydown", async (e) => {
        // מתעלמים מלחיצות מקלדת שמגיעות מכפתור המחיקה עצמו
        if (e.target !== item) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          await copyTextToClipboard(tpl.text);
          showToast("התבנית הועתקה ללוח");
        }
      });

      // מחיקה בלחיצה על כפתור המחיקה (ללא הפעלת ההעתקה)
      const deleteBtn = item.querySelector(".delete-btn");
      deleteBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteTemplate(tpl.id);
      });

      list.appendChild(item);
    });

    section.appendChild(header);
    section.appendChild(list);
    categoriesContainer.appendChild(section);
  });
}

async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const helper = document.createElement("textarea");
    helper.value = text;
    document.body.appendChild(helper);
    helper.select();
    document.execCommand("copy");
    document.body.removeChild(helper);
  }
}

// מחיקת תבנית, עם אפשרות ביטול (שחזור לאותו מקום ברשימה)
function deleteTemplate(templateId) {
  const emp = getActiveEmployee();
  if (!emp) return;

  const index = emp.templates.findIndex((tpl) => tpl.id === templateId);
  if (index === -1) return;

  const employeeId = emp.id;
  const [removed] = emp.templates.splice(index, 1);
  saveState();
  renderWorkspace();

  showToast("התבנית נמחקה", {
    actionLabel: "ביטול",
    onAction: () => {
      const target = state.employees.find((e) => e.id === employeeId);
      if (!target) return;

      target.templates.splice(Math.min(index, target.templates.length), 0, removed);
      saveState();
      if (activeEmployeeId === employeeId) {
        renderWorkspace();
      }
      showToast("התבנית שוחזרה");
    }
  });
}

// הוספת עובד חדש
addEmployeeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = newEmployeeNameInput.value.trim();
  if (!name) return;

  state.employees.push({
    id: "emp-" + Date.now(),
    name,
    templates: []
  });
  saveState();
  newEmployeeNameInput.value = "";
  renderEmployeesHome();
  showToast(`נוסף פתקון עבור ${name}`);
});

// שינוי שם עובד
function openRenameModal(employeeId) {
  const emp = state.employees.find((e) => e.id === employeeId);
  if (!emp) return;

  renamingEmployeeId = employeeId;
  renameInput.value = emp.name;
  openModalEl(renameModal, renameInput);
  renameInput.select();
}

renameForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const emp = state.employees.find((x) => x.id === renamingEmployeeId);
  const newName = renameInput.value.trim();
  if (!emp || !newName) return;

  const employeeId = emp.id;
  const changed = newName !== emp.name;
  emp.name = newName;
  renamingEmployeeId = null;

  if (changed) saveState();
  closeModalEl(renameModal);
  renderEmployeesHome();

  // מחזירים את הפוקוס לפתקון שהשם שלו שונה (הרינדור יוצר אותו מחדש)
  const noteBtn = notesGrid.querySelector(`[data-id="${employeeId}"] .note-main`);
  if (noteBtn) noteBtn.focus();

  if (changed) showToast(`השם שונה ל-${newName}`);
});

cancelRenameBtn.addEventListener("click", () => {
  renamingEmployeeId = null;
  closeModalEl(renameModal);
});

// מחיקת עובד: אישור ואז ביטול אפשרי
function openDeleteEmployeeConfirm(employeeId) {
  const emp = state.employees.find((e) => e.id === employeeId);
  if (!emp) return;

  deletingEmployeeId = employeeId;
  const count = emp.templates.length;
  const templatesNote =
    count === 0
      ? ""
      : count === 1
        ? " גם התבנית שלו תימחק."
        : ` גם ${count} התבניות שלו יימחקו.`;

  confirmMessage.textContent = `למחוק את ${emp.name}?${templatesNote}`;
  openModalEl(confirmModal, cancelConfirmBtn);
}

confirmDeleteBtn.addEventListener("click", () => {
  const index = state.employees.findIndex((e) => e.id === deletingEmployeeId);
  deletingEmployeeId = null;
  lastFocusedEl = null; // הפתקון נמחק, אין לאן להחזיר פוקוס
  closeModalEl(confirmModal);
  if (index === -1) return;

  const [removed] = state.employees.splice(index, 1);
  saveState();
  renderEmployeesHome();

  showToast(`${removed.name} נמחק`, {
    actionLabel: "ביטול",
    onAction: () => {
      state.employees.splice(Math.min(index, state.employees.length), 0, removed);
      saveState();
      renderEmployeesHome();
      showToast(`${removed.name} שוחזר`);
    }
  });
});

cancelConfirmBtn.addEventListener("click", () => {
  deletingEmployeeId = null;
  closeModalEl(confirmModal);
});

// פתיחה וסגירה של מודאל הוספת תבנית
function openModal() {
  categorySelect.value = "תביעות";
  customCategoryInput.value = "";
  customCategoryGroup.style.display = "none";
  customCategoryInput.required = false;
  templateDescriptionInput.value = "";
  templateTextInput.value = "";
  openModalEl(templateModal, categorySelect);
}

function closeModal() {
  closeModalEl(templateModal);
}

categorySelect.addEventListener("change", () => {
  const isOther = categorySelect.value === "other";
  customCategoryGroup.style.display = isOther ? "block" : "none";
  customCategoryInput.required = isOther;
  if (isOther) {
    customCategoryInput.focus();
  }
});

templateForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const emp = getActiveEmployee();
  if (!emp) return;

  const selected = categorySelect.value;
  const category =
    selected === "other" ? customCategoryInput.value.trim() : selected;
  const description = templateDescriptionInput.value.trim();
  const text = templateTextInput.value.trim();

  if (!category || !text) return;

  emp.templates.push({
    id: "tpl-" + Date.now(),
    category,
    description,
    text
  });

  saveState();
  closeModal();
  renderWorkspace();
  showToast("התבנית נוספה בהצלחה");
});

// לחיצה על הרקע האפל סוגרת את המודאל
document.querySelectorAll(".modal-backdrop").forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      renamingEmployeeId = null;
      deletingEmployeeId = null;
      closeModalEl(modal);
    }
  });
});

// Escape סוגר כל מודאל פתוח
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".modal-backdrop.open").forEach((modal) => {
    renamingEmployeeId = null;
    deletingEmployeeId = null;
    closeModalEl(modal);
  });
});

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

backHomeBtn.addEventListener("click", goHome);
openAddTemplateBtn.addEventListener("click", openModal);
cancelModalBtn.addEventListener("click", closeModal);
searchTemplatesInput.addEventListener("input", renderWorkspace);

renderEmployeesHome();