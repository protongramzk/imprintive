// Core Application Orchestrator for Cassava UI
const CassavaApp = {
  // Global State
  projectsList: [],
  currentProject: null,
  activePageName: 'PAGE_1',
  pagesState: {}, // Structure: { pageName: { def: '', view: '', style: '' } }

  // Editors
  cmAIO: null,
  cmDEF: null,
  cmVIEW: null,
  cmSTYLE: null,
  activeEditorTab: 'aio', // 'aio' | 'def' | 'view' | 'style'
  isSyncing: false,

  // Selected config tokens
  density: 'Default',
  radius: 'Medium',
  theme: 'Dark',
  palette: 'Slate',

  // CDN reference stores
  cdnReferences: [],

  // Initial boilerplate
  getBoilerplate(name = 'New Project') {
    return `{#PAGE: PAGE_1#}
{#DEF#}
font "Plus Jakarta Sans"
css "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0"

{#VIEW#}
.card
  .badge
    i.material-symbols-outlined auto_awesome
    span Cassava Slate
  .hero-title Polynomial Design
  .desc Polynomial math-based design spacing with exact token boundaries.
  .action-row
    .btn-primary Explore
    .btn-icon
      i.material-symbols-outlined arrow_forward

{#STYLE#}
.card
  background var(--accent-surface)
  padding 24px
  display flex
  flex-direction column
  justify-content space-between
  height 100%
  box-sizing border-box
  border 1px solid var(--accent-primary)

.badge
  display inline-flex
  align-items center
  gap 6px
  background var(--accent-hover)
  color var(--accent-primary)
  padding 6px 14px
  border-radius 100px
  font-size 12px
  font-weight 600
  width fit-content

.hero-title
  color var(--text-main)
  font-size 26px
  font-weight 800
  line-height 1.2
  margin-top 12px

.desc
  color var(--text-muted)
  font-size 13px
  line-height 1.5

.action-row
  display flex
  align-items center
  gap 12px
  margin-top auto

.btn-primary
  background var(--accent-primary)
  color var(--bg-app)
  padding 12px 24px
  border-radius 100px
  font-weight bold
  font-size 14px
  flex 1
  text-align center

.btn-icon
  background var(--accent-hover)
  color var(--accent-primary)
  width 44px
  height 44px
  border-radius 50%
  display flex
  align-items center
  justify-content center`;
  },

  async init() {
    this.initCodeMirror();
    await this.loadAllProjects();
    this.setupEventListeners();

    // Default config loaders
    this.applyDensity('Default');
    this.applyRadius('Medium');
    this.applyTheme('Dark');
    this.applyPalette('Slate');

    // If no projects, open Dashboard directly
    if (this.projectsList.length === 0) {
      this.openModal('modalProjects');
    } else {
      await this.loadProject(this.projectsList[0].id);
    }
  },

  initCodeMirror() {
    const cmOptions = {
      theme: 'material-darker',
      lineNumbers: true,
      tabSize: 2,
      indentWithTabs: false,
      touchAndDrag: true
    };

    this.cmAIO = CodeMirror.fromTextArea(document.getElementById('code-aio'), { ...cmOptions, mode: 'htmlmixed' });
    this.cmDEF = CodeMirror.fromTextArea(document.getElementById('code-def'), { ...cmOptions, mode: 'javascript' });
    this.cmVIEW = CodeMirror.fromTextArea(document.getElementById('code-view'), { ...cmOptions, mode: 'htmlmixed' });
    this.cmSTYLE = CodeMirror.fromTextArea(document.getElementById('code-style'), { ...cmOptions, mode: 'css' });

    // Live reload binding
    const handleCMChange = () => {
      if (!this.isSyncing) {
        this.compileActivePage();
      }
    };

    [this.cmAIO, this.cmDEF, this.cmVIEW, this.cmSTYLE].forEach(cm => {
      cm.on('change', handleCMChange);
    });
  },

  async loadAllProjects() {
    try {
      this.projectsList = await ProjectStorage.getAllProjects();
      this.renderProjectsList();
    } catch (err) {
      console.error('Failed to query database', err);
    }
  },

  renderProjectsList() {
    const listContainer = document.getElementById('projectListGrid');
    if (!listContainer) return;

    listContainer.innerHTML = '';

    if (this.projectsList.length === 0) {
      const msg = document.createElement('div');
      msg.style.gridColumn = '1 / -1';
      msg.style.textAlign = 'center';
      msg.style.padding = '40px';
      msg.style.color = 'var(--text-muted)';
      msg.setAttribute('data-i18n', 'noProjectsYet');
      msg.textContent = t('noProjectsYet');
      listContainer.appendChild(msg);
      return;
    }

    this.projectsList.forEach(proj => {
      const card = document.createElement('div');
      card.className = 'project-card';
      card.onclick = () => {
        FeedbackEngine.trigger('high');
        this.loadProject(proj.id);
        this.closeModal('modalProjects');
      };

      const h4 = document.createElement('h4');
      h4.textContent = proj.name;

      const time = document.createElement('div');
      time.className = 'timestamp';
      time.textContent = new Date(proj.timestamp).toLocaleString();

      const sizeBadge = document.createElement('div');
      sizeBadge.className = 'locale-badge';
      sizeBadge.style.width = 'fit-content';
      sizeBadge.textContent = proj.selected_size;

      const delBtn = document.createElement('button');
      delBtn.className = 'delete-btn';
      delBtn.innerHTML = '<span class="material-symbols-outlined">delete</span>';
      delBtn.onclick = (e) => {
        e.stopPropagation();
        FeedbackEngine.trigger('low');
        if (confirm(t('confirmDelete'))) {
          this.deleteProject(proj.id);
        }
      };

      card.appendChild(h4);
      card.appendChild(time);
      card.appendChild(sizeBadge);
      card.appendChild(delBtn);

      listContainer.appendChild(card);
    });
  },

  async createNewProject(name) {
    if (!name) return;
    const id = 'proj_' + Date.now();
    const newProj = {
      id,
      name,
      selected_size: '1:1',
      aio_data: this.getBoilerplate(name)
    };

    await ProjectStorage.saveProject(newProj);
    await this.loadAllProjects();
    await this.loadProject(id);
  },

  async loadProject(id) {
    const proj = await ProjectStorage.getProject(id);
    if (!proj) return;

    this.currentProject = proj;

    // Update top header branding title
    const headerTitle = document.getElementById('projectTitleHeader');
    if (headerTitle) {
      headerTitle.textContent = proj.name;
    }

    // Apply canvas dimensional bounds
    this.applyCanvasSize(proj.selected_size);

    // Parse project multi-page structure
    this.pagesState = ParserEngine.parseMultiPageAIO(proj.aio_data);

    const pageKeys = Object.keys(this.pagesState);
    this.activePageName = pageKeys[0] || 'PAGE_1';

    this.renderPageTabs();
    this.loadPageToEditors(this.activePageName);
  },

  async deleteProject(id) {
    await ProjectStorage.deleteProject(id);
    await this.loadAllProjects();

    if (this.currentProject && this.currentProject.id === id) {
      if (this.projectsList.length > 0) {
        this.loadProject(this.projectsList[0].id);
      } else {
        this.currentProject = null;
        this.pagesState = {};
        this.cmAIO.setValue('');
        this.cmDEF.setValue('');
        this.cmVIEW.setValue('');
        this.cmSTYLE.setValue('');
        const headerTitle = document.getElementById('projectTitleHeader');
        if (headerTitle) headerTitle.textContent = 'Imprintive';
        this.openModal('modalProjects');
      }
    }
  },

  renderPageTabs() {
    const tabContainer = document.getElementById('tabPageBar');
    if (!tabContainer) return;

    tabContainer.innerHTML = '';
    const pageKeys = Object.keys(this.pagesState);

    pageKeys.forEach(pageName => {
      const tab = document.createElement('div');
      tab.className = `page-tab ${pageName === this.activePageName ? 'active' : ''}`;
      tab.onclick = () => {
        FeedbackEngine.trigger('medium');
        this.saveCurrentPageToState();
        this.activePageName = pageName;
        this.loadPageToEditors(pageName);
        this.renderPageTabs();
      };

      tab.textContent = pageName;

      // Double-click to rename page
      tab.ondblclick = () => {
        const newName = prompt('Rename page:', pageName);
        if (newName && newName.trim() && !this.pagesState[newName.trim()]) {
          const oldName = pageName;
          const cleanName = newName.trim();
          this.pagesState[cleanName] = this.pagesState[oldName];
          delete this.pagesState[oldName];
          if (this.activePageName === oldName) {
            this.activePageName = cleanName;
          }
          this.renderPageTabs();
          this.saveProjectAIO();
        }
      };

      // Exclude deletion on final remaining page
      if (pageKeys.length > 1) {
        const delBtn = document.createElement('span');
        delBtn.className = 'material-symbols-outlined';
        delBtn.style.fontSize = '14px';
        delBtn.style.marginLeft = '4px';
        delBtn.textContent = 'close';
        delBtn.onclick = (e) => {
          e.stopPropagation();
          FeedbackEngine.trigger('low');
          delete this.pagesState[pageName];
          if (this.activePageName === pageName) {
            const keys = Object.keys(this.pagesState);
            this.activePageName = keys[0];
          }
          this.loadPageToEditors(this.activePageName);
          this.renderPageTabs();
          this.saveProjectAIO();
        };
        tab.appendChild(delBtn);
      }

      tabContainer.appendChild(tab);
    });

    // Add new Page slide button
    const addNewPageBtn = document.createElement('button');
    addNewPageBtn.style.minHeight = 'auto';
    addNewPageBtn.style.padding = '4px 10px';
    addNewPageBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 16px;">add</span>';
    addNewPageBtn.onclick = () => {
      FeedbackEngine.trigger('high');
      const count = pageKeys.length + 1;
      const newPageName = `PAGE_${count}`;
      this.pagesState[newPageName] = { def: '', view: '', style: '' };
      this.activePageName = newPageName;
      this.loadPageToEditors(newPageName);
      this.renderPageTabs();
      this.saveProjectAIO();
    };
    tabContainer.appendChild(addNewPageBtn);
  },

  loadPageToEditors(pageName) {
    const page = this.pagesState[pageName];
    if (!page) return;

    this.isSyncing = true;

    if (this.activeEditorTab === 'aio') {
      const fullAio = `{#DEF#}\n${page.def || ''}\n\n{#VIEW#}\n${page.view || ''}\n\n{#STYLE#}\n${page.style || ''}`;
      this.cmAIO.setValue(fullAio);
    } else {
      this.cmDEF.setValue(page.def || '');
      this.cmVIEW.setValue(page.view || '');
      this.cmSTYLE.setValue(page.style || '');
    }

    this.isSyncing = false;
    this.compileActivePage();
  },

  saveCurrentPageToState() {
    if (!this.pagesState[this.activePageName]) {
      this.pagesState[this.activePageName] = { def: '', view: '', style: '' };
    }

    const page = this.pagesState[this.activePageName];

    if (this.activeEditorTab === 'aio') {
      const rawText = this.cmAIO.getValue();
      const parsed = ParserEngine.parseAIOSections(rawText);
      page.def = parsed.def;
      page.view = parsed.view;
      page.style = parsed.style;
    } else {
      page.def = this.cmDEF.getValue();
      page.view = this.cmVIEW.getValue();
      page.style = this.cmSTYLE.getValue();
    }
  },

  compileActivePage() {
    let def = '', view = '', style = '';

    if (this.activeEditorTab === 'aio') {
      const rawAio = this.cmAIO.getValue();
      const parsed = ParserEngine.parseAIOSections(rawAio);
      def = parsed.def;
      view = parsed.view;
      style = parsed.style;

      // Quietly write to individual tab editors
      if (!this.isSyncing) {
        this.isSyncing = true;
        this.cmDEF.setValue(def);
        this.cmVIEW.setValue(view);
        this.cmSTYLE.setValue(style);
        this.isSyncing = false;
      }
    } else {
      def = this.cmDEF.getValue();
      view = this.cmVIEW.getValue();
      style = this.cmSTYLE.getValue();

      // Quietly write to single AIO editor
      if (!this.isSyncing) {
        this.isSyncing = true;
        const fullAio = `{#DEF#}\n${def}\n\n{#VIEW#}\n${view}\n\n{#STYLE#}\n${style}`;
        this.cmAIO.setValue(fullAio);
        this.isSyncing = false;
      }
    }

    // Process external references and render views
    ParserEngine.processDefinitions(def);
    document.getElementById('compiledStyle').textContent = ParserEngine.parseSassLike(style);
    ParserEngine.parseIndentMarkup(view);

    // Save project updates to state & store
    this.saveCurrentPageToState();
    this.saveProjectAIO();
  },

  async saveProjectAIO() {
    if (!this.currentProject) return;
    const aio_data = ParserEngine.buildMultiPageAIO(this.pagesState);

    this.currentProject.aio_data = aio_data;
    await ProjectStorage.saveProject(this.currentProject);
  },

  // Switch Editor Tabs
  switchEditorTab(tab) {
    this.saveCurrentPageToState();
    this.activeEditorTab = tab;

    document.querySelectorAll('.editor-tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });

    document.querySelectorAll('.editor-instance').forEach(el => {
      el.classList.remove('active');
    });

    document.getElementById(`wrapper-${tab}`).classList.add('active');

    // Refresh layout view
    setTimeout(() => {
      if (tab === 'aio') this.cmAIO.refresh();
      if (tab === 'def') this.cmDEF.refresh();
      if (tab === 'view') this.cmVIEW.refresh();
      if (tab === 'style') this.cmSTYLE.refresh();
    }, 10);

    this.loadPageToEditors(this.activePageName);
  },

  // Modals Controller
  openModal(modalId) {
    FeedbackEngine.trigger('high');
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');

    // Load project grids inside dialog dashboard
    if (modalId === 'modalProjects') {
      this.renderProjectsList();
    }
  },

  closeModal(modalId) {
    FeedbackEngine.trigger('low');
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  },

  // Canvas Dimensional Resizer
  applyCanvasSize(sizeStr) {
    const container = document.getElementById('captureTarget');
    if (!container) return;

    const [w, h] = sizeStr.split(':').map(Number);
    container.style.width = `${w}px`;
    container.style.height = `${h}px`;

    // Visual labels in resizer modal
    document.querySelectorAll('.size-preset-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.size === sizeStr);
    });

    // Write manual px values inside form fields
    const customW = document.getElementById('customWidthInput');
    const customH = document.getElementById('customHeightInput');
    if (customW && customH) {
      customW.value = w;
      customH.value = h;
    }
  },

  async handleApplyCanvasSize(allPages = false) {
    let sizeStr = '360:360';

    // Read active preset or custom dimension fields
    const activePresetBtn = document.querySelector('.size-preset-btn.active');
    if (activePresetBtn) {
      sizeStr = activePresetBtn.dataset.size;
    } else {
      const customW = document.getElementById('customWidthInput').value || 360;
      const customH = document.getElementById('customHeightInput').value || 360;
      sizeStr = `${customW}:${customH}`;
    }

    if (allPages) {
      if (this.currentProject) {
        this.currentProject.selected_size = sizeStr;
        await ProjectStorage.saveProject(this.currentProject);
      }
      this.applyCanvasSize(sizeStr);
    } else {
      // Modify active page only. We can inject page config or handle globally for simplified projects
      if (this.currentProject) {
        this.currentProject.selected_size = sizeStr;
        await ProjectStorage.saveProject(this.currentProject);
      }
      this.applyCanvasSize(sizeStr);
    }

    this.closeModal('modalChangeSize');
  },

  // Dynamic Variable Controller Mappings
  applyDensity(densityVal) {
    this.density = densityVal;
    const target = document.getElementById('captureTarget');
    if (!target) return;

    if (densityVal === 'Compact') {
      target.style.setProperty('--density-padding', '8px');
      target.style.setProperty('--density-gap', '4px');
      target.style.setProperty('--density-font-adjust', '-2px');
    } else if (densityVal === 'Comfortable') {
      target.style.setProperty('--density-padding', '16px');
      target.style.setProperty('--density-gap', '12px');
      target.style.setProperty('--density-font-adjust', '2px');
    } else {
      target.style.setProperty('--density-padding', '12px');
      target.style.setProperty('--density-gap', '8px');
      target.style.setProperty('--density-font-adjust', '0px');
    }

    document.querySelectorAll('[data-density-opt]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.densityOpt === densityVal);
    });
  },

  applyRadius(radiusVal) {
    this.radius = radiusVal;
    const target = document.getElementById('captureTarget');
    if (!target) return;

    if (radiusVal === 'Sharp') {
      target.style.setProperty('--radius-factor', '0px');
    } else if (radiusVal === 'Small') {
      target.style.setProperty('--radius-factor', '4px');
    } else if (radiusVal === 'Medium') {
      target.style.setProperty('--radius-factor', '8px');
    } else if (radiusVal === 'Large') {
      target.style.setProperty('--radius-factor', '16px');
    } else if (radiusVal === 'Pill') {
      target.style.setProperty('--radius-factor', '9999px');
    }

    document.querySelectorAll('[data-radius-opt]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.radiusOpt === radiusVal);
    });
  },

  applyTheme(themeVal) {
    this.theme = themeVal;
    if (themeVal === 'Light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }

    document.querySelectorAll('[data-theme-opt]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeOpt === themeVal);
    });
  },

  applyPalette(paletteVal) {
    this.palette = paletteVal;
    const root = document.documentElement;

    // Overwrite the dynamic active CSS accent tokens mapped globally
    root.style.setProperty('--accent-surface', `var(--${paletteVal.toLowerCase()}-surface)`);
    root.style.setProperty('--accent-hover', `var(--${paletteVal.toLowerCase()}-hover)`);
    root.style.setProperty('--accent-primary', `var(--${paletteVal.toLowerCase()}-primary)`);
    root.style.setProperty('--accent-pressed', `var(--${paletteVal.toLowerCase()}-pressed)`);

    document.querySelectorAll('.palette-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.paletteOpt === paletteVal);
    });
  },

  // CDN reference configuration
  addCDNReference(url) {
    if (!url) return;
    this.cdnReferences.push(url);
    this.renderCDNList();

    // Auto insert into active page DEF block directly
    const currentDef = this.cmDEF.getValue();
    const updatedDef = `${currentDef.trim()}\ncss "${url}"`;
    this.cmDEF.setValue(updatedDef);
  },

  renderCDNList() {
    const list = document.getElementById('activeCDNList');
    if (!list) return;
    list.innerHTML = '';

    this.cdnReferences.forEach((url, index) => {
      const item = document.createElement('div');
      item.className = 'cdn-list-item';

      const text = document.createElement('span');
      text.textContent = url;

      const del = document.createElement('button');
      del.style.minHeight = 'auto';
      del.style.padding = '2px 6px';
      del.innerHTML = '<span class="material-symbols-outlined" style="font-size:16px;">delete</span>';
      del.onclick = () => {
        FeedbackEngine.trigger('low');
        this.cdnReferences.splice(index, 1);
        this.renderCDNList();
      };

      item.appendChild(text);
      item.appendChild(del);
      list.appendChild(item);
    });
  },

  toggleMobileEditor() {
    FeedbackEngine.trigger('medium');
    const container = document.querySelector('.app-container');
    if (container) {
      container.classList.toggle('show-editor-mobile');

      // Refresh the currently active CodeMirror instance to render caret & lines correctly after display changes
      setTimeout(() => {
        const tab = this.activeEditorTab;
        if (tab === 'aio' && this.cmAIO) this.cmAIO.refresh();
        if (tab === 'def' && this.cmDEF) this.cmDEF.refresh();
        if (tab === 'view' && this.cmVIEW) this.cmVIEW.refresh();
        if (tab === 'style' && this.cmSTYLE) this.cmSTYLE.refresh();
      }, 50);
    }
  },

  setupEventListeners() {
    // Top Brand title trigger back to dashboard list
    const brand = document.getElementById('brandLogoNav');
    if (brand) {
      brand.onclick = () => {
        this.openModal('modalProjects');
      };
    }

    // Submit Project Form Button inside dashboard dialog
    const createFormBtn = document.getElementById('btnSubmitCreateProject');
    if (createFormBtn) {
      createFormBtn.onclick = () => {
        const input = document.getElementById('newProjectNameInput');
        const name = input.value.trim();
        if (name) {
          this.createNewProject(name);
          input.value = '';
          this.closeModal('modalProjects');
        } else {
          alert(t('projectPlaceholder'));
        }
      };
    }

    // Preset click bounds for Size selector modal
    document.querySelectorAll('.size-preset-btn').forEach(btn => {
      btn.onclick = () => {
        FeedbackEngine.trigger('high');
        document.querySelectorAll('.size-preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      };
    });
  }
};

window.CassavaApp = CassavaApp;
window.addEventListener('DOMContentLoaded', () => {
  CassavaApp.init();
});
