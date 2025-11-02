/**
 * Markdown 工具模块
 * 将 Markdown 文本转换为 HTML，然后解析为 rich-text 的 nodes 格式
 * 适配 uni-app App/Harmony 环境，支持流式输出
 */

import parseHtml from './html-parser.js'

/**
 * 将 Markdown 转换为 HTML
 * 支持常见的 Markdown 语法
 * @param {string} content - Markdown 文本
 * @returns {string} HTML 字符串
 */
export function markdownToHtml(content) {
  if (!content) return ''
  
  let text = typeof content === 'string' ? content : String(content)
  
  // 转义 HTML 标签（防止注入）
  text = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  
  // 1. 处理代码块（需要先处理，避免与其他语法冲突）
  // 格式：```language\ncode\n```
  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    const langClass = lang ? ` class="language-${lang}"` : ''
    return `<pre${langClass}><code>${code.trim()}</code></pre>`
  })
  
  // 2. 处理标题
  // # H1 到 ###### H6
  text = text.replace(/^######\s+(.+)$/gm, '<h6>$1</h6>')
  text = text.replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>')
  text = text.replace(/^####\s+(.+)$/gm, '<h4>$1</h4>')
  text = text.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
  text = text.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
  text = text.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
  
  // 3. 处理列表
  // 无序列表：- item 或 * item
  text = text.replace(/^\s*[-*]\s+(.+)$/gm, '<li>$1</li>')
  // 有序列表：1. item
  text = text.replace(/^\s*\d+\.\s+(.+)$/gm, '<li>$1</li>')
  
  // 包装连续的 <li> 为 <ul>
  text = text.replace(/(<li>.*?<\/li>\n?)+/g, (match) => {
    return `<ul>${match}</ul>`
  })
  
  // 4. 处理引用
  // > quote
  text = text.replace(/^>\s+(.+)$/gm, '<blockquote>$1</blockquote>')
  
  // 5. 处理水平线
  // --- 或 ***
  text = text.replace(/^[-*]{3,}$/gm, '<hr>')
  
  // 6. 处理粗体和斜体
  // **bold** 或 __bold__
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/__(.+?)__/g, '<strong>$1</strong>')
  
  // *italic* 或 _italic_ (注意要在粗体之后处理)
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>')
  text = text.replace(/_(.+?)_/g, '<em>$1</em>')
  
  // 7. 处理删除线
  // ~~strikethrough~~
  text = text.replace(/~~(.+?)~~/g, '<del>$1</del>')
  
  // 8. 处理行内代码
  // `code`
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>')
  
  // 9. 处理链接
  // [text](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  
  // 10. 处理图片
  // ![alt](url)
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
  
  // 11. 处理换行和段落
  // 双换行 = 段落分隔
  text = text.replace(/\n\n+/g, '</p><p>')
  // 单换行 = <br>
  text = text.replace(/\n/g, '<br>')
  
  // 包装段落（如果有段落分隔）
  if (text.includes('</p><p>')) {
    text = '<p>' + text + '</p>'
  }
  
  return text
}

/**
 * 将 Markdown 转换为 rich-text 的 nodes 格式
 * @param {string} content - Markdown 文本
 * @returns {Array} rich-text nodes 数组
 */
export function markdownToNodes(content) {
  if (!content) return []
  
  try {
    // 1. Markdown -> HTML
    const html = markdownToHtml(content)
    
    // 2. HTML -> rich-text nodes
    const nodes = parseHtml(html)
    
    return nodes
  } catch (error) {
    console.error('Markdown to nodes conversion failed:', error)
    // 降级：返回纯文本节点
    return [{
      type: 'text',
      text: String(content)
    }]
  }
}

/**
 * 简化版 Markdown 渲染（仅基础语法，更轻量）
 * 适用于只需要粗体、斜体、代码的简单场景
 * @param {string} content - Markdown 文本
 * @returns {string} HTML 字符串
 */
export function markdownToHtmlSimple(content) {
  if (!content) return ''
  
  let text = typeof content === 'string' ? content : String(content)
  
  // 转义 HTML
  text = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  
  // 基础语法
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')  // 粗体
    .replace(/\*(.+?)\*/g, '<em>$1</em>')              // 斜体
    .replace(/`([^`]+)`/g, '<code>$1</code>')          // 行内代码
    .replace(/\n/g, '<br>')                             // 换行
}

