<template>
  <Transition name="slide">
    <div v-if="visible" class="notification" :class="`notification--${type}`">
      <span class="notification-icon" v-html="iconHtml"></span>
      <span class="notification-message">{{ message }}</span>
    </div>
  </Transition>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from "vue";

const visible = ref(false);
const message = ref("");
const type = ref("info");
let timer = null;

const ICON_MAP = {
  success: "&#10003;",
  error: "&#10007;",
  warning: "&#9888;",
  info: "&#8505;",
};

const iconHtml = computed(() => ICON_MAP[type.value] || ICON_MAP.info);

function showNotification(e) {
  const { message: msg, type: t = "info", duration = 2500 } = e.detail || {};
  clearTimeout(timer);
  message.value = msg || "";
  type.value = t;
  visible.value = true;
  timer = setTimeout(() => {
    visible.value = false;
  }, duration);
}

onMounted(() => {
  window.addEventListener("show-notification", showNotification);
});

onUnmounted(() => {
  window.removeEventListener("show-notification", showNotification);
  clearTimeout(timer);
});
</script>

<style scoped>
.notification {
  position: fixed;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9998;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  border-radius: 10px;
  color: #fff;
  font-size: 14px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  white-space: nowrap;
  max-width: 80%;
}

.notification-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.notification--success {
  background: #10b981;
}

.notification--error {
  background: #ef4444;
}

.notification--warning {
  background: #f59e0b;
}

.notification--info {
  background: #3b82f6;
}

.slide-enter-active {
  transition: all 0.35s ease-out;
}

.slide-leave-active {
  transition: all 0.25s ease-in;
}

.slide-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}

.slide-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>
