<script lang="ts">
	import { onMount } from 'svelte';
	import jsQR from 'jsqr';
	import * as Card from '#lib/components/shadcn/ui/card/index.ts';
	import * as Dialog from '#lib/components/shadcn/ui/dialog/index.ts';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.ts';
	import { Button } from '#lib/components/shadcn/ui/button/index.ts';
	import { Progress } from '#lib/components/shadcn/ui/progress/index.ts';
	import { Separator } from '#lib/components/shadcn/ui/separator/index.ts';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Camera from '@lucide/svelte/icons/camera';
	import CameraOff from '@lucide/svelte/icons/camera-off';
	import ScanLine from '@lucide/svelte/icons/scan-line';
	import QrCode from '@lucide/svelte/icons/qr-code';
	import { signOut } from '#lib/client/auth/index.ts';

	type BreakType = 'short' | 'medium' | 'long';
	type BreakItem = {
		id: string;
		type: BreakType;
		start: string;
		end: string | null;
		minutes: number;
	};

	let { data } = $props();

	const onBreak = true;
	const totalMinutes = 60;
	const usedMinutes = 25;
	const breaks = [
		{ id: '1', type: 'short', start: '10:30', end: '10:45', minutes: 15 },
		{ id: '2', type: 'medium', start: '14:10', end: null, minutes: 10 }
	] as BreakItem[];

	const remainingMinutes = $derived(Math.max(totalMinutes - usedMinutes, 0));
	const usedPercent = $derived(
		totalMinutes ? Math.min((usedMinutes / totalMinutes) * 100, 100) : 0
	);

	const typeLabel: Record<BreakType, string> = { short: 'Kısa', medium: 'Orta', long: 'Uzun' };

	// Kamera
	let videoEl = $state<HTMLVideoElement>();
	let stream: MediaStream | null = null;
	let cameraOn = $state(false);
	let cameraError = $state('');

	// QR okuma
	const MAX_SCAN_WIDTH = 480;
	let scanning = false;
	let raf = 0;
	let canvas: HTMLCanvasElement | null = null;
	let scannedValue = $state('');
	let dialogOpen = $state(false);

	async function startCamera() {
		cameraError = '';
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: 'environment' },
				audio: false
			});
			cameraOn = true;
		} catch {
			cameraError = 'Kamera açılamadı. Tarayıcıdan kamera iznini kontrol et.';
		}
	}

	function stopCamera() {
		stopScan();
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		cameraOn = false;
	}

	function startScan() {
		cancelAnimationFrame(raf);
		scanning = true;
		raf = requestAnimationFrame(scanFrame);
	}

	function stopScan() {
		scanning = false;
		cancelAnimationFrame(raf);
	}

	function scanFrame() {
		if (!scanning || !videoEl) return;

		if (videoEl.readyState >= videoEl.HAVE_ENOUGH_DATA && videoEl.videoWidth) {
			const scale = Math.min(1, MAX_SCAN_WIDTH / videoEl.videoWidth);
			const w = Math.round(videoEl.videoWidth * scale);
			const h = Math.round(videoEl.videoHeight * scale);

			canvas ??= document.createElement('canvas');
			canvas.width = w;
			canvas.height = h;
			const ctx = canvas.getContext('2d', { willReadFrequently: true });

			if (ctx) {
				ctx.drawImage(videoEl, 0, 0, w, h);
				const img = ctx.getImageData(0, 0, w, h);
				const code = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
				if (code?.data) {
					onScanned(code.data);
					return;
				}
			}
		}

		raf = requestAnimationFrame(scanFrame);
	}

	function onScanned(value: string) {
		stopScan();
		scannedValue = value;
		dialogOpen = true;
		navigator.vibrate?.(100);
	}

	// Popup kapanınca kamera açıksa okumaya devam et
	function onDialogChange(open: boolean) {
		if (!open && cameraOn) startScan();
	}

	function confirmScan() {
		// TODO: scannedValue (location token) ile sunucuya mola başlat/bitir isteği gönder
		dialogOpen = false;
		stopCamera();
	}

	$effect(() => {
		if (cameraOn && videoEl && stream) {
			videoEl.srcObject = stream;
			videoEl
				.play()
				.then(startScan)
				.catch(() => {});
		}
	});

	// onMount yalnızca tarayıcıda çalışır; dönen fonksiyon sayfa kapanırken çağrılır
	onMount(() => stopCamera);
</script>

