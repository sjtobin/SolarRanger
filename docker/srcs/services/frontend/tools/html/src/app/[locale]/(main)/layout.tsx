import Navigation from "@/components/layout/Navigation";
import { ChatSheet } from "@/components/chat/ChatSheet";
import { AuthGuard } from "@/components/auth/AuthGuard";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <div className="flex h-screen bg-background text-foreground">
        <Navigation />
        <main className="flex-1 overflow-y-auto pt-16">
          {children}
        </main>
        <ChatSheet />
      </div>
    </AuthGuard>
  );
}
