import { SettingsSidebar } from '@/components/settings/SettingsSidebar';
import { MobileSettingsNav } from '@/components/settings/MobileSettingsNav';

interface LayoutProps {
  children: React.ReactNode;
}

export default function SettingsLayout({ children }: LayoutProps) {
  return (
    // Sidebar is fixed positioned (top-16 bottom-0 left-0)
    // We just need to add left padding to the content to avoid overlap
    <>
      <SettingsSidebar />
      <div className="md:pl-64 w-full">
        <main className="relative min-h-[calc(100vh-4rem)]">
          {/* Decorative gradient */}
          <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-surface-dark to-transparent pointer-events-none z-0" />
          
          <div className="relative z-10 max-w-[900px] mx-auto p-6 pt-2 md:p-10 md:pt-6 lg:p-14 lg:pt-10 flex flex-col gap-4 md:gap-8 pb-20">
            <MobileSettingsNav />
            {children}
          </div>
        </main>
      </div>
    </>
  );
}

