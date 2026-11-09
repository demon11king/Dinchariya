const { db, json, method } = require("../lib/shared");
module.exports = async (req, res) => {
  if (!method(req, res, "GET")) return;
  try {
    const { data, count, error } = await db().from("quiz_attempts")
      .select("player_name,score,max_score,percent,completed_at", { count: "exact" })
      .eq("status", "completed")
      .order("score", { ascending: false })
      .order("percent", { ascending: false })
      .order("completed_at", { ascending: true })
      .limit(100);
    if (error) throw error;
    return json(res, 200, { leaderboard: data || [], totalAttempts: count || 0 });
  } catch (error) {
    console.error("leaderboard endpoint:", error.message);
    return json(res, 503, { error: "Leaderboard is temporarily unavailable." });
  }
};
