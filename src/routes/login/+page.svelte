<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toggleMode } from 'mode-watcher';
	import { CircleExclamationPoint, Clock, LoaderCircle, Moon, Sun } from '@lucide/svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { STORE_NAME } from '#lib/breaks.ts';
	import { Alert, AlertDescription } from '#lib/components/shadcn/ui/alert/index.js';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.js';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/shadcn/ui/card/index.js';
	import { Input } from '#lib/components/shadcn/ui/input/index.js';
	import { Label } from '#lib/components/shadcn/ui/label/index.js';

	let email = $state('');
	let password = $state('');
	let errorMessage = $state('');
	let isSubmitting = $state(false);

	function mapSignInError(error: { code?: string; status?: number }): string {
		if (
			error.status === 401 ||
			error.code === 'INVALID_EMAIL_OR_PASSWORD' ||
			error.code === 'INVALID_PASSWORD' ||
			error.code === 'USER_NOT_FOUND'
		) {
			return 'E-posta veya şifre hatalı.';
		}

		if (error.status === 429) {
			return 'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.';
		}

		return 'Giriş sırasında bir hata oluştu. Lütfen tekrar deneyin.';
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (isSubmitting) return;

		const trimmedEmail = email.trim();
		if (!trimmedEmail || !password) {
			errorMessage = 'Lütfen e-posta ve şifrenizi girin.';
			return;
		}

		errorMessage = '';
		isSubmitting = true;

		try {
			const { data, error } = await authClient.signIn.email({
				email: trimmedEmail,
				password
			});

			if (error) {
				errorMessage = mapSignInError(error);
				isSubmitting = false;
				return;
			}

			const userRole = data?.user?.role;
			const targetHref =
				userRole === 'manager'
					? resolve('manager')
					: userRole === 'employee'
						? resolve('employee')
						: resolve('/');

			await goto(targetHref, { invalidateAll: true });
		} catch {
			errorMessage = 'Giriş sırasında bir hata oluştu. Lütfen tekrar deneyin.';
			isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Giriş Yap — MolaTakip</title>
</svelte:head>

<div class="relative flex min-h-dvh flex-col items-center justify-center bg-muted/30 px-4 py-8">
	<div class="absolute top-4 right-4">
		<Button
			variant="ghost"
			size="icon"
			onclick={toggleMode}
			aria-label="Tema değiştir"
			title="Tema değiştir"
		>
			<Sun
				class="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90"
				aria-hidden="true"
			/>
			<Moon
				class="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0"
				aria-hidden="true"
			/>
			<span class="sr-only">Tema değiştir</span>
		</Button>
	</div>

	<main class="w-full max-w-sm space-y-6">
		<div class="flex flex-col items-center gap-2 text-center">
			<div class="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
				<Clock class="size-5" aria-hidden="true" />
			</div>
			<div class="space-y-1">
				<h1 class="text-2xl font-semibold tracking-tight">MolaTakip</h1>
				<Badge variant="secondary" class="font-normal">{STORE_NAME}</Badge>
			</div>
		</div>

		<Card class="shadow-sm">
			<CardHeader class="space-y-1">
				<CardTitle class="text-lg">Giriş Yap</CardTitle>
				<CardDescription>Devam etmek için kurumsal hesap bilgilerinizi girin.</CardDescription>
			</CardHeader>

			<CardContent>
				<form onsubmit={(event) => void handleSubmit(event)} class="space-y-4" novalidate>
					{#if errorMessage}
						<Alert variant="destructive">
							<CircleExclamationPoint aria-hidden="true" />
							<AlertDescription>{errorMessage}</AlertDescription>
						</Alert>
					{/if}

					<div class="space-y-2">
						<Label for="email">E-posta</Label>
						<Input
							id="email"
							name="email"
							type="email"
							autocomplete="email"
							placeholder="ad@molatakip.com"
							required
							disabled={isSubmitting}
							bind:value={email}
						/>
					</div>

					<div class="space-y-2">
						<Label for="password">Şifre</Label>
						<Input
							id="password"
							name="password"
							type="password"
							autocomplete="current-password"
							placeholder="••••••••"
							required
							disabled={isSubmitting}
							bind:value={password}
						/>
					</div>

					<Button type="submit" size="lg" class="w-full" disabled={isSubmitting}>
						{#if isSubmitting}
							<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
							<span>Giriş yapılıyor...</span>
						{:else}
							<span>Giriş Yap</span>
						{/if}
					</Button>
				</form>
			</CardContent>
		</Card>
	</main>
</div>
