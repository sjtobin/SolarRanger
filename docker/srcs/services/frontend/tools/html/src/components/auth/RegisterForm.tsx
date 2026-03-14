'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslations, useLocale } from 'next-intl';
import { Mail, Eye, EyeOff, User } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { OAuthButtons } from './OAuthButtons';
import { useAppStore } from '@/stores/useAppStore';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  terms: z.boolean().refine((val) => val === true, {
    message: 'You must accept the terms and conditions',
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type RegisterSchema = z.infer<typeof registerSchema>;

export function RegisterForm() {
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
  } = useForm<RegisterSchema>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      terms: false,
    },
  });

  const onSubmit = async (data: RegisterSchema) => {
    setIsLoading(true);
    try {
      await useAppStore.getState().register(data);
      toast.success('Registration successful! Please log in.');
      router.push(`/${locale}/auth/login`);
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : 'Registration failed';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-2">
          {t('createAccountTitle')}
        </h1>
        <p className="text-muted-foreground">
          {t('enterInfo')}
        </p>
      </div>

      <div className="mb-6">
        <OAuthButtons isLoading={isLoading} />
      </div>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-surface-border"></div>
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 bg-background text-muted-foreground">
            {t('continueWithEmail')}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        
        <div className="flex flex-col gap-2">
            <Label htmlFor="fullName" className="text-sm font-medium text-foreground">
                {t('fullName')}
            </Label>
            <div className="relative">
                <Input
                id="fullName"
                type="text"
                placeholder={t('fullNamePlaceholder')}
                className="h-12 pl-4 pr-10"
                {...register('fullName')}
                />
                <User className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
            </div>
            {errors.fullName && (
                <span className="text-sm text-destructive">{errors.fullName.message}</span>
            )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-sm font-medium text-foreground">
            {t('email')}
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder={t('emailPlaceholder')}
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
              placeholder={t('passwordPlaceholder')}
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

        <div className="flex flex-col gap-2">
          <Label htmlFor="confirmPassword" className="text-sm font-medium text-foreground">
            {t('confirmPassword')}
          </Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              placeholder={t('confirmPasswordPlaceholder')}
              className="h-12 pl-4 pr-10"
              {...register('confirmPassword')}
            />
          </div>
          {errors.confirmPassword && (
            <span className="text-sm text-destructive">
              {errors.confirmPassword.message}
            </span>
          )}
        </div>

        <div className="flex items-start gap-2 pt-2">
          <Controller
            control={control}
            name="terms"
            render={({ field }) => (
              <Checkbox
                id="terms"
                checked={field.value}
                onCheckedChange={field.onChange}
                className="mt-[2px]"
              />
            )}
          />
          <Label
            htmlFor="terms"
            className="text-sm text-muted-foreground leading-normal peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            <span>
              {t.rich('terms', {
                terms: (chunks) => <Link href={`/${locale}/terms`} className="font-semibold text-primary hover:underline">{chunks}</Link>,
                privacy: (chunks) => <Link href={`/${locale}/privacy`} className="font-semibold text-primary hover:underline">{chunks}</Link>
              })}
            </span>
          </Label>
        </div>
        {errors.terms && (
            <span className="text-sm text-destructive">{errors.terms.message}</span>
        )}

        <Button
          type="submit"
          className="mt-2 w-full h-12 text-base font-bold shadow-[0_0_15px_rgba(16,179,74,0.2)]"
          disabled={isLoading}
        >
          {isLoading ? t('creatingAccount') : t('createAccountBtn')}
        </Button>
      </form>

      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t('hasAccount')}{' '}
          <Link href={`/${locale}/auth/login`} className="font-semibold text-primary hover:underline">
            {t('login')}
          </Link>
        </p>
      </div>
    </div>
  );
}
