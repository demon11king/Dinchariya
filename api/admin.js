const { db, json, method, admin, crypto } = require("./_lib/shared");
const { db, json, method, admin, crypto } = require("./_lib/shared");
module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return json(res, 405, { error: "Method not allowed" });
  }
  if (!admin(req)) return json(res, 401, { error: "Owner authentication required." });
  try {
    const client = db();
    if (req.method === "GET") {
      const { data, error } = await client.from("quiz_questions")
        .select("id,position,question,answer,aliases,active").order("position");
      if (error) throw error;
      return json(res, 200, { questions: data || [] });
    }
    const questions = req.body && req.body.questions;
    if (!Array.isArray(questions) || questions.length < 1 || questions.length > 50) {
      return json(res, 400, { error: "Provide between 1 and 50 questions." });
    }
    const normalized = questions.map((q, i) => ({
      id: q.id || crypto.randomUUID(),
      position: i + 1,
      question: String(q.question || "").trim().slice(0, 240),
      answer: String(q.answer || "").trim().slice(0, 160),
      aliases: Array.isArray(q.aliases) ? q.aliases.map(x => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 20) : [],
      active: q.active !== false
    }));
    if (normalized.some(q => !q.question || !q.answer)) return json(res, 400, { error: "Every question needs both a question and a correct answer." });
    const { error } = await client.rpc("replace_quiz_questions", { payload: normalized });
    if (error) throw error;
    return json(res, 200, { saved: normalized.length });
  } catch (error) {
    console.error("admin endpoint:", error.message);
    return json(res, 503, { error: "Question management is temporarily unavailable." });
  }
};
