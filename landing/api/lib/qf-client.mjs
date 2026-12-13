import { createServerClient } from '@quranjs/api/server';

export const qf = createServerClient({
  clientId: process.env.QF_CLIENT_ID,
  clientSecret: process.env.QF_CLIENT_SECRET,
  contentScopeMode: 'granular'
});