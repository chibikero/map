
import { GoogleGenAI, Type } from "@google/genai";

// APIキーの存在チェックと初期化の保護
const apiKey = process.env.API_KEY || "";
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const generateWorldLore = async (stats: string): Promise<any> => {
  if (!ai) {
    return {
      worldName: "静かなる大地",
      currentEraName: "孤立の紀",
      historySummary: "AIへの接続が確立されていないため、神の託宣を聞くことはできません。",
      majorCities: [{ name: "オフライン村", description: "静かに時が流れる場所。" }]
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `ファンタジー世界の地図が生成されました。設定: ${stats}
この世界の名前、現在の時代名、世界の歴史概要（300文字以内）、および主要な3つの都市とその特徴をJSONで生成してください。日本語で回答してください。`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            worldName: { type: Type.STRING },
            currentEraName: { type: Type.STRING },
            historySummary: { type: Type.STRING },
            majorCities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING }
                }
              }
            }
          },
          required: ["worldName", "currentEraName", "historySummary", "majorCities"]
        }
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Gemini Error:", e);
    return {
      worldName: "エテルナ",
      currentEraName: "失われた光の紀",
      historySummary: "幾多の戦争により歴史の多くが失われた、神秘に満ちた大地。",
      majorCities: [{ name: "始まりの街", description: "全ての旅人が集う場所。" }]
    };
  }
};

export const generateLocationLore = async (biome: string, worldName: string) => {
  if (!ai) return "ここには古の風だけが吹いている（API未接続）。";
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `世界「${worldName}」にある「${biome}」という場所について、そこに伝わる短い伝説や特徴を1文で教えてください。`,
    });
    return response.text || "ここには古の風だけが吹いている。";
  } catch (e) {
    return "ここには古の風だけが吹いている。";
  }
};

export const interpretGodWill = async (prompt: string, context: string) => {
  if (!ai) return { type: 'MESSAGE', params: {}, message: "声は届かなかった。" };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `あなたはファンタジー世界の創造主を補助するAIです。
現在の状況: ${context}
神の命令: 「${prompt}」
JSON形式でアクションを返してください。`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { 
              type: Type.STRING,
              description: "Action type (e.g., CHANGE_TERRAIN, SPAWN_EMPIRE, MESSAGE)" 
            },
            params: { 
              type: Type.OBJECT,
              description: "Parameters for the action, such as coordinates",
              properties: {
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
                target: { type: Type.STRING }
              }
            },
            message: { type: Type.STRING }
          },
          required: ["type", "params", "message"]
        }
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (e) {
    return { type: 'MESSAGE', params: {}, message: "静寂が世界を包んでいる。" };
  }
};

export const generateEmpireDetails = async (name: string) => {
  if (!ai) return "未知の国。";
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `国家「${name}」の文化と特徴を200文字以内で魅力的に説明してください。`,
    });
    return response.text || "未知の国。";
  } catch (e) {
    return "未知の国。";
  }
};
