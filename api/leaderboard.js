const { db, json, method } = require("../lib/shared");
module.exports = async (req, res) => {
  if (!method(req, res, "GET")) return;
  try {
    const client = db();
    const [{ data, count, error }, { count: pendingReview, error: pendingError }] = await Promise.all([
      client.from("quiz_attempts")
        .select("player_name,score,max_score,percent,completed_at", { count: "exact" })
        .eq("status", "completed").eq("needs_review", false)
        .order("score", { ascending: false })
        .order("percent", { ascending: false })
        .order("completed_at", { ascending: true })
        .limit(100),
      client.from("quiz_attempts").select("id", { count: "exact", head: true })
        .eq("status", "completed").eq("needs_review", true)
    ]);
    if (error) throw error;
    if (pendingError) throw pendingError;
    return json(res, 200, {
      leaderboard: data || [],
      totalAttempts: count || 0,
      pendingReview: pendingReview || 0
    });
  } catch (error) {
    console.error("leaderboard endpoint:", error.message);
    return json(res, 503, { error: "Leaderboard is temporarily unavailable." });
  }
};
