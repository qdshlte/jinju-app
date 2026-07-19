/**
 * 金句应用前端JavaScript
 * v4.0.0 - 完全重构：性能优化、修复触摸冲突、PWA支持
 */

// ============ 配置 ============
const CONFIG = {
    get API_BASE_URL() {
        return '';
    },
    
    MAX_PHRASES: 10,
    DAILY_REFRESH_LIMIT: 3,
    CACHE_EXPIRY: 7 * 24 * 60 * 60 * 1000,
    
    SWIPE: {
        THRESHOLD: 50,
        VELOCITY: 0.4,
        DOUBLE_TAP: 350,
        MAX_DRAG: 120,
        DAMPING: 0.6,
        ANIM_DURATION: 350,
        MIN_SWIPE: 10
    },
    
    STORAGE_PREFIX: 'jinju_',
    VERSION: '4.0.0'
};

// ============ 状态管理（优化版） ============
class AppState {
    constructor() {
        this._data = {
            sessionId: null,
            sessionExpires: null,
            currentPhrases: [],
            currentIndex: 0,
            favorites: [],
            currentDetailPhrase: null,
            previousPage: 'home',
            isEditingFavorites: false,
            selectedFavorites: new Set(),
            refreshRemaining: CONFIG.DAILY_REFRESH_LIMIT,
            offlineMode: false,
            isAnimating: false,
            isDragging: false,
            _idCounter: Date.now()
        };
        
        this._settings = {
            dailyReminder: false,
            reminderTime: '09:00',
            fontSize: 'medium',
            fontFamily: 'serif',
            theme: 'auto',
            privacyMode: false
        };
        
        this._subscribers = [];
    }
    
    // 获取器
    get(key) { return this._data[key]; }
    set(key, value) { 
        this._data[key] = value;
        this._notify(key, value);
    }
    
    get settings() { return this._settings; }
    set settings(value) { this._settings = { ...this._settings, ...value }; }
    
    get currentPhrases() { return this._data.currentPhrases; }
    set currentPhrases(value) { this._data.currentPhrases = value; }
    
    get currentIndex() { return this._data.currentIndex; }
    set currentIndex(value) { this._data.currentIndex = value; }
    
    get favorites() { return this._data.favorites; }
    set favorites(value) { this._data.favorites = value; }
    
    get refreshRemaining() { return this._data.refreshRemaining; }
    set refreshRemaining(value) { this._data.refreshRemaining = value; }
    
    get isAnimating() { return this._data.isAnimating; }
    set isAnimating(value) { this._data.isAnimating = value; }
    
    get isDragging() { return this._data.isDragging; }
    set isDragging(value) { this._data.isDragging = value; }
    
    // 订阅者模式
    subscribe(fn) { this._subscribers.push(fn); }
    _notify(key, value) { this._subscribers.forEach(fn => fn(key, value)); }
    
    // 生成ID
    generateId() { return ++this._data._idCounter; }
    
    // 当前金句
    getCurrentPhrase() {
        const phrases = this._data.currentPhrases;
        if (!phrases || !phrases.length) return null;
        const idx = ((this._data.currentIndex % phrases.length) + phrases.length) % phrases.length;
        return phrases[idx];
    }
    
    // 重置状态
    reset() {
        this._data.currentIndex = 0;
        this._data.isAnimating = false;
        this._data.isDragging = false;
    }
}

const STATE = new AppState();

// ============ 存储工具 ============
const Storage = {
    prefix: CONFIG.STORAGE_PREFIX,
    
    set(key, value) {
        try {
            localStorage.setItem(this.prefix + key, JSON.stringify(value));
        } catch (e) { /* ignore */ }
    },
    
    get(key, defaultValue = null) {
        try {
            const data = localStorage.getItem(this.prefix + key);
            return data ? JSON.parse(data) : defaultValue;
        } catch (e) { return defaultValue; }
    },
    
    remove(key) {
        try { localStorage.removeItem(this.prefix + key); } catch (e) { /* ignore */ }
    }
};

// ============ DOM缓存 ============
class DOMCache {
    constructor() {
        this._cache = {};
        this._init();
    }
    
    _init() {
        // 页面
        this._cache.splashScreen = document.getElementById('splash-screen');
        this._cache.appContainer = document.getElementById('app-container');
        this._cache.loadingOverlay = document.getElementById('loading-overlay');
        this._cache.errorOverlay = document.getElementById('error-overlay');
        
        this._cache.pages = {
            home: document.getElementById('home-page'),
            detail: document.getElementById('detail-page'),
            favorites: document.getElementById('favorites-page'),
            settings: document.getElementById('settings-page')
        };
        
        // 卡片
        this._cache.currentCard = document.getElementById('current-card');
        this._cache.nextCard = document.getElementById('next-card');
        this._cache.prevCard = document.getElementById('prev-card');
        this._cache.currentPhrase = document.getElementById('current-phrase');
        this._cache.currentSource = document.getElementById('current-source');
        this._cache.emotionTags = document.getElementById('emotion-tags');
        this._cache.currentDate = document.getElementById('current-date');
        this._cache.currentIndex = document.getElementById('current-index');
        this._cache.touchFeedback = document.getElementById('touch-feedback');
        this._cache.stackDots = document.getElementById('stack-dots');
        
        // 详情
        this._cache.detailPhrase = document.getElementById('detail-phrase');
        this._cache.detailSource = document.getElementById('detail-source');
        this._cache.detailTags = document.getElementById('detail-tags');
        this._cache.detailReason = document.getElementById('detail-reason');
        this._cache.detailFavBtn = document.getElementById('detail-fav-btn');
        this._cache.detailCloseBtn = document.getElementById('detail-close-btn');
        this._cache.detailShareBtn = document.getElementById('detail-share-btn');
        this._cache.detailCopyBtn = document.getElementById('detail-copy-btn');
        
        // 收藏
        this._cache.emptyFavorites = document.getElementById('empty-favorites');
        this._cache.favoritesGrid = document.getElementById('favorites-grid');
        this._cache.editFavoritesBtn = document.getElementById('edit-favorites-btn');
        this._cache.editToolbar = document.getElementById('edit-toolbar');
        this._cache.selectAllBtn = document.getElementById('select-all-btn');
        this._cache.deleteSelectedBtn = document.getElementById('delete-selected-btn');
        this._cache.cancelEditBtn = document.getElementById('cancel-edit-btn');
        
        // 设置
        this._cache.dailyReminderToggle = document.getElementById('daily-reminder-toggle');
        this._cache.reminderTime = document.getElementById('reminder-time');
        this._cache.refreshPhrasesBtn = document.getElementById('refresh-phrases-btn');
        this._cache.refreshRemaining = document.getElementById('refresh-remaining');
        this._cache.refreshProgress = document.getElementById('refresh-progress');
        this._cache.refreshProgressFill = document.getElementById('refresh-progress-fill');
        this._cache.refreshStatusText = document.getElementById('refresh-status-text');
        this._cache.clearCacheBtn = document.getElementById('clear-cache-btn');
        this._cache.exportFavoritesBtn = document.getElementById('export-favorites-btn');
        this._cache.importFavoritesBtn = document.getElementById('import-favorites-btn');
        this._cache.feedbackBtn = document.getElementById('feedback-btn');
        this._cache.rateBtn = document.getElementById('rate-btn');
        this._cache.aboutBtn = document.getElementById('about-btn');
        this._cache.privacyBtn = document.getElementById('privacy-btn');
        this._cache.privacyModeToggle = document.getElementById('privacy-mode-toggle');
        this._cache.cacheInfo = document.getElementById('cache-info');
        this._cache.sessionStatus = document.getElementById('session-status');
        this._cache.lastSyncTime = document.getElementById('last-sync-time');
        
        // 导航
        this._cache.navBtns = document.querySelectorAll('.nav-btn');
        this._cache.bottomNav = document.querySelector('.bottom-nav');
        
        // 对话框
        this._cache.confirmDialog = document.getElementById('confirm-dialog');
        this._cache.dialogTitle = document.getElementById('dialog-title');
        this._cache.dialogMessage = document.getElementById('dialog-message');
        this._cache.dialogCancel = document.getElementById('dialog-cancel');
        this._cache.dialogConfirm = document.getElementById('dialog-confirm');
        
        this._cache.feedbackDialog = document.getElementById('feedback-dialog');
        this._cache.feedbackContent = document.getElementById('feedback-content');
        this._cache.feedbackContact = document.getElementById('feedback-contact');
        this._cache.feedbackTypeBtns = document.querySelectorAll('.feedback-type-btn');
        this._cache.feedbackCancel = document.getElementById('feedback-cancel');
        this._cache.feedbackSubmit = document.getElementById('feedback-submit');
        
        this._cache.ratingDialog = document.getElementById('rating-dialog');
        this._cache.ratingStars = document.querySelectorAll('.rating-stars i');
        this._cache.ratingComment = document.getElementById('rating-comment');
        this._cache.ratingCancel = document.getElementById('rating-cancel');
        this._cache.ratingSubmit = document.getElementById('rating-submit');
        
        this._cache.privacyDialog = document.getElementById('privacy-dialog');
        this._cache.privacyClose = document.getElementById('privacy-close');
        this._cache.aboutDialog = document.getElementById('about-dialog');
        this._cache.aboutClose = document.getElementById('about-close');
        
        // 通知
        this._cache.notification = document.getElementById('notification');
        this._cache.notificationText = document.getElementById('notification-text');
        
        // 错误
        this._cache.errorTitle = document.getElementById('error-title');
        this._cache.errorMessage = document.getElementById('error-message');
        this._cache.retryBtn = document.getElementById('retry-btn');
        this._cache.loadingTitle = document.getElementById('loading-title');
        this._cache.loadingMessage = document.getElementById('loading-message');
        this._cache.splashVersion = document.getElementById('splash-version');
        
        // 字体/主题按钮
        this._cache.fontSizeBtns = document.querySelectorAll('.size-btn');
        this._cache.fontFamilyBtns = document.querySelectorAll('.font-btn');
        this._cache.themeBtns = document.querySelectorAll('.theme-btn');
        
        // 初始化stack dots
        this._initStackDots();
    }
    
