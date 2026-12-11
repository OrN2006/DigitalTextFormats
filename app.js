const STORAGE_KEY = "employee_message_templates_v1";

const DEFAULT_DATA = {
  employees: [
    {
      id: "emp-1",
      name: "דנה כהן",
      templates: [
        {
          id: "tpl-1",
          category: "תביעות",
          text: "שלום, קיבלנו את פנייתך בנושא התביעה. המסמכים הועברו לבדיקה ונעדכן אותך בהקדם."
        },
        {
          id: "tpl-2",
          category: "גביה",
          text: "שלום, תזכורת ידידותית כי יתרת החשבון לתשלום פתוחה. נשמח לסייע בכל שאלה."
        }
      ]
    },
    {
      id: "emp-2",
      name: "איתי לוי",
      templates: [
        {
          id: "tpl-3",
          category: "תביעות",
          text: "היי, לצורך המשך הטיפול בתביעה יש לצרף אישור משטרה או צילום מסמך רלוונטי."
        }
      ]
    },
    {
      id: "emp-3",
      name: "נועה מזרחי",
      templates: []
    }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let activeEmployeeId = null;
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
const templateTextInput = document.getElementById("templateTextInput");
const cancelModalBtn = document.getElementById("cancelModalBtn");
const toastEl = document.getElementById("toast");

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 1800);
}

function getActiveEmployee() {
  return state.employees.find((emp) => emp.id === activeEmployeeId) || null;
}

// רינדור פתקוני העובדים בעמוד הבית
function renderEmployeesHome() {
  notesGrid.innerHTML = "";

  state.employees.forEach((emp) => {
    const note = document.createElement("article");
    note.className = "sticky-note";
    note.tabIndex = 0;
    note.setAttribute("role", "button");
    note.setAttribute("aria-label", `פתח עמוד תבניות של ${emp.name}`);

    const count = emp.templates.length;
    const countLabel =
      count === 0 ? "אין תבניות עדיין" : count === 1 ? "תבנית אחת" : `${count} תבניות`;

    note.innerHTML = `
      <div class="note-pin"></div>
      <div class="note-name">${escapeHtml(emp.name)}</div>
      <div class="note-meta">${countLabel}</div>
    `;

    note.addEventListener("click", () => openEmployeeWorkspace(emp.id));
    note.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openEmployeeWorkspace(emp.id);
      }
    });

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
      tpl.category.toLowerCase().includes(query)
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

      item.innerHTML = `
        <span class="template-text">${escapeHtml(tpl.text)}</span>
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

function deleteTemplate(templateId) {
  const emp = getActiveEmployee();
  if (!emp) return;

  emp.templates = emp.templates.filter((tpl) => tpl.id !== templateId);
  saveState();
  renderWorkspace();
  showToast("התבנית נמחקה");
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

// פתיחה וסגירה של מודאל הוספת תבנית
function openModal() {
  categorySelect.value = "תביעות";
  customCategoryInput.value = "";
  customCategoryGroup.style.display = "none";
  customCategoryInput.required = false;
  templateTextInput.value = "";
  templateModal.classList.add("open");
  templateModal.setAttribute("aria-hidden", "false");
  categorySelect.focus();
}

function closeModal() {
  templateModal.classList.remove("open");
  templateModal.setAttribute("aria-hidden", "true");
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
  const text = templateTextInput.value.trim();

  if (!category || !text) return;

  emp.templates.push({
    id: "tpl-" + Date.now(),
    category,
    text
  });

  saveState();
  closeModal();
  renderWorkspace();
  showToast("התבנית נוספה בהצלחה");
});

templateModal.addEventListener("click", (e) => {
  if (e.target === templateModal) {
    closeModal();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && templateModal.classList.contains("open")) {
    closeModal();
  }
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
