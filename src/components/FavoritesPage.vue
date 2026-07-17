<template>
  <div class="page" :class="{ active: store.state.currentPage === 'favorites' }">
    <!-- 页面头部 -->
    <div class="page-header">
      <h1 class="page-title">
        <i class="fas fa-heart"></i>
        我的收藏
      </h1>
      <button
        v-if="store.state.favorites.length > 0 && !store.state.isEditingFavorites"
        class="edit-btn"
        @click="enterEditMode"
      >
        编辑
      </button>
      <button
        v-else-if="store.state.isEditingFavorites"
        class="edit-btn"
        style="background: rgba(196, 93, 74, 0.1); border-color: rgba(196, 93, 74, 0.2); color: var(--accent-red);"
        @click="exitEditMode"
      >
        完成
      </button>
    </div>

    <!-- 收藏列表容器 -->
    <div class="favorites-container">
      <!-- 空状态 -->
      <div v-if="store.state.favorites.length === 0" class="empty-state">
        <i class="fas fa-star"></i>
        <h3>你收藏的星光，将在这里汇聚</h3>
        <p>遇到触动心灵的金句，双击卡片即可收藏</p>
      </div>

      <!-- 收藏网格 -->
      <div v-else class="favorites-grid">
        <div
          v-for="(fav, index) in store.state.favorites"
          :key="fav.id"
          class="favorite-card"
          :class="{
            'select-mode': store.state.isEditingFavorites,
            selected: store.state.selectedFavorites.has(fav.id)
          }"
          :style="{ animationDelay: `${index * 0.05}s` }"
          @click="onCardClick(fav)"
        >
          <!-- 复选框（编辑模式） -->
          <div
            class="checkbox-container"
            :class="{ checked: store.state.selectedFavorites.has(fav.id) }"
            @click.stop="toggleSelect(fav)"
          >
            <i v-if="store.state.selectedFavorites.has(fav.id)" class="fas fa-check"></i>
          </div>

          <!-- 金句内容 -->
          <div
            class="favorite-phrase"
            v-html="escapeHtml(fav.phrase)"
          ></div>

          <div class="favorite-source">—— {{ escapeHtml(fav.source) }}</div>

          <!-- 情感标签 -->
          <div v-if="fav.emotion_coordinates" class="favorite-tags">
            <span
              v-for="tag in splitEmotions(fav.emotion_coordinates)"
              :key="tag"
              class="favorite-tag"
            >{{ tag }}</span>
          </div>

          <!-- 收藏日期 -->
          <div class="favorite-date">
            <i class="far fa-clock" style="margin-right: 4px;"></i>
            {{ formatFavDate(fav.created_at) }}
          </div>
        </div>
      </div>

      <!-- 编辑工具栏 -->
      <div v-if="store.state.isEditingFavorites" class="edit-toolbar">
        <button class="toolbar-btn" @click="selectAll">
          <i v-if="isAllSelected" class="far fa-check-square"></i>
          <i v-else class="far fa-square"></i>
          全选
        </button>
        <button
          class="toolbar-btn delete-btn"
          :class="{ disabled: store.state.selectedFavorites.size === 0 }"
          :disabled="store.state.selectedFavorites.size === 0"
          @click="deleteSelected"
        >
          <i class="far fa-trash-alt"></i>
          删除 ({{ store.state.selectedFavorites.size }})
        </button>
        <button class="toolbar-btn cancel-btn" @click="exitEditMode">
          取消
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useAppStore } from "../stores/app.js";
import { escapeHtml } from "../utils/helpers.js";
import * as api from "../api/index.js";

const store = useAppStore();

// --- 辅助函数 ---

function splitEmotions(coords) {
  if (!coords) return [];
  return coords.split("-").filter(Boolean);
}

function formatFavDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// --- 计算属性 ---

const isAllSelected = computed(() => {
  if (store.state.favorites.length === 0) return false;
  return store.state.selectedFavorites.size === store.state.favorites.length;
});

// --- 编辑模式 ---

function enterEditMode() {
  store.state.isEditingFavorites = true;
  store.state.selectedFavorites = new Set();
}

function exitEditMode() {
  store.state.isEditingFavorites = false;
  store.state.selectedFavorites = new Set();
}

// --- 选择操作 ---

function toggleSelect(fav) {
  const set = store.state.selectedFavorites;
  if (set.has(fav.id)) {
    set.delete(fav.id);
  } else {
    set.add(fav.id);
  }
}

function selectAll() {
  if (isAllSelected.value) {
    store.state.selectedFavorites = new Set();
  } else {
    store.state.selectedFavorites = new Set(
      store.state.favorites.map((f) => f.id)
    );
  }
}

// --- 删除操作 ---

async function deleteSelected() {
  const ids = Array.from(store.state.selectedFavorites);
  if (ids.length === 0) return;

  // 收集待删除的收藏对象
  const toRemove = store.state.favorites.filter((f) => ids.includes(f.id));

  // 逐个调用后端 API 删除
  for (const fav of toRemove) {
    try {
      await api.removeFavorite(fav.id);
    } catch (e) {
      console.warn("删除收藏失败（网络错误）:", fav.id, e);
    }
  }

  // 从本地 store 移除
  for (const fav of toRemove) {
    store.removeFavorite(fav);
  }

  store.state.selectedFavorites = new Set();

  window.dispatchEvent(
    new CustomEvent("show-notification", {
      detail: {
        message: `已删除 ${toRemove.length} 条收藏`,
        type: "success",
      },
    })
  );
}

// --- 卡片点击 ---

function onCardClick(fav) {
  if (store.state.isEditingFavorites) {
    toggleSelect(fav);
    return;
  }

  store.state.currentDetailPhrase = fav;
  store.state.currentPage = "detail";
}
</script>

<style scoped>
/* 编辑模式下卡片交互 */
.favorite-card.select-mode {
  cursor: default;
}
.favorite-card.select-mode:active {
  transform: none;
}

/* 复选框容器在编辑模式下显示 */
.favorite-card.select-mode .checkbox-container {
  opacity: 1;
  pointer-events: auto;
}

/* 删除按钮禁用态 */
.toolbar-btn.disabled,
.toolbar-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 提示动画延迟延迟容器 */
.favorites-grid {
  animation: none;
}

/* 空状态占满容器 */
.empty-state i.fa-star {
  font-size: 5rem;
  margin-bottom: 30px;
  color: var(--accent-gold-light);
  animation: float 3s infinite ease-in-out;
  opacity: 0.7;
}

/* 收藏日期图标颜色 */
.favorite-date i {
  opacity: 0.6;
}
</style>
