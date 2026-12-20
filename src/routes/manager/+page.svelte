<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CheckCheckIcon from '@lucide/svelte/icons/check-check';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import CoffeeIcon from '@lucide/svelte/icons/coffee';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import QrCodeIcon from '@lucide/svelte/icons/qr-code';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import { toast } from 'svelte-sonner';
	import {
		STORE_NAME,
		computeBreakTiming,
		formatCountdown,
		formatIstanbulTime,
		type BreakTiming,
		type ManagerBreakDto,
		type ManagerDashboardData,
		type ManagerLateItemDto
	} from '#lib/breaks.ts';
	import AppHeader from '#lib/components/app-header.svelte';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.js';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';
	import { Card, CardContent } from '#lib/components/shadcn/ui/card/index.js';
	import { Progress } from '#lib/components/shadcn/ui/progress/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '#lib/components/shadcn/ui/table/index.js';
	import type { PageProps } from './$types';

	const POLL_INTERVAL_MS = 6000;

	let { data }: PageProps = $props();

	let polledDashboard = $state.raw<ManagerDashboardData | null>(null);
	let tickMs = $state(0);
	let clockOffsetMs = $state(0);
	let isRefreshing = $state(false);
	let activeRequestController: AbortController | null = null;

	const dashboard = $derived(polledDashboard ?? data.dashboard);

	const effectiveNow = $derived(
		tickMs > 0 ? new Date(tickMs + clockOffsetMs) : new Date(dashboard.serverNowIso)
	);

	interface LiveActiveBreak extends ManagerBreakDto {
		timing: BreakTiming;
	}

	const liveActiveBreaks = $derived<LiveActiveBreak[]>(
		dashboard.activeBreaks.map((item) => ({
			...item,
			timing: computeBreakTiming(
				item.startedAt,
				item.durationMinutes,
				item.bufferMinutes,
				effectiveNow
			)
		}))
	);

	const liveActiveById = $derived.by(() => {
		const lookup: Record<string, LiveActiveBreak> = {};
		for (const item of liveActiveBreaks) {
			lookup[item.id] = item;
		}
		return lookup;
	});

	const liveLateItems = $derived.by<ManagerLateItemDto[]>(() => {
		const activeOverdue: ManagerLateItemDto[] = liveActiveBreaks
			.filter((item) => item.timing.lateMinutes > 0)
			.map((item) => ({
				id: item.id,
				userId: item.userId,
				userName: item.userName,
				userEmail: item.userEmail,
				qrLabel: item.qrLabel,
				durationMinutes: item.durationMinutes,
				bufferMinutes: item.bufferMinutes,
				startedAt: item.startedAt,
				endedAt: item.endedAt,
				status: item.status,
				isActive: true,
				lateMinutes: item.timing.lateMinutes
			}));

		const activeIdMap: Record<string, true> = {};
		for (const item of activeOverdue) {
			activeIdMap[item.id] = true;
		}

		const completedLate = dashboard.lateItems.filter(
			(item) => !item.isActive && !activeIdMap[item.id]
		);

		return [...activeOverdue, ...completedLate].sort((a, b) => {
			if (a.isActive !== b.isActive) {
				return a.isActive ? -1 : 1;
			}
			if (b.lateMinutes !== a.lateMinutes) {
				return b.lateMinutes - a.lateMinutes;
			}
			return b.startedAt.localeCompare(a.startedAt);
		});
	});

	const formattedWorkDate = $derived.by(() => {
		const parts = dashboard.workDate.split('-');
		if (parts.length !== 3) return dashboard.workDate;
		const parsed = new Date(`${dashboard.workDate}T12:00:00Z`);
		return new Intl.DateTimeFormat('tr-TR', {
			day: 'numeric',
			month: 'long',
			weekday: 'long',
			timeZone: 'UTC'
		}).format(parsed);
	});

	async function fetchLatestDashboard(manual: boolean): Promise<void> {
		if (activeRequestController) {
			activeRequestController.abort();
		}

		const controller = new AbortController();
		activeRequestController = controller;

		if (manual) {
			isRefreshing = true;
		}

		try {
			const response = await fetch(resolve('/api/manager/dashboard'), {
				method: 'GET',
				cache: 'no-store',
				signal: controller.signal
			});

			if (!response.ok) {
				if (manual) {
					toast.error('Panel verileri güncellenemedi.');
				}
				return;
			}

			const nextData = (await response.json()) as ManagerDashboardData;
			polledDashboard = nextData;
			const now = Date.now();
			clockOffsetMs = new Date(nextData.serverNowIso).getTime() - now;
			tickMs = now;
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') {
				return;
			}
			if (manual) {
				toast.error('Bağlantı hatası. Veriler yenilenemedi.');
			}
		} finally {
			if (activeRequestController === controller) {
				activeRequestController = null;
			}
			if (manual) {
				isRefreshing = false;
			}
		}
	}

	onMount(() => {
		const initialServerMs = new Date(dashboard.serverNowIso).getTime();
		const initialLocalMs = Date.now();
		clockOffsetMs = initialServerMs - initialLocalMs;
		tickMs = initialLocalMs;

		const clockTimer = window.setInterval(() => {
			tickMs = Date.now();
		}, 1000);

		const pollTimer = window.setInterval(() => {
			void fetchLatestDashboard(false);
		}, POLL_INTERVAL_MS);

		return () => {
			window.clearInterval(clockTimer);
			window.clearInterval(pollTimer);
			activeRequestController?.abort();
			activeRequestController = null;
		};
	});

	function handleVisibilityChange() {
		if (document.visibilityState === 'visible') {
			void fetchLatestDashboard(false);
		}
	}

	function getLogStatus(item: ManagerBreakDto): {
		label: string;
		variant: 'default' | 'secondary' | 'destructive';
		className?: string;
	} {
		if (item.status === 'active' && item.endedAt === null) {
			const live = liveActiveById[item.id];
			const lateMinutes = live ? live.timing.lateMinutes : item.lateMinutes;
			if (lateMinutes > 0) {
				return {
					label: `Gecikmeli (+${lateMinutes} dk)`,
					variant: 'destructive'
				};
			}
			return {
				label: 'Aktif',
				variant: 'default'
			};
		}

		if (item.status === 'late') {
			return {
				label: `Gecikmeli (+${Math.max(1, item.lateMinutes)} dk)`,
				variant: 'destructive'
			};
		}

		return {
			label: 'Tamamlandı',
			variant: 'secondary',
			className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
		};
	}

	function getProgressClass(phase: BreakTiming['phase']): string {
		if (phase === 'overdue') {
			return 'h-2 bg-destructive/15 **:data-[slot=progress-indicator]:bg-destructive';
		}
		if (phase === 'buffer') {
			return 'h-2 bg-amber-500/15 **:data-[slot=progress-indicator]:bg-amber-500';
		}
		return 'h-2';
	}
