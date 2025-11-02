<template>
  <view class="article-renderer" :class="{ 'show-translation': showTranslation }">
    <view v-if="paragraphsData.length > 0" class="article-container">
      <!-- 段落容器，支持触摸事件 -->
      <view 
        class="text-container"
        :class="{ selecting: isTouching }"
        @touchstart="handleTouchStart"
        @touchmove="handleTouchMove"
        @touchend="handleTouchEnd"
        @touchcancel="handleTouchEnd"
        @tap="handleContainerTap"
      >
        <!-- 遍历每个段落 -->
        <view 
          v-for="para in paragraphsData" 
          :key="para.paraIndex" 
          class="paragraph-wrapper"
          :data-translation="para.translation"
        >
          <!-- 按词分组渲染，防止词内换行 -->
          <view 
            v-for="token in para.tokens" 
            :key="token.key"
            :class="['token', token.type === 'word' ? 'word-token' : 'sep-token']"
          >
            <text
              v-for="charData in token.chars"
              :key="charData.globalIndex"
              :data-global-index="charData.globalIndex"
              :class="{ 
                'char-item': true, 
                'char-selected': isCharSelected(charData.globalIndex),
                'char-highlighted': isCharHighlighted(charData.globalIndex)
              }"
              @tap="(e) => {
                const ann = isCharHighlighted(charData.globalIndex)
                if (ann) {
                  e.stopPropagation()
                  handleHighlightClick(e, ann)
                }
              }"
            >{{ charData.char }}</text>
          </view>
        </view>
      </view>

      <!-- 触摸拦截层：选择态时阻止滚动 -->
      <view
        v-if="isTouching"
        class="touch-blocker"
        @touchstart.stop="noop"
        @touchmove.stop.prevent="handleTouchMove"
        @touchend.stop="handleTouchEnd"
        @touchcancel.stop="handleTouchEnd"
      ></view>

      <!-- 选择工具栏（解释 + 高亮按钮） -->
      <view 
        v-if="showSelectionToolbar"
        class="selection-toolbar"
        :style="{ left: toolbarPosition.x + 'px', top: toolbarPosition.y + 'px' }"
      >
        <!-- <button class="toolbar-btn explain-btn" @tap.stop="showExplanation">解释</button> -->
        <button class="toolbar-btn mark-btn" @tap.stop="createAnnotation">高亮</button>
      </view>

      <!-- 解释弹窗 -->
      <!-- 临时注释掉 mode="chinese" 属性 -->
      <ExplanationPopup
        v-if="showExplanationPopup"
        :visible="showExplanationPopup"
        :selected-text="selectedText"
        :context-text="contextText"
        :position="explanationPosition"
        @close="hideExplanation"
      />

      <!-- 删除高亮弹出按钮 -->
      <view
        v-if="deleteOverlay.visible"
        class="ann-delete-pop"
        :style="{ left: deleteOverlay.x + 'px', top: deleteOverlay.y + 'px' }"
      >
        <button class="del-btn" @tap.stop="confirmDeleteAnnotation">删除高亮</button>
      </view>
    </view>
    <view v-else class="no-content">
      <text>暂无文章内容</text>
      <text class="debug-info">调试信息：{{ JSON.stringify(props.article) }}</text>
    </view>
  </view>
</template>

<script setup>
import { ref, watch, computed, onMounted, onBeforeUnmount, toRaw, nextTick } from 'vue'
import { onPageScroll } from '@dcloudio/uni-app'
import { articlesApi } from '@/common/api.js'
import { useUserStore } from '@/stores/user.js'
import ExplanationPopup from '@/components/ExplanationPopup.vue'

const props = defineProps({
  article: { type: Object, required: true }, // { id, content(TipTap JSON) }
  annotations: { type: Array, default: () => [] }, // [{id, from_pos, to_pos, ...}]
  showTranslation: { type: Boolean, default: false }, // 控制翻译显示
  baseIndex: { type: Number, default: 1 }, // 索引基数：0=从0开始，1=从1开始
})

const emit = defineEmits(['mark-word', 'mark-sentence', 'annotation-created'])

// 初始化用户 store
const userStore = useUserStore()

