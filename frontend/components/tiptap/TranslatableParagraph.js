// components/tiptap/TranslatableParagraph.js
import { Node, mergeAttributes } from '@tiptap/core'

export const TranslatableParagraph = Node.create({
  name: 'paragraph', // 覆盖默认段落

  group: 'block',
  content: 'inline*',

  addAttributes() {
    return {
      chinese_translation: {
        default: null,
        parseHTML: element => element.getAttribute('data-translation'),
        renderHTML: attributes => {
          if (!attributes.chinese_translation) return {}
          return { 'data-translation': attributes.chinese_translation }
        },
      },
    }
  },

  parseHTML() {
    return [{ tag: 'p' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'p',
      mergeAttributes(HTMLAttributes, { class: 'english-paragraph tiptap-content' }),
      0,
    ]
  },
})

export default TranslatableParagraph
