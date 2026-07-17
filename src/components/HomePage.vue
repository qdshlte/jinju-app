<template>
  <div class="page" :class="{ active: store.state.currentPage === 'home' }">
    <!-- 状态栏 -->
    <div class="status-bar">
      <span class="date-display">{{ formatDate(new Date()) }}</span>
      <span class="index-display">{{ store.state.currentIndex + 1 }}/{{ store.state.currentPhrases.length }}</span>
    </div>

    <!-- 卡片堆叠容器 -->
    <div class="cards-container">
      <div class="cards-stack">
        <!-- 当前卡片 -->
        <div
          v-if="currentPhrase"
          ref="cardRef"
          class="phrase-card active"
          :style="cardStyle"
          @touchstart="onTouchStart"
          @touchmove="onTouchMove"
          @touchend="onTouchEnd"
          @click="onCardClick"
          @dblclick="onCardDoubleClick"
        >
          <div class="card-content">
            <div class="phrase-text">{{ currentPhrase.phrase }}</div>
            <div class="phrase-source">—— {{ currentPhrase.source }}</div>
          </div>

          <div class="card-footer">
            <div class="emotion-tags">
              <span
                v-for="tag in emotionTags"
                :key="tag"
                class="emotion-tag"
              >{{ tag }}</span>
            </div>

            <div class="card-hint">
              <i>⇅</i>
              <span>滑动切换</span>
              <i>♥</i>
              <span>双击收藏</span>
              <i>⊙</i>
              <span>单击详情</span>
            </div>
          </div>

          <!-- 触摸反馈 -->
          <div
            class="card-feedback"
            :class="swipeDirection"
            :style="{ opacity: swipeFeedbackOpacity }"
          ></div>

          <!-- 心形收藏动画 -->
          <div v-if="showHeart" class="heart-animation">♥</div>
        </div>

        <!-- 无数据状态 -->
        <div v-else class="empty-state">
          <h3>暂无金句</h3>
          <p>刷新以获取今日金句</p>
        </div>
      </div>

      <!-- 底部进度指示器 -->
      <div class="stack-indicator">
        <div class="stack-dots">
          <span
            v-for="i in totalCount"
            :key="i"
            class="stack-dot"
            :class="{ active: i - 1 === store.state.currentIndex }"
          ></span>
        </div>
        <div class="indicator-text">
          {{ store.state.currentIndex + 1 }} / {{ totalCount }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from "vue";
import { useAppStore } from "../stores/app.js";
import { formatDate } from "../utils/helpers.js";

const store = useAppStore();

const SWIPE_THRESHOLD = 50;
const DAMPING = 0.6;

// DOM ref
const cardRef = ref(null);

// 触摸状态
const touchStartY = ref(0);
const touchCurrentY = ref(0);
const isDragging = ref(false);
const swipeOffset = ref(0);
const swipeFeedbackOpacity = ref(0);
const swipeDirection = ref("");

// 心形动画
const showHeart = ref(false);

// 双击检测
let lastClickTime = 0;
let clickTimer = null;

// 当前金句
const currentPhrase = computed(() => store.currentPhrase.value);

// 情感标签
const emotionTags = computed(() => {
  const p = currentPhrase.value;
  if (!p || !p.emotion_coordinates) return [];
  return p.emotion_coordinates.split("-");
});

// 总数
const totalCount = computed(() => {
  return Math.max(store.state.currentPhrases.length, 10);
});

// 卡片拖动样式
const cardStyle = computed(() => {
  if (!isDragging.value || swipeOffset.value === 0) {
    return {};
  }
  const opacity = 1 - Math.abs(swipeOffset.value) / (window.innerHeight * 0.4);
  return {
    transform: `translateY(${swipeOffset.value}px)`,
    opacity: Math.max(opacity, 0.3),
  };
});

// --- 触摸事件 ---
function onTouchStart(e) {
  if (store.state.isAnimating) return;
  const touch = e.touches[0];
  touchStartY.value = touch.clientY;
  touchCurrentY.value = touch.clientY;
  isDragging.value = true;
  swipeDirection.value = "";
  store.state.isDragging = true;
}

function onTouchMove(e) {
  if (!isDragging.value) return;
  const touch = e.touches[0];
  touchCurrentY.value = touch.clientY;
  const delta = touchCurrentY.value - touchStartY.value;
  swipeOffset.value = delta * DAMPING;
  swipeFeedbackOpacity.value = Math.min(Math.abs(delta) / SWIPE_THRESHOLD, 1);
  swipeDirection.value = delta > 0 ? "swipe-down" : "swipe-up";
}

function onTouchEnd() {
  if (!isDragging.value) return;
  isDragging.value = false;
  store.state.isDragging = false;

  const delta = touchCurrentY.value - touchStartY.value;

  if (Math.abs(delta) >= SWIPE_THRESHOLD) {
    // 超过阈值，切换卡片
    if (delta > 0) {
      goPrev();
    } else {
      goNext();
    }
  }

  // 重置状态
  swipeOffset.value = 0;
  swipeFeedbackOpacity.value = 0;
  swipeDirection.value = "";
}

// --- 单击 / 双击处理 ---
function onCardClick() {
  const now = Date.now();
  if (now - lastClickTime < 300) {
    // 双击：收藏
    lastClickTime = 0;
    if (clickTimer) {
      clearTimeout(clickTimer);
      clickTimer = null;
    }
    onCardDoubleClick();
    return;
  }
  lastClickTime = now;
  clickTimer = setTimeout(() => {
    // 单击：打开详情
    if (currentPhrase.value) {
      store.state.currentPage = "detail";
      store.state.currentDetailPhrase = currentPhrase.value;
    }
  }, 250);
}

function onCardDoubleClick() {
  if (clickTimer) {
    clearTimeout(clickTimer);
    clickTimer = null;
  }
  if (currentPhrase.value) {
    store.toggleFavorite(currentPhrase.value);
    triggerHeartAnimation();
  }
}

// --- 心形动画 ---
function triggerHeartAnimation() {
  showHeart.value = true;
  setTimeout(() => {
    showHeart.value = false;
  }, 700);
}

// --- 切换函数 ---
function goNext() {
  if (store.state.isAnimating) return;
  const maxIndex = store.state.currentPhrases.length - 1;
  if (store.state.currentIndex >= maxIndex) {
    store.state.currentIndex = 0;
  } else {
    store.state.currentIndex++;
  }
}

function goPrev() {
  if (store.state.isAnimating) return;
  const maxIndex = store.state.currentPhrases.length - 1;
  if (store.state.currentIndex <= 0) {
    store.state.currentIndex = maxIndex;
  } else {
    store.state.currentIndex--;
  }
}

// --- 键盘事件 ---
function handleKeydown(e) {
  if (store.state.currentPage !== "home") return;

  switch (e.key) {
    case "ArrowUp":
      e.preventDefault();
      goPrev();
      break;
    case "ArrowDown":
      e.preventDefault();
      goNext();
      break;
    case " ":
    case "Enter":
      e.preventDefault();
      if (currentPhrase.value) {
        store.state.currentPage = "detail";
        store.state.currentDetailPhrase = currentPhrase.value;
      }
      break;
    case "f":
    case "F":
      e.preventDefault();
      if (currentPhrase.value) {
        store.toggleFavorite(currentPhrase.value);
        triggerHeartAnimation();
      }
      break;
  }
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>
