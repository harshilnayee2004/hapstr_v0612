type FeedbackSvc = {
  entities: {
    PlatformFeedback: { list: Function; filter: Function };
    PlatformFeedbackReply: { list: Function; filter: Function };
  };
};

export async function listAllFeedback(
  svc: FeedbackSvc,
  status: string | undefined,
  limit: number,
) {
  const sorts = ['-last_activity_at', '-created_date'] as const;

  let lastError: unknown = null;

  for (const sort of sorts) {
    try {
      if (status && status !== 'all') {
        const rows = await svc.entities.PlatformFeedback.filter({ status }, sort, limit);
        if (Array.isArray(rows)) return rows;
      } else {
        const rows = await svc.entities.PlatformFeedback.list(sort, limit);
        if (Array.isArray(rows)) return rows;
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to load PlatformFeedback');
  }

  return [];
}

export async function listAllReplies(svc: FeedbackSvc) {
  const sorts = ['-created_date', '-updated_date'] as const;

  let lastError: unknown = null;

  for (const sort of sorts) {
    try {
      const rows = await svc.entities.PlatformFeedbackReply.list(sort, 2000);
      if (Array.isArray(rows)) return rows;
    } catch (error) {
      lastError = error;
      try {
        const rows = await svc.entities.PlatformFeedbackReply.filter({}, sort, 2000);
        if (Array.isArray(rows)) return rows;
      } catch (nestedError) {
        lastError = nestedError;
      }
    }
  }

  if (lastError) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to load PlatformFeedbackReply');
  }

  return [];
}