// 统一规范化 TipTap content（去 Proxy；字符串转对象）
const normalizeContent = (c) => {
  if (!c) return { type: 'doc', content: [] }
  try {
    if (typeof c === 'string') return JSON.parse(c)
    // 既避免传 Proxy，也避免引用同一对象导致的警告
    return JSON.parse(JSON.stringify(toRaw(c)))
  } catch (e) {
    console.warn('normalizeContent failed:', e)
    return { type: 'doc', content: [] }
  }
}

// ========== 文本选择与标注功能 ==========
const selectedText = ref('')
const contextText = ref('')
const showExplanationPopup = ref(false)
const explanationPosition = ref({ x: 0, y: 0 })
const localAnnotations = ref([])
const showSelectionToolbar = ref(false)
const toolbarPosition = ref({ x: 0, y: 0 })

// 高亮索引表（性能优化：O(1)查找）
const highlightIndexMap = ref(new Map())

// 文本选择相关
const touchStartIndex = ref(-1)
const touchEndIndex = ref(-1)
const isTouching = ref(false)
const charRects = ref([])

// 拖动索引缓存（避免重复更新）
let lastIdxForDrag = -1

// 空操作函数（用于拦截层事件绑定）
const noop = () => {}

// 全文本缓存（性能优化）
const fullTextCache = computed(() => {
  let text = ''
  paragraphsData.value.forEach(para => { text += para.text })
  return text
})

// 滚动位置跟踪（用于坐标系矫正）
const currentScrollTop = ref(0)
const rectsScrollTop = ref(0)

// 手势判定相关（滚动优先）
const longPressTimer = ref(null)
const pressDelay = 350 // 长按触发时间(ms)
const PRESS_MOVE_CANCEL = 10 // 移动超过即取消长按(像素)
const START_SELECT_HORIZ_THRESHOLD = 14 // 明显水平移动可提前进入选择
const VERTICAL_DOMINANT_RATIO = 1.5 // 纵向位移明显更大时判定为滚动
const startPt = ref({ x: 0, y: 0 })
const lastPt = ref({ x: 0, y: 0 })
const pendingIndex = ref(-1) // 触摸命中的字符索引(尚未进入选择)
const anchorWordStart = ref(-1) // 锚点单词的起始位置
const anchorWordEnd = ref(-1) // 锚点单词的结束位置

// requestAnimationFrame 节流（提升拖动流畅度）
let rafHandle = 0
let pendingXY = null
const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16)
const caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout

const updateSelectionByCoord = (x, y) => {
  const idx = findCharIndexByPosition(x, y)
  if (idx === -1 || idx === lastIdxForDrag) return
  lastIdxForDrag = idx
  
  // 判断拖动方向（用锚点中心判断）
  const anchorCenter = (anchorWordStart.value + anchorWordEnd.value) / 2
  const currentWord = expandToWordBoundary(idx, idx + 1)
  
  if (idx >= anchorCenter) {
    // 向右拖动：锚点左边界 → 当前单词右边界
    touchStartIndex.value = anchorWordStart.value
    touchEndIndex.value = currentWord.end - 1
  } else {
    // 向左拖动：当前单词左边界 → 锚点右边界
    touchStartIndex.value = currentWord.start
    touchEndIndex.value = anchorWordEnd.value
  }
}

// 弹出层尺寸常量
const POPUP_SIZES = {
  TOOLBAR: { width: 120, height: 40 },      // 选择工具栏（解释+高亮）
  DELETE_BTN: { width: 90, height: 36 },    // 删除按钮
  EXPLANATION: { width: 350, height: 200 }  // 解释弹窗（较大）
}

// 删除标注弹出层状态
const deleteOverlay = ref({ visible: false, id: null, x: 0, y: 0 })

// 重建高亮索引表（性能优化核心）
const rebuildHighlightIndexMap = () => {
  const m = new Map()
  const anns = localAnnotations.value || []
  for (const ann of anns) {
    const from = (ann.fromPos || ann.from_pos || 0) - props.baseIndex
    const to = (ann.toPos || ann.to_pos || 0) - props.baseIndex
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) continue
    const start = Math.max(0, Math.floor(from))
    const end = Math.floor(to)
    for (let i = start; i < end; i++) {
      m.set(i, ann)
    }
  }
  highlightIndexMap.value = m
}

// 监听标注数据变化
watch(() => props.annotations, (anns) => {
  localAnnotations.value = Array.isArray(anns) ? [...anns] : []
  rebuildHighlightIndexMap()
}, { deep: true, immediate: true })

