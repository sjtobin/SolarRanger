"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "../ui/button";

export function CookieConsent() {
    const t = useTranslations("cookieConsent");
    const [show, setShow] = useState(false);

    useEffect(() => {
        // Check if cookie consent is already set
        const consent = document.cookie
            .split("; ")
            .find((row) => row.startsWith("cookie_consent="));
        console.log("Consent cookie check:", consent); // Debug log

        // If consent does NOT exist, show the banner.
        // This prevents the banner from flashing on load for users who already accepted.
        if (!consent) {
            setShow(true);
        }
    }, []);

    const handleConsent = (accepted: boolean) => {
        // Set cookie for 1 year
        const oneYear = 365 * 24 * 60 * 60;
        document.cookie = `cookie_consent=${accepted}; max-age=${oneYear}; path=/; SameSite=Lax`;
        setShow(false);
    };

    if (!show) return null;

    return (
        <div className="fixed bottom-0 left-0 right-0 md:bottom-6 md:left-6 md:right-auto z-50 p-5 bg-background border-t md:border border-border shadow-2xl md:rounded-xl md:max-w-[320px] animate-in slide-in-from-bottom duration-300">
            <div className="flex flex-col gap-4">
                <div className="space-y-1.5 text-center md:text-left">
                    <p className="text-sm font-semibold text-foreground">{t("title")}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        {t("description")}
                    </p>
                </div>
                <div className="flex gap-2 w-full">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleConsent(false)}
                        className="flex-1 text-xs cursor-pointer"
                    >
                        {t("decline")}
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => handleConsent(true)}
                        className="flex-1 text-xs cursor-pointer"
                    >
                        {t("accept")}
                    </Button>
                </div>
            </div>
        </div>
    );
}
