// components/tiptap/AnnotationExtension.js
import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

function createDecorations(doc, annotations) {
  const decorations = []
  ;(annotations || []).forEach(a => {
    // 兼容 from_pos/to_pos 或 fromPos/toPos
    const from = Number.isFinite(a.fromPos) ? a.fromPos : a.from_pos
    const to = Number.isFinite(a.toPos) ? a.toPos : a.to_pos
    if (Number.isFinite(from) && Number.isFinite(to) && from < to && to <= doc.content.size) {
      decorations.push(
        Decoration.inline(from, to, {
          class: 'marked-text',
          'data-annotation-id': a.id ?? '',
          title: a?.metadata?.text || '',
        })
      )
    }
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey('annotationExtension')

const AnnotationExtension = Extension.create({
  name: 'annotationExtension',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: (_, state) => ({
            decorations: DecorationSet.empty,
            annotations: [],
          }),
          apply: (tr, value, _old, newState) => {
            const incoming = tr.getMeta('annotations')
            if (incoming) {
              return {
                decorations: createDecorations(newState.doc, incoming),
                annotations: incoming,
              }
            }
            if (tr.docChanged) {
              return {
                ...value,
                decorations: value.decorations.map(tr.mapping, newState.doc),
              }
            }
            return value
          },
        },
        props: {
          decorations(state) {
            return this.getState(state).decorations
          },
        },
      }),
    ]
  },

  addCommands() {
    return {
      updateAnnotations:
        (annotations) =>
        ({ tr, dispatch }) => {
          tr.setMeta('annotations', annotations || [])
          if (dispatch) dispatch(tr)
          return true
        },
    }
  },
})

export default AnnotationExtension
