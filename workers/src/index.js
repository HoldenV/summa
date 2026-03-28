function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function generateDailyPuzzle(dailyDate) {
  return {
    id: `daily-${dailyDate}`,
    dailyDate,
    difficulty: "Medium",
    size: 4,
  };
}

async function materializeLeaderboards(dailyDate) {
  return {
    dailyDate,
    refreshedAt: Date.now(),
  };
}

function validateAttemptPayload(payload) {
  if (!payload?.userId || !payload?.puzzleId || !payload?.finalGrid) {
    return { valid: false, reason: "Invalid payload" };
  }

  if (payload.solveTimeMs < 5000) {
    return { valid: false, reason: "Suspicious solve time" };
  }

  return { valid: true };
}

async function handleAttemptValidation(request) {
  const payload = await request.json();
  const validation = validateAttemptPayload(payload);
  if (!validation.valid) {
    return json({ accepted: false, reason: validation.reason }, 400);
  }

  const canonicalScore = Math.max(0, 500 - Math.floor(payload.solveTimeMs / 1000));
  return json({ accepted: true, canonicalScore });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return json({ ok: true });
    }

    if (url.pathname === "/attempts/validate" && request.method === "POST") {
      return handleAttemptValidation(request);
    }

    if (url.pathname === "/leaderboards/materialize" && request.method === "POST") {
      const dailyDate = new Date().toISOString().slice(0, 10);
      const snapshot = await materializeLeaderboards(dailyDate);
      return json({ success: true, snapshot });
    }

    return json({ error: "Not found" }, 404);
  },

  async scheduled(event) {
    const dailyDate = new Date(event.scheduledTime).toISOString().slice(0, 10);
    await generateDailyPuzzle(dailyDate);
    await materializeLeaderboards(dailyDate);
  },
};
