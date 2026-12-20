<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { IScannerControls } from '@zxing/browser';
	import { Camera, CameraOff, Keyboard, LoaderCircle, RefreshCw } from '@lucide/svelte';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';
	import { Input } from '#lib/components/shadcn/ui/input/index.js';

	interface Props {
		disabled?: boolean;
		isOnBreak: boolean;
		onScan: (code: string) => Promise<void> | void;
	}

	const SCAN_COOLDOWN_MS = 3500;

	let { disabled = false, isOnBreak, onScan }: Props = $props();

	let isCameraOpen = $state(false);
	let cameraState = $state<'starting' | 'ready' | 'error'>('starting');
	let cameraError = $state<string | null>(null);
	let retryCount = $state(0);
	let cooldownActive = $state(false);
	let showManualEntry = $state(false);
	let manualCode = $state('');
	let isManualSubmitting = $state(false);

	let isProcessingCameraScan = false;
	let cooldownUntilMs = 0;
	let cooldownTimer: ReturnType<typeof setTimeout> | null = null;

	function triggerScanCooldown(): void {
		cooldownUntilMs = Date.now() + SCAN_COOLDOWN_MS;
		cooldownActive = true;

		if (cooldownTimer !== null) {
			clearTimeout(cooldownTimer);
		}

		cooldownTimer = setTimeout(() => {
			cooldownActive = false;
			cooldownTimer = null;
		}, SCAN_COOLDOWN_MS);
	}

	function stopVideoTracks(video: HTMLVideoElement): void {
		const mediaStream = video.srcObject;
		if (mediaStream instanceof MediaStream) {
			for (const track of mediaStream.getTracks()) {
				track.stop();
			}
		}
		video.srcObject = null;
	}

	function mapCameraErrorMessage(error: unknown): string {
		if (error instanceof DOMException) {
			switch (error.name) {
				case 'NotAllowedError':
				case 'PermissionDeniedError':
					return 'Kamera izni reddedildi. Tarayıcı ayarlarından kamera izni verip tekrar deneyin.';
				case 'NotFoundError':
				case 'DevicesNotFoundError':
					return 'Cihazda kullanılabilir bir kamera bulunamadı.';
				case 'NotReadableError':
				case 'TrackStartError':
					return 'Kamera şu anda başka bir uygulama tarafından kullanılıyor olabilir.';
				default:
					return 'Kamera başlatılamadı. Aşağıdan manuel kod girebilirsiniz.';
			}
		}

		return 'Kamera başlatılamadı. Aşağıdan manuel kod girebilirsiniz.';
	}

	function handleOpenCamera(): void {
		if (disabled || isCameraOpen) {
			return;
		}
		cameraError = null;
		cameraState = 'starting';
		cooldownUntilMs = 0;
		cooldownActive = false;
		isCameraOpen = true;
	}

	function handleCloseCamera(): void {
		isCameraOpen = false;
		cameraError = null;
		cameraState = 'starting';
		cooldownActive = false;
		if (cooldownTimer !== null) {
			clearTimeout(cooldownTimer);
			cooldownTimer = null;
		}
	}

	function handleRetryCamera(): void {
		cameraError = null;
		cameraState = 'starting';
		retryCount += 1;
	}

	async function handleManualSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const trimmedCode = manualCode.trim();
		if (!trimmedCode || disabled || isManualSubmitting) {
			return;
		}

		isManualSubmitting = true;
		try {
			await onScan(trimmedCode);
			manualCode = '';
			triggerScanCooldown();
		} finally {
			isManualSubmitting = false;
		}
	}

	function attachCamera(attempt: number): Attachment<HTMLVideoElement> {
		void attempt;

		return (video) => {
			let cancelled = false;
			let controls: IScannerControls | null = null;

			cameraState = 'starting';
			cameraError = null;

			async function startCamera(): Promise<void> {
				if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
					if (!cancelled) {
						cameraError =
							'Bu tarayıcıda kamera desteği bulunmuyor. Aşağıdan manuel kod girebilirsiniz.';
						cameraState = 'error';
					}
					return;
				}

				try {
					const { BrowserQRCodeReader } = await import('@zxing/browser');
					if (cancelled) {
						return;
					}

					const reader = new BrowserQRCodeReader(undefined, {
						delayBetweenScanAttempts: 250,
						delayBetweenScanSuccess: 1000
					});

					const onDecode = (result: { getText(): string } | undefined) => {
						if (!result || cancelled) {
							return;
						}

						const scannedCode = result.getText().trim();
						if (!scannedCode) {
							return;
						}

						if (disabled || isProcessingCameraScan || Date.now() < cooldownUntilMs) {
							return;
						}

						isProcessingCameraScan = true;
						triggerScanCooldown();

						void Promise.resolve(onScan(scannedCode))
							.then(() => {
								if (!cancelled) {
									handleCloseCamera();
								}
							})
							.catch(() => {
								if (!cancelled) {
									triggerScanCooldown();
								}
							})
							.finally(() => {
								isProcessingCameraScan = false;
							});
					};

					let activeControls: IScannerControls;
					try {
						activeControls = await reader.decodeFromConstraints(
							{
								video: { facingMode: { ideal: 'environment' } },
								audio: false
							},
							video,
							onDecode
						);
					} catch (constraintError) {
						if (
							constraintError instanceof DOMException &&
							(constraintError.name === 'OverconstrainedError' ||
								constraintError.name === 'ConstraintNotSatisfiedError')
						) {
							activeControls = await reader.decodeFromConstraints(
								{
									video: true,
									audio: false
								},
								video,
								onDecode
							);
						} else {
							throw constraintError;
						}
					}

					if (cancelled) {
						activeControls.stop();
						stopVideoTracks(video);
						return;
					}

					controls = activeControls;
					cameraState = 'ready';
				} catch (error) {
					if (!cancelled) {
						stopVideoTracks(video);
						cameraError = mapCameraErrorMessage(error);
						cameraState = 'error';
					}
				}
			}

			void startCamera();

			return () => {
				cancelled = true;
				controls?.stop();
				stopVideoTracks(video);
				if (cooldownTimer !== null) {
					clearTimeout(cooldownTimer);
					cooldownTimer = null;
				}
				cooldownActive = false;
			};
		};
	}

	let statusLabel = $derived.by(() => {
		if (cameraState === 'starting') {
			return 'Kamera başlatılıyor...';
		}
		if (disabled) {
			return 'QR kod işleniyor...';
		}
		if (cooldownActive) {
			return 'Okundu, lütfen bekleyin...';
		}
		return 'QR kodu kameraya gösterin';
	});