// 将段落文本分割为词（word）和分隔符（sep）token
const buildTokens = (text, paraStartGlobalIndex) => {
  const tokens = []
  let i = 0
  const len = text.length
  
  while (i < len) {
    const chars = []
    const start = i
    
    if (isWordChar(text[i])) {
      // 收集整个单词
      while (i < len && isWordChar(text[i])) {
        chars.push({
          char: text[i],
          localIndex: i,
          globalIndex: paraStartGlobalIndex + i
        })
        i++
      }
      
      // 将紧随其后的单个空格也并入该词token，避免换行到行首出现"可见空格"
      if (i < len && text[i] === ' ') {
        chars.push({
          char: ' ',
          localIndex: i,
          globalIndex: paraStartGlobalIndex + i
        })
        i++
      }
      
      tokens.push({ type: 'word', key: `${paraStartGlobalIndex + start}_w`, chars })
    } else {
      // 标点/空白等分隔符，单字符作为一个 token
      chars.push({
        char: text[i],
        localIndex: i,
        globalIndex: paraStartGlobalIndex + i
      })
      tokens.push({ type: 'sep', key: `${paraStartGlobalIndex + i}_s`, chars })
      i++
    }
  }
  
  return tokens
}

// 解析段落数据，将内容拆分为字符级别，并生成词级token防止换行
const paragraphsData = computed(() => {
  const doc = normalizeContent(props.article?.content)
  if (!doc?.content) return []
  
  const result = []
  let globalCharIndex = 0
  
  doc.content.filter(n => n.type === 'paragraph').forEach((para, paraIndex) => {
    const text = para.content?.map(n => (n.type === 'text' ? n.text : '')).join('') || ''
    const translation = para.attrs?.chinese_translation || ''
    
    // 生成词级token（包含字符数据）
    const tokens = buildTokens(text, globalCharIndex)
    
    // 从tokens中提取chars数组（复用已构建的数据）
    const chars = tokens.flatMap(token => token.chars)
    
    result.push({
      paraIndex,
      translation,
      text,
      chars, // 从tokens中提取，避免重复构建
      tokens,
      startIndex: globalCharIndex,
      endIndex: globalCharIndex + text.length - 1
    })
    
    globalCharIndex += text.length
  })
  
  return result
})

// 获取所有字符元素的位置信息
const updateCharRects = () => {
  const query = uni.createSelectorQuery() // 去掉 .in(this)，避免横屏/多窗口选择器作用域歧义
  query.selectAll('.char-item')
    .boundingClientRect(rects => {
      if (rects && Array.isArray(rects)) {
        charRects.value = rects.map((rect, index) => ({
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          index: index
        }))
        // 记录测量时的滚动位置
        rectsScrollTop.value = currentScrollTop.value
        // 清空拖动缓存（避免旋转或大改动后使用旧的就近窗口）
        lastIdxForDrag = -1
      }
    })
    .exec()
}

// 根据触摸坐标找到对应的字符索引（带滚动矫正 + 就近窗口优化）
const findCharIndexByPosition = (x, y) => {
  if (charRects.value.length === 0) {
    return -1
  }
  
  // 坐标系矫正：将当前触点坐标转换为测量时的坐标系
  const yAdj = y + (currentScrollTop.value - rectsScrollTop.value)
  const rects = charRects.value
  const LOCAL_WINDOW = 400 // 就近窗口大小（可根据字符密度调整）
  const MAX_D2 = 150 * 150 // 最大容忍距离的平方 (150px)，防止远距离误命中
  
  // 在指定范围内查找最佳匹配字符
  const tryRange = (start, end) => {
    let best = -1
    let bestD2 = Infinity
    
    for (let i = start; i <= end; i++) {
      const rect = rects[i]
      
      // 扩大边界，增加容错范围
      const padding = 5
      const l = rect.left - padding
      const r = rect.right + padding
      const t = rect.top - padding
      const b = rect.bottom + padding
      
      // 精确匹配（在扩展边界内）
      if (x >= l && x <= r && yAdj >= t && yAdj <= b) {
        return rect.index
      }
      
      // 计算距离（使用平方距离，避免 sqrt）
      const cx = (rect.left + rect.right) / 2
      const cy = (rect.top + rect.bottom) / 2
      const dx = x - cx
      const dy = yAdj - cy
      const d2 = dx * dx + dy * dy
      
      if (d2 < bestD2) {
        bestD2 = d2
        best = rect.index
      }
    }
    
    // 只有在容忍范围内才返回最近点，否则认为未命中
    return bestD2 <= MAX_D2 ? best : -1
  }
  
  // 优先在上次命中位置的就近窗口内查找
  if (lastIdxForDrag >= 0) {
    const s = Math.max(0, lastIdxForDrag - LOCAL_WINDOW)
    const e = Math.min(rects.length - 1, lastIdxForDrag + LOCAL_WINDOW)
    const idx = tryRange(s, e)
    if (idx !== -1) return idx
  }
  
  // 就近窗口未命中，执行全量扫描
  return tryRange(0, rects.length - 1)
}

