import { AppShell } from '@/components/shared/AppShell';
import { CommandPalette } from '@/components/shared/CommandPalette';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <CommandPalette />
      {children}
    </AppShell>
  );
}
