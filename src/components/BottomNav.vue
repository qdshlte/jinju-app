<template>
  <nav v-if="showNav" class="bottom-nav">
    <button
      v-for="item in navItems"
      :key="item.page"
      class="nav-btn"
      :class="{ active: store.state.currentPage === item.page }"
      @click="store.state.currentPage = item.page"
    >
      <span class="nav-icon" v-html="item.icon"></span>
      <span class="nav-label">{{ item.label }}</span>
      <span v-if="store.state.currentPage === item.page" class="nav-dot"></span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from "vue";
import { useAppStore } from "../stores/app.js";

const store = useAppStore();

const navItems = [
  { page: "home", label: "首页", icon: "&#61490;" },
  { page: "favorites", label: "收藏", icon: "&#61485;" },
  { page: "settings", label: "设置", icon: "&#61425;" },
];

const showNav = computed(() => {
  return store.state.currentPage !== "detail";
});
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  background: #fff;
  border-top: 1px solid #e5e7eb;
  padding: 6px 0;
  padding-bottom: max(6px, env(safe-area-inset-bottom));
}

.nav-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  border: none;
  background: none;
  cursor: pointer;
  padding: 6px 0;
  position: relative;
  color: #9ca3af;
  transition: color 0.2s;
}

.nav-btn.active {
  color: #f59e0b;
}

.nav-icon {
  font-size: 22px;
  line-height: 1;
}

.nav-label {
  font-size: 11px;
}

.nav-dot {
  position: absolute;
  top: 0;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #f59e0b;
}
</style>
