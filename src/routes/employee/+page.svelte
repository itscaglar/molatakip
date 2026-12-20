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
					(activeTiming.stage === 'outbound' || activeTiming.stage === 'break') &&
						'ring-primary/25',
					activeTiming.stage === 'return' &&
						'bg-amber-50/50 ring-amber-500/40 dark:bg-amber-950/20',
					activeTiming.stage === 'overdue' && 'bg-destructive/5 ring-destructive/50'
				]}
			>
				<CardHeader class="pb-1">
					<div class="flex items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<Timer
								class={[
									'size-4',
									(activeTiming.stage === 'outbound' || activeTiming.stage === 'break') &&
										'text-primary',
									activeTiming.stage === 'return' && 'text-amber-600 dark:text-amber-400',
									activeTiming.stage === 'overdue' && 'text-destructive'
								]}
							/>
							<CardTitle class="text-base">
								{#if activeTiming.stage === 'overdue'}
									Mola Süresi Aşıldı
								{:else if activeTiming.stage === 'return'}
									Dönüş Yol Süresi
								{:else if activeTiming.stage === 'outbound'}
									Gidiş Yol Süresi
								{:else}
									Moladasınız
								{/if}
							</CardTitle>
						</div>

						{#if activeTiming.stage === 'overdue'}
							<Badge variant="destructive">Gecikmeli</Badge>
						{:else if activeTiming.stage === 'return'}
							<Badge class="bg-amber-500 text-white hover:bg-amber-500">Dönüş Yolu</Badge>
						{:else if activeTiming.stage === 'outbound'}
							<Badge variant="secondary" class="bg-primary/15 text-primary">Gidiş Yolu</Badge>
						{:else}
							<Badge>Aktif</Badge>
						{/if}
					</div>
				</CardHeader>

				<CardContent class="space-y-4">
					<!-- 3-Stage Sequential Timer: Outbound (Left) -> Break (Center) -> Return (Right) -->
					<div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
						<!-- Left: Outbound Travel -->
						<div
							class={[
								'flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors',
								activeTiming.stage === 'outbound'
									? 'border-primary/40 bg-primary/10 text-primary ring-1 ring-primary/20'
									: 'border-border/60 bg-muted/40 text-muted-foreground opacity-70'
							]}
						>
							<span class="text-[10px] leading-tight font-medium tracking-wide uppercase">
								Gidiş Yolu
							</span>
							<span class="mt-1 text-base font-semibold tracking-tight tabular-nums">
								{formatCountdown(activeTiming.remainingOutboundSeconds)}
							</span>
						</div>

						<!-- Center: Main Remaining Break Duration -->
						<div
							class={[
								'flex min-w-29 flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition-colors',
								activeTiming.stage === 'break' &&
									'border-primary/40 bg-primary/5 text-foreground ring-1 ring-primary/20',
								activeTiming.stage === 'outbound' &&
									'border-border/70 bg-background text-foreground',
								activeTiming.stage === 'return' &&
									'border-border/60 bg-muted/40 text-muted-foreground opacity-75',
								activeTiming.stage === 'overdue' &&
									'border-destructive/40 bg-destructive/10 text-destructive ring-1 ring-destructive/20'
							]}
						>
							<span
								class={[
									'text-[10px] leading-tight font-medium tracking-wide uppercase',
									activeTiming.stage === 'overdue'
										? 'text-destructive'
										: activeTiming.stage === 'break'
											? 'text-primary'
											: 'text-muted-foreground'
								]}
							>
								{activeTiming.stage === 'overdue' ? 'Gecikme' : 'Kalan Süre'}
							</span>
							{#if activeTiming.stage === 'overdue'}
								<span
									class="mt-0.5 text-3xl font-bold tracking-tight text-destructive tabular-nums sm:text-4xl"
								>
									+{formatCountdown(activeTiming.elapsedSeconds - activeTiming.allowedTotalSeconds)}
								</span>
							{:else}
								<span class="mt-0.5 text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
									{formatCountdown(activeTiming.remainingBreakSeconds)}
								</span>
							{/if}
						</div>

						<!-- Right: Return Travel -->
						<div
							class={[
								'flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors',
								activeTiming.stage === 'return' &&
									'border-amber-500/50 bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-200',
								(activeTiming.stage === 'outbound' || activeTiming.stage === 'break') &&
									'border-border/70 bg-background text-muted-foreground',
								activeTiming.stage === 'overdue' &&
									'border-destructive/30 bg-destructive/5 text-destructive/75 opacity-80'
							]}
						>
							<span class="text-[10px] leading-tight font-medium tracking-wide uppercase">
								Dönüş Yolu
							</span>
							<span class="mt-1 text-base font-semibold tracking-tight tabular-nums">
								{formatCountdown(activeTiming.remainingReturnSeconds)}
							</span>
						</div>
					</div>

					<div class="space-y-1.5">
						<p
							class={[
								'text-center text-xs font-medium',
								activeTiming.stage === 'outbound' && 'text-primary',
								activeTiming.stage === 'break' && 'text-muted-foreground',
								activeTiming.stage === 'return' && 'text-amber-700 dark:text-amber-300',
								activeTiming.stage === 'overdue' && 'text-destructive'
							]}
						>
							{#if activeTiming.stage === 'outbound'}
								Gidiş yol süresi sayılıyor
							{:else if activeTiming.stage === 'break'}
								Mola süresi devam ediyor
							{:else if activeTiming.stage === 'return'}
								Dönüş yol süresi — mola alanından ayrılın
							{:else}
								Mola süresi aşıldı — +{activeTiming.lateMinutes} dk gecikme
							{/if}
						</p>

						<Progress
							value={activeTiming.progressPercent}
							max={100}
							aria-label="Mola ilerleme durumu"
							class={[
								'h-3',
								activeTiming.stage === 'return' && '**:data-[slot=progress-indicator]:bg-amber-500',
								activeTiming.stage === 'overdue' &&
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

					{#if activeTiming.stage === 'return'}
						<Alert class="border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
							<TriangleAlert />
							<AlertTitle>Dönüş yol süresi — mola alanından ayrılın</AlertTitle>
							<AlertDescription class="text-amber-800 dark:text-amber-200/90">
								Dönüş yol süresinden {formatCountdown(activeTiming.remainingReturnSeconds)} kaldı. Lütfen
								iş yerinize dönüp QR okutun.
							</AlertDescription>
						</Alert>
					{:else if activeTiming.stage === 'overdue'}
						<Alert variant="destructive" class="border-destructive/40 bg-destructive/10">
							<CircleAlert />
							<AlertTitle>Mola süresi aşıldı — +{activeTiming.lateMinutes} dk gecikme</AlertTitle>
							<AlertDescription>Lütfen QR okutarak molayı bitirin.</AlertDescription>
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
