const { db, json, method } = require("../lib/shared");
module.exports = async (req, res) => {
  if (!method(req, res, "GET")) return;
  try {
    const { data, error } = await db().from("quiz_questions")
      .select("id,position,question").eq("active", true).order("position");
    if (error) throw error;
    if (!data || !data.length) return json(res, 503, { error: "The quiz is not configured yet." });
    return json(res, 200, { questions: data.map(({ id, question }) => ({ id, question })) });
  } catch (error) {
    console.error("quiz endpoint:", error.message);
    return json(res, 503, { error: "Quiz service is temporarily unavailable." });
  }
};
