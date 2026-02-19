'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslations, useLocale } from 'next-intl';
import { Mail, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { OAuthButtons } from './OAuthButtons';
import { useAppStore } from '@/stores/useAppStore';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  rememberMe: z.boolean(),
});

type LoginSchema = z.infer<typeof loginSchema>;

export function LoginForm() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      rememberMe: false,
    },
  });


  const onSubmit = async (data: LoginSchema) => {
    setIsLoading(true);
    try {
      const response = await useAppStore.getState().login(data);
      
      // Check if user has 2FA enabled
      // The authService returns { require2fa: true, userId: string } for 2FA
      if ('require2fa' in response && response.require2fa) {
        // Store userId in sessionStorage for the verify page
        const { twoFactor } = await import('@/lib/twoFactor');
        twoFactor.setPending2FAUserId(response.userId);
        
        router.push(`/${locale}/auth/2fa/verify`);
        return;
      }
      
      // No 2FA - login is already handled in store
      
      const searchParams = new URLSearchParams(window.location.search);
      const next = searchParams.get('next');
      
      router.push(next || '/');
      router.push(next || '/');
    } catch (error) {
      console.error(error);
      
      const errorMessage = error instanceof Error ? error.message : 'Login failed';
      
      // Handle strict error keys from backend
      if (errorMessage === 'auth.oauth_password_login' || errorMessage.includes('auth.oauth_password_login')) {
         alert(t('errors.oauthPasswordLogin') || 'This account uses Google Login. Please use the Google button.');
         return;
      }

      // In a real app, we would set a form error here
      alert('Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-2">
          {t('welcomeBack')}
        </h1>
        <p className="text-muted-foreground">
          {t('enterDetails')}
        </p>
      </div>

      <div className="mb-8">
        <OAuthButtons isLoading={isLoading} />
      </div>

      <div className="relative mb-8">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-surface-border"></div>
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 bg-background text-muted-foreground">
            Or continue with email
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-sm font-medium text-foreground">
            {t('email')}
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="name@company.com"
              className="h-12 pl-4 pr-10"
              {...register('email')}
            />
            <Mail className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
          </div>
          {errors.email && (
            <span className="text-sm text-destructive">{errors.email.message}</span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-sm font-medium text-foreground">
            {t('password')}
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              className="h-12 pl-4 pr-10"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>
          {errors.password && (
            <span className="text-sm text-destructive">
              {errors.password.message}
            </span>
          )}
        </div>


        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Controller
              control={control}
              name="rememberMe"
              render={({ field }) => (
                <Checkbox
                  id="rememberMe"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Label
              htmlFor="rememberMe"
              className="text-sm font-medium leading-none text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {t('rememberMe')}
            </Label>
          </div>
          <Link
            href="#"
            className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
          >
            {t('forgotPassword')}
          </Link>
        </div>

        <Button
          type="submit"
          className="mt-2 w-full h-12 text-base font-bold shadow-[0_0_15px_rgba(16,179,74,0.2)]"
          disabled={isLoading}
        >
          {isLoading ? 'Loading...' : t('login')}
        </Button>

        <p className="mt-3 text-xs text-center text-muted-foreground">
          {t.rich('terms', {
            terms: (chunks) => <Link href={`/${locale}/terms`} className="text-primary hover:underline">{chunks}</Link>,
            privacy: (chunks) => <Link href={`/${locale}/privacy`} className="text-primary hover:underline">{chunks}</Link>
          })}
        </p>
      </form>

      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t('noAccount')}{' '}
          <Link href="/auth/register" className="font-semibold text-primary hover:underline">
            {t('signUpFree')}
          </Link>
        </p>
      </div>
    </div>
  );
}
