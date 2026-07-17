<template>
  <div class="splash-screen" :class="{ 'fade-out': fading }">
    <div class="splash-content">
      <img src="/assets/logo-180.png" alt="Logo" class="splash-logo" />
      <p class="splash-text">每日一言，启迪心灵</p>
      <div class="loading-dots">
        <span class="dot" v-for="i in 3" :key="i"></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";

const emit = defineEmits(["done"]);
const fading = ref(false);

const SPLASH_DURATION = 1500;
const FADE_DURATION = 500;

onMounted(() => {
  setTimeout(() => {
    fading.value = true;
    setTimeout(() => {
      emit("done");
    }, FADE_DURATION);
  }, SPLASH_DURATION);
});
</script>

<style scoped>
.splash-screen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f0c29, #302b63, #24243e);
  opacity: 1;
  transition: opacity 0.5s ease;
}

.splash-screen.fade-out {
  opacity: 0;
  pointer-events: none;
}

.splash-content {
  text-align: center;
  color: #fff;
}

.splash-logo {
  width: 96px;
  height: 96px;
  margin-bottom: 24px;
  object-fit: contain;
}

.splash-text {
  font-size: 18px;
  letter-spacing: 2px;
  margin-bottom: 20px;
  opacity: 0.9;
}

.loading-dots {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.6);
  animation: dot-pulse 1.2s ease-in-out infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.2s;
}

.dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes dot-pulse {
  0%, 80%, 100% {
    transform: scale(0.6);
    opacity: 0.4;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}
</style>