// 从触摸事件中获取字符索引
const getCharIndexFromEvent = (e) => {
  let el = e?.target
  while (el && !(el.dataset && el.dataset.globalIndex !== undefined)) {
    el = el.parentNode
  }
  const idx = parseInt(el?.dataset?.globalIndex)
  return Number.isFinite(idx) ? idx : -1
}

// 获取指定索引字符的当前矫正位置（考虑滚动偏移）
const getRectForIndexNow = (globalIndex) => {
  const base = charRects.value[globalIndex]
  if (!base) return null
  const dy = currentScrollTop.value - rectsScrollTop.value
  return {
    ...base,
    top: base.top - dy,
    bottom: base.bottom - dy
  }
}

// 开始选择的核心逻辑
const beginSelection = (idx) => {
  if (idx === -1) return
  // 横屏/多容器下，开始选择时强制重测，保证坐标系对齐
  updateCharRects()
  
  // 扩展到完整单词，并保存为锚点
  const word = expandToWordBoundary(idx, idx + 1)
  anchorWordStart.value = word.start
  anchorWordEnd.value = word.end - 1
  touchStartIndex.value = word.start
  touchEndIndex.value = word.end - 1
  
  isTouching.value = true
  showSelectionToolbar.value = false
  hideExplanation()
  hideDeleteOverlay()
  
  // 重置拖动缓存
  lastIdxForDrag = -1
}

// 清除长按计时器
const clearLongPressTimer = () => {
  if (longPressTimer.value) {
    clearTimeout(longPressTimer.value)
    longPressTimer.value = null
  }
}

// 计算弹出层位置（通用函数）
const calculatePopupPosition = (targetRect, popupWidth, popupHeight, callback) => {
  const query = uni.createSelectorQuery().in(this)
  query.select('.text-container').boundingClientRect(containerRect => {
    if (containerRect) {
      // 默认位置：目标元素的右下角
      let x = targetRect.right + 8  // 右侧偏移 8px
      let y = targetRect.bottom + 5 // 下方偏移 5px
      
      // 检查右边界，如果超出则向左调整
      if (x + popupWidth > containerRect.right) {
        x = targetRect.left - popupWidth - 8 // 显示在左侧
      }
      
      // 检查下边界，如果超出则向上调整
      if (y + popupHeight > containerRect.bottom) {
        y = targetRect.top - popupHeight - 5 // 显示在上方
      }
      
      // 确保不超出左边界和上边界
      x = Math.max(containerRect.left + 10, x)
      y = Math.max(containerRect.top + 10, y)
      
      // 转换为相对容器的坐标并回调
      callback({
        x: x - containerRect.left,
        y: y - containerRect.top
      })
    }
  }).exec()
}

// 判断字符是否被选中
const isCharSelected = (globalIndex) => {
  if (touchStartIndex.value === -1 || touchEndIndex.value === -1) {
    return false
  }
  return (
    globalIndex >= Math.min(touchStartIndex.value, touchEndIndex.value) &&
    globalIndex <= Math.max(touchStartIndex.value, touchEndIndex.value)
  )
}

// 判断字符是否被标注高亮（使用索引表，O(1)查找）
const isCharHighlighted = (globalIndex) => {
  return highlightIndexMap.value.get(globalIndex) || null
}

