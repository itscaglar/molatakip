<script lang="ts">
	import { createSubscriber } from 'svelte/reactivity';
	import type { PageProps } from './$types';
	import { toast } from 'svelte-sonner';
	import {
		CircleAlert,
		Clock,
		Coffee,
		RotateCcwClock,
		QrCode,
		Timer,
		TriangleAlert
	} from '@lucide/svelte';
	import AppHeader from '#lib/components/app-header.svelte';
	import QrScanner from '#lib/components/qr-scanner.svelte';
	import { Alert, AlertDescription, AlertTitle } from '#lib/components/shadcn/ui/alert/index.js';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.js';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/shadcn/ui/card/index.js';
	import { Progress } from '#lib/components/shadcn/ui/progress/index.js';
	import { Separator } from '#lib/components/shadcn/ui/separator/index.js';
	import {
		ALLOWED_BREAK_DURATIONS,
		TOTAL_BUFFER_MINUTES,
		computeBreakTiming,
		formatCountdown,
		formatIstanbulTime,
		type BreakDuration,
		type EmployeeDashboardData,
		type ScanQrResult
	} from '#lib/breaks.ts';

	type ScanEndpointResponse = ScanQrResult & {
		dashboard?: EmployeeDashboardData;
	};

	let { data }: PageProps = $props();

	let dashboard = $derived<EmployeeDashboardData>(data.dashboard);
	let selectedDuration = $state<BreakDuration>(15);
	let isSubmittingScan = $state(false);

	const subscribeToClock = createSubscriber((update) => {
		const intervalId = setInterval(update, 1000);
		return () => {
			clearInterval(intervalId);
		};
	});

	let serverClockSync = $derived.by(() => {
		const serverMs = new Date(dashboard.serverNowIso).getTime();
		const localMs = Date.now();
		return {
			serverMs: Number.isFinite(serverMs) ? serverMs : localMs,
			capturedAtMs: localMs
		};
	});

	let activeBreak = $derived(dashboard.activeBreak);
	let isOnBreak = $derived(activeBreak !== null);
	let activeTiming = $derived.by(() => {
		if (!activeBreak) {
			return null;
		}
		subscribeToClock();
		const elapsedSinceSyncMs = Math.max(0, Date.now() - serverClockSync.capturedAtMs);
		const syncedNow = new Date(serverClockSync.serverMs + elapsedSinceSyncMs);
		return computeBreakTiming(
			activeBreak.startedAt,
			activeBreak.durationMinutes,
			activeBreak.bufferMinutes,
			syncedNow
		);
	});

	async function handleScan(code: string): Promise<void> {
		if (isSubmittingScan) {
			return;
		}

		isSubmittingScan = true;
		try {
			const response = await fetch('/api/employee/scan', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					code,
					durationMinutes: selectedDuration
				})
			});

			let payload: ScanEndpointResponse | null = null;
			try {
				payload = (await response.json()) as ScanEndpointResponse;
			} catch {
				payload = null;
			}

			if (payload?.dashboard) {
				dashboard = payload.dashboard;
			}

			if (payload?.ok) {
				if (payload.action === 'ended' && payload.isLate) {
					toast.warning(payload.message);
				} else {
					toast.success(payload.message);
				}
				return;
			}

			toast.error(payload?.error ?? 'QR kod işlemi tamamlanamadı. Lütfen tekrar deneyin.');
		} catch {
			toast.error('Sunucuya bağlanılamadı. Lütfen internet bağlantınızı kontrol edin.');
		} finally {
			isSubmittingScan = false;
		}
	}
</script>

<svelte:head>
	<title>Çalışan Paneli — MolaTakip</title>
</svelte:head>

