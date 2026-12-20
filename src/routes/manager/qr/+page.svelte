<script lang="ts">
	import { applyAction, deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import QrCodeIcon from '@lucide/svelte/icons/qr-code';
	import { toast } from 'svelte-sonner';
	import { STORE_NAME } from '#lib/breaks.ts';
	import AppHeader from '#lib/components/app-header.svelte';
	import QrCard from '#lib/components/qr-card.svelte';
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
	import type { PageProps, SubmitFunction } from './$types';

	let { data, form }: PageProps = $props();

	let labelInput = $state('');
	let isCreating = $state(false);
	let deletingId = $state<string | null>(null);

	const enhanceCreateQr: SubmitFunction = () => {
		isCreating = true;

		return async ({ result, update }) => {
			try {
				if (result.type === 'success') {
					const message =
						typeof result.data?.message === 'string' ? result.data.message : 'QR kod oluşturuldu.';
					toast.success(message);
					labelInput = '';
					await update({ reset: false });
				} else if (result.type === 'failure') {
					const errorMessage =
						typeof result.data?.error === 'string' ? result.data.error : 'QR kod oluşturulamadı.';
					toast.error(errorMessage);
					await update({ reset: false });
				} else if (result.type === 'redirect') {
					await applyAction(result);
				} else {
					toast.error('QR kod oluşturulurken bir hata oluştu.');
				}
			} finally {
				isCreating = false;
			}
		};
	};

	async function handleDeleteQr(id: string): Promise<void> {
		if (deletingId) return;
		deletingId = id;

		try {
			const formData = new FormData();
			formData.set('id', id);

			const response = await fetch('?/delete', {
				method: 'POST',
				body: formData,
				headers: {
					'x-sveltekit-action': 'true'
				}
			});

			const result = deserialize(await response.text());

			if (result.type === 'success') {
				const message =
					typeof result.data?.message === 'string' ? result.data.message : 'QR kod silindi.';
				toast.success(message);
				await invalidateAll();
			} else if (result.type === 'failure') {
				const errorMessage =
					typeof result.data?.error === 'string' ? result.data.error : 'QR kod silinemedi.';
				toast.error(errorMessage);
			} else if (result.type === 'redirect') {
				await applyAction(result);
			} else {
				toast.error('QR kod silinirken bir hata oluştu.');
			}
		} catch {
			toast.error('Bağlantı hatası. QR kod silinemedi.');
		} finally {
			deletingId = null;
		}
	}
</script>

<svelte:head>
	<title>QR Kod Yönetimi — MolaTakip ({STORE_NAME})</title>
</svelte:head>

<AppHeader userName={data.user.name} role="manager" activeNav="qr" />

<main class="mx-auto max-w-3xl space-y-5 px-4 py-4 pb-10">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h1 class="text-lg font-semibold tracking-tight">QR Kod Yönetimi</h1>
			<p class="text-xs text-muted-foreground">
				{STORE_NAME} mola noktaları için sabit QR kodları oluşturun, indirin veya yazdırın.
			</p>
		</div>
		<Button variant="outline" size="sm" href={resolve('/manager')}>
			<ArrowLeftIcon class="size-3.5" />
			Panele Dön
		</Button>
	</div>

	<!-- Create Static QR Form -->
	<Card>
		<CardHeader class="pb-3">
			<CardTitle class="text-base">Yeni Sabit QR Kod Oluştur</CardTitle>
			<CardDescription>Mola alanına asılacak sabit bir QR nokta adı belirleyin.</CardDescription>
		</CardHeader>
		<CardContent>
			<form method="POST" action="?/create" use:enhance={enhanceCreateQr} class="space-y-3">
				<div class="space-y-1.5">
					<Label for="qr-label">QR Noktası Adı</Label>
					<div class="flex flex-col gap-2 sm:flex-row">
						<Input
							id="qr-label"
							name="label"
							type="text"
							bind:value={labelInput}
							placeholder="Örn: Kızılay Şubesi - Mola Odası"
							required
							minlength={2}
							maxlength={100}
							disabled={isCreating}
							class="h-9 flex-1"
						/>
						<Button type="submit" size="lg" disabled={isCreating} class="sm:w-auto">
							{#if isCreating}
								<LoaderCircleIcon class="size-4 animate-spin" />
								Oluşturuluyor...
							{:else}
								<PlusIcon class="size-4" />
								Oluştur
							{/if}
						</Button>
					</div>
					{#if form?.action === 'create' && form.error}
						<p class="text-xs text-destructive">{form.error}</p>
					{/if}
				</div>
			</form>
		</CardContent>
	</Card>

	<!-- Existing QR Points Grid -->
	<section aria-labelledby="qr-list-heading" class="space-y-3">
		<div class="flex items-center gap-2">
			<h2 id="qr-list-heading" class="text-base font-semibold tracking-tight">
				Kayıtlı QR Kodları
			</h2>
			<Badge variant="secondary" class="tabular-nums">{data.qrPoints.length}</Badge>
		</div>

		{#if data.qrPoints.length > 0}
			<div class="grid gap-4 sm:grid-cols-2">
				{#each data.qrPoints as qrPoint (qrPoint.id)}
					<QrCard
						{qrPoint}
						onDelete={(id: string) => {
							void handleDeleteQr(id);
						}}
						deleting={deletingId === qrPoint.id}
					/>
				{/each}
			</div>
		{:else}
			<Card class="py-0">
				<CardContent class="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
					<div
						class="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"
					>
						<QrCodeIcon class="size-5" />
					</div>
					<p class="text-sm font-medium text-foreground">Henüz kayıtlı QR kod bulunmuyor.</p>
					<p class="text-xs text-muted-foreground">
						Yukarıdaki formu kullanarak ilk sabit QR kodunuzu oluşturabilirsiniz.
					</p>
				</CardContent>
			</Card>
		{/if}
	</section>
</main>
