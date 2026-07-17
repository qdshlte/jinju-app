<template>
  <Transition name="fade">
    <div v-if="visible" class="detail-page">
      <!-- 内容区域 -->
      <div class="detail-content">
        <div class="phrase-card">
          <p class="phrase-text">{{ phrase?.phrase }}</p>
          <p class="phrase-source">—— {{ phrase?.source || "佚名" }}</p>

          <div v-if="tags.length" class="emotion-tags">
            <span v-for="tag in tags" :key="tag" class="tag">#{{ tag }}</span>
          </div>

          <p v-if="phrase?.reason_for_selection" class="reason-text">
            {{ phrase.reason_for_selection }}
          </p>
        </div>
      </div>

      <!-- 底部操作栏 -->
      <div class="action-bar">
        <button class="action-btn" @click="toggleFav" :title="isFav ? '取消收藏' : '收藏'">
          <span v-html="isFav ? '&#61444;' : '&#61578;'"></span>
          <span class="action-label">{{ isFav ? '已收藏' : '收藏' }}</span>
        </button>

        <button class="action-btn" @click="share" title="分享">
          <span>&#61920;</span>
          <span class="action-label">分享</span>
        </button>

        <button class="action-btn" @click="copyText" title="复制">
          <span>&#61637;</span>
          <span class="action-label">复制</span>
        </button>

        <button class="action-btn action-btn--close" @click="goBack" title="关闭">
          <span>&#61453;</span>
          <span class="action-label">关闭</span>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useAppStore } from "../stores/app.js";
const store = useAppStore();

const visible = ref(false);

const phrase = computed(() => store.state.currentDetailPhrase);

const tags = computed(() => {
  const raw = phrase.value?.emotion_coordinates || "";
  return raw
    .split(/[-–—,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
});

const isFav = computed(() => {
  if (!phrase.value) return false;
  return store.isFavorited(phrase.value);
});

watch(
  () => store.state.currentPage,
  (page) => {
    visible.value = page === "detail";
  },
  { immediate: true }
);

function toggleFav() {
  if (!phrase.value) return;
  const nowFav = store.toggleFavorite(phrase.value);
  const msg = nowFav ? "已收藏" : "已取消收藏";
  window.dispatchEvent(
    new CustomEvent("show-notification", {
      detail: { message: msg, type: nowFav ? "success" : "info" },
    })
  );
}

async function share() {
  if (!phrase.value) return;
  const text = `"${phrase.value.phrase}" —— ${phrase.value.source || "佚名"}`;
  if (navigator.share) {
    try {
      await navigator.share({ text });
    } catch {
      // 用户取消分享，无需处理
    }
  } else {
    await copyToClipboard(text);
  }
}

async function copyText() {
  if (!phrase.value) return;
  const text = `"${phrase.value.phrase}" —— ${phrase.value.source || "佚名"}`;
  await copyToClipboard(text);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "已复制", type: "success" },
      })
    );
  } catch {
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "复制失败", type: "error" },
      })
    );
  }
}

function goBack() {
  store.state.currentPage = store.state.previousPage || "home";
}
</script>

<style scoped>
.detail-page {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  background: linear-gradient(160deg, #0c1220 0%, #1a2744 40%, #0f1a2e 100%);
  color: #e8edf5;
}

.detail-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 28px;
  overflow-y: auto;
}

.phrase-card {
  max-width: 520px;
  width: 100%;
  text-align: center;
}

.phrase-text {
  font-size: 26px;
  line-height: 1.6;
  font-weight: 600;
  letter-spacing: 0.02em;
  margin: 0 0 16px;
  color: #f0f4ff;
}

.phrase-source {
  font-size: 16px;
  font-style: italic;
  color: #8899bb;
  margin: 0 0 28px;
}

.emotion-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  margin-bottom: 24px;
}

.tag {
  display: inline-block;
  padding: 4px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #93b4f0;
  font-size: 14px;
  letter-spacing: 0.02em;
}

.reason-text {
  font-size: 15px;
  line-height: 1.7;
  color: #7b8daf;
  margin: 0;
  padding: 16px 20px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
}

/* 底部操作栏 */
.action-bar {
  display: flex;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding: 8px 0;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  background: rgba(12, 18, 32, 0.9);
  backdrop-filter: blur(8px);
}

.action-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  cursor: pointer;
  padding: 8px 4px;
  color: #8899bb;
  font-size: 20px;
  transition: color 0.2s;
}

.action-btn:hover {
  color: #c8d4f0;
}

.action-btn:active {
  color: #f59e0b;
}

.action-btn--close {
  color: #cc5555;
}

.action-btn--close:hover {
  color: #ee7777;
}

.action-label {
  font-size: 11px;
}

/* 过渡动画 */
.fade-enter-active {
  transition: opacity 0.35s ease-out;
}

.fade-leave-active {
  transition: opacity 0.25s ease-in;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