    _initStackDots() {
        const dots = this._cache.stackDots;
        if (dots) {
            dots.innerHTML = '';
            for (let i = 0; i < CONFIG.MAX_PHRASES; i++) {
                const dot = document.createElement('div');
                dot.className = 'stack-dot';
                dots.appendChild(dot);
            }
            this._cache.stackDotsChildren = dots.children;
        }
    }
    
    get(el) {
        return this._cache[el] || document.getElementById(el);
    }
    
    get pages() { return this._cache.pages; }
    get currentCard() { return this._cache.currentCard; }
    get nextCard() { return this._cache.nextCard; }
    get prevCard() { return this._cache.prevCard; }
}

const DOM = new DOMCache();

// ============ 工具函数 ============
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function isOnline() { return navigator.onLine; }

function formatDate(date) {
    return date.toLocaleDateString('zh-CN', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
}

function getHeaders() {
    const headers = {
        'Content-Type': 'application/json',
        'X-User-ID': Storage.get('user_id', '') || 'anonymous_' + Date.now(),
        'X-Client-Version': CONFIG.VERSION
    };
    if (STATE.get('sessionId')) {
        headers['X-Session-ID'] = STATE.get('sessionId');
    }
    return headers;
}

// 防抖
function debounce(fn, delay = 300) {
    let timer;
    return function(...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

// ============ 设置管理 ============
function loadSettings() {
    const saved = Storage.get('settings');
    if (saved) {
        STATE.settings = { ...STATE.settings, ...saved };
    }
}

function saveSettings() {
    Storage.set('settings', STATE.settings);
}

function loadFavorites() {
    STATE.favorites = Storage.get('favorites', []);
}

function saveFavorites() {
    Storage.set('favorites', STATE.favorites);
}

// ============ 主题管理 ============
function applyTheme() {
    const theme = STATE.settings.theme;
    document.body.classList.remove('dark-theme', 'light-theme');
    
    if (theme === 'dark') {
        document.body.classList.add('dark-theme');
    } else if (theme === 'light') {
        document.body.classList.add('light-theme');
    } else {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.body.classList.add(isDark ? 'dark-theme' : 'light-theme');
    }
}

function applyFontSettings() {
    const size = STATE.settings.fontSize;
    const family = STATE.settings.fontFamily;
    
    document.body.classList.remove('font-small', 'font-medium', 'font-large');
    document.body.classList.add(`font-${size}`);
    
    document.body.classList.remove('serif-font', 'sans-font');
    document.body.classList.add(family === 'serif' ? 'serif-font' : 'sans-font');
}

// ============ 主题监听 ============
if (window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
        if (STATE.settings.theme === 'auto') applyTheme();
    };
    mediaQuery.addEventListener ? mediaQuery.addEventListener('change', handler) : mediaQuery.addListener(handler);
}

// ============ 卡片更新 ============
function updateCardContent(card, phrase) {
    if (!card) return;
    
    const textEl = card.querySelector('.phrase-text');
    const sourceEl = card.querySelector('.phrase-source');
    const tagsEl = card.querySelector('.emotion-tags');
    
    if (textEl) textEl.textContent = phrase?.phrase || '';
    if (sourceEl) sourceEl.textContent = phrase?.source ? '—— ' + phrase.source : '';
    if (tagsEl) {
        tagsEl.innerHTML = '';
        if (phrase?.emotion_coordinates) {
            phrase.emotion_coordinates.split('-').forEach(tag => {
                const span = document.createElement('span');
                span.className = 'emotion-tag';
                span.textContent = tag.trim();
                tagsEl.appendChild(span);
            });
        }
    }
}

function refreshAllCards() {
    const phrases = STATE.currentPhrases;
    if (!phrases || !phrases.length) return;
    
    const total = phrases.length;
    const current = ((STATE.currentIndex % total) + total) % total;
    const next = (current + 1) % total;
    const prev = (current - 1 + total) % total;
    
    updateCardContent(DOM.currentCard, phrases[current]);
    updateCardContent(DOM.nextCard, phrases[next]);
    updateCardContent(DOM.prevCard, phrases[prev]);
    
    if (DOM._cache.currentDate) {
        DOM._cache.currentDate.textContent = formatDate(new Date());
    }
    
    updateStackIndicator();
}

function updateStackIndicator() {
    const dots = DOM._cache.stackDotsChildren;
    if (!dots) return;
    
    const total = STATE.currentPhrases.length || CONFIG.MAX_PHRASES;
    const current = ((STATE.currentIndex % total) + total) % total;
    
    Array.from(dots).forEach((dot, i) => {
        dot.classList.toggle('active', i === current);
    });
    
    if (DOM._cache.currentIndex) {
        DOM._cache.currentIndex.textContent = `${current + 1}/${total}`;
    }
}

// ============ 卡片切换（优化版） ============
function rollToNext(direction) {
    if (STATE.isAnimating) return;
    if (!STATE.currentPhrases || !STATE.currentPhrases.length) return;
    
    STATE.isAnimating = true;
    
    const total = STATE.currentPhrases.length;
    const oldIndex = STATE.currentIndex;
    const newIndex = direction === 'up' 
        ? (oldIndex + 1) % total 
        : (oldIndex - 1 + total) % total;
    
    const card = DOM.currentCard;
    if (!card) { STATE.isAnimating = false; return; }
    
    const duration = CONFIG.SWIPE.ANIM_DURATION;
    
    // 移出动画
    card.style.transition = `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${duration * 0.8}ms ease`;
    card.style.willChange = 'transform, opacity';
    card.style.transform = direction === 'up' ? 'translateY(-120%)' : 'translateY(120%)';
    card.style.opacity = '0';
    
    const onComplete = () => {
        card.removeEventListener('transitionend', onComplete);
        
        STATE.currentIndex = newIndex;
        
        // 重置样式
        card.style.transition = 'none';
        card.style.transform = '';
        card.style.opacity = '';
        card.style.willChange = '';
        
        // 更新内容
        refreshAllCards();
        
        // 淡入
        card.style.transition = 'opacity 150ms ease';
        card.style.opacity = '0';
        requestAnimationFrame(() => {
            card.style.opacity = '1';
            setTimeout(() => {
                card.style.transition = '';
                card.style.opacity = '';
                STATE.isAnimating = false;
            }, 150);
        });
    };
    
    card.addEventListener('transitionend', onComplete);
    
    // 超时保护
    setTimeout(() => {
        if (STATE.isAnimating) {
            card.removeEventListener('transitionend', onComplete);
            onComplete();
        }
    }, duration + 200);
}

// ============ 触摸/鼠标事件（修复冲突） ============
let pointerState = {
    startY: 0,
    currentY: 0,
    startTime: 0,
    isActive: false,
    type: null,
    direction: 0
};

let tapState = { lastTime: 0, lastX: 0, lastY: 0 };
let isPointerDown = false;

function getCard(e) {
    const target = e.target.closest ? e.target.closest('.phrase-card') : null;
    return target && target.classList.contains('active') ? target : null;
}

function onPointerStart(e) {
    if (STATE.isAnimating) return;
    
    const card = getCard(e);
    if (!card) return;
    
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    
    pointerState = {
        startY: clientY,
        currentY: clientY,
        startTime: Date.now(),
        isActive: true,
        type: e.type === 'touchstart' ? 'touch' : 'mouse',
        direction: 0
    };
    
    isPointerDown = true;
    STATE.isDragging = false;
    
    card.style.transition = 'none';
    card.style.willChange = 'transform, opacity';
}

function onPointerMove(e) {
    if (!pointerState.isActive || STATE.isAnimating) return;
    
    const card = getCard(e);
    if (!card) return;
    
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    pointerState.currentY = clientY;
    
    const deltaY = pointerState.currentY - pointerState.startY;
    
    if (Math.abs(deltaY) > CONFIG.SWIPE.MIN_SWIPE) {
        e.preventDefault();
        STATE.isDragging = true;
        
        const progress = Math.min(Math.abs(deltaY) / CONFIG.SWIPE.MAX_DRAG, 1);
        const translateY = deltaY * CONFIG.SWIPE.DAMPING;
        const opacity = 1 - progress * 0.3;
        const scale = 1 - progress * 0.05;
        
        card.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scale})`;
        card.style.opacity = opacity;
        
        if (DOM._cache.touchFeedback) {
            DOM._cache.touchFeedback.className = 'card-feedback ' + (deltaY > 0 ? 'swipe-down' : 'swipe-up');
        }
        
        pointerState.direction = deltaY > 0 ? 1 : -1;
    }
}

function onPointerEnd(e) {
    if (!pointerState.isActive) return;
    
    const card = getCard(e);
    const state = { ...pointerState };
    
    pointerState.isActive = false;
    isPointerDown = false;
    STATE.isDragging = false;
    
    if (DOM._cache.touchFeedback) {
        DOM._cache.touchFeedback.className = 'card-feedback';
    }
    
    if (!card || STATE.isAnimating) {
        if (card) resetCardStyle(card);
        return;
    }
    
    const deltaY = state.currentY - state.startY;
    const deltaTime = Date.now() - state.startTime;
    const absDeltaY = Math.abs(deltaY);
    
    // 双击检测
    if (absDeltaY < CONFIG.SWIPE.MIN_SWIPE && deltaTime < CONFIG.SWIPE.DOUBLE_TAP) {
        const clientX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
        const clientY = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;
        const now = Date.now();
        const dist = Math.hypot(clientX - tapState.lastX, clientY - tapState.lastY);
        
        if (now - tapState.lastTime < CONFIG.SWIPE.DOUBLE_TAP && dist < 30) {
            const phrase = STATE.getCurrentPhrase();
            if (phrase) {
                toggleFavorite(phrase);
                showHeartAnimation(card);
                if (navigator.vibrate) navigator.vibrate(20);
            }
            tapState.lastTime = 0;
            resetCardStyle(card);
            return;
        }
        
        tapState.lastTime = now;
        tapState.lastX = clientX;
        tapState.lastY = clientY;
    }
    
    // 轻触打开详情
    if (absDeltaY < CONFIG.SWIPE.MIN_SWIPE && deltaTime < 300) {
        const phrase = STATE.getCurrentPhrase();
        if (phrase) showDetailPage(phrase);
        resetCardStyle(card);
        return;
    }
    
    // 判断切换
    const velocity = absDeltaY / Math.max(deltaTime, 1);
    if (absDeltaY > CONFIG.SWIPE.THRESHOLD || velocity > CONFIG.SWIPE.VELOCITY) {
        rollToNext(deltaY > 0 ? 'down' : 'up');
    } else {
        animateCardBack(card);
    }
}

function onPointerCancel(e) {
    const card = getCard(e);
    if (card) resetCardStyle(card);
    if (DOM._cache.touchFeedback) DOM._cache.touchFeedback.className = 'card-feedback';
    pointerState.isActive = false;
    isPointerDown = false;
}

function resetCardStyle(card) {
    if (!card) return;
    card.style.transition = '';
    card.style.transform = '';
    card.style.opacity = '';
    card.style.willChange = '';
}

function animateCardBack(card) {
    if (!card) return;
    card.style.transition = `transform ${CONFIG.SWIPE.ANIM_DURATION}ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity ${CONFIG.SWIPE.ANIM_DURATION * 0.7}ms ease`;
    card.style.transform = '';
    card.style.opacity = '';
    setTimeout(() => resetCardStyle(card), CONFIG.SWIPE.ANIM_DURATION + 50);
}

function showHeartAnimation(card) {
    const heart = document.createElement('i');
    heart.className = 'fas fa-heart heart-animation';
    card.appendChild(heart);
    setTimeout(() => heart.remove(), 700);
}

// ============ 键盘控制 ============
function handleKeyDown(e) {
    const home = DOM.pages.home;
    if (!home || !home.classList.contains('active')) return;
    
    switch(e.key) {
        case 'ArrowUp': case 'w': case 'W':
            e.preventDefault(); rollToNext('up'); break;
        case 'ArrowDown': case 's': case 'S':
            e.preventDefault(); rollToNext('down'); break;
        case ' ': case 'Enter':
            e.preventDefault();
            const p = STATE.getCurrentPhrase();
            if (p) showDetailPage(p);
            break;
        case 'f': case 'F':
            const phrase = STATE.getCurrentPhrase();
            if (phrase) toggleFavorite(phrase);
            break;
    }
}

// ============ 收藏功能 ============
function isFavorited(phrase) {
    return STATE.favorites.some(f => f.phrase === phrase.phrase && f.source === phrase.source);
}

function toggleFavorite(phrase) {
    isFavorited(phrase) ? removeFavorite(phrase) : addFavorite(phrase);
}

function addFavorite(phrase) {
    const fav = {
        id: STATE.generateId(),
        phrase: phrase.phrase,
        source: phrase.source || '佚名',
        emotion_coordinates: phrase.emotion_coordinates || '',
        reason_for_selection: phrase.reason_for_selection || '',
        created_at: new Date().toISOString()
    };
    
    STATE.favorites.unshift(fav);
    saveFavorites();
    renderFavorites();
    updateFavoriteButton(phrase);
    showNotification('已收藏 ✨', 'success');
    
    if (isOnline()) {
        fetch(`${CONFIG.API_BASE_URL}/api/favorites`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(fav)
        }).catch(() => {});
    }
}

function removeFavorite(phrase) {
    const idx = STATE.favorites.findIndex(f => f.phrase === phrase.phrase && f.source === phrase.source);
    if (idx === -1) return;
    
    const id = STATE.favorites[idx].id;
    STATE.favorites.splice(idx, 1);
    saveFavorites();
    renderFavorites();
    updateFavoriteButton(phrase);
    showNotification('已取消收藏', 'info');
    
    if (isOnline() && id) {
        fetch(`${CONFIG.API_BASE_URL}/api/favorites/${id}`, {
            method: 'DELETE',
            headers: getHeaders()
        }).catch(() => {});
    }
}

function updateFavoriteButton(phrase) {
    const btn = DOM._cache.detailFavBtn;
    if (!btn || !phrase) return;
    const icon = btn.querySelector('i');
    if (icon) {
        icon.className = isFavorited(phrase) ? 'fas fa-heart' : 'far fa-heart';
    }
}

function renderFavorites() {
    const grid = DOM._cache.favoritesGrid;
    const empty = DOM._cache.emptyFavorites;
    if (!grid || !empty) return;
    
    if (STATE.favorites.length === 0) {
        empty.classList.remove('hidden');
        grid.classList.add('hidden');
        return;
    }
    
    empty.classList.add('hidden');
    grid.classList.remove('hidden');
    
    // 使用DocumentFragment优化性能
    const fragment = document.createDocumentFragment();
    
    STATE.favorites.forEach(fav => {
        const isSelected = STATE._data.selectedFavorites.has(fav.id);
        const tags = fav.emotion_coordinates
            ? fav.emotion_coordinates.split('-').map(t => 
                `<span class="favorite-tag">${escapeHtml(t.trim())}</span>`
              ).join('')
            : '';
        
        const card = document.createElement('div');
        card.className = `favorite-card ${isSelected ? 'selected' : ''} ${STATE._data.isEditingFavorites ? 'select-mode' : ''}`;
        card.dataset.id = fav.id;
        card.innerHTML = `
            <div class="checkbox-container ${isSelected ? 'checked' : ''}">
                ${isSelected ? '<i class="fas fa-check"></i>' : ''}
            </div>
            <p class="favorite-phrase">${escapeHtml(fav.phrase)}</p>
            <p class="favorite-source">${escapeHtml(fav.source ? '—— ' + fav.source : '')}</p>
            <div class="favorite-tags">${tags}</div>
            <p class="favorite-date">${new Date(fav.created_at).toLocaleDateString('zh-CN')}</p>
        `;
        fragment.appendChild(card);
    });
    
    grid.innerHTML = '';
    grid.appendChild(fragment);
}

// ============ 详情页 ============
function showDetailPage(phrase) {
    if (!phrase || !DOM._cache.detailPhrase) return;
    
    STATE._data.previousPage = DOM.pages.favorites.classList.contains('active') ? 'favorites' : 'home';
    STATE._data.currentDetailPhrase = phrase;
    
    DOM._cache.detailPhrase.textContent = phrase.phrase;
    DOM._cache.detailSource.textContent = phrase.source ? '—— ' + phrase.source : '';
    DOM._cache.detailReason.textContent = phrase.reason_for_selection || '';
    DOM._cache.detailReason.classList.toggle('hidden', !phrase.reason_for_selection);
    
    if (DOM._cache.detailTags && phrase.emotion_coordinates) {
        DOM._cache.detailTags.innerHTML = phrase.emotion_coordinates
            .split('-')
            .map(t => `<span class="tag">#${escapeHtml(t.trim())}</span>`)
            .join('');
    }
    
    updateFavoriteButton(phrase);
    switchPage('detail');
}

