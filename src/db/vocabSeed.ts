import { db } from './database';
import type { VocabBook, VocabWord } from '../types';

function todayStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DefaultVocabBundle {
  vocabBooks: VocabBook[];
  vocabWords: VocabWord[];
}

export function generateDefaultVocabData(): DefaultVocabBundle {
  const today = todayStr(0);

  const vocabBooks: VocabBook[] = [
    {
      id: 'vbook_demo_1',
      name: '高頻精選示範單字本',
      createdAt: today,
      order: 1,
    },
  ];

  const vocabWords: VocabWord[] = [
    {
      id: 'vword_fragments',
      bookId: 'vbook_demo_1',
      word: 'fragments',
      phonetic: '/ˈfræɡmənts/',
      audioUrl: '',
      levelTag: '20級',
      partOfSpeech: 'n.',
      meaningZh: '碎片、片段',
      explanationZh:
        '原形為 fragment，常用複數形 fragments 表示玻璃、陶器破裂後的碎片，或指零星的記憶、談話片段、文章殘篇。',
      definitionEn:
        'Small parts broken off or separated from something; incomplete pieces of information or memories.',
      mainExampleEn: 'The archaeologists carefully pieced together the pottery fragments.',
      mainExampleZh: '考古學家小心翼翼地將這些陶器碎片拼湊起來。',
      sourceTag: '學測／多益核心詞彙',
      extraExamples: [
        {
          id: 'ex_frag_1',
          en: 'Only fragments of the ancient manuscript survived the fire.',
          zh: '這份古老手稿只有少數殘篇在火災中倖存下來。',
          contextHint: '歷史與學術閱讀',
          isFavorite: true,
        },
        {
          id: 'ex_frag_2',
          en: 'She could only recall fragments of their conversation from last night.',
          zh: '她只能回想起昨晚他們對話中的零星片段。',
          contextHint: '日常敘事',
          isFavorite: false,
        },
        {
          id: 'ex_frag_3',
          en: 'Glass fragments were scattered across the kitchen floor.',
          zh: '玻璃碎片散落在廚房地板上。',
          contextHint: '生活場景',
          isFavorite: false,
        },
      ],
      forms: '單數：fragment / 複數：fragments / 動詞：fragment / 形容詞：fragmented',
      etymology: '字根 frag-（打破，同 fracture 骨折、fragile 易碎的）+ -ment（名詞字尾，表結果或產物）。',
      mistakeNotes: [
        {
          id: 'mn_frag_1',
          wrongInput: 'fragment',
          note: '注意主詞或語境常需要複數形 fragments，拼寫時別漏掉字尾 s。',
          createdAt: today,
        },
      ],
      qaHistory: [
        {
          id: 'qa_frag_1',
          question: 'fragments 和 pieces 在語氣上有什麼差別？',
          answer:
            'pieces 是一般性的「塊、片」（如 a piece of cake），可以指完整切分的部分；fragments 則強調「因破裂、毀損或記憶不完整而散落的零星碎片」。',
          createdAt: today,
        },
      ],
      sm2: {
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
        nextReviewDate: today,
        status: 'new',
      },
    },
    {
      id: 'vword_complicated',
      bookId: 'vbook_demo_1',
      word: 'complicated',
      phonetic: '/ˈkɑːmplɪkeɪtɪd/',
      audioUrl: '',
      levelTag: '15級',
      partOfSpeech: 'adj.',
      meaningZh: '複雜的、難懂的',
      explanationZh:
        '形容事情、結構或人際關係由許多相互關聯的部分組成，因此難以理解、處理或解決。',
      definitionEn:
        'Consisting of many interconnecting parts or elements; intricate and difficult to analyze or understand.',
      mainExampleEn: 'The instructions for assembling the desk were unnecessarily complicated.',
      mainExampleZh: '這張書桌的組裝說明書寫得過於複雜難懂。',
      sourceTag: '多益情境高頻字',
      extraExamples: [
        {
          id: 'ex_comp_1',
          en: 'Tax regulations have become increasingly complicated over the past decade.',
          zh: '過去十年來，稅務法規變得越來越複雜。',
          contextHint: '商務與財經',
          isFavorite: true,
        },
        {
          id: 'ex_comp_2',
          en: "It's a complicated situation that requires careful negotiation.",
          zh: '這是一個複雜的局面，需要謹慎協商。',
          contextHint: '職場溝通',
          isFavorite: false,
        },
      ],
      forms: '動詞：complicate / 名詞：complication / 反義詞：simple, straightforward',
      etymology: 'com-（一起）+ plic-（折疊，同 duplicate、explicit）+ -ated → 全部折疊交纏在一起 → 複雜的。',
      mistakeNotes: [],
      qaHistory: [],
      sm2: {
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
        nextReviewDate: today,
        status: 'new',
      },
    },
    {
      id: 'vword_resilient',
      bookId: 'vbook_demo_1',
      word: 'resilient',
      phonetic: '/rɪˈzɪliənt/',
      audioUrl: '',
      levelTag: 'CEFR C1',
      partOfSpeech: 'adj.',
      meaningZh: '有韌性的、能迅速恢復的',
      explanationZh:
        '形容人、系統或經濟體在遭遇挫折、壓力或衝擊後，能快速復原並保持正常運作的能力。',
      definitionEn:
        'Able to withstand or recover quickly from difficult conditions or unexpected shocks.',
      mainExampleEn: 'Local communities proved remarkably resilient after the severe storm.',
      mainExampleZh: '當地社區在強烈風暴過後展現出驚人的韌性並迅速復原。',
      sourceTag: '雅思／托福學術詞彙',
      extraExamples: [
        {
          id: 'ex_res_1',
          en: 'Building a resilient supply chain is a top priority for global companies.',
          zh: '打造具韌性的供應鏈是跨國企業的首要任務。',
          contextHint: '商業新聞',
          isFavorite: false,
        },
        {
          id: 'ex_res_2',
          en: 'Children are often more resilient than adults give them credit for.',
          zh: '孩子的復原力往往比大人想像的還要強。',
          contextHint: '心理學閱讀',
          isFavorite: false,
        },
      ],
      forms: '名詞：resilience / 副詞：resiliently',
      etymology: 're-（回、反）+ sil-（跳躍，salire）→ 受到壓迫後「反彈回來」→ 有彈性的、有韌性的。',
      mistakeNotes: [],
      qaHistory: [],
      sm2: {
        interval: 1,
        repetition: 1,
        easeFactor: 2.5,
        nextReviewDate: today,
        status: 'learning',
      },
    },
    {
      id: 'vword_inevitable',
      bookId: 'vbook_demo_1',
      word: 'inevitable',
      phonetic: '/ɪnˈevɪtəbl/',
      audioUrl: '',
      levelTag: '20級',
      partOfSpeech: 'adj.',
      meaningZh: '不可避免的、必然發生的',
      explanationZh:
        '表示某件事無論如何防範都一定會發生，常搭配結果 (consequence)、改變 (change) 或衝突 (conflict)。',
      definitionEn: 'Certain to happen and impossible to avoid or prevent.',
      mainExampleEn: 'With rapid urbanization, rising housing costs seemed almost inevitable.',
      mainExampleZh: '隨著都市化快速推進，房價上漲幾乎成了不可避免的趨勢。',
      sourceTag: 'GRE／托福高階字彙',
      extraExamples: [
        {
          id: 'ex_inev_1',
          en: 'Mistakes are an inevitable part of learning any new skill.',
          zh: '犯錯是學習任何新技能時不可避免的一部分。',
          contextHint: '學習心態',
          isFavorite: true,
        },
        {
          id: 'ex_inev_2',
          en: 'They tried to delay the inevitable decision until after the election.',
          zh: '他們試圖把那個無可避免的決定推遲到選舉之後。',
          contextHint: '新聞評論',
          isFavorite: false,
        },
      ],
      forms: '副詞：inevitably / 名詞：inevitability / 同義詞：unavoidable',
      etymology: 'in-（不）+ e-（出）+ vit-（避開，同 avoid）+ -able → 無法逃避的 → 必然的。',
      mistakeNotes: [],
      qaHistory: [],
      sm2: {
        interval: 6,
        repetition: 2,
        easeFactor: 2.6,
        nextReviewDate: todayStr(4),
        status: 'mastered',
      },
    },
  ];

  return { vocabBooks, vocabWords };
}

export async function seedVocabIfEmpty(): Promise<void> {
  await db.transaction('rw', [db.vocabBooks, db.vocabWords, db.settings], async () => {
    const vocabSeeded = await db.settings.get('vocab_seeded');
    if (vocabSeeded?.value === 'true') return;

    const existingCount = await db.vocabBooks.count();
    if (existingCount > 0) {
      await db.settings.put({ key: 'vocab_seeded', value: 'true' });
      return;
    }

    const { vocabBooks, vocabWords } = generateDefaultVocabData();
    await db.vocabBooks.bulkPut(vocabBooks);
    await db.vocabWords.bulkPut(vocabWords);
    await db.settings.put({ key: 'vocab_seeded', value: 'true' });
  });
}
