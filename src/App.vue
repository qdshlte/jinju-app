<template>
  <!-- 启动页 -->
  <SplashScreen v-if="store.state.splashVisible" @done="store.state.splashVisible = false" />

  <!-- 主应用 -->
  <div v-show="!store.state.splashVisible" id="app-container" class="app-container"
    :class="themeClass">
    <!-- 页面 -->
    <HomePage v-show="store.state.currentPage === 'home'" />
    <DetailPage v-show="store.state.currentPage === 'detail'" />
    <FavoritesPage v-show="store.state.currentPage === 'favorites'" />
    <SettingsPage v-show="store.state.currentPage === 'settings'" />

    <!-- 底部导航 -->
    <BottomNav />
  </div>

  <!-- 全局覆盖层 -->
  <LoadingOverlay />
  <ErrorOverlay />
  <Notification />
</template>

<script setup>
import { computed, onMounted, watch } from "vue";
import { useAppStore } from "./stores/app.js";
import { Storage } from "./utils/storage.js";
import * as api from "./api/index.js";

import SplashScreen from "./components/SplashScreen.vue";
import HomePage from "./components/HomePage.vue";
import DetailPage from "./components/DetailPage.vue";
import FavoritesPage from "./components/FavoritesPage.vue";
import SettingsPage from "./components/SettingsPage.vue";
import BottomNav from "./components/BottomNav.vue";
import LoadingOverlay from "./components/LoadingOverlay.vue";
import ErrorOverlay from "./components/ErrorOverlay.vue";
import Notification from "./components/Notification.vue";

const store = useAppStore();

const themeClass = computed(() => {
  const s = store.state.settings;
  if (s.theme === "dark") return "dark-theme";
  if (s.theme === "light") return "light-theme";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark-theme" : "light-theme";
});

onMounted(async () => {
  store.loadSettings();
  store.loadFavorites();
  store.loadRefreshLimit();

  applySettings();

  // 监听系统主题变化
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      // force re-evaluate theme class
    });
  }

  // 加载金句
  await loadPhrases();

  // 注册 Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js").catch(() => {});
  }
});

watch(() => store.state.settings, () => {
  applySettings();
  store.saveSettings();
}, { deep: true });

function applySettings() {
  const s = store.state.settings;
  document.body.classList.remove("font-small", "font-medium", "font-large");
  document.body.classList.add(`font-${s.fontSize}`);
  document.body.classList.remove("serif-font", "sans-font");
  document.body.classList.add(s.fontFamily === "serif" ? "serif-font" : "sans-font");
  document.body.classList.toggle("privacy-mode", s.privacyMode);
}

async function loadPhrases() {
  store.state.loading = true;
  store.state.loadingTitle = "正在加载";
  store.state.loadingMessage = "汲取智慧源泉中...";

  try {
    // 先检查缓存
    const cached = Storage.get("phrases_cache");
    if (cached && cached.expiresAt > Date.now() && cached.phrases?.length) {
      store.state.currentPhrases = cached.phrases;
      store.state.currentIndex = 0;
      store.state.loading = false;
      return;
    }

    if (!navigator.onLine) {
      store.state.currentPhrases = store.getFallbackPhrases();
      store.state.currentIndex = 0;
      store.state.loading = false;
      store.state.error = { title: "网络连接失败", message: "正在使用离线数据" };
      return;
    }

    const data = await api.fetchDailyPhrases();

    if (data.data?.resonant_phrases) {
      store.state.currentPhrases = data.data.resonant_phrases;
      store.state.currentIndex = 0;
      Storage.set("phrases_cache", {
        phrases: store.state.currentPhrases,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
    }
  } catch (err) {
    console.error("加载金句失败:", err);
    if (!store.state.currentPhrases.length) {
      store.state.currentPhrases = store.getFallbackPhrases();
      store.state.currentIndex = 0;
    }
    store.state.error = { title: "加载失败", message: err.message || "请检查网络连接" };
  } finally {
    store.state.loading = false;
  }
}
</script>
