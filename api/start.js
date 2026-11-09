const { db, json, method, cleanName, sha, crypto } = require("./_lib/shared");
module.exports = async (req, res) => {
  if (!method(req, res, "POST")) return;
  try {
    const name = cleanName(req.body && req.body.name);
    const { data: questions, error: qError } = await db().from("quiz_questions")
      .select("id,position,question,answer,aliases").eq("active", true).order("position");
    if (qError) throw qError;
    if (!questions || !questions.length) return json(res, 503, { error: "The quiz is not configured yet." });

    const rawToken = crypto.randomBytes(32).toString("base64url");
    const questionSnapshot = questions.map(q => ({
      id: q.id, position: q.position, question: q.question,
      answer: q.answer, aliases: Array.isArray(q.aliases) ? q.aliases : []
    }));
    const { data: attempt, error } = await db().from("quiz_attempts").insert({
      player_name: name,
      status: "in_progress",
      token_hash: sha(rawToken),
      question_snapshot: questionSnapshot
    }).select("id").single();
    if (error) throw error;
    return json(res, 201, {
      attemptId: attempt.id,
      attemptToken: rawToken,
      playerName: name,
      questions: questionSnapshot.map(q => ({ id: q.id, question: q.question }))
    });
  } catch (error) {
    console.error("start endpoint:", error.message);
    return json(res, 503, { error: "Could not start the quiz. Please try again." });
  }
};
