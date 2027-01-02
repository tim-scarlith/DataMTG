'use client';

import AppShell from '@/components/AppShell';
import MatchPanel from '@/components/MatchPanel';
import { useSession } from '@/lib/session';

export default function MatchesPage() {
  return <AppShell><Matches /></AppShell>;
}

const Matches = () => <MatchPanel matches={useSession().matches} allFilters />;
