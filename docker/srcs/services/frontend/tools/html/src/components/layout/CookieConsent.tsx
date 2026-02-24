"use client";

import { useEffect, useState } from "react";
import { Button } from "../ui/button";

export function CookieConsent() {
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
        <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-background border-t border-border shadow-lg md:p-6 animate-in slide-in-from-bottom duration-300">
            <div className="container mx-auto max-w-4xl flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex-1 space-y-2 text-center md:text-left">
                    <h3 className="text-lg font-semibold text-accent-foreground">Cookie Consent</h3>
                    <p className="text-sm text-muted-foreground">
                        We use cookies to improve your experience and analyze our traffic.
                        By clicking "Accept", you agree to our use of cookies.
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <Button
                        variant="outline"
                        onClick={() => handleConsent(false)}
                        className="w-full sm:w-auto text-accent-foreground cursor-pointer"
                    >
                        Decline
                    </Button>
                    <Button
                        onClick={() => handleConsent(true)}
                        className="w-full sm:w-auto cursor-pointer"
                    >
                        Accept
                    </Button>
                </div>
            </div>
        </div>
    );
}