function switchPage(pageName) {
    const pages = DOM.pages;
    Object.values(pages).forEach(p => p && p.classList.remove('active'));
    if (pages[pageName]) pages[pageName].classList.add('active');
    
    DOM._cache.navBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === pageName);
    });
    
    document.body.classList.toggle('detail-page-active', pageName === 'detail');
    
    if (pageName !== 'favorites' && STATE._data.isEditingFavorites) {
        exitEditMode();
    }
    if (pageName === 'favorites') renderFavorites();
}

function exitEditMode() {
    STATE._data.isEditingFavorites = false;
    STATE._data.selectedFavorites.clear();
    if (DOM._cache.editToolbar) DOM._cache.editToolbar.classList.add('hidden');
    renderFavorites();
}

// ============ API调用 ============
async function fetchDailyPhrases() {
    try {
        hideError();
        showLoading('正在加载', '汲取智慧源泉中...');
        
        // 检查缓存
        const cached = Storage.get('phrases_cache');
        if (cached && cached.expiresAt > Date.now() && cached.phrases?.length) {
            STATE.currentPhrases = cached.phrases;
            STATE.currentIndex = 0;
            refreshAllCards();
            hideLoading();
            await loadFavoritesFromServer();
            return true;
        }
        
        if (!isOnline()) {
            STATE.currentPhrases = getFallbackPhrases();
            STATE.currentIndex = 0;
            refreshAllCards();
            hideLoading();
            showError('网络连接失败', '正在使用离线数据', true);
            return false;
        }
        
        const resp = await fetch(`${CONFIG.API_BASE_URL}/api/phrases/daily`, {
            headers: getHeaders()
        });
        
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        
        const data = await resp.json();
        
        if (data.success && data.data?.resonant_phrases) {
            STATE.currentPhrases = data.data.resonant_phrases;
            STATE.currentIndex = 0;
            Storage.set('phrases_cache', {
                phrases: STATE.currentPhrases,
                expiresAt: Date.now() + CONFIG.CACHE_EXPIRY
            });
            refreshAllCards();
            hideLoading();
            await loadFavoritesFromServer();
            return true;
        }
        
        throw new Error(data.error || '获取金句失败');
    } catch (error) {
        console.error('获取每日金句失败:', error);
        hideLoading();
        
        if (!STATE.currentPhrases.length) {
            STATE.currentPhrases = getFallbackPhrases();
            STATE.currentIndex = 0;
            refreshAllCards();
        }
        
        showError('加载失败', error.message || '请检查网络连接', true);
        return false;
    }
}

