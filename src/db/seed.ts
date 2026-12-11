import { db } from './database';
import { generateDefaultVocabData, seedVocabIfEmpty } from './vocabSeed';
import type {
  CornellNote,
  Deck,
  ErrorLog,
  FeynmanSheet,
  Flashcard,
  FocusLog,
  StudyTask,
} from '../types';

export function getTodayStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DefaultSeedBundle {
  focusLogs: FocusLog[];
  decks: Deck[];
  flashcards: Flashcard[];
  notes: CornellNote[];
  feynmanSheets: FeynmanSheet[];
  tasks: StudyTask[];
  errorLogs: ErrorLog[];
}

export function generateDefaultData(): DefaultSeedBundle {
  const focusLogs: FocusLog[] = [];
  const sampleSubjects = ['演算法與資料結構', '英文閱讀與寫作', '線性代數', '系統設計'];

  for (let i = 83; i >= 0; i--) {
    const date = getTodayStr(-i);
    const isActive = i < 6 || Math.random() > 0.35;
    if (isActive) {
      const sessions = i === 0 ? 2 : Math.floor(Math.random() * 3) + 1;
      for (let s = 0; s < sessions; s++) {
        focusLogs.push({
          id: `log_${i}_${s}`,
          date,
          subject: sampleSubjects[(i + s) % sampleSubjects.length],
          minutes: [25, 30, 45, 50][Math.floor(Math.random() * 4)],
        });
      }
    }
  }

  const decks: Deck[] = [
    {
      id: 'deck_cs',
      name: '電腦科學基礎',
      description: '資料結構、演算法複雜度與作業系統核心觀念',
    },
    {
      id: 'deck_en',
      name: '英文高頻片語',
      description: '學術閱讀與職場溝通必備精選片語',
    },
  ];

  const flashcards: Flashcard[] = [
    {
      id: 'c1',
      deckId: 'deck_cs',
      front: '什麼是雜湊表 (Hash Table) 的平均時間複雜度？',
      back: '搜尋、插入、刪除的平均時間複雜度皆為 O(1)；最壞情況（發生大量碰撞）為 O(n)。',
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    },
    {
      id: 'c2',
      deckId: 'deck_cs',
      front: 'Process (行程) 與 Thread (執行緒) 的核心差異？',
      back: 'Process 擁有獨立的記憶體空間與系統資源；同一個 Process 內的 Threads 共享記憶體空間，切換成本 (Context Switch) 較低。',
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    },
    {
      id: 'c3',
      deckId: 'deck_cs',
      front: 'TCP 三向交握 (Three-way Handshake) 的三個步驟？',
      back: '1. Client 送出 SYN\n2. Server 回覆 SYN-ACK\n3. Client 送出 ACK，連線建立。',
      interval: 1,
      repetitions: 1,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    },
    {
      id: 'c4',
      deckId: 'deck_cs',
      front: 'CAP 定理中的三個要素分別是什麼？',
      back: '一致性 (Consistency)、可用性 (Availability)、分區容錯性 (Partition Tolerance)。分散式系統最多同時滿足其中兩項。',
      interval: 4,
      repetitions: 2,
      easeFactor: 2.6,
      nextReview: getTodayStr(2),
    },
    {
      id: 'e1',
      deckId: 'deck_en',
      front: 'take something with a grain of salt',
      back: '對某事持保留態度、不要全盤相信。\n例句：You should take his rumors with a grain of salt.',
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    },
    {
      id: 'e2',
      deckId: 'deck_en',
      front: 'boil down to',
      back: '歸結為、核心在於。\n例句：The problem boils down to a lack of funding.',
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    },
    {
      id: 'e3',
      deckId: 'deck_en',
      front: 'rule of thumb',
      back: '經驗法則、大致的估算方法。\n例句：As a rule of thumb, you should drink 2 liters of water a day.',
      interval: 2,
      repetitions: 1,
      easeFactor: 2.5,
      nextReview: getTodayStr(1),
    },
  ];

  const notes: CornellNote[] = [
    {
      id: 'note_1',
      title: '動態規劃 (Dynamic Programming) 核心思維',
      subject: '演算法與資料結構',
      tags: ['演算法', 'DP', '面試重點'],
      cues: '1. DP 的兩大前提條件？\n2. Top-Down vs Bottom-Up 差異？\n3. 狀態轉移方程式怎麼找？',
      content:
        '動態規劃是透過把原問題分解為相對簡單的子問題的方式來求解複雜問題的方法。\n\n【兩大必要條件】\n- 最優子結構 (Optimal Substructure)：大問題的最優解包含子問題的最優解。\n- 重疊子問題 (Overlapping Subproblems)：遞迴過程中會反覆計算相同的子問題。\n\n【實作方式】\n1. Top-Down (記憶化搜尋 Memoization)：遞迴 + 快取陣列。\n2. Bottom-Up (表格法 Tabulation)：使用迴圈由小到大填表，可進一步做空間壓縮。',
      summary:
        'DP 本質是「用空間換時間」的聰明暴力法。解題四步驟：定義 dp 陣列含義 → 找出狀態轉移方程 → 設定 Base Case → 決定遍歷順序。',
      updatedAt: getTodayStr(0),
    },
    {
      id: 'note_2',
      title: '間隔重複與艾賓浩斯遺忘曲線',
      subject: '心理學',
      tags: ['學習科學', '記憶術'],
      cues: '1. 為什麼臨時抱佛腳沒效？\n2. 主動回憶 (Active Recall) 的威力？',
      content:
        '人類大腦在學習新知識後的 24 小時內會遺忘高達 70% 的細節。\n\n透過在「即將遺忘的臨界點」進行主動提取（例如使用閃卡），大腦會判定這項資訊很重要，進而強化神經突觸連結，大幅拉長記憶保留週期。',
      summary:
        '結合「主動回憶」與「間隔重複 (SM-2)」是目前認知科學實證最有效率的長期記憶策略。',
      updatedAt: getTodayStr(-2),
    },
  ];

  const feynmanSheets: FeynmanSheet[] = [
    {
      id: 'feyn_1',
      topic: '什麼是遞迴 (Recursion) 與 Call Stack？',
      simpleExplanation:
        '想像你在電影院裡坐在一排很暗的座位上，想知道自己是第幾排。你問前面的人：「你是第幾排？」前面的人也不知道，就繼續問他前面的人，直到問到第一排的人，他說「我是第 1 排！」。然後大家再依序加 1 傳回來。這就是遞迴，而「每個人等前面回答的記憶」就是 Call Stack。',
      gaps: '如果沒有設定第一排（終止條件 Base Case），大家就會一直問下去導致記憶體爆掉（Stack Overflow）。另外對尾遞迴優化 (Tail Recursion) 還不夠熟。',
      analogy: '就像俄羅斯套娃，一層一層打開找到最小的實心娃娃後，再一層一層蓋回來。',
      rating: 4,
      createdAt: getTodayStr(-1),
    },
  ];

  const tasks: StudyTask[] = [
    {
      id: 't1',
      title: '完成 LeetCode 5 題動態規劃練習',
      subject: '演算法與資料結構',
      dueDate: getTodayStr(0),
      quadrant: 'q1',
      completed: false,
    },
    {
      id: 't2',
      title: '整理線性代數特徵值筆記',
      subject: '線性代數',
      dueDate: getTodayStr(1),
      quadrant: 'q2',
      completed: false,
    },
    {
      id: 't3',
      title: '預約下週英文口說練習時段',
      subject: '英文閱讀與寫作',
      dueDate: getTodayStr(0),
      quadrant: 'q3',
      completed: true,
    },
    {
      id: 't4',
      title: '整理電腦桌面與下載資料夾',
      subject: '其他',
      dueDate: getTodayStr(5),
      quadrant: 'q4',
      completed: false,
    },
    {
      id: 't5',
      title: '閱讀系統設計：分散式快取章節',
      subject: '系統設計',
      dueDate: getTodayStr(3),
      quadrant: 'q2',
      completed: false,
    },
  ];

  const errorLogs: ErrorLog[] = [
    {
      id: 'err_1',
      subject: '演算法與資料結構',
      summary: '二分搜尋法 (Binary Search) 邊界條件導致無窮迴圈，時間複雜度 $O(\\log n)$',
      wrongAttempt:
        '寫成 `while (left < right)` 且 `right = mid - 1`，結果漏掉最後一個元素或卡死。',
      reason: '觀念不清',
      solution:
        '統一使用「左閉右閉 $[\\text{left}, \\text{right}]$」區間：`while (left <= right)`，更新時 `left = mid + 1`、`right = mid - 1`，並用 $\\text{mid} = \\text{left} + \\lfloor(\\text{right} - \\text{left})/2\\rfloor$ 防止整數溢位。',
      status: '已攻克',
      date: getTodayStr(-3),
    },
    {
      id: 'err_2',
      subject: '線性代數',
      summary: '矩陣乘法順序搞反，誤以為 $AB = BA$',
      wrongAttempt: '在推導線性變換組合時直接交換矩陣順序相乘。',
      reason: '粗心大意',
      solution:
        '矩陣乘法不具備交換律（一般情況下 $AB \\neq BA$）！先做變換 $A$ 再做變換 $B$，合成矩陣應寫作 $(BA)\\mathbf{x} = B(A\\mathbf{x})$（由右往左作用於向量）。',
      status: '複習中',
      date: getTodayStr(-1),
    },
    {
      id: 'err_3',
      subject: '其他',
      summary: '微積分分部積分 (Integration by Parts) 正負號遺漏',
      wrongAttempt:
        '計算 $\\int x e^x\\,dx$ 時錯寫成 $x e^x + \\int e^x\\,dx$，導致常數項符號相反。',
      reason: '邏輯跳躍',
      solution:
        '熟記分部積分公式（設 $u = x,\\, dv = e^x dx$）：$$\\int u\\,dv = uv - \\int v\\,du$$ 代入得 $\\int x e^x\\,dx = x e^x - e^x + C = (x - 1)e^x + C$。',
      status: '未掌握',
      date: getTodayStr(0),
    },
  ];

  return {
    focusLogs,
    decks,
    flashcards,
    notes,
    feynmanSheets,
    tasks,
    errorLogs,
  };
}

