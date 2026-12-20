<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import QrCodeIcon from '@lucide/svelte/icons/qr-code';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import { STORE_NAME, type QrPointDto } from '#lib/breaks.ts';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.js';
	import { Button } from '#lib/components/shadcn/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardFooter,
		CardHeader,
		CardTitle
	} from '#lib/components/shadcn/ui/card/index.js';
	import {
		Dialog,
		DialogContent,
		DialogDescription,
		DialogFooter,
		DialogHeader,
		DialogTitle
	} from '#lib/components/shadcn/ui/dialog/index.js';

	interface Props {
		qrPoint: QrPointDto;
		onDelete?: (id: string) => void;
		deleting?: boolean;
	}

	let { qrPoint, onDelete, deleting = false }: Props = $props();

	let deleteDialogOpen = $state(false);

	const qrDataUrlPromise = $derived.by(async (): Promise<string | null> => {
		if (typeof window === 'undefined') return null;
		const QRCode = (await import('qrcode')).default;
		return QRCode.toDataURL(qrPoint.code, {
			width: 512,
			margin: 2,
			color: {
				dark: '#0f172a',
				light: '#ffffff'
			}
		});
	});

	function slugifyFilename(label: string, fallbackCode: string): string {
		const normalized = label
			.replace(/İ/g, 'i')
			.replace(/I/g, 'i')
			.replace(/ı/g, 'i')
			.replace(/ğ/gi, 'g')
			.replace(/ü/gi, 'u')
			.replace(/ş/gi, 's')
			.replace(/ö/gi, 'o')
			.replace(/ç/gi, 'c')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '');

		const base = normalized || fallbackCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
		return `${base}.png`;
	}

	async function handleDownload(): Promise<void> {
		let qrDataUrl: string | null;
		try {
			qrDataUrl = await qrDataUrlPromise;
		} catch {
			toast.error('QR görseli indirilemedi.');
			return;
		}
		if (!qrDataUrl) return;

		const anchor = document.createElement('a');
		anchor.href = qrDataUrl;
		anchor.download = slugifyFilename(qrPoint.label, qrPoint.code);
		document.body.appendChild(anchor);
		anchor.click();
		anchor.remove();
	}

	async function handlePrint(): Promise<void> {
		let qrDataUrl: string | null;
		try {
			qrDataUrl = await qrDataUrlPromise;
		} catch {
			toast.error('QR görseli yazdırılamadı.');
			return;
		}
		if (!qrDataUrl) return;

		const printWindow = window.open('', '_blank', 'width=680,height=840');
		if (!printWindow) {
			toast.error('Yazdırma penceresi açılamadı. Tarayıcı izinlerini kontrol edin.');
			return;
		}

		const printDoc = printWindow.document;
		printDoc.documentElement.lang = 'tr';

		const metaCharset = printDoc.createElement('meta');
		metaCharset.setAttribute('charset', 'utf-8');

		const style = printDoc.createElement('style');
		style.textContent = `
			* { box-sizing: border-box; }
			body {
				margin: 0;
				min-height: 100vh;
				display: flex;
				align-items: center;
				justify-content: center;
				font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
				background: #ffffff;
				color: #0f172a;
				padding: 24px;
			}
			.sheet {
				width: 100%;
				max-width: 440px;
				border: 2px solid #e2e8f0;
				border-radius: 20px;
				padding: 32px 28px;
				text-align: center;
			}
			.brand {
				font-size: 14px;
				font-weight: 600;
				letter-spacing: 0.04em;
				text-transform: uppercase;
				color: #0369a1;
				margin: 0 0 8px;
			}
			.title {
				font-size: 24px;
				font-weight: 700;
				margin: 0 0 20px;
				line-height: 1.25;
			}
			.qr-frame {
				display: inline-flex;
				padding: 16px;
				border: 1px solid #cbd5e1;
				border-radius: 16px;
				background: #ffffff;
				margin-bottom: 18px;
			}
			.qr-frame img {
				width: 280px;
				height: 280px;
				display: block;
			}
			.code {
				display: inline-block;
				font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
				font-size: 16px;
				font-weight: 600;
				letter-spacing: 0.08em;
				background: #f1f5f9;
				color: #0f172a;
				padding: 8px 16px;
				border-radius: 999px;
				margin-bottom: 16px;
			}
			.hint {
				font-size: 14px;
				color: #475569;
				margin: 0;
				line-height: 1.5;
			}
			@media print {
				body { padding: 0; }
				.sheet { border-color: #94a3b8; }
			}
		`;

		printDoc.head.replaceChildren(metaCharset, style);
		printDoc.title = `${qrPoint.label} — MolaTakip`;

		const sheet = printDoc.createElement('div');
		sheet.className = 'sheet';

		const brand = printDoc.createElement('p');
		brand.className = 'brand';
		brand.textContent = `MolaTakip — ${STORE_NAME}`;

		const heading = printDoc.createElement('h1');
		heading.className = 'title';
		heading.textContent = qrPoint.label;

		const qrFrame = printDoc.createElement('div');
		qrFrame.className = 'qr-frame';

		const qrImage = printDoc.createElement('img');
		qrImage.src = qrDataUrl;
		qrImage.alt = `${qrPoint.label} QR Kodu`;
		qrFrame.append(qrImage);

		const codeWrapper = printDoc.createElement('div');
		const codeEl = printDoc.createElement('code');
		codeEl.className = 'code';
		codeEl.textContent = qrPoint.code;
		codeWrapper.append(codeEl);

		const hint = printDoc.createElement('p');
		hint.className = 'hint';
		hint.textContent = 'Molayı başlatmak ve bitirmek için bu QR kodu okutun.';

		sheet.append(brand, heading, qrFrame, codeWrapper, hint);
		printDoc.body.replaceChildren(sheet);

		const triggerPrint = () => {
			printWindow.focus();
			printWindow.print();
		};

		if (qrImage.complete) {
			window.setTimeout(triggerPrint, 120);
		} else {
			qrImage.addEventListener('load', triggerPrint, { once: true });
		}
	}

	function handleConfirmDelete() {
		deleteDialogOpen = false;
		onDelete?.(qrPoint.id);
	}
