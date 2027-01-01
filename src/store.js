import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';
import { sanitizeHtml } from './smartFormat.js';

const LOCAL_STORAGE_KEY = 'ellas_cookin_recipes_v1';
const VIEW_MODE_KEY = 'ellas_kitchen_view_mode';
const COLLECTION_NAME = 'recipes';

function loadSavedViewMode() {
  try {
    const v = localStorage.getItem(VIEW_MODE_KEY);
    if (v === 'cards' || v === 'list') return v;
  } catch {
    // ignore
  }
  return 'cards';
}

export const state = {
  recipes: [],
  searchQuery: '',
  viewMode: loadSavedViewMode(),
  loading: true,
  saving: false,
  syncError: null,
  expandedLongCards: new Set(), // Tracks "Show More" state for multi-open cards
  editingSourceId: null,
};

let listeners = new Set();
let unsubscribeRecipes = null;
let migratedLocal = false;

export function subscribeStore(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn(state));
}

export function setStatePartial(patch) {
  if (patch.viewMode) {
    try {
      localStorage.setItem(VIEW_MODE_KEY, patch.viewMode);
    } catch {
      // ignore
    }
  }
  Object.assign(state, patch);
  notify();
}

export function getSortedRecipes() {
  return [...state.recipes].sort((a, b) => {
    const aTitle = (a.title || '').trim();
    const bTitle = (b.title || '').trim();
    if (!aTitle && bTitle) return -1;
    if (aTitle && !bTitle) return 1;
    return aTitle.localeCompare(bTitle, undefined, { sensitivity: 'base' });
  });
}

export function getFilteredRecipes() {
  const q = state.searchQuery.trim().toLowerCase();
  const sorted = getSortedRecipes();
  if (!q) return sorted;

  return sorted.filter((r) => {
    const title = (r.title || '').toLowerCase();
    const tmp = document.createElement('div');
    tmp.innerHTML = r.body_html || '';
    const bodyText = (tmp.textContent || '').toLowerCase();
    const source = (r.source_url || '').toLowerCase();
    return title.includes(q) || bodyText.includes(q) || source.includes(q);
  });
}

function cleanRecipeForFirestore(recipe) {
  return {
    id: String(recipe.id),
    title: String(recipe.title || ''),
    body_html: sanitizeHtml(recipe.body_html || ''),
    source_url: String(recipe.source_url || ''),
    photo_data: String(recipe.photo_data || ''),
    is_open: recipe.is_open !== false,
    created_at: Number(recipe.created_at || Date.now()),
    updated_at: Number(recipe.updated_at || Date.now()),
    last_interacted_at: Number(recipe.last_interacted_at || Date.now()),
  };
}

async function migrateLocalRecipesIfNeeded(existingRemoteIds) {
  if (migratedLocal) return;
  migratedLocal = true;

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return;
    const localList = JSON.parse(raw);
    if (!Array.isArray(localList) || localList.length === 0) return;

    const toUpload = localList.filter((r) => r?.id && !existingRemoteIds.has(r.id));
    if (toUpload.length > 0) {
      const batch = writeBatch(db);
      for (const r of toUpload) {
        const cleaned = cleanRecipeForFirestore(r);
        batch.set(doc(db, COLLECTION_NAME, cleaned.id), cleaned);
      }
      await batch.commit();
    }
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch (err) {
    console.warn('Local recipe migration skipped:', err);
  }
}

export function loadLocalRecipes() {
  if (unsubscribeRecipes) {
    unsubscribeRecipes();
    unsubscribeRecipes = null;
  }

  state.loading = true;
  state.syncError = null;
  notify();

  const colRef = collection(db, COLLECTION_NAME);
  unsubscribeRecipes = onSnapshot(
    colRef,
    (snapshot) => {
      const list = [];
      const ids = new Set();
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const id = data.id || docSnap.id;
        ids.add(id);
        list.push({ ...data, id });
      });

      state.recipes = list;
      state.loading = false;
      state.syncError = null;
      notify();

      migrateLocalRecipesIfNeeded(ids);
    },
    (err) => {
      console.error('Firestore sync error:', err);
      state.loading = false;
      state.syncError =
        'Unable to connect to Cloud Firestore. Make sure Firestore is enabled for this project.';
      notify();
    }
  );
}