// 触摸开始 - 启动长按计时器
const handleTouchStart = (e) => {
  if (e.touches && e.touches.length > 1) {
    // 多指操作：仅作为滚动/缩放，直接退出
    clearLongPressTimer()
    return
  }
  
  const t = e.touches?.[0]
  if (!t) return
  
  pendingIndex.value = getCharIndexFromEvent(e)
  startPt.value = { x: t.clientX || t.pageX, y: t.clientY || t.pageY }
  lastPt.value = { ...startPt.value }
  
  clearLongPressTimer()
  longPressTimer.value = setTimeout(() => {
    // 长按到时且移动不大 => 进入选择
    const dx = Math.abs(lastPt.value.x - startPt.value.x)
    const dy = Math.abs(lastPt.value.y - startPt.value.y)
    if (!isTouching.value && dx < PRESS_MOVE_CANCEL && dy < PRESS_MOVE_CANCEL) {
      beginSelection(pendingIndex.value)
      uni.vibrateShort?.({ type: 'light' })
    }
  }, pressDelay)
}

// 触摸移动 - 判断是滚动还是选择
const handleTouchMove = (e) => {
  const t = e.touches?.[0]
  if (!t) return

  const x = t.clientX || t.pageX
  const y = t.clientY || t.pageY
  lastPt.value = { x, y }

  const dx = Math.abs(x - startPt.value.x)
  const dy = Math.abs(y - startPt.value.y)

  if (!isTouching.value) {
    // 尚未进入选择，先判断是否滚动
    if (dy > PRESS_MOVE_CANCEL && dy > dx * VERTICAL_DOMINANT_RATIO) {
      // 明显纵向滑动 => 取消长按，交给滚动，并清除临时选中
      clearLongPressTimer()
      hideExplanation() // 滚动时关闭弹窗并打断AI
      hideDeleteOverlay() // 滚动时关闭删除按键
      clearSelection()
      return
    }
    // 明显水平滑动且纵向不大 => 直接进入选择
    if (dx > START_SELECT_HORIZ_THRESHOLD && dy < PRESS_MOVE_CANCEL) {
      clearLongPressTimer()
      beginSelection(pendingIndex.value) // beginSelection 内部已调用 hideExplanation
    }
    return
  }
  
  // 已进入选择 => 阻止默认滚动，节流更新选择
  e?.preventDefault?.()
  pendingXY = { x, y }
  if (!rafHandle) {
    rafHandle = raf(() => {
      rafHandle = 0
      if (pendingXY) {
        updateSelectionByCoord(pendingXY.x, pendingXY.y)
        pendingXY = null
      }
    })
  }
}

// 触摸结束
const handleTouchEnd = (e) => {
  clearLongPressTimer()
  if (isTouching.value) {
    endSelect(e)
  }
  isTouching.value = false
}

// 判断字符是否是单词字符（包含 ASCII 字母数字、常见连字符、两种撇号、带音标拉丁字母）
const isWordChar = (char) => {
  if (!char) return false
  return /[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF''\-]/.test(char)
}

// 扩展选择范围到完整单词边界
const expandToWordBoundary = (start, end) => {
  const fullText = fullTextCache.value
  if (!fullText) return { start, end }

  const len = fullText.length
  const s = Math.max(0, Math.min(start, len))
  const e = Math.min(end, len)

  // 在选区内寻找一个单词字符作为"种子"
  let seed = -1
  for (let i = s; i < e; i++) {
    if (isWordChar(fullText[i])) { 
      seed = i
      break 
    }
  }
  
  if (seed === -1) return { start: s, end: e } // 无单词字符，保持原样

  // 向两侧扩展到单词边界
  let left = seed
  let right = seed + 1
  while (left > 0 && isWordChar(fullText[left - 1])) left--
  while (right < len && isWordChar(fullText[right])) right++

  return { start: left, end: right }
}

