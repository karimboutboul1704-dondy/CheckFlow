const STORAGE_KEY = 'checkflow_data_v1';

// Données initiales de démonstration
const DEFAULT_DATA = {
  themes: [
    { id: 't-auto', name: 'Véhicules', color: '#8B5CF6' },
    { id: 't-sport', name: 'Sport & Course', color: '#10B981' },
    { id: 't-travel', name: 'Déplacements', color: '#3B82F6' }
  ],
  cards: [
    {
      id: 'c-1',
      themeId: 't-auto',
      title: 'Départ long trajet voiture',
      description: 'Vérifications mécaniques et sécurité avant de prendre la route.',
      lastReset: null,
      items: [
        { id: 'i-1', type: 'section', text: 'Niveaux & Pneumatiques' },
        { id: 'i-2', type: 'note', text: 'Pression constructeur : 2.4 bar avant / 2.2 bar arrière (à froid).' },
        { id: 'i-3', type: 'task', text: 'Pression des 4 pneus + roue de secours', subnote: 'Vérifier l’usure et les flancs', checked: false },
        { id: 'i-4', type: 'task', text: 'Niveau d’huile moteur', subnote: 'À froid sur sol plat', checked: false },
        { id: 'i-5', type: 'task', text: 'Liquide de refroidissement & lave-glace', subnote: '', checked: false },
        { id: 'i-6', type: 'section', text: 'Habitacle & Papiers' },
        { id: 'i-7', type: 'task', text: 'Permis, carte grise, attestation d’assurance', subnote: '', checked: false },
        { id: 'i-8', type: 'task', text: 'Gilet jaune, triangle, câble de charge téléphone', subnote: '', checked: false }
      ]
    },
    {
      id: 'c-2',
      themeId: 't-sport',
      title: 'Sortie Running',
      description: 'Routine rapide avant d’enfiler les baskets.',
      lastReset: null,
      items: [
        { id: 'i-21', type: 'task', text: 'Passer aux toilettes', subnote: 'Indispensable avant de partir', checked: false },
        { id: 'i-22', type: 'task', text: 'Vérifier batterie montre GPS', subnote: 'Minimum 20 %', checked: false },
        { id: 'i-23', type: 'task', text: 'Remplir flasque d’eau / sac à dos', subnote: 'Si sortie > 45 min', checked: false },
        { id: 'i-24', type: 'task', text: 'Prendre clés + écouteurs', subnote: '', checked: false }
      ]
    }
  ]
};

let state = loadState();
let activeThemeFilter = 'all';
let searchQuery = '';
let activeCardId = null;

// --- Persistance ---
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Erreur lecture localStorage:', e);
    return structuredClone(DEFAULT_DATA);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// --- Éléments DOM ---
const viewList = document.getElementById('view-list');
const viewDetail = document.getElementById('view-detail');
const fabNew = document.getElementById('fab-new');
const searchInput = document.getElementById('search-input');
const themeFiltersEl = document.getElementById('theme-filters');
const cardsGridEl = document.getElementById('cards-grid');

// --- Rendu Vue Principale ---
function renderThemeFilters() {
  themeFiltersEl.innerHTML = '';

  const allPill = document.createElement('button');
  allPill.className = `pill ${activeThemeFilter === 'all' ? 'active' : ''}`;
  allPill.textContent = `Tous (${state.cards.length})`;
  allPill.onclick = () => {
    activeThemeFilter = 'all';
    renderThemeFilters();
    renderCardsGrid();
  };
  themeFiltersEl.appendChild(allPill);

  state.themes.forEach(theme => {
    const count = state.cards.filter(c => c.themeId === theme.id).length;
    const pill = document.createElement('button');
    pill.className = `pill ${activeThemeFilter === theme.id ? 'active' : ''}`;
    pill.innerHTML = `<span class="pill-dot" style="background:${theme.color}"></span>${escapeHtml(theme.name)} (${count})`;
    pill.onclick = () => {
      activeThemeFilter = theme.id;
      renderThemeFilters();
      renderCardsGrid();
    };
    themeFiltersEl.appendChild(pill);
  });
}

