/**
 * 从 TipTap JSON content 中提取文本内容的工具函数
 */

/**
 * 从 TipTap JSON 提取英文段落、中文段落、英文全文
 * @param {Object|string} contentJson - TipTap JSON 内容
 * @returns {Object} 包含各种文本格式的对象
 */
function extractFromContent(contentJson) {
  if (!contentJson) {
    return {
      englishParas: [],
      chineseParas: [],
      englishText: '',
      chineseText: '',
      englishFullText: ''
    };
  }

  const doc = typeof contentJson === 'string' ? JSON.parse(contentJson) : contentJson;
  const englishParas = [];
  const chineseParas = [];

  /**
   * 递归遍历 TipTap 文档节点
   * @param {Object} node - TipTap 节点
   */
  const walk = (node) => {
    if (!node) return;
    
    if (node.type === 'paragraph' || node.type === 'translatableParagraph') {
      // 提取段落的文本内容
      const text = extractTextFromNode(node);
      if (text.trim()) {
        englishParas.push(text.trim());
        
        // 提取中文翻译（如果存在）
        const chineseTranslation = node.attrs?.chinese_translation || null;
        chineseParas.push(chineseTranslation || '');
      }
    }
    
    // 递归处理子节点
    if (node.content && Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  };

  /**
   * 从节点中提取纯文本
   * @param {Object} node - TipTap 节点
   * @returns {string} 纯文本内容
   */
  const extractTextFromNode = (node) => {
    if (!node) return '';
    
    if (node.type === 'text') {
      return node.text || '';
    }
    
    if (node.content && Array.isArray(node.content)) {
      return node.content.map(extractTextFromNode).join('');
    }
    
    return '';
  };

  // 开始遍历文档
  walk(doc);

  // 生成各种格式的文本
  const englishText = englishParas.join('\n\n');
  const chineseText = chineseParas.filter(Boolean).join('\n\n');
  const englishFullText = englishParas.join(' ').replace(/\s+/g, ' ').trim();

  return {
    englishParas,
    chineseParas,
    englishText,
    chineseText,
    englishFullText
  };
}

/**
 * 检查文章是否包含有效内容
 * @param {Object|string} contentJson - TipTap JSON 内容
 * @returns {boolean} 是否包含有效内容
 */
function hasValidContent(contentJson) {
  if (!contentJson) return false;
  
  try {
    const { englishParas } = extractFromContent(contentJson);
    return englishParas.length > 0 && englishParas.some(para => para.trim().length > 0);
  } catch (error) {
    console.error('检查内容有效性失败:', error);
    return false;
  }
}

module.exports = {
  extractFromContent,
  hasValidContent
};