let seedPromise: Promise<void> | null = null;

export function seedDatabaseIfEmpty(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await db.transaction(
      'rw',
      [
        db.focusLogs,
        db.decks,
        db.flashcards,
        db.notes,
        db.feynmanSheets,
        db.tasks,
        db.errorLogs,
        db.settings,
      ],
      async () => {
        const seeded = await db.settings.get('seeded');
        if (seeded?.value === 'true') return;

        const existingDecks = await db.decks.count();
        const existingNotes = await db.notes.count();
        if (existingDecks > 0 || existingNotes > 0) {
          await db.settings.put({ key: 'seeded', value: 'true' });
          return;
        }

        const data = generateDefaultData();
        await db.focusLogs.bulkPut(data.focusLogs);
        await db.decks.bulkPut(data.decks);
        await db.flashcards.bulkPut(data.flashcards);
        await db.notes.bulkPut(data.notes);
        await db.feynmanSheets.bulkPut(data.feynmanSheets);
        await db.tasks.bulkPut(data.tasks);
        await db.errorLogs.bulkPut(data.errorLogs);
        await db.settings.put({ key: 'seeded', value: 'true' });
        await db.settings.put({
          key: 'theme',
          value: localStorage.getItem('omnistudy_theme') === 'dark' ? 'dark' : 'light',
        });
      }
    );
    await seedVocabIfEmpty();
  })();

  return seedPromise;
}