// 结束选择
const endSelect = (e) => {
  isTouching.value = false
  
  if (touchStartIndex.value === -1 || touchEndIndex.value === -1) {
    return
  }
  
  // 使用已经扩展过的索引（在拖动过程中已实时扩展）
  const start = Math.min(touchStartIndex.value, touchEndIndex.value)
  const end = Math.max(touchStartIndex.value, touchEndIndex.value) + 1
  
  // 提取选中的文本
  const fullText = fullTextCache.value
  selectedText.value = fullText.slice(start, end)
  
  // 找到包含选中文本的段落作为上下文
  let foundPara = null
  for (const para of paragraphsData.value) {
    if (start >= para.startIndex && start <= para.endIndex) {
      foundPara = para
      break
    }
  }
  contextText.value = foundPara ? foundPara.text : ''
  
  // 隐藏删除按键（因为正在显示新的选择工具栏）
  hideDeleteOverlay()
  
  // 计算工具栏位置（在选区末尾字符的右下角）- 使用矫正后的位置
  const endRect = getRectForIndexNow(end - 1)
  if (endRect) {
    calculatePopupPosition(endRect, POPUP_SIZES.TOOLBAR.width, POPUP_SIZES.TOOLBAR.height, (position) => {
      toolbarPosition.value = position
      showSelectionToolbar.value = true
    })
  }
  
  // uni.showToast({
  //   title: `已选中 ${selectedText.value.length} 个字符`,
  //   duration: 1500,
  //   icon: 'none'
  // })
}

// 显示解释
const showExplanation = () => {
  if (!selectedText.value) return
  
  // 使用选区末尾字符作为定位基准 - 使用矫正后的位置
  const end = Math.max(touchStartIndex.value, touchEndIndex.value)
  const endRect = getRectForIndexNow(end)
  if (endRect) {
    calculatePopupPosition(endRect, POPUP_SIZES.EXPLANATION.width, POPUP_SIZES.EXPLANATION.height, (position) => {
      explanationPosition.value = position
      showExplanationPopup.value = true
      showSelectionToolbar.value = false
      hideDeleteOverlay() // 显示解释弹窗时隐藏删除按键
    })
  }
}

// 隐藏解释
const hideExplanation = () => {
  showExplanationPopup.value = false
}

// 提取选中文本所在的完整句子作为上下文（尊重段落边界）
const extractSentenceContext = (fullText, from, to) => {
  const sentenceEnders = /[.!?]/;
  const len = fullText.length;

  // 找到起始/结束索引各自所在的段落边界
  const paras = paragraphsData.value || [];

  let capStart = 0;            // 反向搜索的下界（包含）
  let capEnd = len;            // 正向搜索的上界（不包含）

  for (const p of paras) {
    if (from >= p.startIndex && from <= p.endIndex) {
      capStart = p.startIndex;
      break;
    }
  }

  // 注意 to 是"选区末索引+1"，所以实际命中字符索引是 to-1
  const toIdx = Math.min(Math.max(0, to - 1), len - 1);
  for (const p of paras) {
    if (toIdx >= p.startIndex && toIdx <= p.endIndex) {
      capEnd = p.endIndex + 1; // 端点为开区间
      break;
    }
  }

  // 向后找句子开始（不跨越 capStart）
  let contextStart = from;
  for (let i = from - 1; i >= capStart; i--) {
    const ch = fullText[i];
    if (sentenceEnders.test(ch)) {
      const next = i + 1 < len ? fullText[i + 1] : ' ';
      if (/\s/.test(next)) {
        contextStart = i + 1;
        // 跳过句末空白
        while (contextStart < capEnd && /\s/.test(fullText[contextStart])) {
          contextStart++;
        }
        break;
      }
    }
    if (i === capStart) {
      contextStart = capStart;
    }
  }

  // 向前找句子结束（不跨越 capEnd）
  let contextEnd = to;
  for (let i = to; i < capEnd; i++) {
    const ch = fullText[i];
    if (sentenceEnders.test(ch)) {
      const next = i + 1 < len ? fullText[i + 1] : ' ';
      // 句末：到段落末或后面是空白
      if (i + 1 >= capEnd || /\s/.test(next)) {
        contextEnd = i + 1;
        break;
      }
    }
    if (i === capEnd - 1) {
      contextEnd = capEnd;
    }
  }

  return fullText.slice(contextStart, contextEnd).trim();
}

