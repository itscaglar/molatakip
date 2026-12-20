<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';
	import { Clock, LayoutDashboard, LoaderCircle, LogOut, Moon, QrCode, Sun } from '@lucide/svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { STORE_NAME } from '#lib/breaks.ts';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.js';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';

	interface Props {
		userName: string;
		role: 'manager' | 'employee';
		activeNav?: 'dashboard' | 'qr';
	}

	let { userName, role, activeNav }: Props = $props();

	let isSigningOut = $state(false);

	const homeHref = $derived(role === 'manager' ? resolve('manager') : resolve('employee'));
	const managerDashboardHref = resolve('manager');
	const managerQrHref = resolve('manager/qr');

	async function handleSignOut() {
		if (isSigningOut) return;
		isSigningOut = true;

		try {
			const result = await authClient.signOut();
			if (result?.error) {
				toast.error('Çıkış yapılırken bir hata oluştu. Lütfen tekrar deneyin.');
				isSigningOut = false;
				return;
			}

			toast.success('Oturum kapatıldı.');
			await goto(resolve('login'), { invalidateAll: true });
		} catch {
			toast.error('Çıkış yapılırken bir hata oluştu. Lütfen tekrar deneyin.');
			isSigningOut = false;
		}
	}
</script>

<header
	class="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80"
>
	<div class="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
		<a
			href={homeHref}
			class="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<div
				class="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:flex"
			>
				<Clock class="size-4" aria-hidden="true" />
			</div>
			<div class="flex min-w-0 flex-col">
				<div class="flex items-center gap-1.5">
					<span class="truncate text-sm font-semibold tracking-tight sm:text-base">MolaTakip</span>
					<Badge variant="secondary" class="hidden text-[11px] font-normal sm:inline-flex">
						{STORE_NAME}
					</Badge>
				</div>
				<span class="truncate text-[11px] leading-tight text-muted-foreground sm:hidden">
					{STORE_NAME}
				</span>
			</div>
		</a>

		{#if role === 'manager'}
			<nav aria-label="Yönetici menüsü" class="hidden items-center gap-1 md:flex">
				<a
					href={managerDashboardHref}
					aria-current={activeNav === 'dashboard' ? 'page' : undefined}
					class={[
						'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
						activeNav === 'dashboard'
							? 'bg-primary/10 text-primary'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					]}
				>
					<LayoutDashboard class="size-4" aria-hidden="true" />
					Panel
				</a>
				<a
					href={managerQrHref}
					aria-current={activeNav === 'qr' ? 'page' : undefined}
					class={[
						'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
						activeNav === 'qr'
							? 'bg-primary/10 text-primary'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					]}
				>
					<QrCode class="size-4" aria-hidden="true" />
					QR Kodları
				</a>
			</nav>
		{/if}

		<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
			<span
				title={userName}
				class="max-w-24 truncate text-xs font-medium text-muted-foreground sm:max-w-44 sm:text-sm sm:text-foreground"
			>
				{userName}
			</span>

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

			<Button
				variant="outline"
				size="sm"
				disabled={isSigningOut}
				onclick={() => void handleSignOut()}
				aria-label="Çıkış Yap"
			>
				{#if isSigningOut}
					<LoaderCircle class="size-3.5 animate-spin" aria-hidden="true" />
				{:else}
					<LogOut class="size-3.5" aria-hidden="true" />
				{/if}
				<span>Çıkış Yap</span>
			</Button>
		</div>
	</div>

	{#if role === 'manager'}
		<nav
			aria-label="Yönetici menüsü"
			class="mx-auto grid max-w-5xl grid-cols-2 gap-1.5 border-t px-4 py-2 md:hidden"
		>
			<a
				href={managerDashboardHref}
				aria-current={activeNav === 'dashboard' ? 'page' : undefined}
				class={[
					'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
					activeNav === 'dashboard'
						? 'bg-primary/10 text-primary'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'
				]}
			>
				<LayoutDashboard class="size-3.5" aria-hidden="true" />
				Panel
			</a>
			<a
				href={managerQrHref}
				aria-current={activeNav === 'qr' ? 'page' : undefined}
				class={[
					'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
					activeNav === 'qr'
						? 'bg-primary/10 text-primary'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'
				]}
			>
				<QrCode class="size-3.5" aria-hidden="true" />
				QR Kodları
			</a>
		</nav>
	{/if}
</header>