async function loadFavoritesFromServer() {
    if (!isOnline()) return;
    
    try {
        const resp = await fetch(`${CONFIG.API_BASE_URL}/api/favorites`, {
            headers: getHeaders()
        });
        if (!resp.ok) return;
        
        const data = await resp.json();
        if (data.success && data.data?.favorites) {
            const localKeys = new Set(STATE.favorites.map(f => `${f.phrase}|${f.source}`));
            let added = 0;
            
            data.data.favorites.forEach(fav => {
                const key = `${fav.phrase}|${fav.source}`;
                if (!localKeys.has(key)) {
                    STATE.favorites.push({
                        ...fav,
                        id: fav.id || STATE.generateId(),
                        created_at: fav.created_at || new Date().toISOString()
                    });
                    added++;
                }
            });
            
            if (added > 0) {
                saveFavorites();
                renderFavorites();
            }
        }
    } catch (error) {
        console.error('加载收藏失败:', error);
    }
}

function getFallbackPhrases() {
    return [
        { phrase: "万物皆有裂痕，那是光照进来的地方。", source: "莱昂纳德·科恩", emotion_coordinates: "治愈-希望-释然", reason_for_selection: "以精妙隐喻传递治愈力。" },
        { phrase: "此情可待成追忆，只是当时已惘然。", source: "李商隐", emotion_coordinates: "遗憾-惘然-追忆", reason_for_selection: "捕捉人类共通的情感心境。" },
        { phrase: "人生如逆旅，我亦是行人。", source: "苏轼", emotion_coordinates: "豁达-超脱", reason_for_selection: "表达人生如旅途的豁达心境。" },
        { phrase: "黑夜给了我黑色的眼睛，我却用它寻找光明。", source: "顾城", emotion_coordinates: "希望-坚韧", reason_for_selection: "在黑暗中寻找光明的勇气。" },
        { phrase: "山重水复疑无路，柳暗花明又一村。", source: "陆游", emotion_coordinates: "希望-惊喜", reason_for_selection: "困境中总有转机的启示。" },
        { phrase: "世界上只有一种真正的英雄主义，那就是认清生活的真相后依然热爱生活。", source: "罗曼·罗兰", emotion_coordinates: "勇气-热爱", reason_for_selection: "在认清真相后依然保持热爱。" },
        { phrase: "愿你出走半生，归来仍是少年。", source: "苏轼", emotion_coordinates: "初心-美好", reason_for_selection: "历经沧桑仍保持纯真之心。" },
        { phrase: "生活不止眼前的苟且，还有诗和远方的田野。", source: "高晓松", emotion_coordinates: "希望-梦想", reason_for_selection: "鼓励人们追求诗意与远方。" },
        { phrase: "我们都是时间的孩子，在岁月的长河里，慢慢学会长大。", source: "余华", emotion_coordinates: "成长-温暖", reason_for_selection: "在时间中感悟生命的成长。" },
        { phrase: "愿你三冬暖，愿你春不寒，愿你天黑有灯，下雨有伞。", source: "佚名", emotion_coordinates: "温暖-祝福", reason_for_selection: "传递最温暖的祝愿。" }
    ];
}