// 创建标注
const createAnnotation = async () => {
  if (!userStore.isLoggedIn) {
    userStore.showLoginModalAction()
    uni.showToast({ title: '请先登录后再高亮', icon: 'none' })
    return
  }
  
  if (touchStartIndex.value === -1 || touchEndIndex.value === -1) {
    uni.showToast({ title: '请先选择要高亮的文本', icon: 'none' })
    return
  }
  
  const from = Math.min(touchStartIndex.value, touchEndIndex.value)
  const to = Math.max(touchStartIndex.value, touchEndIndex.value) + 1
  
  try {
    // 从内部索引转换为存储索引（加上 baseIndex）
    const storedFrom = from + props.baseIndex
    const storedTo = to + props.baseIndex

    // 提取完整句子作为上下文
    const fullText = fullTextCache.value
    const context = extractSentenceContext(fullText, from, to)
    
    console.log('选中文本:', selectedText.value)
    console.log('提取的上下文:', context)

    // 先本地立即显示（使用存储索引）
    const tempId = `temp_${Date.now()}`
    const newAnn = { 
      id: tempId, 
      fromPos: storedFrom, 
      toPos: storedTo, 
      type: 'highlight', 
      metadata: { text: selectedText.value } 
    }
    localAnnotations.value = [...localAnnotations.value, newAnn]
    rebuildHighlightIndexMap()

    // 然后请求后端落库（使用存储索引，并传递context）
    await articlesApi.createAnnotation({
      articleId: props.article.id,
      fromPos: storedFrom,
      toPos: storedTo,
      type: 'highlight',
      metadata: { color: '#ffeb3b', text: selectedText.value },
      context: context // 前端计算的上下文，传递给后端
    })

    uni.showToast({ title: '已添加高亮', icon: 'success' })

    if (selectedText.value.includes(' ')) emit('mark-sentence', selectedText.value)
    else emit('mark-word', selectedText.value)

    // 通知父组件刷新标注
    emit('annotation-created')
    
    // 清除选择
    clearSelection()
  } catch (e) {
    console.error('创建标注失败:', e)
    uni.showToast({ title: '添加失败', icon: 'none' })
  }
}

// 删除标注
const confirmDeleteAnnotation = async () => {
  const id = deleteOverlay.value.id
  if (!id) return
  
  try {
    await articlesApi.deleteAnnotation(id)

    // 本地立即移除
    localAnnotations.value = (localAnnotations.value || []).filter(a => String(a.id) !== String(id))
    rebuildHighlightIndexMap()

    uni.showToast({ title: '已删除', icon: 'success' })
    deleteOverlay.value.visible = false

    // 通知父组件重新拉取服务端标注
    emit('annotation-created')
  } catch (e) {
    console.error('删除标注失败:', e)
    uni.showToast({ title: '删除失败', icon: 'none' })
  }
}

// 点击高亮文本
const handleHighlightClick = (e, annotation) => {
  const globalIndex = parseInt(e.currentTarget.dataset.globalIndex)
  
  // 获取字符位置并计算删除按钮位置 - 使用矫正后的位置
  const clickRect = getRectForIndexNow(globalIndex)
  if (clickRect) {
    calculatePopupPosition(clickRect, POPUP_SIZES.DELETE_BTN.width, POPUP_SIZES.DELETE_BTN.height, (position) => {
      deleteOverlay.value = {
        visible: true,
        id: annotation.id,
        x: position.x,
        y: position.y
      }
    })
  }
}

// 清除选择
const clearSelection = () => {
  selectedText.value = ''
  touchStartIndex.value = -1
  touchEndIndex.value = -1
  anchorWordStart.value = -1
  anchorWordEnd.value = -1
  showSelectionToolbar.value = false
  hideDeleteOverlay()
  isTouching.value = false
  // 重置拖动缓存
  lastIdxForDrag = -1
}

// 隐藏删除弹窗
const hideDeleteOverlay = () => {
  deleteOverlay.value.visible = false
}

// 处理容器点击（清除状态）
const handleContainerTap = () => {
  hideDeleteOverlay()
  showSelectionToolbar.value = false
  hideExplanation() // 点击容器时关闭解释弹窗
  clearSelection() // 清除 touchStartIndex/touchEndIndex
}

// 监听页面滚动（用于坐标系矫正）
onPageScroll((e) => {
  currentScrollTop.value = e.scrollTop || 0
  // 滚动时关闭所有弹出层，避免视觉漂移
  if (!isTouching.value) {
    showSelectionToolbar.value = false
    hideExplanation()
    hideDeleteOverlay()
  }
  // 滚动后旧的拖动索引已失效，必须清除避免错位
  lastIdxForDrag = -1
})

