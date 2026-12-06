/**
 * ALONE FOX LocalStorage & Project State Manager (Guest Mode).
 * Safely handles corrupted data and storage failures without falsely reporting success.
 */

const STORAGE_KEYS = {
  PROJECTS: 'alone_fox_projects_v1',
  ACTIVE_PROJECT_ID: 'alone_fox_active_project_id_v1',
  SETTINGS: 'alone_fox_settings_v1',
  ACTIVITY: 'alone_fox_activity_v1',
};

const DEFAULT_SETTINGS = {
  reducedMotion: false,
};

let lastStorageError = null;

function getLastStorageError() {
  return lastStorageError;
}

function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
    lastStorageError = null;
    return true;
  } catch (err) {
    lastStorageError = err?.message || 'Browser LocalStorage write failed (storage full or disabled).';
    return false;
  }
}

function generateId(prefix = 'proj') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      reducedMotion: Boolean(parsed?.reducedMotion),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  const merged = {
    reducedMotion: Boolean(settings?.reducedMotion),
  };
  const ok = safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
  return { ...merged, _saved: ok, _error: lastStorageError };
}

function getAllProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  } catch {
    return [];
  }
}

function saveAllProjects(projects) {
  return safeSetItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
}

function getProjectById(id) {
  if (!id) return null;
  return getAllProjects().find((p) => p.id === id) || null;
}

function getActiveProjectId() {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_PROJECT_ID) || null;
  } catch {
    return null;
  }
}

function setActiveProjectId(id) {
  try {
    if (id) {
      return safeSetItem(STORAGE_KEYS.ACTIVE_PROJECT_ID, id);
    }
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROJECT_ID);
    return true;
  } catch {
    return false;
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
      created_at: projectData.created_at || now,
      updated_at: now,
      review_status: projectData.review_status || 'In Review',
      ...projectData,
    };
    projects.unshift(saved);
  }

  const ok = saveAllProjects(projects);
  if (!ok) {
    return null;
  }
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
  if (!saveAllProjects(projects)) return null;
  logActivity('Duplicated Project', copy.project_name);
  return copy;
}

function deleteProject(id) {
  const projects = getAllProjects();
  const target = projects.find((p) => p.id === id);
  const filtered = projects.filter((p) => p.id !== id);
  if (!saveAllProjects(filtered)) return null;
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
  safeSetItem(STORAGE_KEYS.ACTIVITY, JSON.stringify(list.slice(0, 25)));
}

function clearAllLocalData() {
  try {
    localStorage.removeItem(STORAGE_KEYS.PROJECTS);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROJECT_ID);
    localStorage.removeItem(STORAGE_KEYS.ACTIVITY);
    return true;
  } catch {
    return false;
  }
}

function getStorageMetrics() {
  let bytes = 0;
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      const val = localStorage.getItem(key);
      if (val) bytes += new Blob([val]).size;
    }
  } catch {
    bytes = 0;
  }
  return {
    bytes,
    kb: (bytes / 1024).toFixed(2),
    projectCount: getAllProjects().length,
  };
}

function isStorageAvailable() {
  try {
    const testKey = '__alone_fox_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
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
  getLastStorageError,
  isStorageAvailable,
  generateId,
};