</script>

<svelte:head>
	<title>Yönetici Paneli — MolaTakip ({STORE_NAME})</title>
</svelte:head>

<svelte:document onvisibilitychange={handleVisibilityChange} />

<AppHeader userName={data.user.name} role="manager" activeNav="dashboard" />

<main class="mx-auto max-w-3xl space-y-5 px-4 py-4 pb-10">
	<!-- Subtle Date Bar -->
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
		<div class="flex items-center gap-1.5">
			<CalendarDaysIcon class="size-3.5" />
			<span class="font-medium text-foreground">{STORE_NAME}</span>
			<span>•</span>
			<span class="capitalize">{formattedWorkDate}</span>
		</div>
		<span class="tabular-nums">Saat: {formatIstanbulTime(effectiveNow)}</span>
	</div>

	<!-- 1. Late / Overdue Alert Section (Top) -->
	<section aria-labelledby="late-heading" class="space-y-2.5">
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<h1 id="late-heading" class="text-base font-semibold tracking-tight">Gecikenler</h1>
				{#if liveLateItems.length > 0}
					<Badge variant="destructive" class="tabular-nums">{liveLateItems.length}</Badge>
				{/if}
			</div>
		</div>

		{#if liveLateItems.length > 0}
			<Card class="border-destructive/40 bg-destructive/5 py-0 shadow-xs">
				<CardContent class="divide-y divide-destructive/15 p-0">
					{#each liveLateItems as item (item.id)}
						<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
							<div class="min-w-0 space-y-0.5">
								<div class="flex flex-wrap items-center gap-2">
									<TriangleAlertIcon class="size-4 shrink-0 text-destructive" />
									<span class="truncate font-semibold text-foreground">{item.userName}</span>
									<span
										class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium {item.isActive
											? 'bg-destructive/15 text-destructive'
											: 'bg-muted text-muted-foreground'}"
									>
										{item.isActive ? 'Şu an molada' : 'Geç döndü'}
									</span>
								</div>
								<p class="pl-6 text-xs text-muted-foreground">
									{item.durationMinutes} dk mola • Başlangıç {formatIstanbulTime(item.startedAt)}
									{#if item.endedAt}
										• Bitiş {formatIstanbulTime(item.endedAt)}
									{/if}
								</p>
							</div>
							<Badge variant="destructive" class="px-2.5 py-1 text-xs font-semibold tabular-nums">
								+{item.lateMinutes} dk gecikme
							</Badge>
						</div>
					{/each}
				</CardContent>
			</Card>
		{:else}
			<Card class="border-emerald-500/25 bg-emerald-500/5 py-0">
				<CardContent class="flex items-center gap-3 px-4 py-3.5">
					<div
						class="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
					>
						<CheckCheckIcon class="size-4" />
					</div>
					<div>
						<p class="text-sm font-medium text-foreground">Geciken yok</p>
						<p class="text-xs text-muted-foreground">Bugün geciken çalışan bulunmuyor.</p>
					</div>
				</CardContent>
			</Card>
		{/if}
	</section>

	<!-- 2. Live Active Breaks (Main Section) -->
	<section aria-labelledby="active-heading" class="space-y-2.5">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<h2 id="active-heading" class="text-base font-semibold tracking-tight">Aktif Molalar</h2>
				<Badge variant="secondary" class="tabular-nums">{liveActiveBreaks.length}</Badge>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
				>
					<span class="size-1.5 animate-pulse rounded-full bg-emerald-500"></span>
					Canlı
				</span>
			</div>

			<div class="flex items-center gap-2">
				<Button variant="outline" size="sm" href={resolve('/manager/qr')}>
					<QrCodeIcon class="size-3.5" />
					QR Kodlarını Yönet
				</Button>
				<Button
					variant="outline"
					size="icon-sm"
					aria-label="Yenile"
					title="Yenile"
					disabled={isRefreshing}
					onclick={() => {
						void fetchLatestDashboard(true);
					}}
				>
					<RefreshCwIcon class="size-3.5 {isRefreshing ? 'animate-spin' : ''}" />
				</Button>
			</div>
		</div>

		{#if liveActiveBreaks.length > 0}
			<div class="space-y-3">
				{#each liveActiveBreaks as item (item.id)}
					<Card
						class="py-0 {item.timing.phase === 'overdue'
							? 'border-destructive/45 bg-destructive/5'
							: item.timing.phase === 'buffer'
								? 'border-amber-500/45 bg-amber-500/5'
								: ''}"
					>
						<CardContent class="space-y-3 px-4 py-3.5">
							<div class="flex flex-wrap items-start justify-between gap-2">
								<div class="min-w-0 space-y-1">
									<div class="flex flex-wrap items-center gap-2">
										<p class="font-semibold text-foreground">{item.userName}</p>
										{#if item.timing.phase === 'overdue'}
											<Badge variant="destructive" class="tabular-nums">
												+{item.timing.lateMinutes} dk gecikme
											</Badge>
										{:else if item.timing.phase === 'buffer'}
											<Badge
												variant="secondary"
												class="bg-amber-500/15 text-amber-800 dark:text-amber-300"
											>
												Gidiş-dönüş payı
											</Badge>
										{:else}
											<Badge variant="outline">Molada</Badge>
										{/if}
									</div>
									<div
										class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
									>
										<span class="inline-flex items-center gap-1">
											<ClockIcon class="size-3" />
											Başlangıç: {formatIstanbulTime(item.startedAt)}
										</span>
										<span>Süre: {item.durationMinutes} dk</span>
										{#if item.qrLabel}
											<span class="inline-flex items-center gap-1">
												<MapPinIcon class="size-3" />
												{item.qrLabel}
											</span>
										{/if}
									</div>
								</div>

								<div class="text-right tabular-nums">
									<p class="text-xs text-muted-foreground">
										Geçen: <span class="font-semibold text-foreground">
											{formatCountdown(item.timing.elapsedSeconds)}
										</span>
									</p>
									{#if item.timing.phase === 'normal'}
										<p class="text-xs text-muted-foreground">
											Kalan: <span class="font-semibold text-primary">
												{formatCountdown(item.timing.remainingBaseSeconds)}
											</span>
										</p>
									{:else if item.timing.phase === 'buffer'}
										<p class="text-xs font-medium text-amber-700 dark:text-amber-300">
											Pay kalan: {formatCountdown(item.timing.remainingGraceSeconds)}
										</p>
									{:else}
										<p class="text-xs font-semibold text-destructive">Süre aşıldı</p>
									{/if}
								</div>
							</div>

							<Progress
								value={item.timing.progressPercent}
								max={100}
								class={getProgressClass(item.timing.phase)}
							/>
						</CardContent>
					</Card>
				{/each}
			</div>
		{:else}
			<Card class="py-0">
				<CardContent class="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
					<div
						class="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"
					>
						<CoffeeIcon class="size-5" />
					</div>
					<p class="text-sm font-medium text-foreground">Şu an molada çalışan yok.</p>
				</CardContent>
			</Card>
		{/if}
	</section>

	<!-- 3. Today's Break Logs (Below Live Section) -->
	<section aria-labelledby="logs-heading" class="space-y-2.5">
		<div class="flex items-center gap-2">
			<h2 id="logs-heading" class="text-base font-semibold tracking-tight">
				Bugünkü Mola Kayıtları
			</h2>
			<Badge variant="secondary" class="tabular-nums">{dashboard.todayBreaks.length}</Badge>
		</div>

		{#if dashboard.todayBreaks.length > 0}
			<Card class="overflow-hidden py-0">
				<!-- Desktop / Tablet Table -->
				<div class="hidden sm:block">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead class="pl-4">Çalışan</TableHead>
								<TableHead>Süre</TableHead>
								<TableHead>Başlangıç</TableHead>
								<TableHead>Bitiş</TableHead>
								<TableHead class="pr-4 text-right">Durum</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{#each dashboard.todayBreaks as item (item.id)}
								{@const statusBadge = getLogStatus(item)}
								<TableRow>
									<TableCell class="pl-4 font-medium">
										<div>{item.userName}</div>
										{#if item.qrLabel}
											<div class="text-xs font-normal text-muted-foreground">{item.qrLabel}</div>
										{/if}
									</TableCell>
									<TableCell class="tabular-nums">{item.durationMinutes} dk</TableCell>
									<TableCell class="tabular-nums">{formatIstanbulTime(item.startedAt)}</TableCell>
									<TableCell class="tabular-nums">
										{#if item.endedAt}
											{formatIstanbulTime(item.endedAt)}
										{:else}
											<span class="text-muted-foreground">Devam ediyor</span>
										{/if}
									</TableCell>
									<TableCell class="pr-4 text-right">
										<Badge variant={statusBadge.variant} class={statusBadge.className}>
											{statusBadge.label}
										</Badge>
									</TableCell>
								</TableRow>
							{/each}
						</TableBody>
					</Table>
				</div>

				<!-- Mobile Stacked List -->
				<div class="divide-y sm:hidden">
					{#each dashboard.todayBreaks as item (item.id)}
						{@const statusBadge = getLogStatus(item)}
						<div class="space-y-1.5 px-4 py-3">
							<div class="flex items-center justify-between gap-2">
								<span class="truncate font-medium text-foreground">{item.userName}</span>
								<Badge variant={statusBadge.variant} class={statusBadge.className}>
									{statusBadge.label}
								</Badge>
							</div>
							<div
								class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground"
							>
								<span class="tabular-nums">Süre: {item.durationMinutes} dk</span>
								<span class="tabular-nums">Başlangıç: {formatIstanbulTime(item.startedAt)}</span>
								<span class="tabular-nums">
									Bitiş: {item.endedAt ? formatIstanbulTime(item.endedAt) : 'Devam ediyor'}
								</span>
							</div>
							{#if item.qrLabel}
								<p class="text-[11px] text-muted-foreground">{item.qrLabel}</p>
							{/if}
						</div>
					{/each}
				</div>
			</Card>
		{:else}
			<Card class="py-0">
				<CardContent class="px-4 py-8 text-center">
					<p class="text-sm text-muted-foreground">Bugün henüz mola kaydı yok.</p>
				</CardContent>
			</Card>
		{/if}
	</section>
</main>