onMounted(() => {
  // 延迟获取字符位置信息，确保 DOM 已渲染
  setTimeout(() => {
    updateCharRects()
  }, 500)
  
  // 监听窗口大小变化（旋转屏幕等）
  uni.onWindowResize(() => {
    lastIdxForDrag = -1 // 清空拖动缓存，避免使用旧坐标
    setTimeout(() => {
      updateCharRects()
    }, 300)
  })
})

onBeforeUnmount(() => {
  uni.offWindowResize()
  clearLongPressTimer()
  if (rafHandle) {
    caf(rafHandle)
    rafHandle = 0
  }
})
</script>

<style scoped>
.article-renderer {
  width: 100%;
}

.article-container {
  position: relative;
  padding: 0;
}

.text-container {
  background-color: #fff;
  padding: 10rpx 0;
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y; /* 允许纵向滚动 */
  -webkit-touch-callout: none;
  -webkit-user-drag: none;
  line-height: normal;
}

/* 选择中禁用滚动，让手势更稳定 */
.text-container.selecting {
  touch-action: none;
}

/* 触摸拦截层：选择态时彻底阻止滚动（App 端） */
.touch-blocker {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 9998;
  background: transparent;
  pointer-events: auto;
}

.paragraph-wrapper {
  display: block;
  margin: 30rpx 0;
  text-align: justify;
  text-indent: 2em; /* 首行缩进（基于下面的 font-size 计算）*/
  line-height: 1.7;
  word-break: normal;
  font-size: 32rpx; /* 设置字体大小，用于计算 text-indent */
}

/* 首行缩进改为使用 text-indent 实现，不再需要伪元素 */
.paragraph-wrapper::before {
  content: none;
}

.paragraph-wrapper:first-child {
  margin-top: 30rpx;
}

.paragraph-wrapper:last-child {
  margin-bottom: 60rpx;
}

/* 词级token容器：改为内联元素，参与文本两端对齐 */
.word-token,
.sep-token {
  display: inline;
  white-space: nowrap; /* 词内不换行 */
  font-size: 0; /* 消除token之间的间隙，内部char-item会重新设置字体大小 */
}

.char-item {
  font-family: "Times New Roman", Times, serif;
  font-size: 32rpx;
  color: #333;
  line-height: 1.8;
  white-space: normal; /* 允许正常换行，配合两端对齐 */
  user-select: none;
  -webkit-user-select: none;
  pointer-events: auto;
  touch-action: auto; /* 交给容器控制 */
  -webkit-touch-callout: none;
  transition: background-color 0.2s;
  margin: 0;
  padding: 0;
  letter-spacing: 0;
}

/* 选中状态 */
.char-selected {
  background-color: #bbdefb;
  color: #1976d2;
  border-radius: 4rpx;
}

/* 高亮状态 */
.char-highlighted {
  background-color: rgba(255, 193, 7, 0.3);
  border-radius: 2px;
  border-bottom: 2px solid #f59e0b;
}

/* 选择工具栏 */
.selection-toolbar {
  position: absolute;
  z-index: 10000;
  display: flex;
  gap: 6px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  padding: 4px;
}

.toolbar-btn {
  border: none;
  border-radius: 4px;
  padding: 6px 10px;
  font-size: 12px;
}

.explain-btn { 
  background: #3b82f6; 
  color: #fff; 
}

.mark-btn { 
  background: #f59e0b; 
  color: #fff; 
}

/* 删除标注气泡 */
.ann-delete-pop {
  position: absolute;
  z-index: 10001;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  padding: 4px;
}

.del-btn {
  background: #ef4444;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 6px 10px;
  font-size: 12px;
}

/* 翻译样式（使用伪元素） */
.show-translation .paragraph-wrapper[data-translation]::after {
  content: attr(data-translation);
  display: block;
  color: #555;
  background-color: #f8f9fa;
  border-left: 3px solid #007aff;
  padding: 0.5em 1em;
  margin-top: 0.5em;
  margin-bottom: 1em;
  white-space: pre-wrap;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-size: 28rpx;
  text-indent: 0;
  text-align: left;
  line-height: 1.5;
  border-radius: 4px;
  width: 100%;
  box-sizing: border-box; /* 让 padding 和 border 包含在 width 内 */
}

.no-content {
  padding: 20px;
  text-align: center;
  color: #666;
}

.debug-info {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: #999;
  word-break: break-all;
}
</style>
