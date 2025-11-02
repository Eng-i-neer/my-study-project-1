const axios = require('axios')

const apiKey = process.env.ARK_API_KEY || 'adba3110-b06f-4606-98e4-e3c44ea9978a'
const baseUrl = 'https://ark.cn-beijing.volces.com/api/v3'
const modelId = process.env.DOUBAO_MODEL_ID || 'doubao-seed-1-6-250615'

function getPrompt(mode, text, context) {
  if (mode === 'chinese') {
    return {
      system: '你是一个专业的英语语言导师，擅长用中文为用户深入浅出地解释英文单词或短语。请根据上下文，简洁明了地解释词汇的含义和用法。',
      user: `上下文："""${context}"""\n\n请解释其中的单词或短语："""${text}"""`
    }
  }
  return {
    system: 'You are a professional English language tutor. Based on the context provided, explain the selected word or phrase clearly and concisely.',
    user: `Context: """${context}"""\n\nPlease explain the following word or phrase: """${text}"""`
  }
}

module.exports = function attachExplainWSS(wss) {
  wss.on('connection', (ws) => {
    console.log('🔌 WebSocket client connected for explanation streaming')
    let abortUpstream = null
    let heartbeat = null

    ws.on('message', async (raw) => {
      let payload = {}
      try { 
        payload = JSON.parse(String(raw)) 
      } catch (e) {
        console.error('❌ WebSocket received invalid JSON:', e.message)
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }))
        ws.close()
        return
      }

      const { selectedText, contextText, mode = 'chinese' } = payload || {}
      if (!selectedText || !contextText) {
        console.error('❌ WebSocket missing required params:', { selectedText: !!selectedText, contextText: !!contextText })
        ws.send(JSON.stringify({ type: 'error', message: 'Missing selectedText or contextText' }))
        ws.close()
        return
      }

      console.log(`🚀 WebSocket streaming explanation for "${selectedText}" in ${mode} mode`)

      // 心跳，防止代理/容器断流
      heartbeat = setInterval(() => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }))
        }
      }, 10000)

      const prompt = getPrompt(mode, selectedText, contextText)

      try {
        const controller = new AbortController()
        abortUpstream = () => controller.abort()

        const resp = await axios.post(`${baseUrl}/chat/completions`, {
          model: modelId,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user }
          ],
          stream: true,
          thinking: { type: 'disabled' },
          temperature: 0.3,
          max_tokens: 1000
        }, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          responseType: 'stream',
          timeout: 30000,
          signal: controller.signal
        })

        let buffer = ''
        resp.data.on('data', (chunk) => {
          buffer += chunk.toString('utf8')
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          
          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed.startsWith('data: ')) continue
            const data = trimmed.slice(6).trim()
            if (!data) continue
            
            if (data === '[DONE]') {
              console.log('✅ WebSocket streaming completed')
              if (ws.readyState === ws.OPEN) {
                ws.send(JSON.stringify({ type: 'done' }))
              }
              ws.close()
              return
            }
            
            try {
              const json = JSON.parse(data)
              if (json.type === 'error') {
                console.error('❌ Upstream API error:', json.message)
                if (ws.readyState === ws.OPEN) {
                  ws.send(JSON.stringify({ type: 'error', message: json.message }))
                }
                ws.close()
                return
              }
              
              const delta = json?.choices?.[0]?.delta?.content
              if (delta && ws.readyState === ws.OPEN) {
                ws.send(JSON.stringify({ type: 'chunk', content: delta }))
              } else if (json?.content && ws.readyState === ws.OPEN) {
                ws.send(JSON.stringify({ type: 'chunk', content: json.content }))
              }
            } catch (parseError) {
              // 忽略不完整的JSON片段
              console.warn('⚠️ Failed to parse streaming data:', parseError.message)
            }
          }
        })

        resp.data.on('end', () => {
          console.log('✅ WebSocket upstream ended')
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'done' }))
          }
          ws.close()
        })

        resp.data.on('error', (err) => {
          console.error('❌ WebSocket upstream error:', err.message)
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: err.message }))
          }
          ws.close()
        })

      } catch (e) {
        console.error('❌ WebSocket request failed:', e.message)
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: 'error', message: e.message }))
        }
        ws.close()
      }
    })

    const cleanup = () => {
      if (heartbeat) {
        clearInterval(heartbeat)
        heartbeat = null
      }
      if (abortUpstream) {
        try { 
          abortUpstream() 
        } catch (_) {}
        abortUpstream = null
      }
    }

    ws.on('close', () => {
      console.log('🔌 WebSocket client disconnected')
      cleanup()
    })

    ws.on('error', (err) => {
      console.error('❌ WebSocket error:', err.message)
      cleanup()
    })
  })
}
