const axios = require('axios');

// 从环境变量中获取配置
const apiKey = process.env.ARK_API_KEY || 'adba3110-b06f-4606-98e4-e3c44ea9978a';
const baseUrl = 'https://ark.cn-beijing.volces.com/api/v3';
const modelId = process.env.DOUBAO_MODEL_ID || 'doubao-seed-1-6-250615';



// 构建不同模式下的 Prompt
const getPrompt = (mode, text, context) => {
    if (mode === 'chinese') {
        return {
            system: `你是一个专业的英语语言导师，擅长用中文为用户深入浅出地解释英文单词或短语。请根据上下文，简洁明了地解释词汇的含义和用法。`,
            user: `上下文："""${context}"""\n\n请解释其中的单词或短语："""${text}"""`
        };
    } else {
        return {
            system: `You are a professional English language tutor. Based on the context provided, explain the selected word or phrase clearly and concisely.`,
            user: `Context: """${context}"""\n\nPlease explain the following word or phrase: """${text}"""`
        };
    }
};

// 构建翻译任务的 Prompt
const getTranslationPrompt = (context, targetText) => {
    return {
        system: `你是一个专业的英中翻译专家。请将提供的英文上下文翻译成中文，并对其中的指定文本进行特殊标记。

请遵循以下要求：
1. 提供准确、流畅的中文翻译
2. 对指定的目标文本用 <mark></mark> 标签进行标记，目标文本也要翻译成中文，并且要将它放在原本英文上下文所在的位置
3. 翻译要符合中文表达习惯，准确传达原文含义
4. 只返回翻译结果，不要添加任何解释或说明`,
        user: `请翻译以下英文上下文，并用 <mark></mark> 标签标记这个英文文本："${targetText}"，并将这个文本也翻译成中文，并且要将它放在原本英文上下文所在的位置，可以稍微改变语序

上下文：
"""${context}"""

请直接返回翻译结果：`
    };
};

/**
 * 获取上下文翻译（用于 FSRS 卡片生成）
 */
const getContextTranslation = async (context, targetText) => {
    try {
        console.log(`正在翻译上下文，目标句子: "${targetText}"`);
        
        const prompt = getTranslationPrompt(context, targetText);
        
        const response = await axios.post(`${baseUrl}/chat/completions`, {
            model: modelId,
            messages: [
                { role: 'system', content: prompt.system },
                { role: 'user', content: prompt.user }
            ],
            stream: false, // 不使用流式，因为需要完整结果
            thinking: {
                type: 'enabled'
            },
            temperature: 0.1, // 更低的随机性，确保翻译准确性
            max_tokens: 2000
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 90000
        });

        const translation = response.data.choices[0]?.message?.content?.trim();
        
        if (!translation) {
            throw new Error('翻译结果为空');
        }

        console.log('翻译完成');
        return translation;
        
    } catch (error) {
        console.error('调用翻译API失败:', error.response ? error.response.data : error.message);
        throw new Error('翻译服务暂时不可用');
    }
};

