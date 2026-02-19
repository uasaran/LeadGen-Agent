import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface Lead {
  companyName: string;
  website: string;
  description: string;
  reason: string;
}

export const findLeads = async (serviceDescription: string): Promise<Lead[]> => {
  const prompt = `Find 5 potential business leads that might need graphic design services for: ${serviceDescription}. 
  Focus on startups, small businesses, or companies with outdated branding. 
  Return the results as a JSON array of objects with companyName, website, description, and reason (why they need design).`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            companyName: { type: Type.STRING },
            website: { type: Type.STRING },
            description: { type: Type.STRING },
            reason: { type: Type.STRING },
          },
          required: ["companyName", "website", "description", "reason"],
        },
      },
    },
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse leads", e);
    return [];
  }
};

export const generatePitch = async (lead: Lead, serviceDescription: string): Promise<string> => {
  const prompt = `Write a highly personalized, professional, and persuasive pitch for graphic design services to ${lead.companyName}.
  Their business: ${lead.description}
  Why they need it: ${lead.reason}
  My services: ${serviceDescription}
  
  The pitch should be concise, friendly, and focus on how I can solve their specific branding or design problems. 
  Include a clear call to action.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
  });

  return response.text || "Failed to generate pitch.";
};
