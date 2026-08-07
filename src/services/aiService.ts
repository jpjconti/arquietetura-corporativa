/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function generateToolDetails(toolName: string) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a tech landscape curator. Provide a concise 2-sentence description and a website URL for a technology tool/software named "${toolName}".`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            description: {
              type: Type.STRING,
              description: "A 2-sentence description of the tool.",
            },
            website: {
              type: Type.STRING,
              description: "The official website URL.",
            },
          },
          required: ["description", "website"],
        },
      },
    });

    const text = response.text;
    if (!text) return null;
    return JSON.parse(text);
  } catch (error) {
    console.error('Error generating tool details:', error);
    return null;
  }
}

export async function generateToolIcon(toolName: string) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }
  
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: `Create a professional, minimalist tech logo icon for the tool "${toolName}". 
        The icon should be clean, centered, flat design style, appropriate for a tech landscape portal. 
        Only the icon, no background text. High contrast.`,
      });
  
      // The response from flash-image contains parts, one of which should be inlineData for the image
      // Let's find the image part
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
        }
      }
      return null;
    } catch (error) {
      console.error('Error generating tool icon:', error);
      return null;
    }
}
