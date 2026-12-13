const DATABASE_MIGRATION_COMMAND =
  'Run these existing-database migrations in order in the Supabase SQL Editor: supabase/migrations/20261212_medication_features.sql, supabase/migrations/20261212_user_profiles_and_activity.sql, then supabase/migrations/20261212231913_daily_reminder_frequency.sql.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const getErrorMessage = (
  error: unknown,
  fallback = 'The request failed without a readable error. Check your connection and Supabase project settings, then try again.',
) => {
  const record = isRecord(error) ? error : null;
  const message = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : typeof record?.message === 'string'
        ? record.message
        : typeof record?.error_description === 'string'
          ? record.error_description
          : '';
  const code = typeof record?.code === 'string' ? record.code : '';
  const details = typeof record?.details === 'string' ? record.details : '';
  const hint = typeof record?.hint === 'string' ? record.hint : '';
  const combinedMessage = `${message} ${details} ${hint}`;

  if (
    code === 'PGRST204'
    || code === '42703'
    || /schema cache|column .* (?:does not exist|not found)|could not find the .* column/i.test(combinedMessage)
  ) {
    return `Your Supabase medicine database needs an update. ${DATABASE_MIGRATION_COMMAND}`;
  }

  if (
    code === 'PGRST205'
    || code === '42P01'
    || /relation .* does not exist|table .* not found|could not find the table/i.test(combinedMessage)
  ) {
    if (/medication_reminders/i.test(combinedMessage)) {
      return 'The medication table is missing. For a new Supabase project, run supabase/schema.sql in the Supabase SQL Editor.';
    }
    return `Your Supabase medicine database needs an update. ${DATABASE_MIGRATION_COMMAND}`;
  }

  if (/network request failed|failed to fetch|network error|timed? ?out|internet connection/i.test(combinedMessage)) {
    return 'Could not reach the service. Check your internet connection and Supabase project URL, then try again.';
  }

  if (message.trim()) return message.trim();
  if (code) return `The service returned error ${code}. Check the Supabase project logs for details.`;
  if (details) return details;
  if (hint) return hint;

  return fallback;
};