function renderCardsGrid() {
  const query = searchQuery.trim().toLowerCase();

  const filtered = state.cards.filter(card => {
    const matchTheme = activeThemeFilter === 'all' || card.themeId === activeThemeFilter;
    if (!matchTheme) return false;
    if (!query) return true;

    const inTitle = card.title.toLowerCase().includes(query);
    const inDesc = (card.description || '').toLowerCase().includes(query);
    const inItems = card.items.some(
      it => it.text.toLowerCase().includes(query) || (it.subnote || '').toLowerCase().includes(query)
    );
    return inTitle || inDesc || inItems;
  });

  cardsGridEl.innerHTML = '';

  if (filtered.length === 0) {
    cardsGridEl.innerHTML = `<div class="empty-state">Aucune fiche trouvée. Clique sur <strong>+</strong> pour en créer une nouvelle.</div>`;
    return;
  }

  filtered.forEach(card => {
    const theme = state.themes.find(t => t.id === card.themeId) || { name: 'Sans thème', color: '#8B5CF6' };
    const tasks = card.items.filter(i => i.type === 'task');
    const doneCount = tasks.filter(i => i.checked).length;
    const totalCount = tasks.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    const isComplete = totalCount > 0 && doneCount === totalCount;

    const el = document.createElement('article');
    el.className = 'card-item';
    el.innerHTML = `
      <div class="card-top">
        <span class="badge" style="border-color:${theme.color}55; background:${theme.color}22; color:${theme.color}">
          ${escapeHtml(theme.name)}
        </span>
        <span class="card-count ${isComplete ? 'done' : ''}">
          ${totalCount > 0 ? `${doneCount}/${totalCount}` : 'Mémo'}
        </span>
      </div>
      <h3 class="card-title">${escapeHtml(card.title)}</h3>
      ${card.description ? `<p class="card-desc">${escapeHtml(card.description)}</p>` : ''}
      ${
        totalCount > 0
          ? `<div class="mini-progress"><div class="mini-progress-fill ${isComplete ? 'complete' : ''}" style="width:${pct}%"></div></div>`
          : ''
      }
    `;
    el.onclick = () => openCardDetail(card.id);
    cardsGridEl.appendChild(el);
  });
}