// ============ 刷新金句 ============
async function refreshPhrases() {
    if (STATE.refreshRemaining <= 0) {
        showNotification('今日刷新次数已用完', 'warning');
        return;
    }
    
    if (!isOnline()) {
        showNotification('离线模式无法刷新', 'warning');
        return;
    }
    
    const btn = DOM._cache.refreshPhrasesBtn;
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 请求中...';
    }
    
    try {
        const resp = await fetch(`${CONFIG.API_BASE_URL}/api/phrases/refresh`, {
            method: 'POST',
            headers: getHeaders()
        });
        
        const data = await resp.json();
        
        if (data.success) {
            if (data.queue_position !== undefined) {
                if (DOM._cache.refreshProgress) {
                    DOM._cache.refreshProgress.classList.remove('hidden');
                    if (DOM._cache.refreshProgressFill) DOM._cache.refreshProgressFill.style.width = '30%';
                    if (DOM._cache.refreshStatusText) {
                        DOM._cache.refreshStatusText.textContent = `排队中，位置 ${data.queue_position}...`;
                    }
                }
                pollRefreshStatus(data.queue_id);
            } else if (data.data?.resonant_phrases) {
                STATE.currentPhrases = data.data.resonant_phrases;
                STATE.currentIndex = 0;
                refreshAllCards();
                STATE.refreshRemaining--;
                updateRefreshDisplay();
                Storage.set('phrases_cache', {
                    phrases: STATE.currentPhrases,
                    expiresAt: Date.now() + CONFIG.CACHE_EXPIRY
                });
                showNotification('金句已刷新 ✨', 'success');
                if (DOM._cache.refreshProgress) DOM._cache.refreshProgress.classList.add('hidden');
                resetRefreshButton();
            }
        } else {
            throw new Error(data.error || '刷新失败');
        }
    } catch (error) {
        console.error('刷新失败:', error);
        showNotification(error.message || '刷新失败', 'error');
        if (DOM._cache.refreshProgress) DOM._cache.refreshProgress.classList.add('hidden');
        resetRefreshButton();
    }
}

function resetRefreshButton() {
    const btn = DOM._cache.refreshPhrasesBtn;
    if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-redo"></i> 刷新金句';
    }
}

