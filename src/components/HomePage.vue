<template>
  <div v-show="store.state.currentPage === 'home'">
    <!-- 状态栏 -->
    <div class="status-bar">
      <span class="date-display">{{ formattedDate }}</span>
      <span class="index-display">{{ currentIndex + 1 }}/{{ totalCount }}</span>
    </div>

    <!-- 卡片堆叠区 -->
    <div class="cards-container">
      <div class="cards-stack">
        <!-- 上一张卡片 -->
        <div class="phrase-card prev">
          <div class="card-content">
            <p class="phrase-text">{{ prevPhrase?.phrase || '上一句智慧...' }}</p>
            <p class="phrase-source">{{ prevPhrase ? '—— ' + prevPhrase.source : '' }}</p>
            <div class="emotion-tags">
              <span v-for="tag in prevEmotionTags" class="emotion-tag">{{ tag }}</span>
            </div>
          </div>
        </div>

        <!-- 当前金句卡片 -->
        <div
          class="phrase-card active"
          role="button"
          tabindex="0"
          aria-label="当前金句卡片，双击收藏，上下滑动切换"
          @touchstart="onTouchStart"
          @touchmove="onTouchMove"
          @touchend="onTouchEnd"
          @click="onCardClick"
        >
          <div class="card-content">
            <p class="phrase-text">{{ currentPhrase.phrase }}</p>
            <p class="phrase-source">—— {{ currentPhrase.source }}</p>
            <div class="emotion-tags">
              <span v-for="tag in emotionTags" class="emotion-tag">{{ tag }}</span>
            </div>
          </div>
          <div class="card-footer">
            <div class="card-hint">
              <i class="fas fa-chevron-up"></i>
              <span>上滑送走，下滑收回</span>
              <i class="fas fa-chevron-down"></i>
            </div>
          </div>
          <div class="card-feedback"></div>

          <!-- 心形收藏动画 -->
          <div v-if="showHeart" class="heart-animation">&#9829;</div>
        </div>

        <!-- 下一张卡片 -->
        <div class="phrase-card next">
          <div class="card-content">
            <p class="phrase-text">{{ nextPhrase?.phrase || '下一句智慧即将呈现...' }}</p>
            <p class="phrase-source">{{ nextPhrase ? '—— ' + nextPhrase.source : '' }}</p>
            <div class="emotion-tags">
              <span v-for="tag in nextEmotionTags" class="emotion-tag">{{ tag }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 堆叠指示器 -->
      <div class="stack-indicator">
        <div class="stack-dots">
          <div v-for="(_, i) in totalCount" class="stack-dot" :class="{ active: i === currentIndex }"></div>
        </div>
        <p class="indicator-text">上下滑动切换，双击收藏</p>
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

// 触摸状态
let touchStartY = 0;
let touchCurrentY = 0;
let isDragging = false;

// 心形动画
const showHeart = ref(false);

// 双击检测
let lastClickTime = 0;
let clickTimer = null;

// computed
const currentPhrase = computed(() => store.currentPhrase);

const emotionTags = computed(() => {
  if (!currentPhrase.value || !currentPhrase.value.emotion_coordinates) return [];
  return currentPhrase.value.emotion_coordinates.split("-");
});

const formattedDate = computed(() => formatDate(new Date()));

const currentIndex = computed(() => store.state.currentIndex);

const totalCount = computed(() => {
  return store.state.currentPhrases.length || 10;
});

const prevPhrase = computed(() => {
  const phrases = store.state.currentPhrases;
  if (!phrases || phrases.length === 0) return null;
  const prevIdx = store.state.currentIndex - 1;
  if (prevIdx < 0) return null;
  return phrases[prevIdx];
});

const prevEmotionTags = computed(() => {
  if (!prevPhrase.value || !prevPhrase.value.emotion_coordinates) return [];
  return prevPhrase.value.emotion_coordinates.split("-");
});

const nextPhrase = computed(() => {
  const phrases = store.state.currentPhrases;
  if (!phrases || phrases.length === 0) return null;
  const nextIdx = store.state.currentIndex + 1;
  if (nextIdx >= phrases.length) return null;
  return phrases[nextIdx];
});

const nextEmotionTags = computed(() => {
  if (!nextPhrase.value || !nextPhrase.value.emotion_coordinates) return [];
  return nextPhrase.value.emotion_coordinates.split("-");
});

// --- 触摸事件 ---
function onTouchStart(e) {
  if (store.state.isAnimating) return;
  const touch = e.touches[0];
  touchStartY = touch.clientY;
  touchCurrentY = touch.clientY;
  isDragging = true;
  store.state.isDragging = true;
}

function onTouchMove(e) {
  if (!isDragging) return;
  const touch = e.touches[0];
  touchCurrentY = touch.clientY;
}

function onTouchEnd() {
  if (!isDragging) return;
  isDragging = false;
  store.state.isDragging = false;

  const delta = touchCurrentY - touchStartY;

  if (Math.abs(delta) >= SWIPE_THRESHOLD) {
    if (delta > 0) {
      goPrev();
    } else {
      goNext();
    }
    triggerHeartAnimation();
  }
}

// --- 单击 / 双击处理 ---
function onCardClick() {
  const now = Date.now();
  if (now - lastClickTime < 250) {
    // 双击：收藏
    lastClickTime = 0;
    if (clickTimer) {
      clearTimeout(clickTimer);
      clickTimer = null;
    }
    store.toggleFavorite(currentPhrase.value);
    triggerHeartAnimation();
    return;
  }
  lastClickTime = now;
  clickTimer = setTimeout(() => {
    // 单击超过 250ms 无第二次点击：打开详情
    clickTimer = null;
    if (currentPhrase.value) {
      store.state.currentPage = "detail";
      store.state.currentDetailPhrase = currentPhrase.value;
    }
  }, 250);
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
      triggerHeartAnimation();
      break;
    case "ArrowDown":
      e.preventDefault();
      goNext();
      triggerHeartAnimation();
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
      store.toggleFavorite(currentPhrase.value);
      triggerHeartAnimation();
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

<style scoped>
.heart-animation {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 64px;
  color: #e74c3c;
  pointer-events: none;
  animation: heart-float 0.7s ease-out forwards;
  z-index: 10;
}

@keyframes heart-float {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(0.5);
  }
  50% {
    opacity: 1;
    transform: translate(-50%, -80%) scale(1.2);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -120%) scale(1);
  }
}
</style>