</script>

<div class="space-y-3">
	{#if isCameraOpen}
		<div
			class="relative aspect-4/3 max-h-64 w-full overflow-hidden rounded-xl border border-border bg-zinc-950"
		>
			<video
				{@attach attachCamera(retryCount)}
				playsinline
				muted
				autoplay
				class={[
					'h-full w-full object-cover transition-opacity duration-200',
					cameraState === 'ready' ? 'opacity-100' : 'opacity-0'
				]}
			></video>

			{#if cameraState === 'ready'}
				<div class="pointer-events-none absolute inset-0 flex items-center justify-center">
					<div class="relative size-40 sm:size-44">
						<span
							class={[
								'absolute top-0 left-0 size-6 rounded-tl-lg border-t-3 border-l-3 transition-colors',
								isOnBreak ? 'border-amber-400' : 'border-sky-400'
							]}
						></span>
						<span
							class={[
								'absolute top-0 right-0 size-6 rounded-tr-lg border-t-3 border-r-3 transition-colors',
								isOnBreak ? 'border-amber-400' : 'border-sky-400'
							]}
						></span>
						<span
							class={[
								'absolute bottom-0 left-0 size-6 rounded-bl-lg border-b-3 border-l-3 transition-colors',
								isOnBreak ? 'border-amber-400' : 'border-sky-400'
							]}
						></span>
						<span
							class={[
								'absolute right-0 bottom-0 size-6 rounded-br-lg border-r-3 border-b-3 transition-colors',
								isOnBreak ? 'border-amber-400' : 'border-sky-400'
							]}
						></span>
					</div>
				</div>

				<div class="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-zinc-950/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs"
					>
						{#if disabled}
							<LoaderCircle class="size-3.5 animate-spin" />
						{/if}
						{statusLabel}
					</span>
				</div>
			{:else if cameraState === 'starting'}
				<div
					class="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-zinc-200"
				>
					<LoaderCircle class="size-7 animate-spin text-zinc-300" />
					<p class="text-xs font-medium">{statusLabel}</p>
				</div>
			{:else}
				<div
					class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center text-zinc-100"
				>
					<CameraOff class="size-7 text-zinc-400" />
					<p class="max-w-xs text-xs leading-relaxed text-zinc-300">
						{cameraError ?? 'Kamera kullanılamıyor.'}
					</p>
					<Button type="button" variant="secondary" size="sm" onclick={handleRetryCamera}>
						<RefreshCw class="size-3.5" />
						Kamerayı Tekrar Dene
					</Button>
				</div>
			{/if}
		</div>
	{:else}
		<button
			type="button"
			{disabled}
			onclick={handleOpenCamera}
			class="group relative flex aspect-4/3 max-h-64 w-full cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted/40 p-5 text-center transition-colors hover:border-primary/50 hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
		>
			<div
				class="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-105 group-active:scale-95"
			>
				{#if disabled}
					<LoaderCircle class="size-7 animate-spin" />
				{:else}
					<Camera class="size-7" />
				{/if}
			</div>
			<div class="space-y-1">
				<p class="text-sm font-semibold text-foreground">
					{disabled ? 'QR kod işleniyor...' : 'Kamerayı Açmak İçin Dokunun'}
				</p>
				<p class="text-xs text-muted-foreground">QR kodu okutmak için dokunun</p>
			</div>
		</button>
	{/if}

	<div class="flex flex-col gap-2">
		<div class="flex flex-wrap items-center justify-center gap-2">
			{#if isCameraOpen}
				<Button type="button" variant="outline" size="sm" onclick={handleCloseCamera}>
					<CameraOff class="size-3.5" />
					Kamerayı Kapat
				</Button>
			{/if}
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class="text-xs text-muted-foreground"
				onclick={() => {
					showManualEntry = !showManualEntry;
				}}
			>
				<Keyboard class="size-3.5" />
				{showManualEntry ? 'Manuel girişi gizle' : 'Manuel kod gir'}
			</Button>
		</div>

		{#if showManualEntry}
			<form onsubmit={handleManualSubmit} class="flex items-center gap-2">
				<Input
					bind:value={manualCode}
					placeholder="Örn: KIZILAY-MOLA-01"
					aria-label="Manuel QR kodu"
					autocomplete="off"
					disabled={disabled || isManualSubmitting}
					class="h-9"
				/>
				<Button
					type="submit"
					size="default"
					class="h-9 px-4"
					disabled={disabled || isManualSubmitting || !manualCode.trim()}
				>
					Gönder
				</Button>
			</form>
		{/if}
	</div>
</div>