async function pollRefreshStatus(queueId) {
    let attempts = 0;
    const maxAttempts = 60;
    
    const poll = async () => {
        try {
            const resp = await fetch(`${CONFIG.API_BASE_URL}/api/refresh/status/${queueId}`, {
                headers: getHeaders()
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            
            const data = await resp.json();
            if (!data.success || !data.status) throw new Error('无效响应');
            
            const status = data.status.status;
            
            switch(status) {
                case 'completed':
                    const result = data.status.result;
                    if (result?.data?.resonant_phrases) {
                        STATE.currentPhrases = result.data.resonant_phrases;
                        STATE.currentIndex = 0;
                        refreshAllCards();
                        STATE.refreshRemaining--;
                        updateRefreshDisplay();
                        Storage.set('phrases_cache', {
                            phrases: STATE.currentPhrases,
                            expiresAt: Date.now() + CONFIG.CACHE_EXPIRY
                        });
                        if (DOM._cache.refreshProgressFill) DOM._cache.refreshProgressFill.style.width = '100%';
                        if (DOM._cache.refreshStatusText) DOM._cache.refreshStatusText.textContent = '刷新完成！';
                        showNotification('金句已刷新 ✨', 'success');
                        setTimeout(() => {
                            if (DOM._cache.refreshProgress) DOM._cache.refreshProgress.classList.add('hidden');
                        }, 1500);
                        resetRefreshButton();
                    }
                    return;
                    
                case 'processing':
                    if (DOM._cache.refreshProgressFill) DOM._cache.refreshProgressFill.style.width = '60%';
                    if (DOM._cache.refreshStatusText) DOM._cache.refreshStatusText.textContent = '正在获取新金句...';
                    break;
                    
                case 'pending':
                    if (DOM._cache.refreshProgressFill) DOM._cache.refreshProgressFill.style.width = '30%';
                    if (DOM._cache.refreshStatusText) {
                        DOM._cache.refreshStatusText.textContent = `队列位置: ${data.status.position || '等待中'}...`;
                    }
                    break;
                    
                case 'failed':
                    throw new Error(data.status.error || '刷新失败');
            }
            
            attempts++;
            if (attempts < maxAttempts) {
                setTimeout(poll, 2000);
            } else {
                throw new Error('刷新超时');
            }
        } catch (error) {
            console.error('轮询失败:', error);
            if (DOM._cache.refreshStatusText) {
                DOM._cache.refreshStatusText.textContent = `失败: ${error.message}`;
            }
            setTimeout(() => {
                if (DOM._cache.refreshProgress) DOM._cache.refreshProgress.classList.add('hidden');
            }, 3000);
            resetRefreshButton();
        }
    };
    
    setTimeout(poll, 1500);
}

function updateRefreshDisplay() {
    if (DOM._cache.refreshRemaining) {
        DOM._cache.refreshRemaining.textContent = STATE.refreshRemaining;
    }
    Storage.set('refresh_remaining', STATE.refreshRemaining);
}

// ============ 导出/导入 ============
function exportFavorites() {
    if (STATE.favorites.length === 0) {
        showNotification('暂无收藏可导出', 'info');
        return;
    }
    
    const data = {
        app_name: "启迪心灵 - 每日金句",
        version: CONFIG.VERSION,
        export_time: new Date().toISOString(),
        total: STATE.favorites.length,
        favorites: STATE.favorites
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jinju_favorites_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification(`已导出 ${STATE.favorites.length} 条收藏`, 'success');
}

function importFavorites() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            
            if (data.favorites && Array.isArray(data.favorites)) {
                const existing = new Set(STATE.favorites.map(f => `${f.phrase}|${f.source}`));
                const newFavorites = data.favorites
                    .filter(f => f.phrase && typeof f.phrase === 'string')
                    .filter(f => !existing.has(`${f.phrase}|${f.source}`))
                    .map(f => ({ ...f, id: STATE.generateId() }));
                
                if (newFavorites.length > 0) {
                    STATE.favorites = [...newFavorites, ...STATE.favorites];
                    saveFavorites();
                    renderFavorites();
                    showNotification(`成功导入 ${newFavorites.length} 条收藏`, 'success');
                } else {
                    showNotification('没有新收藏可导入', 'info');
                }
            } else {
                showNotification('无效的收藏文件', 'error');
            }
        } catch (error) {
            showNotification('导入失败，请检查文件', 'error');
        }
    };
    
    input.click();
}

function clearCache() {
    showConfirmDialog('清除缓存', '确定要清除所有缓存数据吗？', async () => {
        Storage.remove('phrases_cache');
        if ('caches' in window) {
            try {
                const names = await caches.keys();
                await Promise.all(names.map(n => caches.delete(n)));
            } catch (e) { /* ignore */ }
        }
        await fetchDailyPhrases();
        showNotification('缓存已清除', 'success');
    });
}

// ============ 剪贴板 ============
function copyToClipboard(text) {
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(
            () => showNotification('已复制 📋', 'success'),
            () => fallbackCopy(text)
        );
    } else {
        fallbackCopy(text);
    }
}

function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;left:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showNotification('已复制 📋', 'success');
    } catch (e) {
        showNotification('复制失败', 'error');
    }
    document.body.removeChild(ta);
}

// ============ 通知系统 ============
let notifTimer = null;

function showNotification(message, type = 'success', duration = 2500) {
    const el = DOM._cache.notification;
    const text = DOM._cache.notificationText;
    if (!el || !text) return;
    
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
    const colors = { success: '#3D7B5A', error: '#C45D4A', warning: '#D6AB57', info: '#4A6B8F' };
    
    const icon = el.querySelector('i');
    if (icon) {
        icon.className = `fas ${icons[type] || icons.info}`;
        icon.style.color = colors[type] || colors.info;
    }
    
    text.textContent = message;
    el.classList.remove('hidden', 'show');
    requestAnimationFrame(() => {
        el.classList.add('show');
    });
    
    clearTimeout(notifTimer);
    notifTimer = setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.classList.add('hidden'), 300);
    }, duration);
}

function showConfirmDialog(title, message, onConfirm, onCancel = null) {
    const dialog = DOM._cache.confirmDialog;
    if (!dialog) return;
    
    DOM._cache.dialogTitle.textContent = title;
    DOM._cache.dialogMessage.textContent = message;
    dialog.classList.remove('hidden');
    
    const cleanup = () => {
        DOM._cache.dialogConfirm.removeEventListener('click', handleConfirm);
        DOM._cache.dialogCancel.removeEventListener('click', handleCancel);
    };
    
    const handleConfirm = () => { cleanup(); dialog.classList.add('hidden'); if (onConfirm) onConfirm(); };
    const handleCancel = () => { cleanup(); dialog.classList.add('hidden'); if (onCancel) onCancel(); };
    
    DOM._cache.dialogConfirm.addEventListener('click', handleConfirm);
    DOM._cache.dialogCancel.addEventListener('click', handleCancel);
}

function showLoading(title = '正在加载', message = '请稍候...') {
    const el = DOM._cache.loadingOverlay;
    if (!el) return;
    DOM._cache.loadingTitle.textContent = title;
    DOM._cache.loadingMessage.textContent = message;
    el.classList.remove('hidden');
}

function hideLoading() {
    const el = DOM._cache.loadingOverlay;
    if (el) el.classList.add('hidden');
}

function showError(title, message, showRetry = true) {
    const el = DOM._cache.errorOverlay;
    if (!el) return;
    DOM._cache.errorTitle.textContent = title;
    DOM._cache.errorMessage.textContent = message;
    el.classList.remove('hidden');
    if (DOM._cache.retryBtn) DOM._cache.retryBtn.classList.toggle('hidden', !showRetry);
}

function hideError() {
    const el = DOM._cache.errorOverlay;
    if (el) el.classList.add('hidden');
}

// ============ Service Worker注册 ============
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/service-worker.js')
            .then(reg => {
                console.log('Service Worker 注册成功');
                reg.addEventListener('updatefound', () => {
                    const newWorker = reg.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            showNotification('新版本已就绪，请刷新页面', 'info', 4000);
                        }
                    });
                });
            })
            .catch(err => console.warn('Service Worker 注册失败:', err));
    }
}

