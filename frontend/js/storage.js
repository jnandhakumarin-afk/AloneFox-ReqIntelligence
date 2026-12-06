/**
 * ALONE FOX LocalStorage & Project State Manager (Guest Mode).
 * Clearly separates local browser storage from external AI analysis calls.
 */

const STORAGE_KEYS = {
  PROJECTS: 'alone_fox_projects_v1',
  ACTIVE_PROJECT_ID: 'alone_fox_active_project_id_v1',
  SETTINGS: 'alone_fox_settings_v1',
  ACTIVITY: 'alone_fox_activity_v1',
};

const DEFAULT_SETTINGS = {
  reducedMotion: false,
  defaultProvider: 'gemini',
  sidebarCompactLabels: false,
};

function generateId(prefix = 'proj') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
  return merged;
}

function getAllProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveAllProjects(projects) {
  localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
}

function getProjectById(id) {
  if (!id) return null;
  return getAllProjects().find((p) => p.id === id) || null;
}

function getActiveProjectId() {
  return localStorage.getItem(STORAGE_KEYS.ACTIVE_PROJECT_ID) || null;
}

function setActiveProjectId(id) {
  if (id) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROJECT_ID, id);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROJECT_ID);
  }
}

function getActiveProject() {
  const activeId = getActiveProjectId();
  if (activeId) {
    const found = getProjectById(activeId);
    if (found) return found;
  }
  const all = getAllProjects();
  return all.length > 0 ? all[0] : null;
}

function upsertProject(projectData) {
  const projects = getAllProjects();
  const now = new Date().toISOString();
  const existingIdx = projects.findIndex((p) => p.id === projectData.id);

  let saved;
  if (existingIdx !== -1) {
    saved = {
      ...projects[existingIdx],
      ...projectData,
      updated_at: now,
    };
    projects[existingIdx] = saved;
  } else {
    saved = {
      id: projectData.id || generateId('proj'),
      created_at: now,
      updated_at: now,
      review_status: projectData.review_status || 'In Review',
      ...projectData,
    };
    projects.unshift(saved);
  }

  saveAllProjects(projects);
  setActiveProjectId(saved.id);
  return saved;
}

function duplicateProject(id) {
  const original = getProjectById(id);
  if (!original) return null;
  const copy = JSON.parse(JSON.stringify(original));
  const now = new Date().toISOString();
  copy.id = generateId('proj');
  copy.project_name = `${original.project_name} (Copy)`;
  copy.created_at = now;
  copy.updated_at = now;
  if (copy.brief) copy.brief.project_name = copy.project_name;
  const projects = getAllProjects();
  projects.unshift(copy);
  saveAllProjects(projects);
  logActivity('Duplicated Project', copy.project_name);
  return copy;
}

function deleteProject(id) {
  const projects = getAllProjects();
  const target = projects.find((p) => p.id === id);
  const filtered = projects.filter((p) => p.id !== id);
  saveAllProjects(filtered);
  if (getActiveProjectId() === id) {
    setActiveProjectId(filtered[0]?.id || null);
  }
  if (target) {
    logActivity('Deleted Project', target.project_name);
  }
  return filtered;
}

function getActivities() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVITY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function logActivity(action, detail) {
  const list = getActivities();
  list.unshift({
    id: generateId('act'),
    action,
    detail: detail || '',
    timestamp: new Date().toISOString(),
  });
  localStorage.setItem(STORAGE_KEYS.ACTIVITY, JSON.stringify(list.slice(0, 25)));
}

function clearAllLocalData() {
  localStorage.removeItem(STORAGE_KEYS.PROJECTS);
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROJECT_ID);
  localStorage.removeItem(STORAGE_KEYS.ACTIVITY);
}

function getStorageMetrics() {
  let bytes = 0;
  for (const key of Object.values(STORAGE_KEYS)) {
    const val = localStorage.getItem(key);
    if (val) bytes += new Blob([val]).size;
  }
  return {
    bytes,
    kb: (bytes / 1024).toFixed(2),
    projectCount: getAllProjects().length,
  };
}

window.AloneFoxStorage = {
  STORAGE_KEYS,
  loadSettings,
  saveSettings,
  getAllProjects,
  saveAllProjects,
  getProjectById,
  getActiveProjectId,
  setActiveProjectId,
  getActiveProject,
  upsertProject,
  duplicateProject,
  deleteProject,
  getActivities,
  logActivity,
  clearAllLocalData,
  getStorageMetrics,
  generateId,
};