<div class="min-h-screen bg-muted/30">
	<AppHeader userName={data.user.name} role="employee" />

	<main class="mx-auto max-w-md space-y-4 px-4 py-4 pb-8">
		<!-- Section 1: Break Status & Progress Bar -->
		{#if activeBreak && activeTiming}
			<Card
				class={[
					activeTiming.phase === 'normal' && 'ring-primary/25',
					activeTiming.phase === 'buffer' &&
						'bg-amber-50/50 ring-amber-500/40 dark:bg-amber-950/20',
					activeTiming.phase === 'overdue' && 'bg-destructive/5 ring-destructive/50'
				]}
			>
				<CardHeader class="pb-1">
					<div class="flex items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<Timer
								class={[
									'size-4',
									activeTiming.phase === 'normal' && 'text-primary',
									activeTiming.phase === 'buffer' && 'text-amber-600 dark:text-amber-400',
									activeTiming.phase === 'overdue' && 'text-destructive'
								]}
							/>
							<CardTitle class="text-base">
								{#if activeTiming.phase === 'overdue'}
									Mola Süresi Aşıldı
								{:else if activeTiming.phase === 'buffer'}
									Yol Süresi İçindesiniz
								{:else}
									Moladasınız
								{/if}
							</CardTitle>
						</div>

						{#if activeTiming.phase === 'overdue'}
							<Badge variant="destructive">Gecikmeli</Badge>
						{:else if activeTiming.phase === 'buffer'}
							<Badge class="bg-amber-500 text-white hover:bg-amber-500">Yol Süresi</Badge>
						{:else}
							<Badge>Aktif</Badge>
						{/if}
					</div>
				</CardHeader>

				<CardContent class="space-y-4">
					<div class="text-center">
						{#if activeTiming.phase === 'normal'}
							<p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
								Kalan süre
							</p>
							<p class="mt-1 text-4xl font-bold tracking-tight text-foreground tabular-nums">
								{formatCountdown(activeTiming.remainingBaseSeconds)}
							</p>
						{:else if activeTiming.phase === 'buffer'}
							<p
								class="text-xs font-medium tracking-wide text-amber-700 uppercase dark:text-amber-300"
							>
								Kalan yol süresi
							</p>
							<p
								class="mt-1 text-4xl font-bold tracking-tight text-amber-700 tabular-nums dark:text-amber-300"
							>
								{formatCountdown(activeTiming.remainingGraceSeconds)}
							</p>
						{:else}
							<p class="text-xs font-medium tracking-wide text-destructive uppercase">
								Gecikme süresi
							</p>
							<p class="mt-1 text-4xl font-bold tracking-tight text-destructive tabular-nums">
								+{formatCountdown(activeTiming.elapsedSeconds - activeTiming.allowedTotalSeconds)}
							</p>
							<p class="mt-0.5 text-xs font-semibold text-destructive">
								{activeTiming.lateMinutes} dk gecikme
							</p>
						{/if}
					</div>

					<div class="space-y-1.5">
						<Progress
							value={activeTiming.progressPercent}
							max={100}
							aria-label="Mola ilerleme durumu"
							class={[
								'h-3',
								activeTiming.phase === 'buffer' && '**:data-[slot=progress-indicator]:bg-amber-500',
								activeTiming.phase === 'overdue' &&
									'**:data-[slot=progress-indicator]:bg-destructive'
							]}
						/>
						<div class="flex items-center justify-between text-xs text-muted-foreground">
							<span>Başlangıç: {formatIstanbulTime(activeBreak.startedAt)}</span>
							<span>
								{activeBreak.durationMinutes} dk (+{activeBreak.bufferMinutes} dk yol)
							</span>
						</div>
					</div>

					{#if activeTiming.phase === 'buffer'}
						<Alert class="border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
							<TriangleAlert />
							<AlertTitle>Yol süresi içindesiniz</AlertTitle>
							<AlertDescription class="text-amber-800 dark:text-amber-200/90">
								{activeBreak.bufferMinutes} dakikalık yol toleransından
								{formatCountdown(activeTiming.remainingGraceSeconds)} kaldı. Lütfen iş yerinize dönüp
								QR okutun.
							</AlertDescription>
						</Alert>
					{:else if activeTiming.phase === 'overdue'}
						<Alert variant="destructive" class="border-destructive/40 bg-destructive/10">
							<CircleAlert />
							<AlertTitle>Mola süresi aşıldı</AlertTitle>
							<AlertDescription>
								{activeTiming.lateMinutes} dk gecikme. Lütfen QR okutarak molayı bitirin.
							</AlertDescription>
						</Alert>
					{/if}
				</CardContent>
			</Card>
		{:else}
			<Card>
				<CardHeader class="pb-1">
					<div class="flex items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<Coffee class="size-4 text-muted-foreground" />
							<CardTitle class="text-base">Molada değilsiniz</CardTitle>
						</div>
						<Badge variant="secondary">Hazır</Badge>
					</div>
					<CardDescription>Süre seçin ve aşağıdaki kamerayla QR kodu okutun</CardDescription>
				</CardHeader>

				<CardContent class="space-y-3">
					<div class="grid grid-cols-3 gap-2" role="group" aria-label="Mola süresi seçimi">
						{#each ALLOWED_BREAK_DURATIONS as duration (duration)}
							<Button
								type="button"
								variant={selectedDuration === duration ? 'default' : 'outline'}
								class="h-11 text-sm font-semibold"
								aria-pressed={selectedDuration === duration}
								disabled={isSubmittingScan}
								onclick={() => {
									selectedDuration = duration;
								}}
							>
								{duration} dk
							</Button>
						{/each}
					</div>

					<p class="flex items-center gap-1.5 text-xs text-muted-foreground">
						<Clock class="size-3.5 shrink-0" />
						<span>+{TOTAL_BUFFER_MINUTES} dk gidiş-dönüş yol süresi otomatik eklenir.</span>
					</p>
				</CardContent>
			</Card>
		{/if}

		<!-- Section 2: Camera QR Scanner -->
		<Card>
			<CardHeader class="pb-1">
				<div class="flex items-center gap-2">
					<QrCode class="size-4 text-primary" />
					<CardTitle class="text-base">
						{isOnBreak ? 'Molayı Bitirmek İçin QR Okutun' : 'Molayı Başlatmak İçin QR Okutun'}
					</CardTitle>
				</div>
				<CardDescription>
					{isOnBreak
						? 'Mola noktasındaki QR kodu okutarak molanızı sonlandırın.'
						: `${selectedDuration} dakikalık molayı başlatmak için QR kodu okutun.`}
				</CardDescription>
			</CardHeader>

			<CardContent>
				<QrScanner disabled={isSubmittingScan} {isOnBreak} onScan={handleScan} />
			</CardContent>
		</Card>

		<!-- Section 3: Today's Breaks -->
		<Card>
			<CardHeader class="pb-1">
				<div class="flex items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<RotateCcwClock class="size-4 text-muted-foreground" />
						<CardTitle class="text-base">Bugünkü Molalarım</CardTitle>
					</div>
					{#if dashboard.todayBreaks.length > 0}
						<Badge variant="outline">{dashboard.todayBreaks.length} kayıt</Badge>
					{/if}
				</div>
			</CardHeader>

			<CardContent>
				{#if dashboard.todayBreaks.length === 0}
					<p class="py-4 text-center text-sm text-muted-foreground">
						Bugün henüz mola kaydınız yok.
					</p>
				{:else}
					<div class="space-y-3">
						{#each dashboard.todayBreaks as item, index (item.id)}
							{#if index > 0}
								<Separator />
							{/if}
							<div class="flex items-center justify-between gap-3">
								<div class="min-w-0 space-y-0.5">
									<p class="text-sm font-medium text-foreground tabular-nums">
										{formatIstanbulTime(item.startedAt)} – {item.endedAt
											? formatIstanbulTime(item.endedAt)
											: 'Devam ediyor'}
									</p>
									<p class="truncate text-xs text-muted-foreground">
										{item.qrLabel
											? `${item.durationMinutes} dk · ${item.qrLabel}`
											: `${item.durationMinutes} dk`}
									</p>
								</div>

								{#if item.status === 'active'}
									<Badge>Aktif</Badge>
								{:else if item.status === 'late'}
									<Badge variant="destructive">
										Gecikmeli (+{Math.max(1, item.lateMinutes)} dk)
									</Badge>
								{:else}
									<Badge variant="secondary">Tamamlandı</Badge>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</CardContent>
		</Card>
	</main>
</div>