// --- Rendu Vue Détail ---
function openCardDetail(cardId) {
  activeCardId = cardId;
  viewList.classList.add('hidden');
  fabNew.classList.add('hidden');
  viewDetail.classList.remove('hidden');
  renderCardDetail();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function closeCardDetail() {
  activeCardId = null;
  viewDetail.classList.add('hidden');
  viewList.classList.remove('hidden');
  fabNew.classList.remove('hidden');
  renderThemeFilters();
  renderCardsGrid();
}

function renderCardDetail() {
  const card = state.cards.find(c => c.id === activeCardId);
  if (!card) return closeCardDetail();

  const theme = state.themes.find(t => t.id === card.themeId) || { name: 'Sans thème', color: '#8B5CF6' };
  const badgeEl = document.getElementById('detail-theme-badge');
  badgeEl.textContent = theme.name;
  badgeEl.style.background = `${theme.color}22`;
  badgeEl.style.borderColor = `${theme.color}55`;
  badgeEl.style.color = theme.color;

  const resetEl = document.getElementById('detail-last-reset');
  resetEl.textContent = card.lastReset ? `Réinitialisée le ${card.lastReset}` : '';

  document.getElementById('detail-title').textContent = card.title;
  const descEl = document.getElementById('detail-desc');
  descEl.textContent = card.description || '';
  descEl.classList.toggle('hidden', !card.description);

  const tasks = card.items.filter(i => i.type === 'task');
  const done = tasks.filter(i => i.checked).length;
  const total = tasks.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  document.getElementById('detail-progress-text').textContent =
    total > 0 ? `${done} / ${total} validées (${pct}%)` : 'Fiche informative';
  const fillEl = document.getElementById('detail-progress-fill');
  fillEl.style.width = `${pct}%`;
  fillEl.classList.toggle('complete', total > 0 && done === total);

  const itemsContainer = document.getElementById('detail-items');
  itemsContainer.innerHTML = '';

  card.items.forEach(item => {
    if (item.type === 'section') {
      const h = document.createElement('div');
      h.className = 'item-section';
      h.textContent = item.text;
      itemsContainer.appendChild(h);
    } else if (item.type === 'note') {
      const n = document.createElement('div');
      n.className = 'item-note';
      n.textContent = item.text;
      itemsContainer.appendChild(n);
    } else if (item.type === 'task') {
      const row = document.createElement('div');
      row.className = `item-task ${item.checked ? 'checked' : ''}`;
      row.innerHTML = `
        <div class="checkbox-custom">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
        <div class="task-content">
          <span class="task-text">${escapeHtml(item.text)}</span>
          ${item.subnote ? `<span class="task-subnote">${escapeHtml(item.subnote)}</span>` : ''}
        </div>
      `;
      row.onclick = () => {
        item.checked = !item.checked;
        saveState();
        renderCardDetail();
      };
      itemsContainer.appendChild(row);
    }
  });
}

document.getElementById('btn-back').onclick = closeCardDetail;

document.getElementById('btn-reset-checks').onclick = () => {
  const card = state.cards.find(c => c.id === activeCardId);
  if (!card) return;
  card.items.forEach(item => {
    if (item.type === 'task') item.checked = false;
  });
  const now = new Date();
  card.lastReset = now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  saveState();
  renderCardDetail();
};

document.getElementById('btn-delete-card').onclick = () => {
  const card = state.cards.find(c => c.id === activeCardId);
  if (!card) return;
  if (confirm(`Supprimer définitivement la fiche « ${card.title} » ?`)) {
    state.cards = state.cards.filter(c => c.id !== activeCardId);
    saveState();
    closeCardDetail();
  }
};

// --- Éditeur de Fiche (Création / Modification) ---
let draftItems = [];

function openEditorModal(cardToEdit = null) {
  const modal = document.getElementById('modal-editor');
  const selectTheme = document.getElementById('card-theme');
  selectTheme.innerHTML = state.themes
    .map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`)
    .join('');

  if (cardToEdit) {
    document.getElementById('editor-modal-title').textContent = 'Modifier la fiche';
    document.getElementById('edit-card-id').value = cardToEdit.id;
    document.getElementById('card-title').value = cardToEdit.title;
    document.getElementById('card-theme').value = cardToEdit.themeId;
    document.getElementById('card-desc').value = cardToEdit.description || '';
    draftItems = structuredClone(cardToEdit.items);
  } else {
    document.getElementById('editor-modal-title').textContent = 'Nouvelle fiche';
    document.getElementById('edit-card-id').value = '';
    document.getElementById('card-title').value = '';
    if (activeThemeFilter !== 'all') {
      document.getElementById('card-theme').value = activeThemeFilter;
    }
    document.getElementById('card-desc').value = '';
    draftItems = [
      { id: uid('i'), type: 'task', text: '', subnote: '', checked: false }
    ];
  }

  renderBuilderList();
  modal.classList.remove('hidden');
}

function renderBuilderList() {
  const list = document.getElementById('builder-list');
  list.innerHTML = '';

  draftItems.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'builder-row';

    const tagLabel = item.type === 'task' ? 'Tâche' : item.type === 'section' ? 'Section' : 'Note';
    const placeholder =
      item.type === 'task'
        ? 'Intitulé de la tâche...'
        : item.type === 'section'
        ? 'Titre de la sous-section...'
        : 'Texte informatif / valeur de référence...';

    row.innerHTML = `
      <span class="builder-type-tag tag-${item.type}">${tagLabel}</span>
      <div class="builder-inputs">
        <input type="text" class="main-input" placeholder="${placeholder}" value="${escapeAttr(item.text)}" required />
        ${
          item.type === 'task'
            ? `<input type="text" class="sub-input" placeholder="Détail / précision optionnelle..." value="${escapeAttr(item.subnote || '')}" />`
            : ''
        }
      </div>
      <div class="row-actions">
        <button type="button" class="mini-btn move-up" title="Monter">↑</button>
        <button type="button" class="mini-btn move-down" title="Descendre">↓</button>
        <button type="button" class="mini-btn del remove-row" title="Supprimer">×</button>
      </div>
    `;

    row.querySelector('.main-input').oninput = e => {
      draftItems[idx].text = e.target.value;
    };
    const subInput = row.querySelector('.sub-input');
    if (subInput) {
      subInput.oninput = e => {
        draftItems[idx].subnote = e.target.value;
      };
    }

    row.querySelector('.move-up').onclick = () => {
      if (idx === 0) return;
      [draftItems[idx - 1], draftItems[idx]] = [draftItems[idx], draftItems[idx - 1]];
      renderBuilderList();
    };
    row.querySelector('.move-down').onclick = () => {
      if (idx === draftItems.length - 1) return;
      [draftItems[idx + 1], draftItems[idx]] = [draftItems[idx], draftItems[idx + 1]];
      renderBuilderList();
    };
    row.querySelector('.remove-row').onclick = () => {
      draftItems.splice(idx, 1);
      renderBuilderList();
    };

    list.appendChild(row);
  });
}

document.querySelectorAll('[data-add-type]').forEach(btn => {
  btn.onclick = () => {
    const type = btn.getAttribute('data-add-type');
    draftItems.push({
      id: uid('i'),
      type,
      text: '',
      subnote: '',
      checked: false
    });
    renderBuilderList();
  };
});

document.getElementById('card-form').onsubmit = e => {
  e.preventDefault();
  const id = document.getElementById('edit-card-id').value;
  const title = document.getElementById('card-title').value.trim();
  const themeId = document.getElementById('card-theme').value;
  const description = document.getElementById('card-desc').value.trim();
  const cleanItems = draftItems.filter(it => it.text.trim() !== '');

  if (!title) return;

  if (id) {
    const existing = state.cards.find(c => c.id === id);
    if (existing) {
      existing.title = title;
      existing.themeId = themeId;
      existing.description = description;
      existing.items = cleanItems;
    }
  } else {
    state.cards.unshift({
      id: uid('c'),
      themeId,
      title,
      description,
      lastReset: null,
      items: cleanItems
    });
  }

  saveState();
  document.getElementById('modal-editor').classList.add('hidden');

  if (activeCardId && id === activeCardId) {
    renderCardDetail();
  } else {
    renderThemeFilters();
    renderCardsGrid();
  }
};

fabNew.onclick = () => openEditorModal(null);
document.getElementById('btn-edit-card').onclick = () => {
  const card = state.cards.find(c => c.id === activeCardId);
  if (card) openEditorModal(card);
};

// --- Gestion des Thèmes ---
function renderThemesManager() {
  const list = document.getElementById('themes-manage-list');
  list.innerHTML = '';

  state.themes.forEach(theme => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="theme-label">
        <span class="pill-dot" style="background:${theme.color}"></span>
        ${escapeHtml(theme.name)}
      </span>
      <button type="button" class="mini-btn del" title="Supprimer ce thème">×</button>
    `;
    li.querySelector('.del').onclick = () => {
      if (state.themes.length <= 1) {
        alert('Il faut conserver au moins un thème.');
        return;
      }
      const inUse = state.cards.some(c => c.themeId === theme.id);
      if (inUse && !confirm('Des fiches utilisent ce thème. Elles seront réaffectées au premier thème disponible. Continuer ?')) {
        return;
      }
      state.themes = state.themes.filter(t => t.id !== theme.id);
      const fallbackId = state.themes[0].id;
      state.cards.forEach(c => {
        if (c.themeId === theme.id) c.themeId = fallbackId;
      });
      if (activeThemeFilter === theme.id) activeThemeFilter = 'all';
      saveState();
      renderThemesManager();
      renderThemeFilters();
      renderCardsGrid();
    };
    list.appendChild(li);
  });
}

