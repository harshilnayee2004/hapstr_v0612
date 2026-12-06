type FeedbackSvc = {
  entities: {
    PlatformFeedback: { list: Function; filter: Function };
    PlatformFeedbackReply: { list: Function; filter: Function };
  };
};

async function filterFeedback(
  svc: FeedbackSvc,
  query: Record<string, unknown>,
  limit: number,
) {
  const sorts = ['-last_activity_at', '-created_date'] as const;

  for (const sort of sorts) {
    try {
      const rows = await svc.entities.PlatformFeedback.filter(query, sort, limit);
      if (Array.isArray(rows)) return rows;
    } catch {
      /* try next sort */
    }
  }

  return [];
}

export async function listMineFeedback(
  svc: FeedbackSvc,
  userId: string,
  email: string | undefined,
) {
  const byUserId = userId
    ? await filterFeedback(svc, { user_id: userId }, 100)
    : [];

  const normalizedEmail = email?.trim().toLowerCase();
  const byEmail = normalizedEmail
    ? await filterFeedback(svc, { user_email: normalizedEmail }, 100)
    : [];

  const seen = new Set<string>();
  return [...byUserId, ...byEmail].filter((row) => {
    const id = row.id as string;
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export async function listMineReplies(svc: FeedbackSvc) {
  const sorts = ['-created_date', '-updated_date'] as const;

  for (const sort of sorts) {
    try {
      const rows = await svc.entities.PlatformFeedbackReply.list(sort, 2000);
      if (Array.isArray(rows)) return rows;
    } catch {
      try {
        const rows = await svc.entities.PlatformFeedbackReply.filter({}, sort, 2000);
        if (Array.isArray(rows)) return rows;
      } catch {
        /* try next sort */
      }
    }
  }

  return [];
}
