<template>
<div id="favorites-page" class="page" role="region" aria-label="收藏夹" v-show="store.state.currentPage === 'favorites'">
    <div class="page-header">
        <h1 class="page-title">
            <i class="fas fa-heart" aria-hidden="true"></i>
            我的收藏
        </h1>
        <button class="edit-btn" aria-label="编辑收藏" @click="toggleEdit">{{ isEditing ? '完成' : '编辑' }}</button>
    </div>

    <div class="favorites-container">
        <!-- 空状态 -->
        <div v-if="favorites.length === 0" class="empty-state">
            <i class="fas fa-star" aria-hidden="true"></i>
            <h3>你收藏的星光，将在这里汇聚</h3>
            <p>遇到触动心灵的金句，双击卡片即可收藏</p>
        </div>

        <!-- 收藏网格 -->
        <div v-else class="favorites-grid">
            <div v-for="fav in favorites" :key="fav.id" class="favorite-card" :class="{ 'select-mode': isEditing }" @click="openDetail(fav)">
                <!-- 编辑模式复选框 -->
                <div v-if="isEditing" class="fav-checkbox" :class="{ checked: selectedIds.has(fav.id) }" @click.stop="toggleSelect(fav.id)">
                    <i class="fas fa-check"></i>
                </div>
                <!-- 金句内容 -->
                <p class="fav-phrase">{{ escapeHtml(fav.phrase) }}</p>
                <p class="fav-source">—— {{ fav.source }}</p>
                <div class="fav-tags">
                    <span v-for="tag in (fav.emotion_coordinates||'').split('-')" class="fav-tag">{{ tag }}</span>
                </div>
                <p class="fav-date">{{ formatFavDate(fav.created_at) }}</p>
            </div>
        </div>

        <!-- 编辑工具栏 -->
        <div v-if="isEditing" class="edit-toolbar">
            <button class="toolbar-btn" @click="toggleSelectAll">
                <i class="far fa-check-square"></i> {{ allSelected ? '取消全选' : '全选' }}
            </button>
            <button class="toolbar-btn delete-btn" :class="{ disabled: selectedIds.size === 0 }" @click="deleteSelected">
                <i class="far fa-trash-alt"></i> 删除 ({{ selectedIds.size }})
            </button>
            <button class="toolbar-btn cancel-btn" @click="cancelEdit">取消</button>
        </div>
    </div>
</div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAppStore } from "../stores/app.js"
import * as api from "../api/index.js"
import { escapeHtml } from "../utils/helpers.js"

const store = useAppStore()

// reactive state
const isEditing = ref(false)
const selectedIds = ref(new Set())

// computed
const favorites = computed(() => store.state.favorites)

const allSelected = computed(() => {
    return selectedIds.value.size === favorites.value.length && favorites.value.length > 0
})

// methods
function toggleEdit() {
    isEditing.value = !isEditing.value
}

function toggleSelect(id) {
    const next = new Set(selectedIds.value)
    if (next.has(id)) {
        next.delete(id)
    } else {
        next.add(id)
    }
    selectedIds.value = next
}

function toggleSelectAll() {
    if (allSelected.value) {
        selectedIds.value = new Set()
    } else {
        selectedIds.value = new Set(favorites.value.map(f => f.id))
    }
}

async function deleteSelected() {
    const ids = [...selectedIds.value]
    for (const id of ids) {
        try {
            await api.removeFavorite(id)
            store.state.favorites = store.state.favorites.filter(f => f.id !== id)
        } catch (e) {
            console.error('删除收藏失败:', e)
        }
    }
    selectedIds.value = new Set()
}

function cancelEdit() {
    isEditing.value = false
    selectedIds.value = new Set()
}

function openDetail(fav) {
    store.state.currentDetailPhrase = fav
    store.state.currentPage = 'detail'
}

function formatFavDate(date) {
    if (!date) return ''
    const d = new Date(date)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

// 从服务端获取收藏列表，合并本地数据
onMounted(async () => {
    try {
        const data = await api.fetchFavorites()
        if (Array.isArray(data) && data.length > 0) {
            store.state.favorites = data
        }
    } catch (e) {
        console.error('获取收藏列表失败:', e)
    }
})
</script>