<main class="min-h-dvh">
	<div class="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-background px-4 pt-4 pb-8">
		<!-- Header -->
		<header class="flex items-center justify-between gap-3">
			<div class="min-w-0">
				<h1 class="truncate text-xl font-semibold tracking-tight">Merhaba {data.name}</h1>
				<div class="mt-1 flex items-center gap-2">
					<Badge>Personel</Badge>
					<span class="truncate text-sm text-muted-foreground">Kızılay Şubesi</span>
				</div>
			</div>
			<Button variant="outline" size="sm" onclick={async () => await signOut()}>
				<LogOut class="size-4" />
				Çıkış yap
			</Button>
		</header>

		<!-- Durum kartı -->
		<Card.Root class="bg-card text-white">
			<Card.Header>
				<Card.Description class="text-white/60">Şu anki durum</Card.Description>
				<Card.Title class="text-2xl">
					{onBreak ? 'Moladasın' : 'Çalışıyorsun'}
				</Card.Title>
			</Card.Header>
			<Card.Content class="space-y-4">
				<div class="flex items-end gap-2">
					<span class="text-6xl leading-none font-bold tabular-nums">{remainingMinutes}</span>
					<span class="pb-1 text-lg text-white/70">dk kaldı</span>
				</div>

				<Progress value={usedPercent} max={100} class="h-2 bg-white/20 [&>div]:bg-white" />

				<div class="flex justify-between text-sm">
					<div>
						<p class="text-white/60">Kullanılan</p>
						<p class="font-medium tabular-nums">{usedMinutes} dk</p>
					</div>
					<div class="text-right">
						<p class="text-white/60">Toplam mola</p>
						<p class="font-medium tabular-nums">{totalMinutes} dk</p>
					</div>
				</div>
			</Card.Content>
		</Card.Root>

		<!-- Kamera kartı -->
		<Card.Root>
			<Card.Header>
				<Card.Title>{onBreak ? 'Molayı bitir' : 'Molaya çık'}</Card.Title>
				<Card.Description>Çalışma alanındaki QR kodu okut.</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-3">
				<div
					class="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border bg-muted"
				>
					{#if cameraOn}
						<video bind:this={videoEl} class="size-full object-cover" playsinline muted></video>
						<div
							class="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/90"
						></div>
					{:else}
						<div class="flex flex-col items-center gap-2 text-sm text-muted-foreground">
							<ScanLine class="size-10" />
							<span>Kamera kapalı</span>
						</div>
					{/if}
				</div>

				{#if cameraError}
					<p class="text-sm text-destructive">{cameraError}</p>
				{/if}

				{#if cameraOn}
					<Button variant="outline" class="w-full" onclick={stopCamera}>
						<CameraOff class="size-4" />
						Kamerayı kapat
					</Button>
				{:else}
					<Button class="w-full" onclick={startCamera}>
						<Camera class="size-4" />
						Kamerayı aç
					</Button>
				{/if}
			</Card.Content>
		</Card.Root>

		<!-- Bugünkü molalar (birden fazlaysa) -->
		{#if breaks.length > 1}
			<Card.Root>
				<Card.Header>
					<Card.Title>Bugünkü molalar</Card.Title>
					<Card.Description>{breaks.length} mola</Card.Description>
				</Card.Header>
				<Card.Content class="p-0">
					{#each breaks as b, i (b.id)}
						{#if i > 0}<Separator />{/if}
						<div class="flex items-center justify-between px-6 py-3">
							<div class="flex items-center gap-3">
								<Badge variant="outline">{typeLabel[b.type]}</Badge>
								<span class="text-sm tabular-nums">
									{b.start} – {b.end ?? 'devam ediyor'}
								</span>
							</div>
							<span class="text-sm font-medium tabular-nums">{b.minutes} dk</span>
						</div>
					{/each}
				</Card.Content>
			</Card.Root>
		{/if}
	</div>
</main>

<!-- QR okundu popup'ı -->
<Dialog.Root bind:open={dialogOpen} onOpenChange={onDialogChange}>
	<Dialog.Content class="max-w-sm">
		<Dialog.Header>
			<div
				class="mb-2 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"
			>
				<QrCode class="size-6" />
			</div>
			<Dialog.Title>QR kod okundu</Dialog.Title>
			<Dialog.Description>
				{onBreak ? 'Molayı bitirmek' : 'Molaya çıkmak'} için onayla.
			</Dialog.Description>
		</Dialog.Header>

		<p class="rounded-lg border bg-muted p-3 font-mono text-sm break-all">{scannedValue}</p>

		<Dialog.Footer class="gap-2">
			<Button onclick={confirmScan}>{onBreak ? 'Molayı bitir' : 'Molaya çık'}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
