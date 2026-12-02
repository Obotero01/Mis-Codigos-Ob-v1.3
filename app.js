/* ==========================================================================
   Mis Códigos-Ob - Lógica Principal (Offline-First PWA)
   ========================================================================== */

(() => {
  'use strict';

  const CODE_SECTIONS = ['PSeint', 'DevC++', 'HTML', 'Arduino', 'Pyton', 'Seudocódigos', 'Otros'];
  const ALL_TABS = [...CODE_SECTIONS, 'Sitios Web'];
  const FIXED_WEB_CATEGORIES = [
    'General',
    'PSeint',
    'DevC++',
    'HTML',
    'Arduino',
    'Pyton',
    'Seudocódigos',
    'Videos',
    'Documentación',
    'Tutoriales',
    'Herramientas',
    'Otros'
  ];

  const STORAGE_DATA_KEY = 'mis_codigos_ob_data_v1';
  const STORAGE_JSON_BACKUP_KEY = 'mis_codigos_ob_json_backup';
  const STORAGE_PREFS_KEY = 'mis_codigos_ob_prefs_v1';
  const FALLBACK_VERSION = '1.6.0';

  const PALETTE_THEME_COLOR = {
    verde: '#059669',
    rojo: '#e11d48',
    azul: '#0284c7',
    naranja: '#ea580c',
    amarillo: '#ca8a04'
  };

  // Estado principal de la aplicación
  let appVersion = FALLBACK_VERSION;
  let activeTab = 'PSeint';
  let listVisible = true;
  let selectedWebId = null;
  let pendingImportMode = 'merge';
  const expandedCodeIds = new Set();
  const expandedWebIds = new Set();
  let deferredInstallPrompt = null;
  let waitingServiceWorker = null;

  let library = createEmptyLibrary();
  let prefs = {
    mode: 'dark',
    palette: 'azul'
  };

  // ---------------- REFERENCIAS DOM ----------------
  const els = {
    metaThemeColor: document.getElementById('metaThemeColor'),
    versionBadge: document.getElementById('versionBadge'),
    footerVersion: document.getElementById('footerVersion'),
    connectionBadge: document.getElementById('connectionBadge'),
    backupBadge: document.getElementById('backupBadge'),
    updateBanner: document.getElementById('updateBanner'),
    newVersionTag: document.getElementById('newVersionTag'),
    btnApplyUpdate: document.getElementById('btnApplyUpdate'),

    btnToggleMode: document.getElementById('btnToggleMode'),
    modeIcon: document.getElementById('modeIcon'),
    modeLabel: document.getElementById('modeLabel'),
    swatches: document.querySelectorAll('.swatch'),
    btnInternalBackup: document.getElementById('btnInternalBackup'),
    btnInstallApp: document.getElementById('btnInstallApp'),

    tabButtons: document.querySelectorAll('.tab-btn'),
    codeSection: document.getElementById('codeSection'),
    webSection: document.getElementById('webSection'),

    // Toolbar Códigos
    btnNuevoCodigo: document.getElementById('btnNuevoCodigo'),
    btnExportarJson: document.getElementById('btnExportarJson'),
    importJsonDropdown: document.getElementById('importJsonDropdown'),
    btnImportarJson: document.getElementById('btnImportarJson'),
    importJsonMenu: document.getElementById('importJsonMenu'),
    importModeItems: document.querySelectorAll('#importJsonMenu [data-import-mode]'),
    inputImportJson: document.getElementById('inputImportJson'),
    btnVerOcultar: document.getElementById('btnVerOcultar'),
    verOcultarText: document.getElementById('verOcultarText'),
    codeExcelDropdown: document.getElementById('codeExcelDropdown'),
    btnExportarCodigosExcel: document.getElementById('btnExportarCodigosExcel'),
    codeExcelMenu: document.getElementById('codeExcelMenu'),
    codeExcelItems: document.querySelectorAll('#codeExcelMenu [data-excel-scope]'),
    codeSearchInput: document.getElementById('codeSearchInput'),
    codeTotalValue: document.getElementById('codeTotalValue'),
    codeListContainer: document.getElementById('codeListContainer'),

    // Toolbar Sitios Web
    btnNuevoWeb: document.getElementById('btnNuevoWeb'),
    btnEditarWeb: document.getElementById('btnEditarWeb'),
    btnBorrarWeb: document.getElementById('btnBorrarWeb'),
    webCategoryCombo: document.getElementById('webCategoryCombo'),
    btnExportarExcel: document.getElementById('btnExportarExcel'),
    webSearchInput: document.getElementById('webSearchInput'),
    btnBuscarWeb: document.getElementById('btnBuscarWeb'),
    webTotalValue: document.getElementById('webTotalValue'),
    webListContainer: document.getElementById('webListContainer'),

    // Modal Código
    codeModal: document.getElementById('codeModal'),
    codeModalTitle: document.getElementById('codeModalTitle'),
    codeModalSectionBadge: document.getElementById('codeModalSectionBadge'),
    codeForm: document.getElementById('codeForm'),
    codeEditId: document.getElementById('codeEditId'),
    codeTitleInput: document.getElementById('codeTitleInput'),
    codeKeywordsInput: document.getElementById('codeKeywordsInput'),
    codeContentInput: document.getElementById('codeContentInput'),
    btnAddNoteLine: document.getElementById('btnAddNoteLine'),
    notesListEditor: document.getElementById('notesListEditor'),
    btnCancelCode: document.getElementById('btnCancelCode'),

    // Modal Sitio Web
    webModal: document.getElementById('webModal'),
    webModalTitle: document.getElementById('webModalTitle'),
    webForm: document.getElementById('webForm'),
    webEditId: document.getElementById('webEditId'),
    webTitleInput: document.getElementById('webTitleInput'),
    webCategoryCombobox: document.getElementById('webCategoryCombobox'),
    webCategoryInput: document.getElementById('webCategoryInput'),
    btnWebCategoryToggle: document.getElementById('btnWebCategoryToggle'),
    webCategoryMenu: document.getElementById('webCategoryMenu'),
    webUrlInput: document.getElementById('webUrlInput'),
    webVideoInput: document.getElementById('webVideoInput'),
    webGithubInput: document.getElementById('webGithubInput'),
    webKeywordsInput: document.getElementById('webKeywordsInput'),
    btnAddWebCommentLine: document.getElementById('btnAddWebCommentLine'),
    webCommentsListEditor: document.getElementById('webCommentsListEditor'),
    btnCancelWeb: document.getElementById('btnCancelWeb'),

    // Modal Respaldo Interno JSON
    backupModal: document.getElementById('backupModal'),
    backupJsonPreview: document.getElementById('backupJsonPreview'),
    btnCopyInternalJson: document.getElementById('btnCopyInternalJson'),
    btnDownloadInternalJson: document.getElementById('btnDownloadInternalJson'),
    btnCloseBackup: document.getElementById('btnCloseBackup'),

    // Modal Instalar
    installModal: document.getElementById('installModal'),
    installInstructionsContent: document.getElementById('installInstructionsContent'),
    btnCloseInstall: document.getElementById('btnCloseInstall'),

    toastContainer: document.getElementById('toastContainer')
  };

  // ---------------- INICIALIZACIÓN ----------------
  function init() {
    loadPreferences();
    loadLibrary();
    applyTheme();
    bindEvents();
    renderAll();
    updateConnectionStatus();
    registerServiceWorker();
  }

  function createEmptyLibrary() {
    const codes = {};
    CODE_SECTIONS.forEach((sec) => {
      codes[sec] = [];
    });
    return {
      app: 'Mis Códigos-Ob',
      version: appVersion,
      updatedAt: new Date().toISOString(),
      codes,
      websites: []
    };
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // ---------------- PERSISTENCIA Y COPIA INTERNA EN JSON ----------------
  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREFS_KEY) || '{}');
      if (saved.mode === 'light' || saved.mode === 'dark') prefs.mode = saved.mode;
      if (PALETTE_THEME_COLOR[saved.palette]) prefs.palette = saved.palette;
    } catch (_) {
      // Usa preferencias por defecto
    }
  }

  function savePreferences() {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  }

  function normalizeTextList(raw) {
    if (Array.isArray(raw)) {
      return raw.map((item) => String(item ?? '').trim()).filter((n) => n !== '');
    }
    if (raw) {
      return String(raw)
        .split(/\r?\n/)
        .map((n) => n.trim())
        .filter((n) => n !== '');
    }
    return [];
  }

  function normalizeCodeItem(item) {
    const now = new Date().toISOString();
    return {
      id: item.id || generateId(),
      titulo: String(item.titulo || 'Sin título').trim() || 'Sin título',
      palabrasClave: String(item.palabrasClave || '').trim(),
      codigo: String(item.codigo || ''),
      notas: normalizeTextList(item.notas),
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || now
    };
  }

  function normalizeWebsiteItem(site) {
    const now = new Date().toISOString();
    return {
      id: site.id || generateId(),
      titulo: String(site.titulo || 'Sin título').trim() || 'Sin título',
      categoria: String(site.categoria || 'General').trim() || 'General',
      paginaWeb: String(site.paginaWeb || '').trim(),
      video: String(site.video || '').trim(),
      github: String(site.github || '').trim(),
      palabrasClave: String(site.palabrasClave || '').trim(),
      comentarios: normalizeTextList(site.comentarios),
      createdAt: site.createdAt || now,
      updatedAt: site.updatedAt || now
    };
  }

  function normalizeLibrary(raw) {
    const base = createEmptyLibrary();
    if (!raw || typeof raw !== 'object') return base;
    if (raw.codes && typeof raw.codes === 'object') {
      CODE_SECTIONS.forEach((sec) => {
        if (Array.isArray(raw.codes[sec])) {
          base.codes[sec] = raw.codes[sec]
            .filter((item) => item && (item.titulo || item.codigo))
            .map((item) => normalizeCodeItem(item));
        }
      });
    }
    if (Array.isArray(raw.websites)) {
      base.websites = raw.websites
        .filter((site) => site && site.titulo)
        .map((site) => normalizeWebsiteItem(site));
    }
    return base;
  }

  function loadLibrary() {
    try {
      const raw = localStorage.getItem(STORAGE_DATA_KEY) || localStorage.getItem(STORAGE_JSON_BACKUP_KEY);
      if (raw) {
        library = normalizeLibrary(JSON.parse(raw));
      } else {
        library = createEmptyLibrary();
        persistLibrary();
      }
    } catch (_) {
      library = createEmptyLibrary();
    }
  }

  function persistLibrary() {
    library.app = 'Mis Códigos-Ob';
    library.version = appVersion;
    library.updatedAt = new Date().toISOString();

    const jsonString = JSON.stringify(library, null, 2);
    localStorage.setItem(STORAGE_DATA_KEY, jsonString);
    // Copia interna explícita en formato JSON
    localStorage.setItem(STORAGE_JSON_BACKUP_KEY, jsonString);
    saveBackupToIndexedDB(jsonString);

    if (els.backupBadge) {
      const time = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
      els.backupBadge.textContent = `JSON interno ${time}`;
    }
  }

  function saveBackupToIndexedDB(jsonString) {
    if (!('indexedDB' in window)) return;
    try {
      const req = indexedDB.open('MisCodigosObDB', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('backups')) {
          db.createObjectStore('backups');
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction('backups', 'readwrite');
        tx.objectStore('backups').put({
          updatedAt: new Date().toISOString(),
          version: appVersion,
          json: jsonString
        }, 'latest_json');
      };
    } catch (_) {
      // Silencioso si el navegador bloquea IndexedDB
    }
  }

  // ---------------- TEMA Y PALETA ----------------
  function applyTheme() {
    const html = document.documentElement;
    html.setAttribute('data-mode', prefs.mode);
    html.setAttribute('data-palette', prefs.palette);

    els.modeIcon.textContent = prefs.mode === 'dark' ? '🌙' : '☀️';
    els.modeLabel.textContent = prefs.mode === 'dark' ? 'Oscuro' : 'Claro';

    els.swatches.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.palette === prefs.palette);
    });

    if (els.metaThemeColor) {
      els.metaThemeColor.setAttribute('content', PALETTE_THEME_COLOR[prefs.palette] || '#0284c7');
    }
  }

  // ---------------- EVENTOS ----------------
  function bindEvents() {
    // Modo claro/oscuro
    els.btnToggleMode.addEventListener('click', () => {
      prefs.mode = prefs.mode === 'dark' ? 'light' : 'dark';
      savePreferences();
      applyTheme();
    });

    // Paleta de colores
    els.swatches.forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.palette = btn.dataset.palette;
        savePreferences();
        applyTheme();
      });
    });

    // Cambio de pestaña
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab(btn.dataset.tab);
      });
    });

    // Botones apartado Códigos
    els.btnNuevoCodigo.addEventListener('click', () => openCodeModal());
    els.btnExportarJson.addEventListener('click', exportCurrentSectionJson);
    if (els.btnImportarJson && els.importJsonMenu) {
      els.btnImportarJson.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleImportMenu();
      });
      els.importModeItems.forEach((itemBtn) => {
        itemBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          pendingImportMode = itemBtn.dataset.importMode === 'replace' ? 'replace' : 'merge';
          closeImportMenu();
          els.inputImportJson.click();
        });
      });
      document.addEventListener('click', (e) => {
        if (els.importJsonDropdown && !els.importJsonDropdown.contains(e.target)) {
          closeImportMenu();
        }
      });
    } else if (els.btnImportarJson) {
      els.btnImportarJson.addEventListener('click', () => {
        pendingImportMode = 'merge';
        els.inputImportJson.click();
      });
    }
    els.inputImportJson.addEventListener('change', handleImportJson);
    els.btnVerOcultar.addEventListener('click', toggleCodeListVisibility);
    if (els.btnExportarCodigosExcel && els.codeExcelMenu) {
      els.btnExportarCodigosExcel.addEventListener('click', (e) => {
        e.stopPropagation();
        closeImportMenu();
        toggleCodeExcelMenu();
      });
      els.codeExcelItems.forEach((itemBtn) => {
        itemBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const scope = itemBtn.dataset.excelScope;
          closeCodeExcelMenu();
          exportCodesTitlesToExcel(scope);
        });
      });
      document.addEventListener('click', (e) => {
        if (els.codeExcelDropdown && !els.codeExcelDropdown.contains(e.target)) {
          closeCodeExcelMenu();
        }
      });
    }
    els.codeSearchInput.addEventListener('input', renderCodeList);

    // Modal Código
    els.btnCancelCode.addEventListener('click', closeCodeModal);
    els.codeForm.addEventListener('submit', handleSaveCode);
    els.btnAddNoteLine.addEventListener('click', () => addNoteLineInput('', true));

    // Autoajuste del área de código y soporte de tecla Tab
    els.codeContentInput.addEventListener('input', () => autoResizeTextarea(els.codeContentInput));
    els.codeContentInput.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const el = els.codeContentInput;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        el.value = el.value.substring(0, start) + '\t' + el.value.substring(end);
        el.selectionStart = el.selectionEnd = start + 1;
        autoResizeTextarea(el);
      }
    });

    // Botones apartado Sitios Web
    els.btnNuevoWeb.addEventListener('click', () => openWebModal());
    els.btnEditarWeb.addEventListener('click', () => {
      if (!selectedWebId) {
        showToast('Selecciona primero una tarjeta de Sitio Web para editar.');
        return;
      }
      const item = library.websites.find((w) => w.id === selectedWebId);
      if (item) openWebModal(item);
    });
    els.btnBorrarWeb.addEventListener('click', () => {
      if (!selectedWebId) {
        showToast('Selecciona primero una tarjeta de Sitio Web para borrar.');
        return;
      }
      deleteWebsite(selectedWebId);
    });
    els.webCategoryCombo.addEventListener('change', renderWebsiteList);
    els.webSearchInput.addEventListener('input', renderWebsiteList);
    els.btnBuscarWeb.addEventListener('click', renderWebsiteList);
    els.btnExportarExcel.addEventListener('click', exportWebsitesToExcel);

    // Modal Sitio Web
    els.btnCancelWeb.addEventListener('click', closeWebModal);
    els.webForm.addEventListener('submit', handleSaveWebsite);
    if (els.btnAddWebCommentLine) {
      els.btnAddWebCommentLine.addEventListener('click', () => addWebCommentLineInput('', true));
    }
    if (els.webCategoryInput && els.btnWebCategoryToggle && els.webCategoryMenu) {
      els.webCategoryInput.addEventListener('focus', () => openWebCategoryMenu(true));
      els.webCategoryInput.addEventListener('click', () => openWebCategoryMenu(true));
      els.webCategoryInput.addEventListener('input', () => {
        openWebCategoryMenu(false, els.webCategoryInput.value);
      });
      els.webCategoryInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          openWebCategoryMenu(true);
        }
      });
      els.btnWebCategoryToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !els.webCategoryMenu.classList.contains('hidden');
        if (isOpen) {
          closeWebCategoryMenu();
        } else {
          openWebCategoryMenu(true);
          els.webCategoryInput.focus();
        }
      });
      document.addEventListener('click', (e) => {
        if (els.webCategoryCombobox && !els.webCategoryCombobox.contains(e.target)) {
          closeWebCategoryMenu();
        }
      });
    }

    // Respaldo interno JSON
    els.btnInternalBackup.addEventListener('click', openBackupModal);
    els.btnCloseBackup.addEventListener('click', () => els.backupModal.classList.add('hidden'));
    els.btnCopyInternalJson.addEventListener('click', () => {
      copyToClipboard(els.backupJsonPreview.value, 'Copia JSON interna copiada.');
    });
    els.btnDownloadInternalJson.addEventListener('click', () => {
      downloadJsonFile(`Codigos-${getTodayDateString()}.json`, library);
      showToast('Copia JSON completa descargada.');
    });

    // Instalar App PWA
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      showToast('¡Mis Códigos-Ob instalada correctamente!');
    });
    els.btnInstallApp.addEventListener('click', handleInstallClick);
    els.btnCloseInstall.addEventListener('click', () => els.installModal.classList.add('hidden'));

    // Actualización SW
    els.btnApplyUpdate.addEventListener('click', () => {
      if (waitingServiceWorker) {
        waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });
      }
    });

    // Cerrar modales con Escape o clic en fondo
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.webCategoryMenu && !els.webCategoryMenu.classList.contains('hidden')) {
          closeWebCategoryMenu();
          return;
        }
        closeAllModals();
        closeCodeExcelMenu();
        closeImportMenu();
      }
    });
    [els.codeModal, els.webModal, els.backupModal, els.installModal].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
          if (backdrop === els.webModal) closeWebCategoryMenu();
        }
      });
    });

    // Estado online / offline
    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
  }

  function closeAllModals() {
    els.codeModal.classList.add('hidden');
    els.webModal.classList.add('hidden');
    closeWebCategoryMenu();
    els.backupModal.classList.add('hidden');
    els.installModal.classList.add('hidden');
  }

  // ---------------- NAVEGACIÓN DE PESTAÑAS ----------------
  function switchTab(tabName) {
    if (!ALL_TABS.includes(tabName)) return;
    closeCodeExcelMenu();
    closeImportMenu();
    activeTab = tabName;

    els.tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    if (tabName === 'Sitios Web') {
      els.codeSection.classList.add('hidden');
      els.webSection.classList.remove('hidden');
      renderWebsiteSection();
    } else {
      els.webSection.classList.add('hidden');
      els.codeSection.classList.remove('hidden');
      els.codeSearchInput.value = '';
      renderCodeSection();
    }
  }

  function renderAll() {
    updateTabCounters();
    if (activeTab === 'Sitios Web') {
      renderWebsiteSection();
    } else {
      renderCodeSection();
    }
  }

  function updateTabCounters() {
    let totalCodes = 0;
    CODE_SECTIONS.forEach((sec) => {
      const count = (library.codes[sec] || []).length;
      totalCodes += count;
      const badge = document.querySelector(`[data-count-for="${sec}"]`);
      if (badge) badge.textContent = String(count);
      const excelBadge = document.querySelector(`[data-excel-count="${sec}"]`);
      if (excelBadge) excelBadge.textContent = String(count);
    });
    const excelAllBadge = document.querySelector('[data-excel-count="TODAS"]');
    if (excelAllBadge) excelAllBadge.textContent = String(totalCodes);
    const webBadge = document.querySelector('[data-count-for="Sitios Web"]');
    if (webBadge) webBadge.textContent = String(library.websites.length);
  }

  // ---------------- SECCIÓN CÓDIGOS ----------------
  function renderCodeSection() {
    updateTabCounters();
    updateVerOcultarButton();
    renderCodeList();
  }

  function toggleCodeListVisibility() {
    listVisible = !listVisible;
    updateVerOcultarButton();
    renderCodeList();
  }

  function updateVerOcultarButton() {
    els.btnVerOcultar.classList.toggle('active', listVisible);
    els.verOcultarText.textContent = listVisible ? 'Ver/Ocultar (Visible)' : 'Ver/Ocultar (Oculto)';
  }

  function toggleCodeExcelMenu() {
    if (!els.codeExcelDropdown || !els.codeExcelMenu || !els.btnExportarCodigosExcel) return;
    const willOpen = els.codeExcelMenu.classList.contains('hidden');
    if (willOpen) closeImportMenu();
    els.codeExcelMenu.classList.toggle('hidden', !willOpen);
    els.codeExcelDropdown.classList.toggle('open', willOpen);
    els.btnExportarCodigosExcel.setAttribute('aria-expanded', String(willOpen));
  }

  function closeCodeExcelMenu() {
    if (!els.codeExcelDropdown || !els.codeExcelMenu || !els.btnExportarCodigosExcel) return;
    els.codeExcelMenu.classList.add('hidden');
    els.codeExcelDropdown.classList.remove('open');
    els.btnExportarCodigosExcel.setAttribute('aria-expanded', 'false');
  }

  function toggleImportMenu() {
    if (!els.importJsonDropdown || !els.importJsonMenu || !els.btnImportarJson) return;
    const willOpen = els.importJsonMenu.classList.contains('hidden');
    if (willOpen) closeCodeExcelMenu();
    els.importJsonMenu.classList.toggle('hidden', !willOpen);
    els.importJsonDropdown.classList.toggle('open', willOpen);
    els.btnImportarJson.setAttribute('aria-expanded', String(willOpen));
  }

  function closeImportMenu() {
    if (!els.importJsonDropdown || !els.importJsonMenu || !els.btnImportarJson) return;
    els.importJsonMenu.classList.add('hidden');
    els.importJsonDropdown.classList.remove('open');
    els.btnImportarJson.setAttribute('aria-expanded', 'false');
  }

  function sanitizeFilenamePart(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\+\+/g, 'pp')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Categoria';
  }

  function getSortedSectionCodes(section) {
    return (library.codes[section] || [])
      .slice()
      .sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'es', { sensitivity: 'base' }));
  }

  function exportCodesTitlesToExcel(scope) {
    if (scope === 'TODAS') {
      const summaryRows = [];
      const summaryRowStyles = [];
      const summaryMerges = [];
      const categorySheets = [];
      let totalTitles = 0;

      CODE_SECTIONS.forEach((sec) => {
        const items = getSortedSectionCodes(sec);
        if (items.length === 0) return;

        if (summaryRows.length > 0) {
          summaryRows.push([]);
          summaryRowStyles.push(0);
        }

        const bannerRowNum = summaryRows.length + 1;
        summaryRows.push([`${sec} (${items.length})`, '']);
        summaryRowStyles.push(2);
        summaryMerges.push(`A${bannerRowNum}:B${bannerRowNum}`);

        summaryRows.push(['#', 'Título']);
        summaryRowStyles.push(1);

        const sheetRows = [['#', 'Título']];
        items.forEach((item, idx) => {
          const title = item.titulo || 'Sin título';
          summaryRows.push([String(idx + 1), title]);
          summaryRowStyles.push(0);
          sheetRows.push([String(idx + 1), title]);
          totalTitles++;
        });

        categorySheets.push({
          name: sec,
          rows: sheetRows,
          colWidths: [10, 56]
        });
      });

      if (totalTitles === 0) {
        showToast('No hay tarjetas de códigos para exportar a Excel.');
        return;
      }

      const filename = `Titulos-Todas-las-Categorias-${getTodayDateString()}.xlsx`;
      window.exportToXlsx({
        filename,
        sheetName: 'Todas las categorías',
        rows: summaryRows,
        colWidths: [10, 56],
        rowStyles: summaryRowStyles,
        merges: summaryMerges,
        sheets: [
          {
            name: 'Todas las categorías',
            rows: summaryRows,
            colWidths: [10, 56],
            rowStyles: summaryRowStyles,
            merges: summaryMerges
          },
          ...categorySheets
        ]
      });
      showToast(`Excel ${filename} exportado (${totalTitles} título(s) en ${categorySheets.length} categoría(s)).`);
      return;
    }

    if (!CODE_SECTIONS.includes(scope)) return;
    const items = getSortedSectionCodes(scope);
    if (items.length === 0) {
      showToast(`No hay tarjetas en "${scope}" para exportar a Excel.`);
      return;
    }

    const rows = [
      ['#', 'Título'],
      ...items.map((item, idx) => [String(idx + 1), item.titulo || 'Sin título'])
    ];
    const filename = `Titulos-${sanitizeFilenamePart(scope)}-${getTodayDateString()}.xlsx`;
    window.exportToXlsx({
      filename,
      sheetName: scope,
      rows,
      colWidths: [8, 52]
    });
    showToast(`Excel ${filename} exportado (${items.length} título(s) de ${scope}).`);
  }

  function renderCodeList() {
    const items = library.codes[activeTab] || [];
    const query = els.codeSearchInput.value.trim().toLowerCase();

    const filtered = items
      .filter((item) => {
        if (!query) return true;
        const kw = (item.palabrasClave || '').toLowerCase();
        const title = (item.titulo || '').toLowerCase();
        return kw.includes(query) || title.includes(query);
      })
      .slice()
      .sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'es', { sensitivity: 'base' }));

    els.codeTotalValue.textContent = query
      ? `${filtered.length} de ${items.length}`
      : String(items.length);

    if (!listVisible) {
      els.codeListContainer.innerHTML = `
        <div class="empty-state card-3d">
          <h3>Listado oculto</h3>
          <p>Haz clic en <strong>Ver/Ocultar</strong> para visualizar los ${items.length} código(s) de <strong>${escapeHtml(activeTab)}</strong> en orden alfabético.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      els.codeListContainer.innerHTML = `
        <div class="empty-state card-3d">
          <h3>${items.length === 0 ? `No hay códigos en ${escapeHtml(activeTab)}` : 'Sin coincidencias'}</h3>
          <p>${items.length === 0
            ? 'Pulsa el botón <strong>Nuevo</strong> para guardar tu primer código con formato exacto.'
            : 'Prueba con otras palabras clave en el campo de búsqueda.'}</p>
        </div>
      `;
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
      const isOpen = expandedCodeIds.has(item.id);
      const card = document.createElement('article');

      const kws = (item.palabrasClave || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      if (!isOpen) {
        // VISTA MINIATURA POR DEFECTO (en orden alfabético; clic para abrir)
        card.className = 'code-card code-card-mini card-3d';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          expandedCodeIds.add(item.id);
          renderCodeList();
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            expandedCodeIds.add(item.id);
            renderCodeList();
          }
        });

        const mainInfo = document.createElement('div');
        mainInfo.className = 'mini-main-info';

        const badgeIcon = document.createElement('span');
        badgeIcon.className = 'mini-badge-icon';
        badgeIcon.textContent = '</>';

        const titleGroup = document.createElement('div');
        titleGroup.className = 'mini-title-group';

        const title = document.createElement('h3');
        title.className = 'code-card-title';
        title.textContent = item.titulo;
        titleGroup.appendChild(title);

        if (kws.length > 0) {
          const kwRow = document.createElement('div');
          kwRow.className = 'keywords-row';
          kws.forEach((kw) => {
            const chip = document.createElement('span');
            chip.className = 'keyword-chip';
            chip.textContent = `# ${kw}`;
            kwRow.appendChild(chip);
          });
          titleGroup.appendChild(kwRow);
        }

        const openHint = document.createElement('span');
        openHint.className = 'mini-open-hint';
        openHint.textContent = 'Clic para abrir ▾';

        mainInfo.append(badgeIcon, titleGroup, openHint);

        const actions = document.createElement('div');
        actions.className = 'code-card-actions';

        const btnCopy = document.createElement('button');
        btnCopy.type = 'button';
        btnCopy.className = 'btn-3d btn-mini';
        btnCopy.textContent = '📋 Copiar';
        btnCopy.addEventListener('click', (e) => {
          e.stopPropagation();
          copyToClipboard(item.codigo, `Código "${item.titulo}" copiado.`);
        });

        const btnEdit = document.createElement('button');
        btnEdit.type = 'button';
        btnEdit.className = 'btn-3d btn-mini btn-ghost';
        btnEdit.textContent = '✏️ Editar';
        btnEdit.addEventListener('click', (e) => {
          e.stopPropagation();
          openCodeModal(item);
        });

        const btnDelete = document.createElement('button');
        btnDelete.type = 'button';
        btnDelete.className = 'btn-3d btn-mini btn-danger';
        btnDelete.textContent = '🗑 Borrar';
        btnDelete.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteCodeItem(item.id);
        });

        actions.append(btnCopy, btnEdit, btnDelete);
        card.append(mainInfo, actions);
        fragment.appendChild(card);
        return;
      }

      // VISTA ABIERTA (CON BOTÓN PARA VOLVER A MINIATURA)
      card.className = 'code-card code-card-open card-3d';

      const header = document.createElement('div');
      header.className = 'code-card-header';

      const title = document.createElement('h3');
      title.className = 'code-card-title';
      title.textContent = item.titulo;

      const actions = document.createElement('div');
      actions.className = 'code-card-actions';

      const btnCollapse = document.createElement('button');
      btnCollapse.type = 'button';
      btnCollapse.className = 'btn-3d btn-mini btn-mini-return';
      btnCollapse.textContent = '🔼 Volver a miniatura';
      btnCollapse.addEventListener('click', () => {
        expandedCodeIds.delete(item.id);
        renderCodeList();
      });

      const btnCopy = document.createElement('button');
      btnCopy.type = 'button';
      btnCopy.className = 'btn-3d btn-mini';
      btnCopy.textContent = '📋 Copiar';
      btnCopy.addEventListener('click', () => {
        copyToClipboard(item.codigo, `Código "${item.titulo}" copiado.`);
      });

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'btn-3d btn-mini btn-ghost';
      btnEdit.textContent = '✏️ Editar';
      btnEdit.addEventListener('click', () => openCodeModal(item));

      const btnDelete = document.createElement('button');
      btnDelete.type = 'button';
      btnDelete.className = 'btn-3d btn-mini btn-danger';
      btnDelete.textContent = '🗑 Borrar';
      btnDelete.addEventListener('click', () => deleteCodeItem(item.id));

      actions.append(btnCollapse, btnCopy, btnEdit, btnDelete);
      header.append(title, actions);
      card.appendChild(header);

      if (kws.length > 0) {
        const kwRow = document.createElement('div');
        kwRow.className = 'keywords-row';
        kws.forEach((kw) => {
          const chip = document.createElement('span');
          chip.className = 'keyword-chip';
          chip.textContent = `# ${kw}`;
          kwRow.appendChild(chip);
        });
        card.appendChild(kwRow);
      }

      // Código con el mismo formato que se ingresó
      const preWrap = document.createElement('div');
      preWrap.className = 'code-pre-wrap';
      const pre = document.createElement('pre');
      pre.className = 'code-pre';
      const codeEl = document.createElement('code');
      codeEl.textContent = item.codigo;
      pre.appendChild(codeEl);
      preWrap.appendChild(pre);
      card.appendChild(preWrap);

      // Notas independientes estilo lista
      const notes = Array.isArray(item.notas) ? item.notas.filter((n) => n.trim() !== '') : [];
      if (notes.length > 0) {
        const notesBox = document.createElement('div');
        notesBox.className = 'notes-box';
        const notesTitle = document.createElement('p');
        notesTitle.className = 'notes-box-title';
        notesTitle.textContent = 'Notas';
        const ul = document.createElement('ul');
        ul.className = 'notes-ul';
        notes.forEach((line) => {
          const li = document.createElement('li');
          li.textContent = line;
          ul.appendChild(li);
        });
        notesBox.append(notesTitle, ul);
        card.appendChild(notesBox);
      }

      // Pie de tarjeta abierta con botón para volver a miniatura
      const footer = document.createElement('div');
      footer.className = 'code-card-footer';
      const btnBottomCollapse = document.createElement('button');
      btnBottomCollapse.type = 'button';
      btnBottomCollapse.className = 'btn-3d btn-mini btn-mini-return';
      btnBottomCollapse.textContent = '🔼 Volver a miniatura';
      btnBottomCollapse.addEventListener('click', () => {
        expandedCodeIds.delete(item.id);
        renderCodeList();
      });
      footer.appendChild(btnBottomCollapse);
      card.appendChild(footer);

      fragment.appendChild(card);
    });

    els.codeListContainer.innerHTML = '';
    els.codeListContainer.appendChild(fragment);
  }

  // ---------------- MODAL CÓDIGO ----------------
  function openCodeModal(item = null) {
    els.codeModalSectionBadge.textContent = activeTab;
    if (item) {
      els.codeModalTitle.textContent = 'Editar Código';
      els.codeEditId.value = item.id;
      els.codeTitleInput.value = item.titulo || '';
      els.codeKeywordsInput.value = item.palabrasClave || '';
      els.codeContentInput.value = item.codigo || '';
      renderNotesEditor(item.notas && item.notas.length ? item.notas : ['']);
    } else {
      els.codeModalTitle.textContent = 'Nuevo Código';
      els.codeEditId.value = '';
      els.codeTitleInput.value = '';
      els.codeKeywordsInput.value = '';
      els.codeContentInput.value = '';
      renderNotesEditor(['']);
    }

    els.codeModal.classList.remove('hidden');
    requestAnimationFrame(() => {
      autoResizeTextarea(els.codeContentInput);
      els.codeTitleInput.focus();
    });
  }

  function closeCodeModal() {
    els.codeModal.classList.add('hidden');
  }

  function autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    const nextHeight = Math.max(180, textarea.scrollHeight + 4);
    textarea.style.height = `${nextHeight}px`;
  }

  function renderLineListEditor(container, lines, placeholder) {
    if (!container) return;
    container.innerHTML = '';
    const list = lines && lines.length ? lines : [''];
    list.forEach((line) => addLineListInput(container, line, false, null, placeholder));
  }

  function addLineListInput(container, value = '', shouldFocus = true, insertAfterRow = null, placeholder = '') {
    if (!container) return null;
    const row = document.createElement('div');
    row.className = 'note-line-row';

    const bullet = document.createElement('span');
    bullet.className = 'note-bullet';
    bullet.textContent = '•';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'input-3d note-line-input';
    input.value = value;
    input.placeholder = placeholder;

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addLineListInput(container, '', true, row, placeholder);
      }
    });

    input.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData || window.clipboardData).getData('text');
      if (pasted && /\r?\n/.test(pasted)) {
        e.preventDefault();
        const parts = pasted.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
        if (parts.length > 0) {
          input.value = input.value ? `${input.value} ${parts[0]}` : parts[0];
          let anchor = row;
          for (let i = 1; i < parts.length; i++) {
            anchor = addLineListInput(container, parts[i], false, anchor, placeholder);
          }
        }
      }
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-note';
    removeBtn.textContent = '×';
    removeBtn.setAttribute('aria-label', 'Eliminar este renglón');
    removeBtn.addEventListener('click', () => {
      if (container.children.length <= 1) {
        input.value = '';
        input.focus();
      } else {
        row.remove();
      }
    });

    row.append(bullet, input, removeBtn);

    if (insertAfterRow && insertAfterRow.parentNode === container) {
      insertAfterRow.after(row);
    } else {
      container.appendChild(row);
    }

    if (shouldFocus) input.focus();
    return row;
  }

  function renderNotesEditor(lines) {
    renderLineListEditor(
      els.notesListEditor,
      lines,
      'Escribe un renglón de nota y pulsa Enter para otro...'
    );
  }

  function addNoteLineInput(value = '', shouldFocus = true, insertAfterRow = null) {
    return addLineListInput(
      els.notesListEditor,
      value,
      shouldFocus,
      insertAfterRow,
      'Escribe un renglón de nota y pulsa Enter para otro...'
    );
  }

  function renderWebCommentsEditor(lines) {
    renderLineListEditor(
      els.webCommentsListEditor,
      lines,
      'Escribe un comentario y pulsa Enter para otro renglón...'
    );
  }

  function addWebCommentLineInput(value = '', shouldFocus = true, insertAfterRow = null) {
    return addLineListInput(
      els.webCommentsListEditor,
      value,
      shouldFocus,
      insertAfterRow,
      'Escribe un comentario y pulsa Enter para otro renglón...'
    );
  }

  function handleSaveCode(e) {
    e.preventDefault();
    const titulo = els.codeTitleInput.value.trim();
    const palabrasClave = els.codeKeywordsInput.value.trim();
    // Preserva exactamente el código ingresado sin recortar indentación ni saltos de línea
    const codigo = els.codeContentInput.value;

    if (!titulo) {
      showToast('El campo Título es obligatorio.');
      return;
    }
    if (!codigo) {
      showToast('El campo Código no puede estar vacío.');
      return;
    }

    const notas = Array.from(els.notesListEditor.querySelectorAll('.note-line-input'))
      .map((inp) => inp.value.trim())
      .filter((txt) => txt.length > 0);

    const editId = els.codeEditId.value;
    const list = library.codes[activeTab];
    const now = new Date().toISOString();

    if (editId) {
      const idx = list.findIndex((c) => c.id === editId);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          titulo,
          palabrasClave,
          codigo,
          notas,
          updatedAt: now
        };
      }
      showToast(`Código "${titulo}" actualizado.`);
    } else {
      list.push({
        id: generateId(),
        titulo,
        palabrasClave,
        codigo,
        notas,
        createdAt: now,
        updatedAt: now
      });
      listVisible = true;
      showToast(`Código "${titulo}" guardado en ${activeTab}.`);
    }

    persistLibrary();
    closeCodeModal();
    renderCodeSection();
  }

  function deleteCodeItem(id) {
    const list = library.codes[activeTab];
    const target = list.find((c) => c.id === id);
    if (!target) return;
    if (!confirm(`¿Seguro que deseas borrar el código "${target.titulo}"?`)) return;

    library.codes[activeTab] = list.filter((c) => c.id !== id);
    persistLibrary();
    renderCodeSection();
    showToast(`Código "${target.titulo}" eliminado.`);
  }

  // ---------------- EXPORTAR / IMPORTAR JSON ----------------
  function exportCurrentSectionJson() {
    const items = library.codes[activeTab] || [];
    const payload = {
      app: 'Mis Códigos-Ob',
      version: appVersion,
      apartado: activeTab,
      exportedAt: new Date().toISOString(),
      total: items.length,
      items
    };
    const filename = `Codigos-${getTodayDateString()}.json`;
    downloadJsonFile(filename, payload);
    showToast(`Archivo ${filename} exportado (${items.length} código(s)).`);
  }

  function downloadJsonFile(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function arraysEqual(a, b) {
    const arrA = Array.isArray(a) ? a : [];
    const arrB = Array.isArray(b) ? b : [];
    if (arrA.length !== arrB.length) return false;
    for (let i = 0; i < arrA.length; i++) {
      if (arrA[i] !== arrB[i]) return false;
    }
    return true;
  }

  function hasCodeItemChanged(existing, incoming) {
    return (
      (existing.titulo || '') !== (incoming.titulo || '') ||
      (existing.palabrasClave || '') !== (incoming.palabrasClave || '') ||
      (existing.codigo || '') !== (incoming.codigo || '') ||
      !arraysEqual(normalizeTextList(existing.notas), normalizeTextList(incoming.notas))
    );
  }

  function hasWebsiteItemChanged(existing, incoming) {
    return (
      (existing.titulo || '') !== (incoming.titulo || '') ||
      (existing.categoria || 'General') !== (incoming.categoria || 'General') ||
      (existing.paginaWeb || '') !== (incoming.paginaWeb || '') ||
      (existing.video || '') !== (incoming.video || '') ||
      (existing.github || '') !== (incoming.github || '') ||
      (existing.palabrasClave || '') !== (incoming.palabrasClave || '') ||
      !arraysEqual(normalizeTextList(existing.comentarios), normalizeTextList(incoming.comentarios))
    );
  }

  function handleImportJson(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;

    const importMode = pendingImportMode === 'replace' ? 'replace' : 'merge';

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const isFullBackup = Boolean(parsed && parsed.codes && typeof parsed.codes === 'object');
        const isSectionExport = Boolean(parsed && Array.isArray(parsed.items));
        const isArrayExport = Array.isArray(parsed);

        if (!isFullBackup && !isSectionExport && !isArrayExport) {
          showToast('El archivo JSON no tiene un formato válido de Mis Códigos-Ob.');
          return;
        }

        if (importMode === 'replace') {
          if (isFullBackup) {
            if (
              !confirm(
                '¿Seguro que deseas reemplazar TODOS los códigos y sitios web actuales con el contenido de este archivo? Se perderán las tarjetas que no estén en el archivo.'
              )
            ) {
              return;
            }
            library = normalizeLibrary(parsed);
            expandedCodeIds.clear();
            expandedWebIds.clear();
            selectedWebId = null;
            persistLibrary();
            renderAll();
            const totalCodes = CODE_SECTIONS.reduce((acc, sec) => acc + library.codes[sec].length, 0);
            showToast(
              `Reemplazo completado: ${totalCodes} código(s) y ${library.websites.length} sitio(s) web.`
            );
            return;
          }

          const targetSec =
            isSectionExport && CODE_SECTIONS.includes(parsed.apartado) ? parsed.apartado : activeTab;
          const rawItems = isSectionExport ? parsed.items : parsed;
          const normalizedItems = rawItems
            .filter((item) => item && (item.titulo || item.codigo))
            .map((item) => normalizeCodeItem(item));

          if (
            !confirm(
              `¿Seguro que deseas reemplazar TODAS las tarjetas de "${targetSec}" con las ${normalizedItems.length} tarjeta(s) de este archivo?`
            )
          ) {
            return;
          }

          library.codes[targetSec] = normalizedItems;
          expandedCodeIds.clear();
          persistLibrary();
          renderAll();
          showToast(`Apartado "${targetSec}" reemplazado con ${normalizedItems.length} código(s).`);
          return;
        }

        // Modo: Actualizar modificadas, agregar nuevas y eliminar las que ya no están
        const stats = { added: 0, updated: 0, removed: 0, unchanged: 0 };

        if (isFullBackup) {
          CODE_SECTIONS.forEach((sec) => {
            if (Array.isArray(parsed.codes[sec])) {
              const res = mergeCodeItems(sec, parsed.codes[sec]);
              stats.added += res.added;
              stats.updated += res.updated;
              stats.removed += res.removed;
              stats.unchanged += res.unchanged;
            }
          });
          if (Array.isArray(parsed.websites)) {
            const webRes = mergeWebsiteItems(parsed.websites);
            stats.added += webRes.added;
            stats.updated += webRes.updated;
            stats.removed += webRes.removed;
            stats.unchanged += webRes.unchanged;
          }
        } else {
          const targetSec =
            isSectionExport && CODE_SECTIONS.includes(parsed.apartado) ? parsed.apartado : activeTab;
          const rawItems = isSectionExport ? parsed.items : parsed;
          const res = mergeCodeItems(targetSec, rawItems);
          stats.added += res.added;
          stats.updated += res.updated;
          stats.removed += res.removed;
          stats.unchanged += res.unchanged;
        }

        persistLibrary();
        renderAll();
        if (stats.added === 0 && stats.updated === 0 && stats.removed === 0) {
          showToast(`Sin cambios: todas las tarjetas (${stats.unchanged}) ya estaban actualizadas.`);
        } else {
          showToast(
            `Importación lista: ${stats.added} nueva(s), ${stats.updated} actualizada(s), ${stats.removed} eliminada(s), ${stats.unchanged} sin cambios.`
          );
        }
      } catch (err) {
        showToast('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function mergeCodeItems(section, items) {
    const result = { added: 0, updated: 0, removed: 0, unchanged: 0 };
    const currentList = library.codes[section] || [];
    const matchedExistingIds = new Set();
    const nextList = [];
    const validEntries = [];
    const incomingIds = new Set();

    items.forEach((item) => {
      if (!item || (!item.titulo && !item.codigo)) return;
      const rawId = item.id ? String(item.id) : '';
      if (rawId) incomingIds.add(rawId);
      validEntries.push({ raw: item, rawId, incoming: normalizeCodeItem(item) });
    });

    validEntries.forEach(({ raw, rawId, incoming }) => {
      const incomingTitleKey = incoming.titulo.toLowerCase();

      let existing = null;
      if (rawId) {
        existing = currentList.find((c) => c.id === rawId && !matchedExistingIds.has(c.id)) || null;
      }
      if (!existing) {
        existing =
          currentList.find(
            (c) =>
              (c.titulo || '').trim().toLowerCase() === incomingTitleKey &&
              !matchedExistingIds.has(c.id) &&
              !incomingIds.has(c.id)
          ) || null;
      }

      if (!existing) {
        nextList.push(incoming);
        result.added++;
      } else {
        matchedExistingIds.add(existing.id);
        if (hasCodeItemChanged(existing, incoming)) {
          nextList.push({
            ...existing,
            titulo: incoming.titulo,
            palabrasClave: incoming.palabrasClave,
            codigo: incoming.codigo,
            notas: incoming.notas,
            updatedAt: raw.updatedAt || new Date().toISOString()
          });
          result.updated++;
        } else {
          nextList.push(existing);
          result.unchanged++;
        }
      }
    });

    currentList.forEach((existing) => {
      if (!matchedExistingIds.has(existing.id)) {
        expandedCodeIds.delete(existing.id);
        result.removed++;
      }
    });

    library.codes[section] = nextList;
    return result;
  }

  function mergeWebsiteItems(items) {
    const result = { added: 0, updated: 0, removed: 0, unchanged: 0 };
    const currentList = library.websites || [];
    const matchedExistingIds = new Set();
    const nextList = [];
    const validEntries = [];
    const incomingIds = new Set();

    items.forEach((site) => {
      if (!site || !site.titulo) return;
      const rawId = site.id ? String(site.id) : '';
      if (rawId) incomingIds.add(rawId);
      validEntries.push({ raw: site, rawId, incoming: normalizeWebsiteItem(site) });
    });

    validEntries.forEach(({ raw, rawId, incoming }) => {
      const incomingTitleKey = incoming.titulo.toLowerCase();

      let existing = null;
      if (rawId) {
        existing = currentList.find((s) => s.id === rawId && !matchedExistingIds.has(s.id)) || null;
      }
      if (!existing) {
        existing =
          currentList.find(
            (s) =>
              (s.titulo || '').trim().toLowerCase() === incomingTitleKey &&
              !matchedExistingIds.has(s.id) &&
              !incomingIds.has(s.id)
          ) || null;
      }

      if (!existing) {
        nextList.push(incoming);
        result.added++;
      } else {
        matchedExistingIds.add(existing.id);
        if (hasWebsiteItemChanged(existing, incoming)) {
          nextList.push({
            ...existing,
            titulo: incoming.titulo,
            categoria: incoming.categoria,
            paginaWeb: incoming.paginaWeb,
            video: incoming.video,
            github: incoming.github,
            palabrasClave: incoming.palabrasClave,
            comentarios: incoming.comentarios,
            updatedAt: raw.updatedAt || new Date().toISOString()
          });
          result.updated++;
        } else {
          nextList.push(existing);
          result.unchanged++;
        }
      }
    });

    currentList.forEach((existing) => {
      if (!matchedExistingIds.has(existing.id)) {
        expandedWebIds.delete(existing.id);
        if (selectedWebId === existing.id) selectedWebId = null;
        result.removed++;
      }
    });

    library.websites = nextList;
    return result;
  }

  // ---------------- SECCIÓN SITIOS WEB ----------------
  function renderWebsiteSection() {
    updateTabCounters();
    populateWebCategoryCombo();
    renderWebsiteList();
  }

  function populateWebCategoryCombo() {
    const current = els.webCategoryCombo.value || 'TODAS';
    const categories = Array.from(
      new Set(
        [
          'General',
          ...library.websites
            .map((w) => (w.categoria || 'General').trim())
            .filter(Boolean)
        ]
      )
    ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    els.webCategoryCombo.innerHTML = '<option value="TODAS">Todas las categorías</option>';
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      els.webCategoryCombo.appendChild(opt);
    });

    els.webCategoryCombo.value = categories.includes(current) || current === 'TODAS' ? current : 'TODAS';
  }

  function getWebCategoryOptions() {
    const seen = new Set();
    const result = [];

    const addUnique = (name) => {
      const clean = String(name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(clean);
    };

    FIXED_WEB_CATEGORIES.forEach(addUnique);

    const customCategories = library.websites
      .map((w) => (w.categoria || '').trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    customCategories.forEach(addUnique);
    return result;
  }

  function renderWebCategoryMenu(filterText = '') {
    if (!els.webCategoryMenu) return;
    const allOptions = getWebCategoryOptions();
    const currentVal = els.webCategoryInput.value.trim().toLowerCase();
    const query = String(filterText || '').trim().toLowerCase();

    const visibleOptions = query
      ? allOptions.filter((cat) => cat.toLowerCase().includes(query))
      : allOptions;

    els.webCategoryMenu.innerHTML = '';

    if (visibleOptions.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'combobox-empty';
      empty.textContent = 'Sin coincidencias. Puedes guardar esta categoría nueva o desplegar todas.';
      els.webCategoryMenu.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    visibleOptions.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      const isSelected = currentVal === cat.toLowerCase();
      btn.className = 'combobox-option' + (isSelected ? ' selected' : '');
      btn.setAttribute('aria-selected', String(isSelected));

      const labelSpan = document.createElement('span');
      labelSpan.textContent = cat;
      btn.appendChild(labelSpan);

      if (cat === 'General') {
        const fixedTag = document.createElement('span');
        fixedTag.className = 'combobox-option-tag';
        fixedTag.textContent = isSelected ? '✓ Fija' : 'Fija';
        btn.appendChild(fixedTag);
      } else if (isSelected) {
        const activeTag = document.createElement('span');
        activeTag.className = 'combobox-option-tag';
        activeTag.textContent = '✓';
        btn.appendChild(activeTag);
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        els.webCategoryInput.value = cat;
        closeWebCategoryMenu();
      });

      fragment.appendChild(btn);
    });

    els.webCategoryMenu.appendChild(fragment);
  }

  function openWebCategoryMenu(showAll = true, filterText = '') {
    if (!els.webCategoryMenu || !els.webCategoryCombobox) return;
    renderWebCategoryMenu(showAll ? '' : filterText);
    els.webCategoryMenu.classList.remove('hidden');
    els.webCategoryCombobox.classList.add('open');
    els.webCategoryInput.setAttribute('aria-expanded', 'true');
    if (els.btnWebCategoryToggle) {
      els.btnWebCategoryToggle.setAttribute('aria-expanded', 'true');
    }
  }

  function closeWebCategoryMenu() {
    if (!els.webCategoryMenu || !els.webCategoryCombobox) return;
    els.webCategoryMenu.classList.add('hidden');
    els.webCategoryCombobox.classList.remove('open');
    els.webCategoryInput.setAttribute('aria-expanded', 'false');
    if (els.btnWebCategoryToggle) {
      els.btnWebCategoryToggle.setAttribute('aria-expanded', 'false');
    }
  }

  function getFilteredWebsites() {
    const category = els.webCategoryCombo.value || 'TODAS';
    const query = els.webSearchInput.value.trim().toLowerCase();

    return library.websites
      .filter((site) => {
        const matchesCat = category === 'TODAS' || (site.categoria || 'General') === category;
        const commentsText = Array.isArray(site.comentarios) ? site.comentarios.join(' ').toLowerCase() : '';
        const matchesQuery =
          !query ||
          (site.palabrasClave || '').toLowerCase().includes(query) ||
          (site.titulo || '').toLowerCase().includes(query) ||
          (site.categoria || '').toLowerCase().includes(query) ||
          commentsText.includes(query);
        return matchesCat && matchesQuery;
      })
      .slice()
      .sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'es', { sensitivity: 'base' }));
  }

  function renderWebsiteList() {
    const filtered = getFilteredWebsites();
    els.webTotalValue.textContent =
      filtered.length !== library.websites.length
        ? `${filtered.length} de ${library.websites.length}`
        : String(library.websites.length);

    if (selectedWebId && !library.websites.some((w) => w.id === selectedWebId)) {
      selectedWebId = null;
    }

    if (filtered.length === 0) {
      els.webListContainer.innerHTML = `
        <div class="empty-state card-3d" style="grid-column: 1 / -1;">
          <h3>${library.websites.length === 0 ? 'No hay Sitios Web guardados' : 'Sin resultados'}</h3>
          <p>${library.websites.length === 0
            ? 'Pulsa <strong>Nuevo</strong> para guardar páginas web, videos y repositorios de GitHub.'
            : 'Cambia la categoría en <strong>Lista</strong> o busca con otras palabras clave.'}</p>
        </div>
      `;
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((site) => {
      const isOpen = expandedWebIds.has(site.id);
      const card = document.createElement('article');

      const kws = (site.palabrasClave || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      if (!isOpen) {
        card.className = 'web-card web-card-mini card-3d' + (site.id === selectedWebId ? ' selected' : '');
        card.addEventListener('click', (e) => {
          if (e.target.closest('a, button')) return;
          selectedWebId = site.id;
          expandedWebIds.add(site.id);
          renderWebsiteList();
        });

        const top = document.createElement('div');
        top.className = 'web-card-top';

        const title = document.createElement('h3');
        title.className = 'web-card-title';
        title.textContent = site.titulo;

        const catPill = document.createElement('span');
        catPill.className = 'pill pill-accent';
        catPill.textContent = site.categoria || 'General';

        top.append(title, catPill);
        card.appendChild(top);

        if (kws.length > 0) {
          const kwRow = document.createElement('div');
          kwRow.className = 'keywords-row';
          kws.forEach((kw) => {
            const chip = document.createElement('span');
            chip.className = 'keyword-chip';
            chip.textContent = `# ${kw}`;
            kwRow.appendChild(chip);
          });
          card.appendChild(kwRow);
        }

        const openHint = document.createElement('span');
        openHint.className = 'mini-open-hint';
        openHint.textContent = 'Clic para abrir enlaces ▾';
        card.appendChild(openHint);

        fragment.appendChild(card);
        return;
      }

      card.className = 'web-card card-3d' + (site.id === selectedWebId ? ' selected' : '');
      card.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        selectedWebId = site.id;
        renderWebsiteList();
      });

      const top = document.createElement('div');
      top.className = 'web-card-top';

      const title = document.createElement('h3');
      title.className = 'web-card-title';
      title.textContent = site.titulo;

      const catPill = document.createElement('span');
      catPill.className = 'pill pill-accent';
      catPill.textContent = site.categoria || 'General';

      top.append(title, catPill);
      card.appendChild(top);

      // Enlaces (Página Web, Video, GitHub)
      const linksWrap = document.createElement('div');
      linksWrap.className = 'web-links';

      const linkDefs = [
        { label: '🌐 Página Web', url: site.paginaWeb },
        { label: '🎬 Video', url: site.video },
        { label: '💻 GitHub', url: site.github }
      ];

      linkDefs.forEach(({ label, url }) => {
        if (!url) return;
        const row = document.createElement('div');
        row.className = 'web-link-item';

        const lbl = document.createElement('span');
        lbl.textContent = label + ':';
        lbl.style.fontWeight = '700';

        const anchor = document.createElement('a');
        anchor.href = sanitizeUrl(url);
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.textContent = url;

        row.append(lbl, anchor);
        linksWrap.appendChild(row);
      });

      card.appendChild(linksWrap);

      if (kws.length > 0) {
        const kwRow = document.createElement('div');
        kwRow.className = 'keywords-row';
        kws.forEach((kw) => {
          const chip = document.createElement('span');
          chip.className = 'keyword-chip';
          chip.textContent = `# ${kw}`;
          kwRow.appendChild(chip);
        });
        card.appendChild(kwRow);
      }

      // Comentarios independientes estilo lista
      const comments = normalizeTextList(site.comentarios);
      if (comments.length > 0) {
        const commentsBox = document.createElement('div');
        commentsBox.className = 'notes-box';
        const commentsTitle = document.createElement('p');
        commentsTitle.className = 'notes-box-title';
        commentsTitle.textContent = 'Comentarios';
        const ul = document.createElement('ul');
        ul.className = 'notes-ul';
        comments.forEach((line) => {
          const li = document.createElement('li');
          li.textContent = line;
          ul.appendChild(li);
        });
        commentsBox.append(commentsTitle, ul);
        card.appendChild(commentsBox);
      }

      // Acciones rápidas en la tarjeta abierta
      const footer = document.createElement('div');
      footer.className = 'web-card-footer';

      const btnCollapse = document.createElement('button');
      btnCollapse.type = 'button';
      btnCollapse.className = 'btn-3d btn-mini btn-mini-return';
      btnCollapse.textContent = '🔼 Miniatura';
      btnCollapse.addEventListener('click', (e) => {
        e.stopPropagation();
        expandedWebIds.delete(site.id);
        renderWebsiteList();
      });

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'btn-3d btn-mini btn-ghost';
      btnEdit.textContent = '✏️ Editar';
      btnEdit.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedWebId = site.id;
        openWebModal(site);
      });

      const btnDelete = document.createElement('button');
      btnDelete.type = 'button';
      btnDelete.className = 'btn-3d btn-mini btn-danger';
      btnDelete.textContent = '🗑 Borrar';
      btnDelete.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteWebsite(site.id);
      });

      footer.append(btnCollapse, btnEdit, btnDelete);
      card.appendChild(footer);

      fragment.appendChild(card);
    });

    els.webListContainer.innerHTML = '';
    els.webListContainer.appendChild(fragment);
  }

  function sanitizeUrl(raw) {
    const val = String(raw || '').trim();
    if (/^https?:\/\//i.test(val)) return val;
    return 'https://' + val;
  }

  function openWebModal(site = null) {
    if (site) {
      els.webModalTitle.textContent = 'Editar Sitio Web';
      els.webEditId.value = site.id;
      els.webTitleInput.value = site.titulo || '';
      els.webCategoryInput.value = site.categoria || '';
      els.webUrlInput.value = site.paginaWeb || '';
      els.webVideoInput.value = site.video || '';
      els.webGithubInput.value = site.github || '';
      els.webKeywordsInput.value = site.palabrasClave || '';
      renderWebCommentsEditor(normalizeTextList(site.comentarios));
    } else {
      els.webModalTitle.textContent = 'Nuevo Sitio Web';
      els.webEditId.value = '';
      els.webTitleInput.value = '';
      els.webCategoryInput.value = '';
      els.webUrlInput.value = '';
      els.webVideoInput.value = '';
      els.webGithubInput.value = '';
      els.webKeywordsInput.value = '';
      renderWebCommentsEditor([]);
    }

    els.webModal.classList.remove('hidden');
    closeWebCategoryMenu();
    requestAnimationFrame(() => els.webTitleInput.focus());
  }

  function closeWebModal() {
    closeWebCategoryMenu();
    els.webModal.classList.add('hidden');
  }

  function handleSaveWebsite(e) {
    e.preventDefault();
    const titulo = els.webTitleInput.value.trim();
    const categoria = els.webCategoryInput.value.trim() || 'General';
    const paginaWeb = els.webUrlInput.value.trim();
    const video = els.webVideoInput.value.trim();
    const github = els.webGithubInput.value.trim();
    const palabrasClave = els.webKeywordsInput.value.trim();
    const comentarios = els.webCommentsListEditor
      ? Array.from(els.webCommentsListEditor.querySelectorAll('.note-line-input'))
          .map((inp) => inp.value.trim())
          .filter((txt) => txt.length > 0)
      : [];

    if (!titulo) {
      showToast('El campo Título es obligatorio.');
      return;
    }

    const editId = els.webEditId.value;
    const now = new Date().toISOString();

    if (editId) {
      const idx = library.websites.findIndex((w) => w.id === editId);
      if (idx !== -1) {
        library.websites[idx] = {
          ...library.websites[idx],
          titulo,
          categoria,
          paginaWeb,
          video,
          github,
          palabrasClave,
          comentarios,
          updatedAt: now
        };
      }
      selectedWebId = editId;
      showToast(`Sitio Web "${titulo}" actualizado.`);
    } else {
      const newId = generateId();
      library.websites.push({
        id: newId,
        titulo,
        categoria,
        paginaWeb,
        video,
        github,
        palabrasClave,
        comentarios,
        createdAt: now,
        updatedAt: now
      });
      selectedWebId = newId;
      showToast(`Sitio Web "${titulo}" guardado.`);
    }

    persistLibrary();
    closeWebModal();
    renderWebsiteSection();
  }

  function deleteWebsite(id) {
    const target = library.websites.find((w) => w.id === id);
    if (!target) return;
    if (!confirm(`¿Seguro que deseas borrar el sitio "${target.titulo}"?`)) return;

    library.websites = library.websites.filter((w) => w.id !== id);
    if (selectedWebId === id) selectedWebId = null;
    persistLibrary();
    renderWebsiteSection();
    showToast(`Sitio Web "${target.titulo}" eliminado.`);
  }

  function exportWebsitesToExcel() {
    const list = getFilteredWebsites();
    if (list.length === 0) {
      showToast('No hay sitios web para exportar a Excel.');
      return;
    }

    const rows = [
      ['Título', 'Categoría', 'Página Web', 'Video', 'GitHub', 'Palabras Clave', 'Comentarios'],
      ...list.map((s) => [
        s.titulo || '',
        s.categoria || '',
        s.paginaWeb || '',
        s.video || '',
        s.github || '',
        s.palabrasClave || '',
        normalizeTextList(s.comentarios).join(' • ')
      ])
    ];

    const filename = `Sitios-Web-${getTodayDateString()}.xlsx`;
    window.exportToXlsx({
      filename,
      sheetName: 'Sitios Web',
      rows,
      colWidths: [28, 18, 38, 38, 38, 30, 44]
    });
    showToast(`Excel ${filename} exportado (${list.length} registro(s)).`);
  }

  // ---------------- RESPALDO INTERNO JSON MODAL ----------------
  function openBackupModal() {
    const json = localStorage.getItem(STORAGE_JSON_BACKUP_KEY) || JSON.stringify(library, null, 2);
    els.backupJsonPreview.value = json;
    els.backupModal.classList.remove('hidden');
  }

  // ---------------- UTILIDADES ----------------
  function copyToClipboard(text, message) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast(message),
        () => fallbackCopy(text, message)
      );
    } else {
      fallbackCopy(text, message);
    }
  }

  function fallbackCopy(text, message) {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      showToast(message);
    } catch (_) {
      showToast('No se pudo copiar automáticamente.');
    }
    temp.remove();
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = '0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateConnectionStatus() {
    const online = navigator.onLine;
    els.connectionBadge.textContent = online ? 'En línea' : 'Sin internet (Offline)';
    els.connectionBadge.classList.toggle('offline', !online);
  }

  // ---------------- PWA: SERVICE WORKER, VERSIONADO E INSTALACIÓN ----------------
  function updateVersionUI(ver) {
    appVersion = ver || FALLBACK_VERSION;
    els.versionBadge.textContent = `v${appVersion}`;
    els.footerVersion.textContent = `v${appVersion}`;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      updateVersionUI(FALLBACK_VERSION);
      return;
    }

    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && (event.data.type === 'SW_ACTIVATED' || event.data.type === 'SW_VERSION')) {
        updateVersionUI(event.data.version);
      }
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });

    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        // Verifica actualizaciones al abrir la app
        reg.update().catch(() => {});

        const activeWorker = reg.active || reg.waiting || reg.installing;
        if (activeWorker) {
          requestVersionFromWorker(activeWorker);
        }

        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBanner(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateBanner(newWorker);
            }
          });
        });
      })
      .catch(() => {
        updateVersionUI(FALLBACK_VERSION);
      });
  }

  function requestVersionFromWorker(worker) {
    try {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        if (event.data && event.data.version) {
          updateVersionUI(event.data.version);
        }
      };
      worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    } catch (_) {
      // Fallback silencioso
    }
  }

  function showUpdateBanner(worker) {
    waitingServiceWorker = worker;
    try {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        if (event.data && event.data.version) {
          els.newVersionTag.textContent = `v${event.data.version}`;
        }
      };
      worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    } catch (_) {
      els.newVersionTag.textContent = 'Nueva versión';
    }
    els.updateBanner.classList.remove('hidden');
  }

  async function handleInstallClick() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (outcome === 'accepted') {
        showToast('Instalación iniciada...');
      }
      return;
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isStandalone) {
      els.installInstructionsContent.innerHTML =
        '<p>✅ <strong>Mis Códigos-Ob</strong> ya se encuentra instalada y funcionando como aplicación independiente en este dispositivo.</p>';
    } else {
      els.installInstructionsContent.innerHTML = `
        <p>Puedes instalar <strong>Mis Códigos-Ob</strong> desde GitHub Pages para usarla sin internet:</p>
        <ol>
          <li><strong>PC (Chrome / Edge):</strong> Haz clic en el ícono de instalar (pantalla con flecha) en la barra de direcciones o en el menú <em>⋮ → Instalar Mis Códigos-Ob</em>.</li>
          <li><strong>Android (Chrome):</strong> Toca el menú <em>⋮ → Instalar aplicación / Agregar a pantalla principal</em>.</li>
          <li><strong>iPhone / iPad (Safari):</strong> Toca el botón <em>Compartir (□↑) → Agregar a pantalla de inicio</em>.</li>
        </ol>
      `;
    }
    els.installModal.classList.remove('hidden');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
