import './style.css';
import {
  state,
  subscribeStore,
  setStatePartial,
  loadLocalRecipes,
  getFilteredRecipes,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  setAllOpenState,
} from './store.js';
import {
  headerFloralLeftSVG,
  headerFloralRightSVG,
  vyshyvankaTrimSVG,
  cardCornerFloralSVG,
} from './florals.js';
import {
  sanitizeHtml,
  handleSmartPaste,
  handleLiveListShortcut,
  toggleBulletListOnSelection,
} from './smartFormat.js';
import { compressRecipePhoto } from './imageUtils.js';
import {
  normalizeUrl,
  getDomainFromUrl,
  extractTitleFromUrlSlug,
  fetchRecipeTitle,
} from './linkUtils.js';
import { openCookingModal } from './cookingModal.js';

const appEl = document.getElementById('app');
let pendingDeleteId = null;

function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortDate(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

// ==========================================
// Delete Confirmation Modal
// ==========================================
function openDeleteModal(recipeId) {
  const recipe = state.recipes.find((r) => r.id === recipeId);
  if (!recipe) return;
  pendingDeleteId = recipeId;

  const modal = document.getElementById('delete-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const title = recipe.title?.trim() || 'Untitled Recipe';

  modal.innerHTML = `
    <div class="wc-card w-full max-w-md rounded-2xl overflow-hidden bg-paper">
      <div class="p-6">
        <div class="flex items-center gap-3 mb-3">
          <div class="w-11 h-11 rounded-full bg-poppy-light text-poppy flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>
            </svg>
          </div>
          <h3 id="delete-modal-title" class="font-display text-xl font-bold text-charcoal">Delete Recipe?</h3>
        </div>
        <p class="text-base text-stone-700 leading-relaxed mb-6">
          Are you sure you want to delete <strong>${escapeHtml(title)}</strong>? This cannot be undone.
        </p>
        <div class="flex items-center justify-end gap-3">
          <button id="delete-cancel-btn" type="button"
            class="min-h-[44px] px-5 py-2 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-base transition">
            Cancel
          </button>
          <button id="delete-confirm-btn" type="button"
            class="min-h-[44px] px-5 py-2 rounded-xl bg-poppy hover:bg-red-700 text-white font-bold text-base transition">
            Delete Recipe
          </button>
        </div>
      </div>
    </div>
  `;

  modal.querySelector('#delete-cancel-btn').addEventListener('click', closeDeleteModal);
  modal.querySelector('#delete-confirm-btn').addEventListener('click', () => {
    if (pendingDeleteId) {
      deleteRecipe(pendingDeleteId);
    }
    closeDeleteModal();
  });
  modal.onclick = (e) => {
    if (e.target === modal) closeDeleteModal();
  };
}

function closeDeleteModal() {
  pendingDeleteId = null;
  const modal = document.getElementById('delete-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  modal.innerHTML = '';
}

// ==========================================
// Main Recipe Book App
// ==========================================

// ==========================================
// Recipe Card Renderers
// ==========================================
function buildHeaderActionsHtml(recipe, isOpen) {
  const hasSource = Boolean(recipe.source_url);

  const primaryWebsiteBtn = hasSource
    ? `<a href="${escapeHtml(recipe.source_url)}" target="_blank" rel="noopener noreferrer"
         title="Open recipe website" aria-label="Open recipe website"
         class="min-w-[42px] min-h-[42px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cornflower to-cornflower-light text-white font-bold text-sm hover:brightness-105 transition">
         <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
           <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/>
         </svg>
         <span>Open Recipe</span>
       </a>`
    : '';

  const bulletBtn = isOpen
    ? `<button type="button" data-action="bullet"
         title="Toggle bulleted list" aria-label="Toggle bulleted list"
         class="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl border border-wheat/80 bg-white hover:bg-amber-50 text-charcoal transition">
         <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
           <path stroke-linecap="round" stroke-linejoin="round" d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>
         </svg>
       </button>`
    : '';

  return `
    <div class="flex items-center flex-wrap gap-1.5 shrink-0">
      ${primaryWebsiteBtn}
      ${bulletBtn}

      <button type="button" data-action="toggle-open"
        title="${isOpen ? 'Collapse to Saved' : 'Expand recipe'}"
        aria-label="${isOpen ? 'Collapse to Saved' : 'Expand recipe'}"
        class="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl border border-wheat/80 bg-white hover:bg-amber-50 text-charcoal transition">
        ${
          isOpen
            ? `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5"/></svg>`
            : `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5"/></svg>`
        }
      </button>

      <!-- More Actions Dropdown (Cook Mode, Copy & Delete) -->
      <div class="relative" data-role="more-menu-wrap">
        <button type="button" data-action="more-toggle"
          title="More actions" aria-label="More actions" aria-haspopup="true" aria-expanded="false"
          class="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl border border-wheat/80 bg-white hover:bg-amber-50 text-charcoal transition">
          <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>

        <div data-role="more-menu"
          class="hidden absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-wheat bg-white shadow-lg py-1.5 z-30">
          <button type="button" data-action="cook"
            class="w-full min-h-[44px] px-4 py-2 flex items-center gap-2.5 text-left text-base font-bold text-charcoal hover:bg-amber-50 transition">
            <svg class="w-5 h-5 shrink-0 text-cornflower" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"/>
            </svg>
            <span>Cook Mode</span>
          </button>
          <button type="button" data-action="delete"
            class="w-full min-h-[44px] px-4 py-2 flex items-center gap-2.5 text-left text-base font-bold text-poppy hover:bg-poppy-light transition">
            <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/>
            </svg>
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function buildPhotoPreviewHtml(recipe) {
  if (!recipe.photo_data) return '';
  return `
    <div class="mt-4 rounded-2xl border border-wheat/80 bg-amber-50/25 p-3">
      <img
        src="${escapeHtml(recipe.photo_data)}"
        alt="Uploaded recipe card photo"
        class="w-full max-h-[420px] object-contain rounded-xl bg-white"
      />
    </div>
  `;
}

function buildPhotoActionHtml(recipe) {
  if (recipe.photo_data) {
    return `
      <div class="flex flex-wrap items-center gap-2">
        <label class="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-1.5 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-sm cursor-pointer transition">
          <span>Replace Photo</span>
          <input type="file" accept="image/*" data-action="photo-input" class="hidden" />
        </label>
        <button type="button" data-action="photo-remove"
          class="min-h-[42px] px-3.5 py-1.5 rounded-xl text-sm font-bold text-stone-600 hover:text-poppy hover:bg-poppy-light transition">
          Remove Photo
        </button>
      </div>
    `;
  }

  return `
    <label class="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-1.5 rounded-full border border-dashed border-wheat text-stone-600 hover:text-cornflower hover:border-cornflower text-sm font-bold cursor-pointer transition">
      <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"/>
        <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z"/>
      </svg>
      <span>+ Add Recipe Photo</span>
      <input type="file" accept="image/*" data-action="photo-input" class="hidden" />
    </label>
  `;
}

function buildSourceSectionHtml(recipe) {
  const isEditingSrc = state.editingSourceId === recipe.id || !recipe.source_url;
  if (isEditingSrc) {
    return `
      <div class="mb-4 p-3.5 rounded-2xl border border-wheat/80 bg-amber-50/40 flex flex-wrap items-center gap-2">
        <input type="url" data-role="source-input" value="${escapeHtml(recipe.source_url || '')}"
          placeholder="Paste recipe website link (e.g. https://...)"
          aria-label="Recipe website link"
          class="flex-1 min-w-[220px] min-h-[44px] px-3.5 py-2 rounded-xl border border-wheat bg-white text-base text-charcoal" />
        <button type="button" data-action="source-save"
          class="min-h-[44px] px-4 py-2 rounded-xl bg-cornflower text-white font-bold text-sm hover:brightness-105 transition">
          Save Link
        </button>
        ${
          recipe.source_url
            ? `<button type="button" data-action="source-cancel"
                 class="min-h-[44px] px-3.5 py-2 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-sm transition">
                 Cancel
               </button>`
            : ''
        }
      </div>
    `;
  }

  const domain = getDomainFromUrl(recipe.source_url);
  return `
    <div class="mb-4 pb-3 border-b border-wheat/50 flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <a href="${escapeHtml(recipe.source_url)}" target="_blank" rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-cornflower font-bold text-sm hover:bg-blue-100 transition">
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/>
          </svg>
          <span>${escapeHtml(domain)}</span>
        </a>
        <button type="button" data-action="source-edit"
          class="min-h-[38px] px-2.5 text-sm font-bold text-stone-600 hover:text-cornflower transition">
          Edit link
        </button>
        <button type="button" data-action="source-remove"
          class="min-h-[38px] px-2.5 text-sm font-bold text-stone-500 hover:text-poppy transition">
          Remove
        </button>
      </div>
      ${
        recipe.updated_at
          ? `<span class="text-xs font-medium text-stone-500">Edited ${escapeHtml(formatShortDate(recipe.updated_at))}</span>`
          : ''
      }
    </div>
  `;
}

function createOpenCardElement(recipe, isMultiOpen) {
  const card = document.createElement('article');
  card.className = 'recipe-card wc-card rounded-2xl flex flex-col';
  card.dataset.recipeId = recipe.id;

  const isExpandedLong = state.expandedLongCards.has(recipe.id);
  const shouldTruncate = isMultiOpen && !isExpandedLong;

  card.innerHTML = `
    <div class="rounded-t-2xl bg-gradient-to-r from-amber-50/50 via-white to-blue-50/40">
      ${vyshyvankaTrimSVG('mt-2')}
      <div class="px-4 sm:px-5 pt-3 pb-3 border-b border-wheat/50 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0 w-full sm:flex-1">
          ${cardCornerFloralSVG()}
          <h3
            contenteditable="true"
            data-role="title"
            data-placeholder="Recipe Title..."
            class="recipe-title font-display text-2xl font-bold text-charcoal flex-1 min-w-0 px-1.5 py-0.5 rounded-lg hover:bg-amber-50/40 focus:bg-white break-words"
          >${escapeHtml(recipe.title || '')}</h3>
        </div>
        <div class="self-end sm:self-auto shrink-0">
          ${buildHeaderActionsHtml(recipe, true)}
        </div>
      </div>
    </div>

    <div class="p-5 sm:p-6 flex-1 flex flex-col bg-white rounded-b-2xl">
      ${buildSourceSectionHtml(recipe)}

      <div class="recipe-body-wrap ${shouldTruncate ? 'is-truncated' : ''}" data-role="body-wrap">
        <div
          contenteditable="true"
          data-role="body"
          data-placeholder="Optional notes, ingredients, or paste recipe text..."
          class="recipe-body min-h-[96px] px-1 py-0.5 rounded-lg"
        >${sanitizeHtml(recipe.body_html || '')}</div>
      </div>

      <button type="button" data-action="toggle-more"
        class="hidden mt-3 self-start min-h-[40px] px-3.5 py-1.5 rounded-xl border border-wheat bg-amber-50/60 hover:bg-amber-100 text-sunflower font-bold text-sm transition">
        ${isExpandedLong ? 'Show Less' : 'Show More'}
      </button>

      ${buildPhotoPreviewHtml(recipe)}

      <div class="mt-5 pt-4 border-t border-wheat/50 flex flex-wrap items-center justify-between gap-3">
        ${buildPhotoActionHtml(recipe)}
        <button type="button" data-action="save-and-collapse"
          class="min-h-[46px] px-6 py-2.5 inline-flex items-center gap-2 rounded-xl bg-sage hover:bg-green-800 text-white font-bold text-base shadow-sm transition ml-auto">
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/>
          </svg>
          <span>Save Recipe</span>
        </button>
      </div>
    </div>
  `;

  attachCardEventListeners(card, recipe, true);
  return card;
}

function createCollapsedCardElement(recipe) {
  const card = document.createElement('article');
  card.dataset.recipeId = recipe.id;

  const displayTitle = recipe.title?.trim() || 'Untitled Recipe';
  const domain = recipe.source_url ? getDomainFromUrl(recipe.source_url) : '';
  const photoBadge = recipe.photo_data
    ? `<span class="inline-flex items-center gap-1 text-xs font-bold text-sunflower bg-amber-50 border border-wheat/70 px-2 py-0.5 rounded-full shrink-0" title="Has recipe photo">
         <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
           <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"/>
         </svg>
         Photo
       </span>`
    : '';

  if (state.viewMode === 'list') {
    card.className =
      'recipe-card wc-card rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-2.5 bg-white';
    card.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer" data-action="title-expand" title="Click to expand recipe">
        <span class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>
        <h3 class="font-display text-lg font-bold text-charcoal truncate">${escapeHtml(displayTitle)}</h3>
        ${photoBadge}
        ${
          domain
            ? `<span class="hidden md:inline text-sm font-medium text-stone-400 truncate">&middot; ${escapeHtml(domain)}</span>`
            : ''
        }
      </div>
      ${buildHeaderActionsHtml(recipe, false)}
    `;
  } else {
    card.className =
      'recipe-card wc-card rounded-2xl flex flex-col justify-between gap-4 px-5 py-4 min-h-[126px] bg-white';
    card.innerHTML = `
      <div class="flex items-start gap-2.5 cursor-pointer" data-action="title-expand" title="Click to expand recipe">
        <span class="w-3 h-3 rounded-full bg-amber-400 shrink-0 mt-2"></span>
        <h3 class="font-display text-xl font-bold text-charcoal leading-snug line-clamp-2">${escapeHtml(displayTitle)}</h3>
      </div>
      <div class="flex items-center justify-between gap-3 pt-2 border-t border-wheat/40">
        <div class="flex items-center gap-2 min-w-0">
          ${photoBadge}
          <span class="text-sm font-medium text-stone-500 truncate">
            ${domain ? escapeHtml(domain) : ''}
          </span>
        </div>
        ${buildHeaderActionsHtml(recipe, false)}
      </div>
    `;
  }

  attachCardEventListeners(card, recipe, false);
  return card;
}

function attachCardEventListeners(card, recipe, isOpen) {
  // Header actions
  const bulletBtn = card.querySelector('[data-action="bullet"]');
  const bodyEl = card.querySelector('[data-role="body"]');
  const titleEl = card.querySelector('[data-role="title"]');

  if (bulletBtn && bodyEl) {
    bulletBtn.addEventListener('mousedown', (e) => {
      e.preventDefault(); // Preserve selection
      toggleBulletListOnSelection(bodyEl);
      const nextHtml = sanitizeHtml(bodyEl.innerHTML);
      updateRecipe(recipe.id, { body_html: nextHtml }, { touchInteraction: true, updateEditedAt: true });
    });
  }

  const moreToggleBtn = card.querySelector('[data-action="more-toggle"]');
  const moreMenu = card.querySelector('[data-role="more-menu"]');
  if (moreToggleBtn && moreMenu) {
    moreToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = moreMenu.classList.contains('hidden');
      // Close any other open dropdowns
      document.querySelectorAll('[data-role="more-menu"]').forEach((m) => m.classList.add('hidden'));
      document.querySelectorAll('[data-action="more-toggle"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      if (willOpen) {
        moreMenu.classList.remove('hidden');
        moreToggleBtn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  const cookBtn = card.querySelector('[data-action="cook"]');
  if (cookBtn) {
    cookBtn.addEventListener('click', () => {
      moreMenu?.classList.add('hidden');
      openCookingModal(recipe.id);
    });
  }

  const collapseAndSaveCard = () => {
    const updates = { is_open: false };
    if (titleEl) {
      updates.title = titleEl.textContent.trim();
    }
    if (bodyEl) {
      updates.body_html = sanitizeHtml(bodyEl.innerHTML);
    }
    const pendingSrcInput = card.querySelector('[data-role="source-input"]');
    if (pendingSrcInput && pendingSrcInput.value.trim()) {
      const normalized = normalizeUrl(pendingSrcInput.value);
      updates.source_url = normalized;
      if (!updates.title) {
        updates.title = extractTitleFromUrlSlug(normalized);
      }
    }
    state.editingSourceId = null;
    updateRecipe(recipe.id, updates, { touchInteraction: true, updateEditedAt: true });
  };

  const toggleOpenBtn = card.querySelector('[data-action="toggle-open"]');
  if (toggleOpenBtn) {
    toggleOpenBtn.addEventListener('click', () => {
      if (isOpen) {
        collapseAndSaveCard();
      } else {
        updateRecipe(recipe.id, { is_open: true }, { touchInteraction: true, updateEditedAt: false });
      }
    });
  }

  const saveAndCollapseBtn = card.querySelector('[data-action="save-and-collapse"]');
  if (saveAndCollapseBtn) {
    saveAndCollapseBtn.addEventListener('click', collapseAndSaveCard);
  }

  const titleExpand = card.querySelector('[data-action="title-expand"]');
  if (titleExpand) {
    titleExpand.addEventListener('click', () => {
      updateRecipe(
        recipe.id,
        { is_open: true },
        { touchInteraction: true, updateEditedAt: false, immediate: true }
      );
    });
  }

  const deleteBtn = card.querySelector('[data-action="delete"]');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      moreMenu?.classList.add('hidden');
      openDeleteModal(recipe.id);
    });
  }

  // Inline editing for Open cards
  if (isOpen && titleEl && bodyEl) {
    titleEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        bodyEl.focus();
      }
    });

    titleEl.addEventListener('blur', () => {
      const nextTitle = titleEl.textContent.trim();
      if (nextTitle !== (recipe.title || '').trim()) {
        updateRecipe(recipe.id, { title: nextTitle }, { touchInteraction: true, updateEditedAt: true });
      }
    });

    bodyEl.addEventListener('paste', handleSmartPaste);
    bodyEl.addEventListener('keydown', handleLiveListShortcut);
    bodyEl.addEventListener('blur', () => {
      const nextHtml = sanitizeHtml(bodyEl.innerHTML);
      if (nextHtml !== sanitizeHtml(recipe.body_html || '')) {
        updateRecipe(recipe.id, { body_html: nextHtml }, { touchInteraction: true, updateEditedAt: true });
      }
    });
  }

  // Show More / Show Less toggle
  const toggleMoreBtn = card.querySelector('[data-action="toggle-more"]');
  if (toggleMoreBtn) {
    toggleMoreBtn.addEventListener('click', () => {
      if (state.expandedLongCards.has(recipe.id)) {
        state.expandedLongCards.delete(recipe.id);
      } else {
        state.expandedLongCards.add(recipe.id);
      }
      renderMainApp();
    });
  }

  // Source link controls
  const srcEditBtn = card.querySelector('[data-action="source-edit"]');
  if (srcEditBtn) {
    srcEditBtn.addEventListener('click', () => {
      setStatePartial({ editingSourceId: recipe.id });
    });
  }

  const srcRemoveBtn = card.querySelector('[data-action="source-remove"]');
  if (srcRemoveBtn) {
    srcRemoveBtn.addEventListener('click', () => {
      updateRecipe(recipe.id, { source_url: '' }, { touchInteraction: true, updateEditedAt: true, immediate: true });
    });
  }

  const srcSaveBtn = card.querySelector('[data-action="source-save"]');
  const srcInput = card.querySelector('[data-role="source-input"]');
  if (srcSaveBtn && srcInput) {
    const saveSource = async () => {
      const normalized = normalizeUrl(srcInput.value);
      state.editingSourceId = null;
      if (!normalized) {
        updateRecipe(recipe.id, { source_url: '' }, { touchInteraction: true, updateEditedAt: true });
        return;
      }

      const hadCustomTitle = Boolean((recipe.title || '').trim());
      const slugTitle = !hadCustomTitle ? extractTitleFromUrlSlug(normalized) : recipe.title;

      updateRecipe(
        recipe.id,
        { source_url: normalized, title: slugTitle },
        { touchInteraction: true, updateEditedAt: true }
      );

      // Try fetching the exact webpage title if she didn't type one manually
      if (!hadCustomTitle) {
        const fetchedTitle = await fetchRecipeTitle(normalized);
        const latest = state.recipes.find((r) => r.id === recipe.id);
        if (latest && fetchedTitle && latest.title === slugTitle && fetchedTitle !== slugTitle) {
          updateRecipe(recipe.id, { title: fetchedTitle }, { touchInteraction: false, updateEditedAt: false });
        }
      }
    };

    srcSaveBtn.addEventListener('click', saveSource);
    srcInput.addEventListener('paste', () => {
      setTimeout(() => {
        if (srcInput.value.trim()) {
          saveSource();
        }
      }, 40);
    });
    srcInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveSource();
      } else if (e.key === 'Escape') {
        setStatePartial({ editingSourceId: null });
      }
    });
    if (state.editingSourceId === recipe.id) {
      setTimeout(() => srcInput.focus(), 0);
    }
  }

  const srcCancelBtn = card.querySelector('[data-action="source-cancel"]');
  if (srcCancelBtn) {
    srcCancelBtn.addEventListener('click', () => {
      setStatePartial({ editingSourceId: null });
    });
  }

  // Photo upload & remove controls
  const photoInput = card.querySelector('[data-action="photo-input"]');
  if (photoInput) {
    photoInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressRecipePhoto(file);
        updateRecipe(recipe.id, { photo_data: dataUrl }, { touchInteraction: true, updateEditedAt: true });
      } catch (err) {
        setStatePartial({ syncError: err.message || 'Could not add photo.' });
      }
    });
  }

  const photoRemoveBtn = card.querySelector('[data-action="photo-remove"]');
  if (photoRemoveBtn) {
    photoRemoveBtn.addEventListener('click', () => {
      updateRecipe(recipe.id, { photo_data: '' }, { touchInteraction: true, updateEditedAt: true });
    });
  }
}

// ==========================================
// Main Signed-In App
// ==========================================
function renderMainApp() {
  // Preserve focus if user is actively typing in search or inline editor
  const activeEl = document.activeElement;
  const activeId = activeEl?.id;
  const isTypingInInline =
    activeEl &&
    (activeEl.getAttribute('contenteditable') === 'true' || activeEl.dataset?.role === 'source-input');

  // If user is typing inside an inline card, only update the sync indicator instead of tearing down DOM
  if (isTypingInInline && document.getElementById('recipes-open-section')) {
    const syncBadge = document.getElementById('sync-status-badge');
    if (syncBadge) {
      syncBadge.textContent = state.saving ? 'Saving...' : 'Saved';
    }
    return;
  }

  const filtered = getFilteredRecipes();
  const totalCount = state.recipes.length;
  const openRecipes = filtered.filter((r) => r.is_open !== false);
  const collapsedRecipes = filtered.filter((r) => r.is_open === false);
  const hasAnyOpen = state.recipes.some((r) => r.is_open !== false);

  appEl.innerHTML = `
    <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 sm:pb-36 flex-1 flex flex-col">
      <!-- Header Banner -->
      <header class="wc-banner rounded-3xl overflow-hidden mb-6">
        ${vyshyvankaTrimSVG('mt-2')}
        <div class="px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-center">
          <div class="flex items-center justify-center gap-3 sm:gap-6 text-center">
            <div class="hidden sm:block">${headerFloralLeftSVG()}</div>
            <div>
              <h1 class="font-display text-3xl sm:text-4xl font-bold text-charcoal tracking-tight">
                Ella's Kitchen
              </h1>
              <p class="text-sm sm:text-base text-stone-600 font-medium">
                The home of Laika's meatballs
              </p>
            </div>
            <div class="hidden sm:block">${headerFloralRightSVG()}</div>
          </div>
        </div>
        ${vyshyvankaTrimSVG('mb-2')}
      </header>

      ${
        state.syncError
          ? `<div class="mb-5 p-4 rounded-2xl bg-poppy-light border border-red-300 text-poppy font-bold text-base">${escapeHtml(state.syncError)}</div>`
          : ''
      }

      <!-- Top Toolbar -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-7">
        <div class="relative flex-1">
          <svg class="w-5 h-5 text-stone-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input
            id="recipe-search-input"
            type="search"
            value="${escapeHtml(state.searchQuery)}"
            placeholder="Search recipes by title, ingredients, or website..."
            aria-label="Search recipes"
            class="w-full min-h-[50px] pl-12 pr-12 py-2.5 rounded-2xl border-2 border-wheat bg-white/95 text-lg text-charcoal placeholder:text-stone-400 shadow-sm"
          />
          ${
            state.searchQuery
              ? `<button id="search-clear-btn" type="button" title="Clear search" aria-label="Clear search"
                   class="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-xl font-bold text-stone-500 hover:text-charcoal hover:bg-amber-50 absolute right-2 top-1/2 -translate-y-1/2 transition">
                   &times;
                 </button>`
              : ''
          }
        </div>

        <div class="flex flex-wrap items-center gap-2.5 justify-between sm:justify-end">
          <!-- View Mode Toggle -->
          <div class="inline-flex items-center rounded-2xl border-2 border-wheat bg-white overflow-hidden" role="group" aria-label="Recipe layout view">
            <button type="button" data-view-mode="cards" title="Card View"
              class="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-1.5 text-sm font-bold border-r border-wheat/70 transition ${
                state.viewMode === 'cards'
                  ? 'bg-amber-100 text-sunflower'
                  : 'text-stone-600 hover:bg-amber-50'
              }">
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h3.75A2.25 2.25 0 0112 6v3.75a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM12 14.25A2.25 2.25 0 0114.25 12H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-3.75A2.25 2.25 0 0112 18v-3.75zM3.75 14.25A2.25 2.25 0 016 12h3.75a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-3.75zM12 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v3.75A2.25 2.25 0 0118 12h-3.75A2.25 2.25 0 0112 9.75V6z"/>
              </svg>
              <span>Cards</span>
            </button>
            <button type="button" data-view-mode="list" title="List View"
              class="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-1.5 text-sm font-bold transition ${
                state.viewMode === 'list'
                  ? 'bg-amber-100 text-sunflower'
                  : 'text-stone-600 hover:bg-amber-50'
              }">
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"/>
              </svg>
              <span>List</span>
            </button>
          </div>

          ${
            hasAnyOpen
              ? `<button id="collapse-expand-all-btn" type="button"
                   class="min-h-[48px] px-4 py-2.5 rounded-2xl border-2 border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-base transition">
                   Collapse All
                 </button>`
              : ''
          }

          <button id="new-recipe-btn" type="button"
            class="min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sunflower to-sunflower-light text-white font-bold text-base shadow-sm hover:brightness-105 transition">
            + New Recipe
          </button>
        </div>
      </div>

      <!-- Main Content -->
      <main id="recipes-main" class="flex-1"></main>
    </div>
  `;

  // Wire header & toolbar events
  const searchInput = document.getElementById('recipe-search-input');
  searchInput.addEventListener('input', (e) => {
    setStatePartial({ searchQuery: e.target.value });
  });
  if (activeId === 'recipe-search-input') {
    searchInput.focus();
    const len = searchInput.value.length;
    searchInput.setSelectionRange(len, len);
  }

  const clearBtn = document.getElementById('search-clear-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      setStatePartial({ searchQuery: '' });
      document.getElementById('recipe-search-input')?.focus();
    });
  }

  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setStatePartial({ viewMode: btn.dataset.viewMode });
    });
  });

  const collapseExpandBtn = document.getElementById('collapse-expand-all-btn');
  if (collapseExpandBtn) {
    collapseExpandBtn.addEventListener('click', () => {
      setAllOpenState(!hasAnyOpen);
    });
  }

  document.getElementById('new-recipe-btn').addEventListener('click', () => {
    const created = createRecipe();
    setTimeout(() => {
      const linkInput = document.querySelector(`[data-recipe-id="${created.id}"] [data-role="source-input"]`);
      if (linkInput) {
        linkInput.focus();
      } else {
        document.querySelector(`[data-recipe-id="${created.id}"] [data-role="title"]`)?.focus();
      }
    }, 20);
  });

  // Render main body
  const mainEl = document.getElementById('recipes-main');

  if (state.loading) {
    mainEl.innerHTML = `
      <div class="wc-card rounded-3xl p-12 text-center">
        <p class="text-xl font-bold text-stone-600">Loading your recipe book...</p>
      </div>
    `;
    return;
  }

  if (totalCount === 0) {
    mainEl.innerHTML = `
      <div class="wc-card rounded-3xl p-10 sm:p-14 text-center max-w-2xl mx-auto mt-4">
        <div class="flex justify-center mb-3">
          ${headerFloralLeftSVG()}
        </div>
        <h2 class="font-display text-2xl sm:text-3xl font-bold text-charcoal mb-3">
          Your Recipe Book is Ready
        </h2>
        <p class="text-lg text-stone-700 leading-relaxed mb-7">
          Save your favorite family dishes, paste recipes from any website, and open them in large-print Cooking Mode whenever you're at the stove.
        </p>
        <button id="empty-add-btn" type="button"
          class="min-h-[52px] px-7 py-3 rounded-2xl bg-gradient-to-r from-sunflower to-sunflower-light text-white font-bold text-lg shadow-sm hover:brightness-105 transition">
          + Add Your First Recipe
        </button>
      </div>
    `;
    document.getElementById('empty-add-btn').addEventListener('click', () => {
      const created = createRecipe();
      setTimeout(() => {
        const titleNode = document.querySelector(`[data-recipe-id="${created.id}"] [data-role="title"]`);
        titleNode?.focus();
      }, 20);
    });
    return;
  }

  if (filtered.length === 0) {
    mainEl.innerHTML = `
      <div class="wc-card rounded-3xl p-10 text-center max-w-xl mx-auto mt-4">
        <h2 class="font-display text-2xl font-bold text-charcoal mb-2">No matching recipes</h2>
        <p class="text-lg text-stone-600 mb-6">Nothing matched "${escapeHtml(state.searchQuery)}".</p>
        <button id="empty-clear-search" type="button"
          class="min-h-[46px] px-5 py-2 rounded-xl border border-wheat bg-white hover:bg-amber-50 text-charcoal font-bold text-base transition">
          Clear Search
        </button>
      </div>
    `;
    document.getElementById('empty-clear-search').addEventListener('click', () => {
      setStatePartial({ searchQuery: '' });
    });
    return;
  }

  const showSectionHeaders = openRecipes.length > 0 && collapsedRecipes.length > 0;
  const isMultiOpen = openRecipes.length > 1;

  if (openRecipes.length > 0) {
    if (showSectionHeaders) {
      const openHeader = document.createElement('div');
      openHeader.className = 'flex items-center gap-2.5 mb-3';
      openHeader.innerHTML = `
        <h2 class="font-display text-xl font-bold text-charcoal">Open</h2>
        <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-sunflower text-sm font-bold">${openRecipes.length}</span>
      `;
      mainEl.appendChild(openHeader);
    }

    const openGrid = document.createElement('section');
    openGrid.id = 'recipes-open-section';
    openGrid.className = isMultiOpen ? 'multi-open mb-8' : 'mb-8';

    openRecipes.forEach((recipe) => {
      openGrid.appendChild(createOpenCardElement(recipe, isMultiOpen));
    });
    mainEl.appendChild(openGrid);

    // Check which multi-open cards exceed 340px so we only show "Show More" / "Show Less" when needed
    if (isMultiOpen) {
      requestAnimationFrame(() => {
        openGrid.querySelectorAll('.recipe-card').forEach((card) => {
          const wrap = card.querySelector('[data-role="body-wrap"]');
          const btn = card.querySelector('[data-action="toggle-more"]');
          if (wrap && btn && wrap.scrollHeight > 340) {
            btn.classList.remove('hidden');
          }
        });
      });
    }
  }

  if (collapsedRecipes.length > 0) {
    if (showSectionHeaders) {
      const savedHeader = document.createElement('div');
      savedHeader.className = 'flex items-center gap-2.5 mb-3';
      savedHeader.innerHTML = `
        <h2 class="font-display text-xl font-bold text-charcoal">Saved</h2>
        <span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-cornflower text-sm font-bold">${collapsedRecipes.length}</span>
      `;
      mainEl.appendChild(savedHeader);
    }

    const collapsedGrid = document.createElement('section');
    collapsedGrid.id = 'recipes-collapsed-section';
    collapsedGrid.className = `view-${state.viewMode}`;
    collapsedRecipes.forEach((recipe) => {
      collapsedGrid.appendChild(createCollapsedCardElement(recipe));
    });
    mainEl.appendChild(collapsedGrid);
  }
}

// Close any open dropdown menus when clicking outside
document.addEventListener('click', () => {
  document.querySelectorAll('[data-role="more-menu"]').forEach((m) => m.classList.add('hidden'));
  document.querySelectorAll('[data-action="more-toggle"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
});

// ==========================================
// Bootstrap Local Store
// ==========================================
subscribeStore(() => {
  renderMainApp();
});

loadLocalRecipes();
