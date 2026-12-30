const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (url.pathname !== "/sentences" || request.method !== "POST") {
      return Response.json({ error: "Not found" }, { status: 404, headers: corsHeaders });
    }
    if (!env.GEMINI_API_KEY) {
      return Response.json({ error: "Serverda GEMINI_API_KEY secret sozlanmagan." }, { status: 503, headers: corsHeaders });
    }

    try {
      const { newWords, vocabulary } = await request.json();
      if (!Array.isArray(newWords) || !Array.isArray(vocabulary) || newWords.length > 80 || vocabulary.length > 5000) {
        return Response.json({ error: "So‘zlar ro‘yxati noto‘g‘ri yoki juda katta." }, { status: 400, headers: corsHeaders });
      }

      const prompt = `You are an expert English exam vocabulary tutor.
Create exactly ONE concise, natural, grammatically sophisticated B2-C1 English sentence for EACH target word.
Use the target word exactly as supplied (correct inflection is allowed only if necessary).
Whenever natural, incorporate other words from the learner's full vocabulary list into the sentence.
Do not force awkward combinations. Sentences must be useful for CEFR writing/speaking exams, compact, and entirely in English.
Do not add translations, explanations, numbering, markdown, or extra keys.
Return ONLY valid JSON object mapping each exact target word to its sentence.
TARGET WORDS: ${JSON.stringify(newWords)}
FULL LEARNER VOCABULARY: ${JSON.stringify(vocabulary)}`;

      const model = env.GEMINI_MODEL || "gemini-2.5-flash";
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const aiResponse = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.55 }
        })
      });
      const aiData = await aiResponse.json();
      if (!aiResponse.ok) {
        return Response.json({ error: aiData.error?.message || "Gemini API so‘rovi bajarilmadi." }, { status: 502, headers: corsHeaders });
      }
      const raw = aiData.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "{}";
      const sentences = JSON.parse(raw);
      return Response.json({ sentences }, { headers: { ...corsHeaders, "Cache-Control": "no-store" } });
    } catch (error) {
      return Response.json({ error: error.message || "Server xatosi." }, { status: 500, headers: corsHeaders });
    }
  }
};
