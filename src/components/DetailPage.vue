<template>
  <div id="detail-page" class="page" v-show="store.state.currentPage === 'detail'" role="dialog" aria-label="金句详情" aria-modal="true">
    <div class="detail-background"></div>
    <div class="detail-content">
      <p class="detail-phrase">{{ detailPhrase.phrase }}</p>
      <p class="detail-source">—— {{ detailPhrase.source }}</p>
      <div class="detail-tags">
        <span v-for="tag in emotionTags" class="emotion-tag">#{{ tag }}</span>
      </div>
      <p v-if="detailPhrase.reason_for_selection" class="detail-reason">{{ detailPhrase.reason_for_selection }}</p>
    </div>

    <div class="detail-actions">
      <button class="action-btn" aria-label="收藏" @click="toggleFav">
        <i :class="isFav ? 'fas fa-heart' : 'far fa-heart'" aria-hidden="true"></i>
      </button>
      <button class="action-btn" aria-label="分享" @click="share">
        <i class="fas fa-share-alt" aria-hidden="true"></i>
      </button>
      <button class="action-btn" aria-label="复制" @click="copyText">
        <i class="far fa-copy" aria-hidden="true"></i>
      </button>
      <button class="action-btn close-btn" aria-label="关闭" @click="goBack">
        <i class="fas fa-times" aria-hidden="true"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useAppStore } from "../stores/app.js";
const store = useAppStore();

const detailPhrase = computed(() => store.state.currentDetailPhrase);

const emotionTags = computed(() => {
  if (!detailPhrase.value) return [];
  return detailPhrase.value.emotion_coordinates.split("-");
});

const isFav = computed(() => {
  if (!detailPhrase.value) return false;
  return store.isFavorited(detailPhrase.value);
});

function toggleFav() {
  if (!detailPhrase.value) return;
  const nowFav = store.toggleFavorite(detailPhrase.value);
  const msg = nowFav ? "已收藏" : "已取消收藏";
  window.dispatchEvent(
    new CustomEvent("show-notification", {
      detail: { message: msg, type: nowFav ? "success" : "info" },
    })
  );
}

async function share() {
  if (!detailPhrase.value) return;
  const text = `"${detailPhrase.value.phrase}" —— ${detailPhrase.value.source || "佚名"}`;
  if (navigator.share) {
    try {
      await navigator.share({ text });
    } catch {
      // 用户取消分享，无需处理
    }
  } else {
    await navigator.clipboard.writeText(text);
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "已复制", type: "success" },
      })
    );
  }
}

async function copyText() {
  if (!detailPhrase.value) return;
  const text = `"${detailPhrase.value.phrase}" —— ${detailPhrase.value.source || "佚名"}`;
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
#detail-page.page {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  background: linear-gradient(160deg, #0c1220 0%, #1a2744 40%, #0f1a2e 100%);
  color: #e8edf5;
}

.detail-background {
  display: none;
}

.detail-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 28px;
  overflow-y: auto;
}

.detail-phrase {
  max-width: 520px;
  width: 100%;
  text-align: center;
  font-size: 26px;
  line-height: 1.6;
  font-weight: 600;
  letter-spacing: 0.02em;
  margin: 0 0 16px;
  color: #f0f4ff;
}

.detail-source {
  max-width: 520px;
  width: 100%;
  text-align: center;
  font-size: 16px;
  font-style: italic;
  color: #8899bb;
  margin: 0 0 28px;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  margin-bottom: 24px;
}

.emotion-tag {
  display: inline-block;
  padding: 4px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #93b4f0;
  font-size: 14px;
  letter-spacing: 0.02em;
}

.detail-reason {
  max-width: 520px;
  width: 100%;
  font-size: 15px;
  line-height: 1.7;
  color: #7b8daf;
  margin: 0;
  padding: 16px 20px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  box-sizing: border-box;
}

.detail-actions {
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
  padding: 12px 4px;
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

.action-btn.close-btn {
  color: #cc5555;
}

.action-btn.close-btn:hover {
  color: #ee7777;
}
</style>
