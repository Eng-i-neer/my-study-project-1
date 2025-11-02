import { defineStore } from 'pinia'
import { articlesApi } from '@/common/api.js'

export const useArticlesStore = defineStore('articles', {
  state: () => ({
    // 层级分类数据，从后端获取
    hierarchicalCategories: [],
    // 兼容性：保留原有的扁平化分类结构（用于向后兼容）
    categories: [],
    allArticles: [], // 所有文章的平面列表
    currentArticle: null, // 当前正在阅读的文章
    loading: false,
    error: null
  }),

  getters: {
    // 获取指定分类和年份的文章
    getArticlesByCategory: (state) => (categoryKey, year = null) => {
      const articles = state.allArticles.filter(article => article.categoryKey === categoryKey)
      if (year) {
        return articles.filter(article => article.year === year)
      }
      return articles
    },
    
    // 根据ID获取文章
    getArticleById: (state) => (id) => {
      return state.allArticles.find(article => String(article.id) === String(id))
    },

    // 获取侧边栏结构数据（层级版本）
    sidebarStructure: (state) => {
      return state.hierarchicalCategories.map(rootCategory => ({
        id: rootCategory.id,
        title: rootCategory.description,
        categoryKey: rootCategory.name,
        children: rootCategory.children?.map(childCategory => ({
          id: childCategory.id,
          title: childCategory.description,
          categoryKey: childCategory.name,
          sortOrder: childCategory.sortOrder,
          articles: childCategory.articles?.sort((a, b) => {
            // 优先按 textNo 排序，如果没有则按标题中的数字排序
            if (a.textNo && b.textNo) {
              return a.textNo - b.textNo
            }
            const numA = parseInt(a.title.match(/Text(\d+)/)?.[1] || 0)
            const numB = parseInt(b.title.match(/Text(\d+)/)?.[1] || 0)
            return numA - numB
          }) || []
        })).sort((a, b) => a.sortOrder - b.sortOrder) || []
      }))
    }
  },

  actions: {
    // 获取所有分类数据（层级结构）
    async fetchCategories() {
      this.loading = true
      this.error = null
      
      try {
        const response = await articlesApi.getCategories()
        // 后端返回 { success: true, data: [...] }
        this.hierarchicalCategories = response.data?.data || []
      } catch (error) {
        this.error = error.message
        console.error('获取分类失败:', error)
        // 如果获取失败，保持空数组，前端会显示加载状态或错误信息
        this.hierarchicalCategories = []
      } finally {
        this.loading = false
      }
    },

    // 获取所有文章并构建侧边栏结构
    async fetchAllArticles() {
      this.loading = true
      this.error = null
      
      try {
        const response = await articlesApi.getArticles()
        // 后端返回格式: {success: true, data: [...]}
        this.allArticles = response.data?.data || []
        
        return this.allArticles
      } catch (error) {
        console.warn('从API获取文章失败，使用模拟数据:', error)
        
        // 使用模拟数据
        this.allArticles = this.generateMockArticles()
        
        return this.allArticles
      } finally {
        this.loading = false
      }
    },

    // 生成模拟文章数据
    generateMockArticles() {
      const mockArticles = []
      const categories = ['pg_eng1', 'pg_eng2']
      const years = [2005, 2006, 2007, 2008, 2009, 2010]
      const texts = [1, 2, 3, 4]
      
      categories.forEach(categoryKey => {
        const categoryName = categoryKey === 'pg_eng1' ? '英语一' : '英语二'
        
        years.forEach(year => {
          texts.forEach(textNum => {
            const id = `${categoryKey}_${year}_text${textNum}`
            mockArticles.push({
              id,
              title: `${year}${categoryName} - Text${textNum}`,
              categoryKey,
              year,
              englishText: this.generateMockEnglishText(textNum),
              chineseText: this.generateMockChineseText(textNum),
              questions: this.generateMockQuestions(id, textNum)
            })
          })
        })
      })
      
      return mockArticles
    },

    // 生成模拟英文文本
    generateMockEnglishText(textNum) {
      const sampleTexts = [
        `Everybody loves a fat pay rise. Yet pleasure at your own can vanish if you learn that a colleague has been given a bigger one. Indeed, if he has a reputation for slacking, you might even be outraged. Such behaviour is regarded as "all too human", with the underlying assumption that other animals would not be capable of this finely developed sense of grievance. But a study by Sarah Brosnan and Frans de Waal of Emory University in Atlanta, Georgia, which has just been published in Nature, suggests that it is all too monkey, as well.

The researchers studied the behaviour of female brown capuchin monkeys. They look cute. They are good-natured, co-operative creatures, and they share their food readily. Above all, like their female human counterparts, they tend to pay much closer attention to the value of "goods and services" than males.

Such characteristics make them perfect candidates for Dr. Brosnan's and Dr. de Waal's study. The researchers spent two years teaching their monkeys to exchange tokens for food. Normally, the monkeys were happy enough to exchange pieces of rock for slices of cucumber. However, when two monkeys were placed in separate but adjoining chambers, so that each could observe what the other was getting in return for its rock, their behaviour became markedly different.`,
        
        `The latest survey conducted by a leading research institute shows that environmental concerns are becoming increasingly important to consumers worldwide. Climate change, pollution, and resource depletion are no longer abstract concepts but pressing realities that affect daily life. Companies are responding by adopting more sustainable practices and developing eco-friendly products.

However, the transition to sustainability is not without challenges. Many businesses struggle to balance profitability with environmental responsibility. The initial costs of implementing green technologies can be substantial, and the return on investment may not be immediately apparent. Despite these obstacles, forward-thinking companies are finding innovative ways to reduce their environmental footprint while maintaining competitive advantage.

Consumer behavior is also evolving. More people are willing to pay premium prices for products that align with their environmental values. This shift in purchasing patterns is driving demand for sustainable alternatives across various industries, from fashion to food production.`,
        
        `The digital revolution has fundamentally transformed how we communicate, work, and live. Social media platforms have connected billions of people across the globe, creating unprecedented opportunities for information sharing and cultural exchange. However, this connectivity comes with both benefits and drawbacks that society is still learning to navigate.

On the positive side, digital technologies have democratized access to information and education. Online learning platforms allow students from remote areas to access high-quality educational content. Small businesses can reach global markets through e-commerce platforms. Healthcare services can be delivered remotely to underserved communities.

Yet concerns about privacy, misinformation, and digital addiction are growing. The constant stream of information can be overwhelming, and the line between online and offline life has become increasingly blurred. As we continue to integrate technology into every aspect of our lives, finding the right balance becomes crucial.`,
        
        `Recent advances in artificial intelligence and machine learning are reshaping industries and creating new possibilities for innovation. From autonomous vehicles to personalized medicine, AI applications are becoming more sophisticated and widespread. These technologies promise to solve complex problems and improve quality of life in numerous ways.

The healthcare sector, in particular, stands to benefit significantly from AI integration. Machine learning algorithms can analyze medical images with remarkable accuracy, potentially detecting diseases earlier than human doctors. Drug discovery processes are being accelerated through AI-powered research, reducing the time and cost required to bring new treatments to market.

However, the rapid advancement of AI also raises important ethical and societal questions. Issues of job displacement, algorithmic bias, and the concentration of technological power in the hands of a few companies need careful consideration. As AI becomes more prevalent, establishing appropriate governance frameworks becomes increasingly important.`
      ]
      
      return sampleTexts[textNum - 1] || sampleTexts[0]
    },

    // 生成模拟中文翻译
    generateMockChineseText(textNum) {
      const sampleTranslations = [
        `每个人都喜欢大幅加薪。然而，如果你得知同事加薪更多，你对自己加薪的喜悦感可能会消失。实际上，如果这位同事以懒散著称，你甚至会感到愤怒。这种行为被认为是"人之常情"，其潜在假设是其他动物不会有这种高度发展的委屈感。然而，佐治亚州亚特兰大市埃默里大学的Sarah Brosnan和Frans de Waal的一项研究（刚刚发表在《自然》杂志上）表明，这也是猴子的天性。

研究人员研究了雌性棕色卷尾猴的行为。它们看起来很可爱。它们性情温和，合作性强，乐于分享食物。最重要的是，与雌性人类一样，它们比雄性更倾向于密切关注"商品和服务"的价值。

这些特征使它们成为Brosnan博士和de Waal博士研究的理想对象。研究人员花了两年时间教这些猴子用代币换取食物。通常，猴子们很乐意用石头换取黄瓜片。然而，当两只猴子被放置在相邻但分开的房间里，以便每只猴子都能观察到对方用石头换取了什么时，它们的行为发生了显著变化。`,
        
        `一家领先研究机构进行的最新调查显示，环境问题正日益成为全球消费者关注的重要议题。气候变化、污染和资源枯竭不再是抽象概念，而是影响日常生活的紧迫现实。企业正通过采用更可持续的做法和开发环保产品来应对这一趋势。

然而，向可持续发展的转型并非没有挑战。许多企业难以在盈利能力和环境责任之间取得平衡。实施绿色技术的初始成本可能很高，投资回报可能不会立即显现。尽管存在这些障碍，有远见的公司正在寻找创新方法，在保持竞争优势的同时减少环境足迹。

消费者行为也在发生变化。越来越多的人愿意为符合其环境价值观的产品支付溢价。这种购买模式的转变正在推动对各行各业可持续替代品的需求，从时尚到食品生产。`,
        
        `数字革命从根本上改变了我们的沟通、工作和生活方式。社交媒体平台连接了全球数十亿人，为信息共享和文化交流创造了前所未有的机会。然而，这种连通性既有好处也有坏处，社会仍在学习如何应对。

从积极的方面来看，数字技术使信息和教育的获取民主化。在线学习平台允许偏远地区的学生获得高质量的教育内容。小企业可以通过电子商务平台接触全球市场。医疗服务可以远程提供给服务不足的社区。

然而，对隐私、虚假信息和数字成瘾的担忧正在增长。持续的信息流可能令人不知所措，线上和线下生活之间的界限变得越来越模糊。随着我们继续将技术融入生活的各个方面，找到正确的平衡变得至关重要。`,
        
        `人工智能和机器学习的最新进展正在重塑各行各业，为创新创造新的可能性。从自动驾驶汽车到个性化医疗，人工智能应用正变得更加复杂和广泛。这些技术承诺以多种方式解决复杂问题并改善生活质量。

医疗行业尤其有望从人工智能集成中受益匪浅。机器学习算法可以以惊人的准确性分析医学图像，可能比人类医生更早地检测疾病。通过人工智能驱动的研究，药物发现过程正在加速，减少了将新治疗方法推向市场所需的时间和成本。

然而，人工智能的快速发展也提出了重要的伦理和社会问题。工作岗位流失、算法偏见以及技术力量集中在少数公司手中等问题需要仔细考虑。随着人工智能变得更加普及，建立适当的治理框架变得越来越重要。`
      ]
      
      return sampleTranslations[textNum - 1] || sampleTranslations[0]
    },

    // 生成模拟测验题目
    generateMockQuestions(articleId, textNum) {
      const baseQuestions = [
        {
          id: `${articleId}_q1`,
          text: 'What is the main topic discussed in this passage?',
          options: [
            { id: 'a', text: 'The primary theme of the text' },
            { id: 'b', text: 'A secondary issue mentioned' },
            { id: 'c', text: 'An unrelated topic' },
            { id: 'd', text: 'A minor detail' }
          ],
          correctAnswer: 'a',
          explanation: 'The question asks about the main topic, which is the primary theme of the passage.',
          questionType: '主旨大意题'
        },
        {
          id: `${articleId}_q2`,
          text: 'According to the passage, what can we infer about the subject?',
          options: [
            { id: 'a', text: 'It is completely understood' },
            { id: 'b', text: 'It requires further research' },
            { id: 'c', text: 'It is irrelevant to the discussion' },
            { id: 'd', text: 'It has been solved completely' }
          ],
          correctAnswer: 'b',
          explanation: 'The passage suggests that more research is needed to fully understand the subject.',
          questionType: '推理判断题'
        },
        {
          id: `${articleId}_q3`,
          text: 'The author\'s attitude towards the topic can be described as:',
          options: [
            { id: 'a', text: 'Highly critical' },
            { id: 'b', text: 'Completely supportive' },
            { id: 'c', text: 'Objective and analytical' },
            { id: 'd', text: 'Dismissive and uninterested' }
          ],
          correctAnswer: 'c',
          explanation: 'The author presents the information in an objective and analytical manner.',
          questionType: '态度题'
        },
        {
          id: `${articleId}_q4`,
          text: 'Which of the following best summarizes the passage?',
          options: [
            { id: 'a', text: 'A comprehensive overview of the topic' },
            { id: 'b', text: 'A detailed technical analysis' },
            { id: 'c', text: 'A personal opinion piece' },
            { id: 'd', text: 'A historical account' }
          ],
          correctAnswer: 'a',
          explanation: 'The passage provides a comprehensive overview of the topic being discussed.',
          questionType: '概括总结题'
        },
        {
          id: `${articleId}_q5`,
          text: 'What does the passage suggest about future developments?',
          options: [
            { id: 'a', text: 'They are unlikely to occur' },
            { id: 'b', text: 'They will happen very quickly' },
            { id: 'c', text: 'They require careful consideration' },
            { id: 'd', text: 'They are not worth pursuing' }
          ],
          correctAnswer: 'c',
          explanation: 'The passage indicates that future developments require careful consideration.',
          questionType: '细节理解题'
        }
      ]
      
      return baseQuestions
    },

    // 获取指定文章的详细信息
    async fetchArticle(id) {
      this.loading = true
      this.error = null
      
      try {
        // 首先检查本地是否已有该文章的完整数据
        let article = this.getArticleById(id)
        
        // 检查文章是否包含完整内容（content, questions）
        const hasCompleteContent = article && 
          article.content && 
          article.questions && 
          article.questions.length > 0
        
        if (!hasCompleteContent) {
          // 从API获取完整的文章内容
          const response = await articlesApi.getArticle(id)
          const fullArticle = response.data?.data || response.data
          
          if (fullArticle) {
            // 更新或添加到本地文章列表
            const existingIndex = this.allArticles.findIndex(a => a.id === fullArticle.id)
            if (existingIndex >= 0) {
              // 更新现有文章的完整数据
              this.allArticles[existingIndex] = fullArticle
            } else {
              // 添加新文章
              this.allArticles.push(fullArticle)
            }
            article = fullArticle
          }
        }
        
        this.currentArticle = article
        return article
      } catch (error) {
        this.error = error.message
        console.error('获取文章失败:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    // 设置当前文章（用于从本地数据切换）
    setCurrentArticle(article) {
      this.currentArticle = article
    },

    // 清除当前文章
    clearCurrentArticle() {
      this.currentArticle = null
    },

    // 清除错误信息
    clearError() {
      this.error = null
    },

    // 初始化store（应用启动时调用）
    async initialize() {
      // 如果已经有数据或正在加载中，直接返回
      if (this.allArticles.length > 0 || this.loading) {
        return this.allArticles
      }
      
      try {
        // 并行拉取分类与文章
        await Promise.all([
          this.fetchCategories(),
          this.fetchAllArticles()
        ])
        console.log('文章数据初始化完成，共加载', this.allArticles.length, '篇文章')
        console.log('分类数据初始化完成，共加载', this.hierarchicalCategories.length, '个根分类')
        return this.allArticles
      } catch (error) {
        console.error('文章数据初始化失败:', error)
        // 即使初始化失败，也不阻止应用启动
        return this.allArticles
      }
    }
  }
})
