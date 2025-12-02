import fetch from 'node-fetch';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  if (!OPENAI_API_KEY) {
    res.status(500).json({ error: 'Missing OPENAI_API_KEY in environment.' });
    return;
  }

  try {
    const { words, count } = req.body || {};

    if (!Array.isArray(words) || words.length === 0) {
      res.status(400).json({ error: 'Request must include a non-empty "words" array.' });
      return;
    }

    const n = Math.max(1, Math.min(parseInt(count || 5, 10), 20));

    const systemPrompt = `You are an English teacher. I will give you a list of vocabulary words that learners need to practice.
Your job is to create GAP-FILLING practice sentences for Vietnamese learners of English.

Requirements:
- Create exactly ${n} questions.
- Each question uses ONE vocabulary word from the list (you may reuse words if needed, but try to cover as many as possible).
- For each question, output:
  - sentence_with_blank: one natural English sentence with a single blank written as "___" where the target word should go.
  - answer: the exact vocabulary word that correctly completes the blank.
  - vietnamese_translation: a natural Vietnamese translation of the full sentence with the blank filled.
  - explanation: a short explanation (in Vietnamese) of how/when this word is used in this sentence (gợi ý ngữ cảnh, sắc thái).

- Sentences should be level-appropriate for high-school or early university students.
- Use a variety of topics and structures so that questions feel different.
- IMPORTANT: Output ONLY valid JSON: an array of objects. Do NOT include any extra text.
  Example:
  [
    {
      "sentence_with_blank": "We must invest in ___ to protect the planet.",
      "answer": "sustainable development",
      "vietnamese_translation": "Chúng ta phải đầu tư vào phát triển bền vững để bảo vệ hành tinh.",
      "explanation": "Cụm 'sustainable development' được dùng trong bối cảnh môi trường và kinh tế lâu dài."
    }
  ]`;

    const userPrompt = `Vocabulary list: ${words.join(', ')}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.9
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', errorText);
      res.status(500).json({ error: 'OpenAI API error', detail: errorText });
      return;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      res.status(500).json({ error: 'No content from OpenAI.' });
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      console.error('Failed to parse JSON from OpenAI:', content);
      res.status(500).json({ error: 'Failed to parse JSON from OpenAI.', raw: content });
      return;
    }

    res.status(200).json(parsed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error', detail: String(err) });
  }
}
