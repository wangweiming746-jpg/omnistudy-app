import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

interface EnrichWordBody {
  action: 'enrich_word';
  word: string;
}

interface AskQaBody {
  action: 'ask_qa';
  word: string;
  partOfSpeech?: string;
  meaningZh?: string;
  mainExampleEn?: string;
  mainExampleZh?: string;
  question: string;
}

interface BatchEnrichWordsBody {
  action: 'batch_enrich_words';
  words: string[];
}

interface AnalyzeMistakeBody {
  action: 'analyze_mistake';
  imageBase64: string;
  mimeType?: string;
}

type AiRequestBody =
  | EnrichWordBody
  | AskQaBody
  | BatchEnrichWordsBody
  | AnalyzeMistakeBody;

function cleanJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      message: '僅支援 POST 請求。',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_API_KEY',
      message: '伺服器尚未設定 GEMINI_API_KEY 環境變數，請於 Vercel 設定金鑰或切換至路線 A（免 API 模式）。',
    });
    return;
  }

  const expectedPin = process.env.APP_AI_PIN?.trim();
  const providedPinHeader = req.headers['x-app-ai-pin'];
  const providedPin = Array.isArray(providedPinHeader)
    ? providedPinHeader[0]?.trim()
    : providedPinHeader?.trim();

  if (!expectedPin) {
    res.status(401).json({
      ok: false,
      code: 'PIN_NOT_CONFIGURED',
      message: '伺服器尚未設定 APP_AI_PIN，為保護 API 額度暫不開放路線 B，請設定後再試或改用路線 A。',
    });
    return;
  }

  if (!providedPin || providedPin !== expectedPin) {
    res.status(401).json({
      ok: false,
      code: 'INVALID_PIN',
      message: 'PIN 碼驗證失敗，請確認設定頁輸入的 APP_AI_PIN 是否正確，或切換至路線 A（免 API 模式）。',
    });
    return;
  }

  const body = (req.body ?? {}) as Partial<AiRequestBody>;
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const ai = new GoogleGenAI({ apiKey });

  try {
    if (body.action === 'enrich_word') {
      const targetWord = typeof body.word === 'string' ? body.word.trim() : '';
      if (!targetWord) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_WORD',
          message: '請提供有效的英文單字。',
        });
        return;
      }

      const prompt = `你是一位專業英語詞彙與台灣繁體中文教學編輯。請針對英文單字 "${targetWord}" 產出嚴格符合以下 JSON 結構的學習資料（不可輸出多餘解釋或 Markdown）：
{
  "word": "${targetWord}",
  "phonetic": "/IPA音標/",
  "levelTag": "建議難度標籤（例如：20級、15級、CEFR B2）",
  "sourceTag": "建議詞彙來源（例如：大學必考單字、商務核心詞彙、學術閱讀）",
  "forms": "詞性與變化形式（例如：動詞變化或單複數）",
  "etymology": "繁體中文字根與詞源記憶法說明",
  "meanings": [
    {
      "partOfSpeech": "詞性（例如：n. / v. / adj.）",
      "meaningZh": "精準繁體中文核心釋義（簡短）",
      "explanationZh": "詳細中文用法與語境解析",
      "definitionEn": "Concise English definition",
      "synonyms": ["synonym1", "synonym2"],
      "examples": [
        {
          "en": "Natural English sentence containing the word.",
          "zh": "自然流暢的繁體中文翻譯。",
          "contextHint": "語境標籤（如：日常生活、商務會議、學術文章）"
        }
      ]
    }
  ]
}
要求：meanings 至少提供 2 組常見詞義（若只有單一常見詞義則提供 1-2 組），每組 meanings 內提供 3-4 句自然實用的中英對照例句。`;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      });

      const rawText = response.text ?? '';
      const parsed = JSON.parse(cleanJsonBlock(rawText));
      res.status(200).json({ ok: true, data: parsed });
      return;
    }

    if (body.action === 'ask_qa') {
      const targetWord = typeof body.word === 'string' ? body.word.trim() : '';
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (!targetWord || !question) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_QA_PARAMS',
          message: '請提供單字與想詢問的問題。',
        });
        return;
      }

      const prompt = `你是一位親切且專業的台灣英文家教。請以繁體中文簡潔清楚回答學習者的問題。
【目標單字】：${targetWord}（${body.partOfSpeech || ''} / ${body.meaningZh || ''}）
【當前例句】：${body.mainExampleEn || '無'}
【例句翻譯】：${body.mainExampleZh || '無'}
【學習者問題】：${question}

請聚焦文法結構、詞彙搭配、近義詞辨析與記憶技巧，使用條列重點回答。`;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.5,
        },
      });

      res.status(200).json({
        ok: true,
        data: { answer: (response.text ?? '').trim() || 'AI 未回傳文字內容，請稍後再試。' },
      });
      return;
    }

    if (body.action === 'batch_enrich_words') {
      const rawWords = Array.isArray(body.words)
        ? body.words
            .filter((w): w is string => typeof w === 'string')
            .map((w) => w.trim())
            .filter(Boolean)
        : [];

      if (rawWords.length === 0 || rawWords.length > 8) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_BATCH_WORDS',
          message: '單次批次請求請提供 1 至 8 個有效英文單字。',
        });
        return;
      }

      const prompt = `你是一位專業英語詞彙與台灣繁體中文教學編輯。請針對以下 ${rawWords.length} 個英文單字產出嚴格符合格式的 JSON 陣列（不可輸出多餘解釋或 Markdown）：
目標單字清單：${rawWords.join(', ')}

請回傳一個 JSON 陣列，陣列中每個物件對應一個單字，格式如下：
[
  {
    "word": "英文原形單字",
    "phonetic": "/IPA音標/",
    "levelTag": "建議難度標籤（例如：CEFR B2、高頻、20級）",
    "meanings": [
      {
        "partOfSpeech": "詞性（例如：n. / v. / adj.）",
        "meaningZh": "精準繁體中文核心釋義",
        "explanationZh": "詳細中文用法與語境解析",
        "definitionEn": "Concise English definition"
      }
    ],
    "examples": [
      {
        "en": "Natural English example sentence containing the target word.",
        "zh": "自然流暢的繁體中文翻譯。",
        "sourceTag": "建議詞彙來源（例如：多益高頻、學術閱讀、新聞英文）",
        "contextHint": "語境標籤（例如：職場溝通、日常生活、科技趨勢）"
      }
    ],
    "forms": "詞形變化與衍生詞（例如：動詞／名詞／形容詞變化）",
    "etymology": "繁體中文字根字首與記憶拆解說明"
  }
]
要求：每個單字至少提供 1 至 3 組常見釋義（meanings），以及至少 2 至 3 組自然實用的中英對照例句（examples），且每個例句的英文句子務必包含該單字或其詞形變化。`;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      });

      const rawText = response.text ?? '';
      const parsed = JSON.parse(cleanJsonBlock(rawText)) as
        | unknown[]
        | { words?: unknown[]; items?: unknown[] };

      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.words)
          ? parsed.words
          : Array.isArray(parsed?.items)
            ? parsed.items
            : [];

      res.status(200).json({ ok: true, data: list });
      return;
    }

    if (body.action === 'analyze_mistake') {
      const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      if (!rawImage) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_IMAGE',
          message: '請先上傳或拍攝題目截圖。',
        });
        return;
      }

      const dataUrlMatch = rawImage.match(/^data:([^;]+);base64,(.+)$/i);
      const mimeType = dataUrlMatch?.[1] || body.mimeType || 'image/jpeg';
      const base64Data = dataUrlMatch?.[2] || rawImage;

      const prompt = `你是一位專業的台灣國高中與大學理科／英語解題家教。請仔細辨識這張錯題截圖，並以繁體中文回傳嚴格符合以下格式的 JSON 物件（不要輸出任何 Markdown 標記或多餘文字）：
{
  "questionText": "完整辨識出的題目內容；若有數學、物理或化學公式，務必使用標準 LaTeX 格式（行內公式用 $...$，獨立區塊公式用 $$...$$）",
  "subject": "建議科目（從以下選擇最適合的一項：英文、數學、其他）",
  "errorReason": "常見錯因建議（從以下選擇最適合的一項：觀念不清、粗心大意、邏輯跳躍、時間不足）",
  "solutionHint": "精簡清楚的解題關鍵步驟與核心觀念提示（所有數學符號與算式務必使用標準 LaTeX $...$ 或 $$...$$ 表示）"
}`;

      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      });

      const rawText = response.text ?? '';
      const parsed = JSON.parse(cleanJsonBlock(rawText)) as {
        questionText?: string;
        subject?: string;
        errorReason?: string;
        solutionHint?: string;
      };

      res.status(200).json({
        ok: true,
        data: {
          questionText: (parsed.questionText || '').trim(),
          subject: (parsed.subject || '其他').trim(),
          errorReason: (parsed.errorReason || '觀念不清').trim(),
          solutionHint: (parsed.solutionHint || '').trim(),
        },
      });
      return;
    }

    res.status(400).json({
      ok: false,
      code: 'UNKNOWN_ACTION',
      message: '不支援的 AI 請求動作。',
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '未知伺服器錯誤';
    res.status(502).json({
      ok: false,
      code: 'UPSTREAM_AI_ERROR',
      message: `呼叫 Gemini API 失敗：${errMsg}。請稍後再試或切換至路線 A。`,
    });
  }
}