exports.getExplanation = async (req, res) => {
    const { selectedText, contextText, mode } = req.body;

    // 参数验证
    if (!selectedText || !contextText || !mode) {
        return res.status(400).json({ 
            success: false, 
            message: '缺少必要参数：selectedText, contextText, mode' 
        });
    }

    if (!['chinese', 'english'].includes(mode)) {
        return res.status(400).json({ 
            success: false, 
            message: 'mode 参数必须是 chinese 或 english' 
        });
    }

    // 检查环境变量配置
    if (!apiKey || !modelId) {
        console.error('缺少必要的环境变量配置');
        return res.status(500).json({ 
            success: false, 
            message: '服务配置错误，请联系管理员' 
        });
    }

    const prompt = getPrompt(mode, selectedText, contextText);

    try {
        console.log(`正在为文本 "${selectedText}" 获取${mode === 'chinese' ? '中文' : '英文'}解释...`);
        
        const response = await axios.post(`${baseUrl}/chat/completions`, {
            model: modelId,
            messages: [
                { role: 'system', content: prompt.system },
                { role: 'user', content: prompt.user }
            ],
            stream: true, // 启用流式返回
            thinking: {
                type: 'disabled' // 关闭深度思考模式，提高响应速度
            },
            temperature: 0.3, // 降低随机性，提高解释的准确性
            max_tokens: 1000
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 30000, // 30秒超时
            responseType: 'stream' // 接收流式数据
        });

        // 设置SSE响应头并尽量关闭中间层缓冲
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Cache-Control',
            'X-Accel-Buffering': 'no' // nginx禁用缓冲
        });
        
        // 立即发送响应头，减少缓冲延迟
        if (typeof res.flushHeaders === 'function') {
            res.flushHeaders();
        }

        // 心跳，防止链路或中间层长时间不刷新
        const heartbeat = setInterval(() => {
            try {
                res.write(':\n\n'); // SSE心跳包（注释行）
            } catch (e) {
                // 客户端已断开，停止心跳
                clearInterval(heartbeat);
            }
        }, 1000); // 每秒1次心跳

        // 透传下游流
        response.data.pipe(res);

        response.data.on('end', () => {
            clearInterval(heartbeat);
            console.log('流式响应结束');
            if (!res.destroyed) {
                res.end();
            }
        });

        response.data.on('error', (error) => {
            clearInterval(heartbeat);
            console.error('来自豆包API的流错误:', error);
            try {
                res.write(`data: ${JSON.stringify({ type: 'error', message: '上游流错误' })}\n\n`);
            } catch (e) {
                // 客户端已断开
            }
            if (!res.destroyed) {
                res.end();
            }
        });

        // 客户端断开连接时清理资源
        res.on('close', () => {
            clearInterval(heartbeat);
            try {
                response.data.destroy();
            } catch (e) {
                // 忽略清理错误
            }
        });

    } catch (error) {
        console.error('调用大模型API失败:', error.response ? error.response.data : error.message);
        
        let errorMessage = '获取解释失败，请稍后再试';
        
        if (error.code === 'ECONNABORTED') {
            errorMessage = '请求超时，请稍后再试';
        } else if (error.response) {
            const status = error.response.status;
            if (status === 401) {
                errorMessage = 'API认证失败，请检查配置';
            } else if (status === 429) {
                errorMessage = 'API调用频率过高，请稍后再试';
            } else if (status >= 500) {
                errorMessage = 'API服务暂时不可用，请稍后再试';
            }
        }
        
        // 流式返回的错误处理
        try {
            if (!res.headersSent) {
                res.writeHead(200, {
                    'Content-Type': 'text/plain; charset=utf-8',
                    'Cache-Control': 'no-cache',
                    'Connection': 'keep-alive',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Cache-Control'
                });
            }
            
            const errorResult = {
                type: 'error',
                success: false,
                message: errorMessage,
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            };
            
            res.write(`data: ${JSON.stringify(errorResult)}\n\n`);
            res.end();
        } catch (writeError) {
            console.error('写入错误响应失败:', writeError);
            // 如果流式写入失败，尝试传统的JSON响应
            if (!res.headersSent) {
                res.status(500).json({ 
                    success: false, 
                    message: errorMessage,
                    error: process.env.NODE_ENV === 'development' ? error.message : undefined
                });
            }
        }
    }
};

/**
 * 非流式解释接口（适用于移动端等不支持流式的环境）
 */
exports.getExplanationOnce = async (req, res) => {
    const { selectedText, contextText, mode } = req.body;

    // 参数验证
    if (!selectedText || !contextText || !mode) {
        return res.status(400).json({ 
            success: false, 
            message: '缺少必要参数：selectedText, contextText, mode' 
        });
    }

    if (!['chinese', 'english'].includes(mode)) {
        return res.status(400).json({ 
            success: false, 
            message: 'mode 参数必须是 chinese 或 english' 
        });
    }

    // 检查环境变量配置
    if (!apiKey || !modelId) {
        console.error('缺少必要的环境变量配置');
        return res.status(500).json({ 
            success: false, 
            message: '服务配置错误，请联系管理员' 
        });
    }

    const prompt = getPrompt(mode, selectedText, contextText);

    try {
        console.log(`正在为文本 "${selectedText}" 获取${mode === 'chinese' ? '中文' : '英文'}解释（非流式）...`);
        
        const response = await axios.post(`${baseUrl}/chat/completions`, {
            model: modelId,
            messages: [
                { role: 'system', content: prompt.system },
                { role: 'user', content: prompt.user }
            ],
            stream: false, // 非流式返回
            thinking: {
                type: 'disabled'
            },
            temperature: 0.3,
            max_tokens: 1000
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 30000
        });

        const content = response.data?.choices?.[0]?.message?.content?.trim();
        
        if (!content) {
            throw new Error('解释结果为空');
        }

        console.log('非流式解释获取成功');
        
        return res.json({
            success: true,
            data: content
        });

    } catch (error) {
        console.error('调用大模型API失败（非流式）:', error.response ? error.response.data : error.message);
        
        let errorMessage = '获取解释失败，请稍后再试';
        
        if (error.code === 'ECONNABORTED') {
            errorMessage = '请求超时，请稍后再试';
        } else if (error.response) {
            const status = error.response.status;
            if (status === 401) {
                errorMessage = 'API认证失败，请检查配置';
            } else if (status === 429) {
                errorMessage = 'API调用频率过高，请稍后再试';
            } else if (status >= 500) {
                errorMessage = 'API服务暂时不可用，请稍后再试';
            }
        }
        
        return res.status(500).json({
            success: false,
            message: errorMessage,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// 导出翻译函数供其他模块使用
module.exports = {
    getExplanation: exports.getExplanation,
    getExplanationOnce: exports.getExplanationOnce,
    getContextTranslation
};