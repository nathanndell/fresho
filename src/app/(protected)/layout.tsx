import { FreshoProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <FreshoProvider>
      <AppShell>{children}</AppShell>
    </FreshoProvider>
  );
}