async function saveSingleRecipeToFirestore(recipe) {
  state.saving = true;
  notify();
  try {
    const cleaned = cleanRecipeForFirestore(recipe);
    await setDoc(doc(db, COLLECTION_NAME, cleaned.id), cleaned);
    state.syncError = null;
  } catch (err) {
    console.error('Failed to save recipe to Firestore:', err);
    state.syncError = 'Could not save changes to the cloud. Please check your connection.';
  } finally {
    state.saving = false;
    notify();
  }
}

export function createRecipe() {
  const now = Date.now();
  const id = `rec_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const newRecipe = {
    id,
    title: '',
    body_html: '',
    source_url: '',
    photo_data: '',
    is_open: true,
    created_at: now,
    updated_at: now,
    last_interacted_at: now,
  };

  // Collapse any currently open recipes so only one is open at a time
  const previouslyOpen = state.recipes.filter((r) => r.is_open !== false);
  const collapsedOthers = state.recipes.map((r) =>
    r.is_open !== false ? { ...r, is_open: false } : r
  );

  state.recipes = [newRecipe, ...collapsedOthers];
  notify();

  if (previouslyOpen.length > 0) {
    state.saving = true;
    notify();
    const batch = writeBatch(db);
    batch.set(doc(db, COLLECTION_NAME, newRecipe.id), cleanRecipeForFirestore(newRecipe));
    for (const r of previouslyOpen) {
      batch.set(doc(db, COLLECTION_NAME, r.id), cleanRecipeForFirestore({ ...r, is_open: false }));
    }
    batch
      .commit()
      .then(() => {
        state.syncError = null;
      })
      .catch((err) => {
        console.error('Failed to create recipe in Firestore:', err);
        state.syncError = 'Could not save changes to the cloud. Please check your connection.';
      })
      .finally(() => {
        state.saving = false;
        notify();
      });
  } else {
    saveSingleRecipeToFirestore(newRecipe);
  }
  return newRecipe;
}

export function updateRecipe(id, updates, { touchInteraction = true, updateEditedAt = false } = {}) {
  const idx = state.recipes.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  const existing = state.recipes[idx];
  const now = Date.now();
  const next = {
    ...existing,
    ...updates,
  };

  if (updates.body_html !== undefined) {
    next.body_html = sanitizeHtml(updates.body_html);
  }
  if (touchInteraction) {
    next.last_interacted_at = now;
  }
  if (updateEditedAt) {
    next.updated_at = now;
  }

  // If opening this recipe, collapse any other open recipes so only one is open at a time
  const othersToCollapse =
    updates.is_open === true
      ? state.recipes.filter((r) => r.id !== id && r.is_open !== false)
      : [];

  state.recipes = state.recipes.map((r) => {
    if (r.id === id) return next;
    if (updates.is_open === true && r.is_open !== false) return { ...r, is_open: false };
    return r;
  });
  notify();

  if (othersToCollapse.length > 0) {
    state.saving = true;
    notify();
    const batch = writeBatch(db);
    batch.set(doc(db, COLLECTION_NAME, next.id), cleanRecipeForFirestore(next));
    for (const r of othersToCollapse) {
      batch.set(doc(db, COLLECTION_NAME, r.id), cleanRecipeForFirestore({ ...r, is_open: false }));
    }
    batch
      .commit()
      .then(() => {
        state.syncError = null;
      })
      .catch((err) => {
        console.error('Failed to update recipes in Firestore:', err);
        state.syncError = 'Could not save changes to the cloud. Please check your connection.';
      })
      .finally(() => {
        state.saving = false;
        notify();
      });
  } else {
    saveSingleRecipeToFirestore(next);
  }
  return next;
}

export async function deleteRecipe(id) {
  state.recipes = state.recipes.filter((r) => r.id !== id);
  state.expandedLongCards.delete(id);
  notify();

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    state.syncError = null;
  } catch (err) {
    console.error('Failed to delete recipe:', err);
    state.syncError = 'Could not delete recipe from the cloud.';
    notify();
  }
}

export async function setAllOpenState(isOpen) {
  const updated = state.recipes.map((r) => ({
    ...r,
    is_open: isOpen,
  }));
  state.recipes = updated;
  notify();

  try {
    const batch = writeBatch(db);
    for (const r of updated) {
      batch.set(doc(db, COLLECTION_NAME, r.id), cleanRecipeForFirestore(r));
    }
    await batch.commit();
    state.syncError = null;
  } catch (err) {
    console.error('Failed to update all recipes:', err);
    state.syncError = 'Could not update recipes in the cloud.';
    notify();
  }
}
