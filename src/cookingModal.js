import { state, updateRecipe } from './store.js';
import { sanitizeHtml, handleSmartPaste, handleLiveListShortcut } from './smartFormat.js';
import { vyshyvankaTrimSVG } from './florals.js';

let activeRecipeId = null;
let isEditing = false;
let fontSizePx = 21; // Default 20px-22px range
let wakeLockSentinel = null;

async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Wake lock may be denied on low battery or unsupported contexts
  }
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore release errors
    }
    wakeLockSentinel = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && activeRecipeId) {
    requestWakeLock();
  }
});

function getCleanBodyHtmlFromEditor(bodyEl) {
  if (!bodyEl) return '';
  const clone = bodyEl.cloneNode(true);
  clone.querySelectorAll('.cook-checked').forEach((el) => el.classList.remove('cook-checked'));
  return sanitizeHtml(clone.innerHTML);
}

function saveEditsIfChanged(recipe) {
  const modal = document.getElementById('cooking-modal');
  if (!modal || !recipe) return;

  const titleEl = modal.querySelector('#cook-modal-title');
  const bodyEl = modal.querySelector('#cook-modal-body');
  if (!titleEl || !bodyEl) return;

  const nextTitle = titleEl.textContent.trim();
  const nextBodyHtml = getCleanBodyHtmlFromEditor(bodyEl);
  const prevBodyHtml = sanitizeHtml(recipe.body_html || '');

  if (nextTitle !== (recipe.title || '').trim() || nextBodyHtml !== prevBodyHtml) {
    updateRecipe(
      recipe.id,
      { title: nextTitle, body_html: nextBodyHtml },
      { touchInteraction: true, updateEditedAt: true, immediate: true }
    );
  }
}

export function openCookingModal(recipeId) {
  const recipe = state.recipes.find((r) => r.id === recipeId);
  if (!recipe) return;

  activeRecipeId = recipeId;
  isEditing = false;

  // Touch last_interacted_at without overwriting updated_at
  updateRecipe(recipeId, {}, { touchInteraction: true, updateEditedAt: false, immediate: false });

  renderCookingModal();
  requestWakeLock();
}

export function closeCookingModal({ collapseToSaved = false } = {}) {
  const modal = document.getElementById('cooking-modal');
  if (!modal) return;

  const recipe = state.recipes.find((r) => r.id === activeRecipeId);
  if (recipe) {
    saveEditsIfChanged(recipe);
    if (collapseToSaved) {
      updateRecipe(recipe.id, { is_open: false }, { touchInteraction: true, updateEditedAt: false, immediate: true });
    }
  }

  activeRecipeId = null;
  isEditing = false;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  modal.innerHTML = '';
  releaseWakeLock();
}

