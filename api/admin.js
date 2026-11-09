const { db, json, admin, crypto } = require("../lib/shared");
module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return json(res, 405, { error: "Method not allowed" });
  }
  if (!admin(req)) return json(res, 401, { error: "Owner authentication required." });
  try {
    const client = db();
    if (req.method === "GET") {
      const [{ data: questions, error: qError }, { data: submissions, error: sError }] = await Promise.all([
        client.from("quiz_questions").select("id,position,question,answer,aliases,active").order("position"),
        client.from("quiz_attempts").select("id,player_name,status,answers,score,max_score,percent,needs_review,reviewed_at,created_at,completed_at")
          .eq("status", "completed").order("created_at", { ascending: false }).limit(50)
      ]);
      if (qError) throw qError;
      if (sError) throw sError;
      return json(res, 200, { questions: questions || [], submissions: submissions || [] });
    }

    const body = req.body || {};
    if (body.action === "review") {
      const attemptId = String(body.attemptId || "");
      const points = body.points;
      if (!attemptId || !Array.isArray(points) || points.length > 50) return json(res, 400, { error: "Invalid review request." });
      const { data: attempt, error: readError } = await client.from("quiz_attempts")
        .select("id,answers,max_score").eq("id", attemptId).eq("status", "completed").maybeSingle();
      if (readError) throw readError;
      if (!attempt || !Array.isArray(attempt.answers)) return json(res, 404, { error: "Submission not found." });
      const adjustments = new Map();
      for (const item of points) {
        if (!item || typeof item.questionId !== "string" || !Number.isInteger(item.points) || item.points < 0 || item.points > 10) {
          return json(res, 400, { error: "Every reviewed score must be an integer from 0 to 10." });
        }
        adjustments.set(item.questionId, item.points);
      }
      const reviewedAnswers = attempt.answers.map(item => ({
        ...item,
        points: adjustments.has(item.questionId) ? adjustments.get(item.questionId) : item.points,
        reviewed: true
      }));
      if (reviewedAnswers.some(item => !Number.isInteger(item.points) || item.points < 0 || item.points > 10)) {
        return json(res, 400, { error: "Stored evaluation data is invalid." });
      }
      const score = reviewedAnswers.reduce((sum, item) => sum + item.points, 0);
      const maxScore = attempt.max_score || reviewedAnswers.length * 10;
      const percent = Math.round(score / maxScore * 100);
      const { error: updateError } = await client.from("quiz_attempts").update({
        answers: reviewedAnswers, score, max_score: maxScore, percent,
        needs_review: false, reviewed_at: new Date().toISOString()
      }).eq("id", attemptId);
      if (updateError) throw updateError;
      return json(res, 200, { reviewed: true, score, maxScore, percent });
    }

    const questions = body.questions;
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
    return json(res, 503, { error: "Owner tools are temporarily unavailable." });
  }
};