export async function resetToSampleData(): Promise<void> {
  const data = generateDefaultData();
  const vocabData = generateDefaultVocabData();
  await db.transaction(
    'rw',
    [
      db.focusLogs,
      db.decks,
      db.flashcards,
      db.notes,
      db.feynmanSheets,
      db.tasks,
      db.errorLogs,
      db.vocabBooks,
      db.vocabWords,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.focusLogs.clear(),
        db.decks.clear(),
        db.flashcards.clear(),
        db.notes.clear(),
        db.feynmanSheets.clear(),
        db.tasks.clear(),
        db.errorLogs.clear(),
        db.vocabBooks.clear(),
        db.vocabWords.clear(),
      ]);
      await db.focusLogs.bulkPut(data.focusLogs);
      await db.decks.bulkPut(data.decks);
      await db.flashcards.bulkPut(data.flashcards);
      await db.notes.bulkPut(data.notes);
      await db.feynmanSheets.bulkPut(data.feynmanSheets);
      await db.tasks.bulkPut(data.tasks);
      await db.errorLogs.bulkPut(data.errorLogs);
      await db.vocabBooks.bulkPut(vocabData.vocabBooks);
      await db.vocabWords.bulkPut(vocabData.vocabWords);
      await db.settings.put({ key: 'seeded', value: 'true' });
      await db.settings.put({ key: 'vocab_seeded', value: 'true' });
    }
  );
}