document.getElementById('btn-themes').onclick = () => {
  renderThemesManager();
  document.getElementById('modal-themes').classList.remove('hidden');
};

document.getElementById('theme-form').onsubmit = e => {
  e.preventDefault();
  const nameInput = document.getElementById('new-theme-name');
  const colorInput = document.getElementById('new-theme-color');
  const name = nameInput.value.trim();
  if (!name) return;

  state.themes.push({
    id: uid('t'),
    name,
    color: colorInput.value
  });
  nameInput.value = '';
  saveState();
  renderThemesManager();
  renderThemeFilters();
};

// --- Export / Import JSON ---
document.getElementById('btn-backup').onclick = () => {
  document.getElementById('modal-backup').classList.remove('hidden');
};

document.getElementById('btn-export-json').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `checkflow-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

document.getElementById('input-import-json').onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!Array.isArray(parsed.themes) || !Array.isArray(parsed.cards)) {
        throw new Error('Format invalide');
      }
      if (confirm('Remplacer les données actuelles par celles du fichier importé ?')) {
        state = parsed;
        saveState();
        activeThemeFilter = 'all';
        closeCardDetail();
        document.getElementById('modal-backup').classList.add('hidden');
      }
    } catch (err) {
      alert('Fichier JSON invalide ou corrompu.');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
};

// --- Utilitaires & Fermeture Modales ---
document.querySelectorAll('.close-modal').forEach(btn => {
  btn.onclick = () => {
    const target = btn.getAttribute('data-close');
    document.getElementById(target).classList.add('hidden');
  };
});

searchInput.oninput = e => {
  searchQuery = e.target.value;
  renderCardsGrid();
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

// --- Enregistrement Service Worker ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW non enregistré:', err));
  });
}

// Initialisation
renderThemeFilters();
renderCardsGrid();
