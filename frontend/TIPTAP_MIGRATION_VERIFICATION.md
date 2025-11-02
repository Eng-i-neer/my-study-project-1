# TipTap 迁移验证指南

## 迁移完成状态
✅ 已完成将 web 端 TipTap 功能迁移到 UniApp H5 端

## 主要变更

### 1. TranslatableParagraph.js
- ✅ 改为使用 Node.create，覆盖默认段落节点
- ✅ 添加 `english-paragraph` 和 `tiptap-content` 类名
- ✅ 支持 `data-translation` 属性渲染

### 2. AnnotationExtension.js  
- ✅ 重构为使用 `updateAnnotations` 命令模式
- ✅ 兼容 `from_pos/to_pos` 和 `fromPos/toPos` 字段
- ✅ 使用 `marked-text` 类和 `data-annotation-id` 属性

### 3. ArticleRenderer.vue (H5 部分)
- ✅ 添加本地标注状态管理 (`localAnnotations`)
- ✅ 选择文本时自动更新 `selectedText` 状态
- ✅ BubbleMenu：选中文本时显示"解释"和"高亮"按钮
- ✅ 解释弹窗：点击"解释"按钮显示 `ExplanationPopup`
- ✅ 立即高亮：创建标注时本地立即显示，后端异步保存
- ✅ 上下文提取：为解释功能提供段落上下文

## 验证步骤

### 前置条件
**重要：** 只有在 **H5 平台** 下才能体验完整的 TipTap 功能。
非 H5 平台（小程序/APP）仍为降级渲染模式，无选择/标注功能。

### H5 端验证流程

1. **启动 H5 开发服务器**
   ```bash
   npm run dev:h5
   # 或者 uni-app 的 H5 编译命令
   ```

2. **打开文章详情页**
   - 访问包含文章内容的页面 (如 `/article/detail?id=123`)
   - 确认页面显示 TipTap 编辑器而非纯文本

3. **验证文本选择功能**
   - 用鼠标选中任意英文单词或句子
   - 应该看到 BubbleMenu 浮现，包含"解释"和"高亮"按钮

4. **验证解释功能**  
   - 选中文本后点击"解释"按钮
   - 应该弹出 ExplanationPopup 组件
   - 检查弹窗位置是否合理（不溢出容器）

5. **验证高亮功能**
   - 选中文本后点击"高亮"按钮  
   - 应该立即看到黄色高亮效果 (橙色下边框)
   - 确认高亮样式：`background-color: rgba(255, 193, 7, 0.3)`

6. **验证翻译显示**
   - 点击"显示翻译"按钮
   - 确认中文翻译以伪元素形式显示在段落下方
   - 翻译文本应该无法被选中（这是预期行为）

### 预期行为对比

| 功能 | Web 端 | UniApp H5 | UniApp 非H5 |
|-----|--------|-----------|-------------|
| 文本选择 | ✅ | ✅ | ❌ (降级) |
| BubbleMenu | ✅ | ✅ | ❌ | 
| 解释弹窗 | ✅ | ✅ | ❌ |
| 高亮标注 | ✅ | ✅ | ❌ |
| 立即高亮 | ✅ | ✅ | ❌ |
| 翻译显示 | ✅ | ✅ | ✅ (伪元素) |

## 故障排除

### 问题1: 选择文本后没有 BubbleMenu
**可能原因：**
- 不在 H5 平台运行
- BubbleMenu 组件导入失败
- 选择区域为空

**解决方案：**
```bash
# 确认在 H5 平台运行
npm run dev:h5

# 检查控制台是否有 TipTap 相关错误
```

### 问题2: 高亮创建后不显示
**可能原因：**
- `updateAnnotations` 命令调用失败
- CSS 样式未加载

**解决方案：**
检查浏览器控制台是否有以下日志：
```javascript
// 应该看到成功调用
editor.commands.updateAnnotations(annotations)

// 检查样式是否存在
document.querySelector('.marked-text') 
```

### 问题3: 解释弹窗位置错误
**可能原因：**
- 容器 `.editor-wrap` 不存在
- 坐标计算有误

**解决方案：**
确认编辑器容器结构：
```html
<div class="editor-wrap">
  <EditorContent :editor="editor" />
</div>
```

## 技术细节

### 关键差异点
1. **命令模式：** 使用 `editor.commands.updateAnnotations()` 而非直接操作插件状态
2. **本地状态：** 维护 `localAnnotations` 实现立即高亮反馈
3. **兼容性：** 同时支持 `from_pos/to_pos` (后端) 和 `fromPos/toPos` (前端) 格式

### 性能优化
- 标注创建采用"本地先显示，后端异步保存"模式
- 避免频繁的 DOM 重渲染
- 使用计算属性优化选择状态判断

## 下一步建议

1. **测试覆盖：** 在不同浏览器和设备上测试 H5 端功能
2. **性能监控：** 监控 TipTap 编辑器的初始化和渲染性能
3. **错误处理：** 完善网络异常时的标注创建降级策略
4. **移动端适配：** 考虑为非 H5 平台提供原生选择/标注方案

---
迁移完成日期: $(date +%Y-%m-%d)
预期测试平台: H5 (Chrome, Safari, Firefox)
