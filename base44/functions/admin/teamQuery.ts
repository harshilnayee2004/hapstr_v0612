type TeamSvc = {
  entities: {
    AdminTeamMember: { list: Function; filter: Function };
  };
};

export async function listAllTeamMembers(svc: TeamSvc, limit = 200) {
  const sorts = ['-created_date', '-invited_at', '-updated_date'] as const;
  let lastError: unknown = null;

  for (const sort of sorts) {
    try {
      const rows = await svc.entities.AdminTeamMember.list(sort, limit);
      if (Array.isArray(rows)) return rows;
    } catch (error) {
      lastError = error;
      try {
        const rows = await svc.entities.AdminTeamMember.filter({}, sort, limit);
        if (Array.isArray(rows)) return rows;
      } catch (nestedError) {
        lastError = nestedError;
      }
    }
  }

  if (lastError) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to load AdminTeamMember');
  }

  return [];
}