</script>

<Card class="flex h-full flex-col justify-between overflow-hidden">
	<CardHeader class="gap-2 pb-3">
		<div class="flex items-start justify-between gap-2">
			<CardTitle class="text-base leading-snug">{qrPoint.label}</CardTitle>
			<Badge variant={qrPoint.isActive ? 'default' : 'secondary'}>
				{qrPoint.isActive ? 'Aktif' : 'Pasif'}
			</Badge>
		</div>
		<div class="flex items-center gap-1.5 text-xs text-muted-foreground">
			<QrCodeIcon class="size-3.5 shrink-0" />
			<code class="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-medium text-foreground">
				{qrPoint.code}
			</code>
		</div>
	</CardHeader>

	<CardContent class="flex flex-1 flex-col items-center justify-center py-2">
		<div
			class="flex aspect-square w-full max-w-52 items-center justify-center rounded-xl border bg-white p-3 shadow-xs"
		>
			{#await qrDataUrlPromise}
				<div class="flex flex-col items-center gap-2 text-muted-foreground">
					<LoaderCircleIcon class="size-6 animate-spin" />
					<span class="text-xs">Hazırlanıyor...</span>
				</div>
			{:then qrDataUrl}
				{#if qrDataUrl}
					<img src={qrDataUrl} alt={`${qrPoint.label} QR kodu`} class="size-full object-contain" />
				{:else}
					<div class="flex flex-col items-center gap-2 text-muted-foreground">
						<LoaderCircleIcon class="size-6 animate-spin" />
						<span class="text-xs">Hazırlanıyor...</span>
					</div>
				{/if}
			{:catch}
				<p class="px-2 text-center text-xs text-destructive">QR görseli oluşturulamadı.</p>
			{/await}
		</div>
	</CardContent>

	<CardFooter class="grid grid-cols-3 gap-2 border-t bg-muted/30 pt-3">
		<Button
			variant="outline"
			size="sm"
			class="w-full"
			onclick={() => {
				void handleDownload();
			}}
		>
			<DownloadIcon class="size-3.5" />
			İndir
		</Button>
		<Button
			variant="outline"
			size="sm"
			class="w-full"
			onclick={() => {
				void handlePrint();
			}}
		>
			<PrinterIcon class="size-3.5" />
			Yazdır
		</Button>
		<Button
			variant="destructive"
			size="sm"
			class="w-full"
			disabled={!onDelete || deleting}
			onclick={() => {
				deleteDialogOpen = true;
			}}
		>
			{#if deleting}
				<LoaderCircleIcon class="size-3.5 animate-spin" />
			{:else}
				<Trash2Icon class="size-3.5" />
			{/if}
			Sil
		</Button>
	</CardFooter>
</Card>

<Dialog bind:open={deleteDialogOpen}>
	<DialogContent>
		<DialogHeader>
			<DialogTitle>QR Kodu Sil</DialogTitle>
			<DialogDescription>
				Bu QR kodu silmek istediğinize emin misiniz? Geçmiş mola kayıtları korunur.
			</DialogDescription>
		</DialogHeader>
		<div class="rounded-lg border bg-muted/40 px-3 py-2 text-xs">
			<p class="font-medium text-foreground">{qrPoint.label}</p>
			<p class="mt-0.5 font-mono text-muted-foreground">{qrPoint.code}</p>
		</div>
		<DialogFooter>
			<Button
				variant="outline"
				onclick={() => {
					deleteDialogOpen = false;
				}}
				disabled={deleting}
			>
				Vazgeç
			</Button>
			<Button variant="destructive" onclick={handleConfirmDelete} disabled={deleting}>
				{#if deleting}
					<LoaderCircleIcon class="size-3.5 animate-spin" />
					Siliniyor...
				{:else}
					Sil
				{/if}
			</Button>
		</DialogFooter>
	</DialogContent>
</Dialog>