// ============ 初始化 ============
function applySettingsToUI() {
    const s = STATE.settings;
    if (DOM._cache.dailyReminderToggle) {
        DOM._cache.dailyReminderToggle.checked = s.dailyReminder;
        if (DOM._cache.reminderTime) {
            DOM._cache.reminderTime.value = s.reminderTime;
            DOM._cache.reminderTime.disabled = !s.dailyReminder;
        }
    }
    
    DOM._cache.fontSizeBtns?.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.size === s.fontSize);
    });
    
    DOM._cache.fontFamilyBtns?.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.font === s.fontFamily);
    });
    
    DOM._cache.themeBtns?.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === s.theme);
    });
    
    if (DOM._cache.privacyModeToggle) {
        DOM._cache.privacyModeToggle.checked = s.privacyMode;
        document.body.classList.toggle('privacy-mode', s.privacyMode);
    }
    
    updateRefreshDisplay();
}

function initEventListeners() {
    // 启动页
    setTimeout(() => {
        const splash = DOM._cache.splashScreen;
        if (splash) {
            splash.style.opacity = '0';
            splash.style.transition = 'opacity 0.5s ease';
            setTimeout(() => {
                splash.style.display = 'none';
                if (DOM._cache.appContainer) DOM._cache.appContainer.classList.remove('hidden');
            }, 500);
        }
    }, 1200);
    
    // 卡片事件 - 统一使用touch和mouse（通过标志防止冲突）
    const card = DOM.currentCard;
    if (card) {
        card.addEventListener('touchstart', onPointerStart, { passive: true });
        card.addEventListener('touchmove', onPointerMove, { passive: false });
        card.addEventListener('touchend', onPointerEnd);
        card.addEventListener('touchcancel', onPointerCancel);
        card.addEventListener('mousedown', onPointerStart);
        document.addEventListener('mousemove', onPointerMove);
        document.addEventListener('mouseup', onPointerEnd);
    }
    
    document.addEventListener('keydown', handleKeyDown);
    
    // 详情页
    DOM._cache.detailCloseBtn?.addEventListener('click', () => switchPage(STATE._data.previousPage || 'home'));
    DOM._cache.detailFavBtn?.addEventListener('click', () => {
        if (STATE._data.currentDetailPhrase) toggleFavorite(STATE._data.currentDetailPhrase);
    });
    DOM._cache.detailShareBtn?.addEventListener('click', () => {
        const p = STATE._data.currentDetailPhrase;
        if (p) {
            const text = `${p.phrase}\n—— ${p.source || '佚名'}`;
            if (navigator.share) navigator.share({ text }).catch(() => {});
            else copyToClipboard(text);
        }
    });
    DOM._cache.detailCopyBtn?.addEventListener('click', () => {
        const p = STATE._data.currentDetailPhrase;
        if (p) copyToClipboard(`${p.phrase}\n—— ${p.source || '佚名'}`);
    });
    
    // 导航
    DOM._cache.navBtns?.forEach(btn => {
        btn.addEventListener('click', () => switchPage(btn.dataset.page));
    });
    
    // 收藏页
    DOM._cache.editFavoritesBtn?.addEventListener('click', () => {
        STATE._data.isEditingFavorites = true;
        if (DOM._cache.editToolbar) DOM._cache.editToolbar.classList.remove('hidden');
        renderFavorites();
    });
    
    DOM._cache.selectAllBtn?.addEventListener('click', () => {
        const all = STATE.favorites.map(f => f.id);
        if (STATE._data.selectedFavorites.size === STATE.favorites.length) {
            STATE._data.selectedFavorites.clear();
        } else {
            all.forEach(id => STATE._data.selectedFavorites.add(id));
        }
        renderFavorites();
    });
    
    DOM._cache.deleteSelectedBtn?.addEventListener('click', () => {
        if (STATE._data.selectedFavorites.size > 0) {
            const count = STATE._data.selectedFavorites.size;
            showConfirmDialog('确认删除', `确定要删除选中的 ${count} 条收藏吗？`, () => {
                const ids = [...STATE._data.selectedFavorites];
                STATE.favorites = STATE.favorites.filter(f => !ids.includes(f.id));
                saveFavorites();
                exitEditMode();
                showNotification(`已删除 ${count} 条收藏`, 'success');
                if (isOnline()) {
                    ids.forEach(id => {
                        fetch(`${CONFIG.API_BASE_URL}/api/favorites/${id}`, {
                            method: 'DELETE',
                            headers: getHeaders()
                        }).catch(() => {});
                    });
                }
            });
        }
    });
    
    DOM._cache.cancelEditBtn?.addEventListener('click', exitEditMode);
    
    DOM._cache.favoritesGrid?.addEventListener('click', (e) => {
        const card = e.target.closest('.favorite-card');
        if (!card) return;
        const id = parseInt(card.dataset.id, 10);
        
        if (STATE._data.isEditingFavorites) {
            if (STATE._data.selectedFavorites.has(id)) {
                STATE._data.selectedFavorites.delete(id);
            } else {
                STATE._data.selectedFavorites.add(id);
            }
            renderFavorites();
        } else {
            const fav = STATE.favorites.find(f => f.id === id);
            if (fav) showDetailPage(fav);
        }
    });
    
    // 设置
    DOM._cache.dailyReminderToggle?.addEventListener('change', (e) => {
        STATE.settings.dailyReminder = e.target.checked;
        saveSettings();
        if (DOM._cache.reminderTime) DOM._cache.reminderTime.disabled = !e.target.checked;
        if (e.target.checked && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    });
    
    DOM._cache.reminderTime?.addEventListener('change', (e) => {
        STATE.settings.reminderTime = e.target.value;
        saveSettings();
    });
    
    DOM._cache.refreshPhrasesBtn?.addEventListener('click', refreshPhrases);
    DOM._cache.clearCacheBtn?.addEventListener('click', clearCache);
    DOM._cache.exportFavoritesBtn?.addEventListener('click', exportFavorites);
    DOM._cache.importFavoritesBtn?.addEventListener('click', importFavorites);
    
    DOM._cache.fontSizeBtns?.forEach(btn => {
        btn.addEventListener('click', function() {
            DOM._cache.fontSizeBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            STATE.settings.fontSize = this.dataset.size;
            saveSettings();
            applyFontSettings();
        });
    });
    
    DOM._cache.fontFamilyBtns?.forEach(btn => {
        btn.addEventListener('click', function() {
            DOM._cache.fontFamilyBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            STATE.settings.fontFamily = this.dataset.font;
            saveSettings();
            applyFontSettings();
        });
    });
    
    DOM._cache.themeBtns?.forEach(btn => {
        btn.addEventListener('click', function() {
            DOM._cache.themeBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            STATE.settings.theme = this.dataset.theme;
            saveSettings();
            applyTheme();
        });
    });
    
    DOM._cache.privacyModeToggle?.addEventListener('change', (e) => {
        STATE.settings.privacyMode = e.target.checked;
        saveSettings();
        document.body.classList.toggle('privacy-mode', e.target.checked);
    });
    
    // 反馈
    DOM._cache.feedbackBtn?.addEventListener('click', () => {
        if (DOM._cache.feedbackDialog) DOM._cache.feedbackDialog.classList.remove('hidden');
    });
    
    DOM._cache.feedbackCancel?.addEventListener('click', () => {
        if (DOM._cache.feedbackDialog) DOM._cache.feedbackDialog.classList.add('hidden');
        if (DOM._cache.feedbackContent) DOM._cache.feedbackContent.value = '';
        if (DOM._cache.feedbackContact) DOM._cache.feedbackContact.value = '';
    });
    
    DOM._cache.feedbackSubmit?.addEventListener('click', async () => {
        const content = DOM._cache.feedbackContent?.value?.trim();
        if (!content) {
            showNotification('请输入反馈内容', 'warning');
            return;
        }
        
        const activeType = document.querySelector('.feedback-type-btn.active');
        const type = activeType?.dataset.type || 'feedback';
        const contact = DOM._cache.feedbackContact?.value?.trim() || '';
        
        showLoading('提交中', '正在发送反馈...');
        
        try {
            const resp = await fetch(`${CONFIG.API_BASE_URL}/api/feedback`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ type, content, contact })
            });
            const data = await resp.json();
            if (data.success) {
                showNotification('感谢您的反馈！', 'success');
                if (DOM._cache.feedbackDialog) DOM._cache.feedbackDialog.classList.add('hidden');
                if (DOM._cache.feedbackContent) DOM._cache.feedbackContent.value = '';
                if (DOM._cache.feedbackContact) DOM._cache.feedbackContact.value = '';
            } else {
                throw new Error(data.error || '提交失败');
            }
        } catch (error) {
            showNotification('提交失败，请稍后重试', 'error');
        }
        hideLoading();
    });
    
    DOM._cache.feedbackTypeBtns?.forEach(btn => {
        btn.addEventListener('click', function() {
            DOM._cache.feedbackTypeBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // 评分
    DOM._cache.rateBtn?.addEventListener('click', () => {
        if (DOM._cache.ratingDialog) DOM._cache.ratingDialog.classList.remove('hidden');
    });
    
    DOM._cache.ratingCancel?.addEventListener('click', () => {
        if (DOM._cache.ratingDialog) DOM._cache.ratingDialog.classList.add('hidden');
        if (DOM._cache.ratingComment) DOM._cache.ratingComment.value = '';
        DOM._cache.ratingStars?.forEach(s => s.className = 'far fa-star');
    });
    
    DOM._cache.ratingSubmit?.addEventListener('click', async () => {
        let rating = 0;
        DOM._cache.ratingStars?.forEach((star, i) => {
            if (star.className === 'fas fa-star') rating = i + 1;
        });
        
        if (rating === 0) {
            showNotification('请选择评分', 'warning');
            return;
        }
        
        const comment = DOM._cache.ratingComment?.value?.trim() || '';
        showLoading('提交中', '正在提交评分...');
        
        try {
            const resp = await fetch(`${CONFIG.API_BASE_URL}/api/rating`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ rating, comment })
            });
            const data = await resp.json();
            if (data.success) {
                showNotification(`感谢您的 ${rating} 星评价！`, 'success');
                if (DOM._cache.ratingDialog) DOM._cache.ratingDialog.classList.add('hidden');
                if (DOM._cache.ratingComment) DOM._cache.ratingComment.value = '';
                DOM._cache.ratingStars?.forEach(s => s.className = 'far fa-star');
            } else {
                throw new Error(data.error || '提交失败');
            }
        } catch (error) {
            showNotification('提交失败', 'error');
        }
        hideLoading();
    });
    
    DOM._cache.ratingStars?.forEach(star => {
        star.addEventListener('mouseenter', function() {
            const r = parseInt(this.dataset.rating, 10);
            DOM._cache.ratingStars.forEach((s, i) => s.className = i < r ? 'fas fa-star' : 'far fa-star');
        });
        star.addEventListener('mouseleave', () => {
            let selected = 0;
            DOM._cache.ratingStars.forEach((s, i) => {
                if (s.className === 'fas fa-star') selected = i + 1;
            });
            DOM._cache.ratingStars.forEach((s, i) => s.className = i < selected ? 'fas fa-star' : 'far fa-star');
        });
        star.addEventListener('click', function() {
            const r = parseInt(this.dataset.rating, 10);
            DOM._cache.ratingStars.forEach((s, i) => s.className = i < r ? 'fas fa-star' : 'far fa-star');
        });
    });
    
    // 关于/隐私
    DOM._cache.aboutBtn?.addEventListener('click', () => DOM._cache.aboutDialog?.classList.remove('hidden'));
    DOM._cache.aboutClose?.addEventListener('click', () => DOM._cache.aboutDialog?.classList.add('hidden'));
    DOM._cache.privacyBtn?.addEventListener('click', () => DOM._cache.privacyDialog?.classList.remove('hidden'));
    DOM._cache.privacyClose?.addEventListener('click', () => DOM._cache.privacyDialog?.classList.add('hidden'));
    
    DOM._cache.retryBtn?.addEventListener('click', () => {
        hideError();
        fetchDailyPhrases();
    });
    
    // 网络状态
    window.addEventListener('online', () => {
        STATE._data.offlineMode = false;
        showNotification('网络已连接', 'success');
        if (DOM._cache.sessionStatus) DOM._cache.sessionStatus.textContent = '已连接';
    });
    window.addEventListener('offline', () => {
        STATE._data.offlineMode = true;
        showNotification('进入离线模式', 'warning');
        if (DOM._cache.sessionStatus) DOM._cache.sessionStatus.textContent = '离线模式';
    });
    
    // 点击外部关闭对话框
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('dialog-overlay')) {
            e.target.classList.add('hidden');
        }
    });
}

