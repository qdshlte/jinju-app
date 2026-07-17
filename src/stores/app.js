/**
 * Vue 3 响应式状态管理
 */
import { reactive, computed, toRefs } from "vue";
import { Storage } from "../utils/storage.js";

const FALLBACK_PHRASES = [
  { phrase: "万物皆有裂痕，那是光照进来的地方。", source: "莱昂纳德·科恩", emotion_coordinates: "治愈-希望-释然", reason_for_selection: "以精妙隐喻传递治愈力。" },
  { phrase: "此情可待成追忆，只是当时已惘然。", source: "李商隐", emotion_coordinates: "遗憾-惘然-追忆", reason_for_selection: "捕捉人类共通的情感心境。" },
  { phrase: "人生如逆旅，我亦是行人。", source: "苏轼", emotion_coordinates: "豁达-超脱", reason_for_selection: "表达人生如旅途的豁达心境。" },
  { phrase: "黑夜给了我黑色的眼睛，我却用它寻找光明。", source: "顾城", emotion_coordinates: "希望-坚韧", reason_for_selection: "在黑暗中寻找光明的勇气。" },
  { phrase: "山重水复疑无路，柳暗花明又一村。", source: "陆游", emotion_coordinates: "希望-惊喜", reason_for_selection: "困境中总有转机的启示。" },
  { phrase: "世界上只有一种真正的英雄主义，那就是认清生活的真相后依然热爱生活。", source: "罗曼·罗兰", emotion_coordinates: "勇气-热爱", reason_for_selection: "在认清真相后依然保持热爱。" },
  { phrase: "愿你出走半生，归来仍是少年。", source: "苏轼", emotion_coordinates: "初心-美好", reason_for_selection: "历经沧桑仍保持纯真之心。" },
  { phrase: "生活不止眼前的苟且，还有诗和远方的田野。", source: "高晓松", emotion_coordinates: "希望-梦想", reason_for_selection: "鼓励人们追求诗意与远方。" },
  { phrase: "我们都是时间的孩子，在岁月的长河里，慢慢学会长大。", source: "余华", emotion_coordinates: "成长-温暖", reason_for_selection: "在时间中感悟生命的成长。" },
  { phrase: "愿你三冬暖，愿你春不寒，愿你天黑有灯，下雨有伞。", source: "佚名", emotion_coordinates: "温暖-祝福", reason_for_selection: "传递最温暖的祝愿。" },
];

const state = reactive({
  // 应用状态
  splashVisible: true,
  currentPage: "home",
  loading: false,
  loadingTitle: "正在加载",
  loadingMessage: "请稍候...",
  error: null,
  errorShowRetry: true,
  offlineMode: !navigator.onLine,

  // 金句数据
  currentPhrases: [],
  currentIndex: 0,
  isAnimating: false,
  isDragging: false,

  // 收藏
  favorites: [],
  isEditingFavorites: false,
  selectedFavorites: new Set(),

  // 当前详情金句
  currentDetailPhrase: null,
  previousPage: "home",

  // 刷新
  refreshRemaining: 3,

  // 设置
  settings: {
    dailyReminder: false,
    reminderTime: "09:00",
    fontSize: "medium",
    fontFamily: "serif",
    theme: "auto",
    privacyMode: false,
  },
});

export function useAppStore() {
  const currentPhrase = computed(() => {
    const phrases = state.currentPhrases;
    if (!phrases || !phrases.length) return null;
    const idx = ((state.currentIndex % phrases.length) + phrases.length) % phrases.length;
    return phrases[idx];
  });

  function loadSettings() {
    const saved = Storage.get("settings");
    if (saved) Object.assign(state.settings, saved);
  }

  function saveSettings() {
    Storage.set("settings", state.settings);
  }

  function loadFavorites() {
    state.favorites = Storage.get("favorites", []);
  }

  function saveFavorites() {
    Storage.set("favorites", state.favorites);
  }

  function loadRefreshLimit() {
    const lastReset = Storage.get("refresh_reset", "");
    const today = new Date().toDateString();
    if (lastReset !== today) {
      state.refreshRemaining = 3;
      Storage.set("refresh_reset", today);
    } else {
      state.refreshRemaining = Storage.get("refresh_remaining", 3);
    }
  }

  function updateRefreshRemaining(val) {
    state.refreshRemaining = val;
    Storage.set("refresh_remaining", val);
  }

  function isFavorited(phrase) {
    return state.favorites.some((f) => f.phrase === phrase.phrase && f.source === phrase.source);
  }

  function addFavorite(phrase) {
    const fav = {
      id: Date.now() + Math.random(),
      phrase: phrase.phrase,
      source: phrase.source || "佚名",
      emotion_coordinates: phrase.emotion_coordinates || "",
      reason_for_selection: phrase.reason_for_selection || "",
      created_at: new Date().toISOString(),
    };
    state.favorites.unshift(fav);
    saveFavorites();
  }

  function removeFavorite(phrase) {
    const idx = state.favorites.findIndex(
      (f) => f.phrase === phrase.phrase && f.source === phrase.source
    );
    if (idx !== -1) {
      state.favorites.splice(idx, 1);
      saveFavorites();
    }
  }

  function toggleFavorite(phrase) {
    if (isFavorited(phrase)) {
      removeFavorite(phrase);
      return false;
    } else {
      addFavorite(phrase);
      return true;
    }
  }

  function getFallbackPhrases() {
    return FALLBACK_PHRASES;
  }

  function getFavoriteById(id) {
    return state.favorites.find((f) => f.id === id);
  }

  return {
    state,
    currentPhrase,
    loadSettings,
    saveSettings,
    loadFavorites,
    saveFavorites,
    loadRefreshLimit,
    updateRefreshRemaining,
    isFavorited,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    getFallbackPhrases,
    getFavoriteById,
  };
}
