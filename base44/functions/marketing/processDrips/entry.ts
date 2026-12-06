import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BATCH = 40;

function stepContent(sequence: string, step: number, reopenUrl: string) {
  if (step === 1) {
    if (sequence === 'guest_tour') {
      return {
        subject: 'Still exploring? Your HapSTR tour is one tap away',
        body: [
          'Quick reminder — your open-house notes are still saved.',
          '',
          'Jump back in:',
          reopenUrl,
          '',
          '— HapSTR',
        ].join('\n'),
      };
    }
    return {
      subject: 'Two-minute HapSTR open-house tour',
      body: [
        'Whenever you have two minutes, here is the sample open house again:',
        reopenUrl,
        '',
        'No signup needed to look around.',
        '',
        '— HapSTR',
      ].join('\n'),
    };
  }
  if (step === 2) {
    if (sequence === 'guest_tour') {
      return {
        subject: 'Last nudge: reopen your HapSTR tour',
        body: [
          'Last reminder from us about your saved open-house tour.',
          '',
          reopenUrl,
          '',
          'You can also continue with Google anytime to keep it across devices.',
          '',
          '— HapSTR',
        ].join('\n'),
      };
    }
    return {
      subject: 'Last look at HapSTR (for now)',
      body: [
        'One last soft nudge — the sample open house is still here:',
        reopenUrl,
        '',
        "If it's not the right time, no worries. You can ignore this email.",
        '',
        '— HapSTR',
      ].join('\n'),
    };
  }
  return null;
}

/**
 * Send due Day 2 / Day 7 drip emails (hourly schedule).
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const now = new Date();
    const nowIso = now.toISOString();

    const active = await svc.entities.EmailDrip.filter(
      { status: 'active' },
      '-created_date',
      200,
    ).catch(() => []);

    const due = (active || [])
      .filter((row: { next_send_at?: string; step?: number }) => {
        if (row.step !== 1 && row.step !== 2) return false;
        const when = row.next_send_at ? new Date(row.next_send_at).getTime() : 0;
        return Number.isFinite(when) && when <= now.getTime();
      })
      .slice(0, MAX_BATCH);

    let sent = 0;
    let completed = 0;
    let errors = 0;

    for (const drip of due) {
      const step = Number(drip.step);
      const content = stepContent(drip.sequence, step, drip.reopen_url || '');
      if (!content || !drip.reopen_url) {
        await svc.entities.EmailDrip.update(drip.id, {
          status: 'cancelled',
          last_error: 'Missing reopen_url or invalid step',
        }).catch(() => null);
        errors += 1;
        continue;
      }

      try {
        await svc.integrations.Core.SendEmail({
          to: drip.email,
          from_name: 'HapSTR',
          subject: content.subject,
          body: content.body,
        });

        if (step === 1) {
          await svc.entities.EmailDrip.update(drip.id, {
            step: 2,
            day2_sent_at: nowIso,
            next_send_at: new Date(now.getTime() + 5 * DAY_MS).toISOString(),
            last_error: null,
          });
        } else {
          await svc.entities.EmailDrip.update(drip.id, {
            step: 3,
            day7_sent_at: nowIso,
            status: 'completed',
            next_send_at: nowIso,
            last_error: null,
          });
          completed += 1;
        }
        sent += 1;
      } catch (err) {
        errors += 1;
        await svc.entities.EmailDrip.update(drip.id, {
          last_error: (err as Error)?.message || 'send failed',
        }).catch(() => null);
      }
    }

    return Response.json({
      ok: true,
      scanned: (active || []).length,
      due: due.length,
      sent,
      completed,
      errors,
    });
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Failed to process drips' }, { status: 500 });
  }
});