function escapeAttr(str) {
  return (str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderCookingModal() {
  const modal = document.getElementById('cooking-modal');
  const recipe = state.recipes.find((r) => r.id === activeRecipeId);
  if (!modal || !recipe) return;

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const safeTitle = escapeAttr(recipe.title || 'Untitled Recipe');
  const sourceHtml = recipe.source_url
    ? `<a href="${escapeAttr(recipe.source_url)}" target="_blank" rel="noopener noreferrer"
         class="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-cornflower font-bold text-sm transition"
         title="Open original recipe source">
         <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/></svg>
         <span>Source</span>
       </a>`
    : '';

  modal.innerHTML = `
    <div class="wc-card w-full max-w-4xl h-[86vh] sm:h-[78vh] rounded-3xl flex flex-col overflow-hidden bg-paper">
      ${vyshyvankaTrimSVG()}
      <!-- Header -->
      <div class="px-4 sm:px-7 py-4 border-b border-wheat/70 bg-gradient-to-r from-amber-50/70 via-white to-blue-50/60 flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0 flex-1">
          <span class="inline-block text-xs font-bold uppercase tracking-wider text-sunflower mb-0.5">Cooking Mode</span>
          <h2
            id="cook-modal-title"
            contenteditable="${isEditing ? 'true' : 'false'}"
            data-placeholder="Recipe Title"
            class="recipe-title font-display text-2xl sm:text-3xl font-bold text-charcoal truncate ${isEditing ? 'bg-white px-2 py-1 rounded-lg border border-wheat' : ''}"
          >${safeTitle}</h2>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <!-- Font Size Stepper -->
          <div class="inline-flex items-center rounded-xl border border-wheat bg-white overflow-hidden">
            <button id="cook-font-dec" type="button" title="Decrease text size" aria-label="Decrease text size"
              class="min-w-[44px] min-h-[42px] px-2.5 text-base font-bold text-charcoal hover:bg-amber-50 border-r border-wheat/60 transition">
              &minus;A
            </button>
            <span class="px-2.5 text-sm font-bold text-stone-600 tabular-nums">${fontSizePx}px</span>
            <button id="cook-font-inc" type="button" title="Increase text size" aria-label="Increase text size"
              class="min-w-[44px] min-h-[42px] px-2.5 text-base font-bold text-charcoal hover:bg-amber-50 border-l border-wheat/60 transition">
              +A
            </button>
          </div>

          <!-- Clear Checks (only shown when items are checked) -->
          <button id="cook-clear-checks" type="button"
            class="hidden items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-sm transition"
            title="Uncheck all ingredients and steps">
            Clear Checks
          </button>

          <!-- Edit / Done Editing Toggle -->
          <button id="cook-toggle-edit" type="button"
            class="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl font-bold text-sm transition ${
              isEditing
                ? 'bg-cornflower text-white hover:bg-cornflower-light'
                : 'border border-wheat bg-white hover:bg-amber-50 text-charcoal'
            }">
            ${isEditing ? 'Done Editing' : 'Edit'}
          </button>

          ${sourceHtml}

          <!-- Close Button -->
          <button id="cook-close-x" type="button" title="Close Cooking Mode" aria-label="Close Cooking Mode"
            class="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-wheat bg-white hover:bg-red-50 hover:text-poppy text-xl font-bold text-stone-600 transition">
            &times;
          </button>
        </div>
      </div>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto px-5 sm:px-8 py-6 bg-white/95 space-y-6">
        ${
          recipe.photo_data
            ? `<div class="rounded-2xl border border-wheat/80 bg-amber-50/30 p-2">
                 <img src="${escapeAttr(recipe.photo_data)}" alt="Recipe card photo"
                   class="w-full max-h-[62vh] object-contain rounded-xl mx-auto" />
               </div>`
            : ''
        }
        <div
          id="cook-modal-body"
          contenteditable="${isEditing ? 'true' : 'false'}"
          data-cook-interactive="${isEditing ? 'false' : 'true'}"
          data-placeholder="Add ingredients and instructions..."
          class="recipe-body cook-body max-w-none"
          style="font-size: ${fontSizePx}px; line-height: 1.7;"
        >${sanitizeHtml(recipe.body_html || '')}</div>
      </div>

      <!-- Footer -->
      <div class="px-5 sm:px-7 py-4 border-t border-wheat/70 bg-amber-50/40 flex items-center justify-end">
        <button id="cook-done-btn" type="button"
          class="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-sunflower to-sunflower-light text-white font-bold text-base shadow-sm hover:brightness-105 transition">
          Done Cooking
        </button>
      </div>
    </div>
  `;

  const titleEl = modal.querySelector('#cook-modal-title');
  const bodyEl = modal.querySelector('#cook-modal-body');
  const clearBtn = modal.querySelector('#cook-clear-checks');

  const updateClearVisibility = () => {
    const hasChecked = bodyEl.querySelectorAll('.cook-checked').length > 0;
    if (hasChecked && !isEditing) {
      clearBtn.classList.remove('hidden');
      clearBtn.classList.add('inline-flex');
    } else {
      clearBtn.classList.add('hidden');
      clearBtn.classList.remove('inline-flex');
    }
  };

  // Interactive tap-to-cross-off in Cook Mode
  bodyEl.addEventListener('click', (e) => {
    if (isEditing) return;
    if (e.target.closest('a')) return;
    const li = e.target.closest('li');
    if (li && bodyEl.contains(li)) {
      li.classList.toggle('cook-checked');
      updateClearVisibility();
    }
  });

  // Smart paste & live list shortcuts in Edit mode
  bodyEl.addEventListener('paste', (e) => {
    if (isEditing) handleSmartPaste(e);
  });
  bodyEl.addEventListener('keydown', (e) => {
    if (isEditing) handleLiveListShortcut(e);
  });
  bodyEl.addEventListener('blur', () => {
    if (isEditing) saveEditsIfChanged(recipe);
  });
  titleEl.addEventListener('blur', () => {
    if (isEditing) saveEditsIfChanged(recipe);
  });

  clearBtn.addEventListener('click', () => {
    bodyEl.querySelectorAll('.cook-checked').forEach((el) => el.classList.remove('cook-checked'));
    updateClearVisibility();
  });

  modal.querySelector('#cook-font-dec').addEventListener('click', () => {
    fontSizePx = Math.max(16, fontSizePx - 2);
    bodyEl.style.fontSize = `${fontSizePx}px`;
    modal.querySelector('#cook-font-dec').nextElementSibling.textContent = `${fontSizePx}px`;
  });

  modal.querySelector('#cook-font-inc').addEventListener('click', () => {
    fontSizePx = Math.min(36, fontSizePx + 2);
    bodyEl.style.fontSize = `${fontSizePx}px`;
    modal.querySelector('#cook-font-dec').nextElementSibling.textContent = `${fontSizePx}px`;
  });

  modal.querySelector('#cook-toggle-edit').addEventListener('click', () => {
    if (isEditing) {
      saveEditsIfChanged(recipe);
      isEditing = false;
    } else {
      isEditing = true;
    }
    renderCookingModal();
  });

  modal.querySelector('#cook-close-x').addEventListener('click', () => {
    closeCookingModal({ collapseToSaved: false });
  });

  modal.querySelector('#cook-done-btn').addEventListener('click', () => {
    closeCookingModal({ collapseToSaved: true });
  });

  // Backdrop click closes modal
  modal.onclick = (e) => {
    if (e.target === modal) {
      closeCookingModal({ collapseToSaved: false });
    }
  };
}