function checkDailyRefresh() {
    const lastReset = Storage.get('refresh_reset', '');
    const today = new Date().toDateString();
    
    if (lastReset !== today) {
        STATE.refreshRemaining = CONFIG.DAILY_REFRESH_LIMIT;
        Storage.set('refresh_reset', today);
    } else {
        STATE.refreshRemaining = Storage.get('refresh_remaining', CONFIG.DAILY_REFRESH_LIMIT);
    }
    updateRefreshDisplay();
}

// ============ 启动 ============
async function initApp() {
    try {
        loadSettings();
        loadFavorites();
        checkDailyRefresh();
        
        applySettingsToUI();
        applyTheme();
        applyFontSettings();
        initEventListeners();
        
        if (DOM._cache.splashVersion) DOM._cache.splashVersion.textContent = `v${CONFIG.VERSION}`;
        
        await fetchDailyPhrases();
        registerServiceWorker();
        
        if (STATE.settings.dailyReminder && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
        
        // 会话状态
        if (DOM._cache.sessionStatus) {
            DOM._cache.sessionStatus.textContent = isOnline() ? '已连接' : '离线模式';
        }
        if (DOM._cache.lastSyncTime) {
            DOM._cache.lastSyncTime.textContent = new Date().toLocaleString();
        }
        
        console.log(`✅ 金句应用 v${CONFIG.VERSION} 初始化完成`);
        console.log(`   卡片数: ${STATE.currentPhrases.length}, 收藏: ${STATE.favorites.length}`);
    } catch (error) {
        console.error('❌ 初始化失败:', error);
        showError('初始化失败', '请刷新页面重试', true);
    }
}

// 启动
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// 暴露调试接口
if (typeof window !== 'undefined') {
    window.__debug = {
        STATE, CONFIG,
        rollToNext, refreshAllCards, refreshPhrases,
        toggleFavorite, renderFavorites,
        getState: () => STATE._data,
        getSettings: () => STATE.settings
    };
}