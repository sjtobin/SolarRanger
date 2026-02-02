import Navigation from "@/components/layout/Navigation";
import { ChatSheet } from "@/components/chat/ChatSheet";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-background text-foreground">
      <Navigation />
      <main className="flex-1 overflow-y-auto pt-16">
        {children}
      </main>
      <ChatSheet />
    </div>
  );
}
