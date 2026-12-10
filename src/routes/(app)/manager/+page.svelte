<script lang="ts">
	import * as Card from '#lib/components/shadcn/ui/card/index.ts';
	import * as Tabs from '#lib/components/shadcn/ui/tabs/index.ts';
	import * as Alert from '#lib/components/shadcn/ui/alert/index.ts';
	import * as Avatar from '#lib/components/shadcn/ui/avatar/index.ts';
	import { Badge } from '#lib/components/shadcn/ui/badge/index.ts';
	import { Button } from '#lib/components/shadcn/ui/button/index.ts';
	import { Progress } from '#lib/components/shadcn/ui/progress/index.ts';
	import LogOut from '@lucide/svelte/icons/log-out';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Plus from '@lucide/svelte/icons/plus';
	import Printer from '@lucide/svelte/icons/printer';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { signOut } from '#lib/client/auth/index.ts';

	type Tab = 'canli' | 'qr' | 'vardiya';
	type Status = 'break' | 'working' | 'late' | 'done';

	let { name = 'Ayşegül', storeName = 'Kızılay Şubesi', onLogout = () => {} } = $props();

	let tab = $state<Tab>('canli');

	const tabs: { id: Tab; label: string }[] = [
		{ id: 'canli', label: 'Canlı takip' },
		{ id: 'qr', label: 'QR kod' },
		{ id: 'vardiya', label: 'Vardiya' }
	];

	// Taslak veri: ileride load() ile gelecek
	const staff: { name: string; status: Status; left: string; used: number; total: number }[] = [
		{ name: 'Ayşe Demir', status: 'break', left: '08:42', used: 22, total: 60 },
		{ name: 'Ali Şahan Yanar', status: 'late', left: '+03:10', used: 63, total: 60 },
		{ name: 'Zeynep Arslan', status: 'working', left: '—', used: 30, total: 60 },
		{ name: 'Can Yıldız', status: 'working', left: '—', used: 0, total: 60 },
		{ name: 'Elif Şahin', status: 'done', left: '—', used: 60, total: 60 }
	];

	const shifts = [
		{ name: 'Ayşe Demir', time: '09:00 - 18:00', breakPlan: '13:00' },
		{ name: 'Ali Şahan Yanar', time: '09:00 - 18:00', breakPlan: '13:30' },
		{ name: 'Zeynep Arslan', time: '12:00 - 21:00', breakPlan: '16:00' },
		{ name: 'Can Yıldız', time: '12:00 - 21:00', breakPlan: '16:30' }
	];

	const statusUi: Record<
		Status,
		{ label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
	> = {
		break: { label: 'Molada', variant: 'default' },
		working: { label: 'Çalışıyor', variant: 'secondary' },
		late: { label: 'Geç kaldı', variant: 'destructive' },
		done: { label: 'Molası bitti', variant: 'outline' }
	};

	const count = (s: Status) => staff.filter((p) => p.status === s).length;
	const lateStaff = $derived(staff.filter((p) => p.status === 'late'));
	const initials = (n: string) =>
		n
			.split(' ')
			.map((x) => x[0])
			.join('')
			.slice(0, 2);

	// QR yerine geçici desen. Gerçek QR kütüphanesi bağlanınca kalkacak.
	const size = 21;
	const cells: boolean[] = Array.from({ length: size * size }, (_, i) => {
		const x = i % size;
		const y = Math.floor(i / size);
		const inFinder = (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9);
		return !inFinder && (x * 7 + y * 13 + x * y) % 3 === 0;
	});
	const finders = [
		[0, 0],
		[size - 7, 0],
		[0, size - 7]
	];
</script>

<main class="min-h-dvh">
	<Tabs.Root bind:value={tab} class="mx-auto min-h-dvh w-full max-w-md gap-0 bg-background pb-24">
		<!-- Header -->
		<header
			class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-background/90 px-4 py-4 backdrop-blur"
		>
			<div class="min-w-0">
				<h1 class="truncate text-xl font-semibold tracking-tight">Merhaba {name}</h1>
				<div class="mt-1 flex items-center gap-2">
					<Badge>Manager</Badge>
					<span class="truncate text-sm text-muted-foreground">{storeName}</span>
				</div>
			</div>
			<Button variant="outline" size="sm" onclick={async () => await signOut()}>
				<LogOut class="size-4" />
				Çıkış yap
			</Button>
		</header>

		<div class="space-y-4 px-4 py-4">
			<!-- Geç kalan uyarısı -->
			{#if lateStaff.length > 0}
				<Alert.Root variant="destructive">
					<TriangleAlert class="size-4" />
					<Alert.Title>Mola süresi aşıldı</Alert.Title>
					<Alert.Description>
						{lateStaff.map((p) => p.name).join(', ')} molayı geçirdi.
					</Alert.Description>
				</Alert.Root>
			{/if}

			<!-- Canlı takip -->
			<Tabs.Content value="canli" class="space-y-4">
				<section class="grid grid-cols-3 gap-3">
					<Card.Root class="gap-0 border-background bg-background py-4 text-white">
						<Card.Content class="px-4">
							<p class="text-2xl font-semibold tabular-nums">{count('break')}</p>
							<p class="mt-1 text-xs text-white/60">Molada</p>
						</Card.Content>
					</Card.Root>
					<Card.Root class="gap-0 py-4">
						<Card.Content class="px-4">
							<p class="text-2xl font-semibold tabular-nums">{count('working')}</p>
							<p class="mt-1 text-xs text-muted-foreground">Çalışıyor</p>
						</Card.Content>
					</Card.Root>
					<Card.Root class="gap-0 py-4">
						<Card.Content class="px-4">
							<p class="text-2xl font-semibold text-destructive tabular-nums">{count('late')}</p>
							<p class="mt-1 text-xs text-muted-foreground">Geç kalan</p>
						</Card.Content>
					</Card.Root>
				</section>

				<section class="space-y-3">
					<h2 class="text-base font-semibold">Personel</h2>
					{#each staff as p (p.name)}
						{@const ui = statusUi[p.status]}
						<Card.Root class="gap-3 py-4">
							<Card.Content class="space-y-3 px-4">
								<div class="flex items-center justify-between gap-3">
									<div class="flex min-w-0 items-center gap-3">
										<Avatar.Root>
											<Avatar.Fallback>{initials(p.name)}</Avatar.Fallback>
										</Avatar.Root>
										<p class="truncate font-medium">{p.name}</p>
									</div>
									<Badge variant={ui.variant}>{ui.label}</Badge>
								</div>

								<div class="flex items-end justify-between">
									<p class="text-xs text-muted-foreground">
										Kullanılan {p.used} / {p.total} dk
									</p>
									<p
										class="text-lg font-semibold tabular-nums {p.status === 'late'
											? 'text-destructive'
											: p.status === 'break'
												? 'text-foreground'
												: 'text-muted-foreground'}"
									>
										{p.left}
									</p>
								</div>

								<Progress
									value={Math.min(100, (p.used / p.total) * 100)}
									max={100}
									class="h-1.5 {p.status === 'late' ? '[&>div]:bg-destructive' : ''}"
								/>
							</Card.Content>
						</Card.Root>
					{/each}
				</section>
			</Tabs.Content>

			<!-- QR kod -->
			<Tabs.Content value="qr">
				<Card.Root>
					<Card.Header class="text-center">
						<Card.Title>Mola QR kodu</Card.Title>
						<Card.Description>Personel bu kodu okutarak molaya çıkar ve döner.</Card.Description>
					</Card.Header>
					<Card.Content class="space-y-5">
						<div class="mx-auto w-full max-w-64 rounded-xl bg-foreground p-4">
							<svg
								viewBox="0 0 {size} {size}"
								class="w-full"
								shape-rendering="crispEdges"
								aria-label="QR kod örneği"
							>
								<rect width={size} height={size} fill="#fff" />
								{#each cells as on, i}
									{#if on}
										<rect x={i % size} y={Math.floor(i / size)} width="1" height="1" fill="#000" />
									{/if}
								{/each}
								{#each finders as [fx, fy]}
									<rect x={fx} y={fy} width="7" height="7" fill="#000" />
									<rect x={fx + 1} y={fy + 1} width="5" height="5" fill="#fff" />
									<rect x={fx + 2} y={fy + 2} width="3" height="3" fill="#000" />
								{/each}
							</svg>
						</div>

						<div class="grid grid-cols-2 gap-3">
							<Button variant="outline">
								<RefreshCw class="size-4" />
								Yenile
							</Button>
							<Button onclick={() => window.print()}>
								<Printer class="size-4" />
								Yazdır
							</Button>
						</div>
					</Card.Content>
				</Card.Root>
			</Tabs.Content>

			<!-- Vardiya -->
			<Tabs.Content value="vardiya" class="space-y-3">
				<div class="flex items-center justify-between">
					<h2 class="text-base font-semibold">Bugünün vardiyaları</h2>
					<Button size="sm">
						<Plus class="size-4" />
						Vardiya ekle
					</Button>
				</div>

				{#each shifts as s (s.name)}
					<Card.Root class="gap-0 py-4">
						<Card.Content class="flex items-center justify-between gap-3 px-4">
							<div class="min-w-0">
								<p class="truncate font-medium">{s.name}</p>
								<p class="mt-1 text-sm text-muted-foreground tabular-nums">{s.time}</p>
							</div>
							<div class="shrink-0 rounded-lg bg-muted px-3 py-2 text-right">
								<p class="text-xs text-muted-foreground">Planlı mola</p>
								<p class="text-sm font-semibold tabular-nums">{s.breakPlan}</p>
							</div>
						</Card.Content>
					</Card.Root>
				{/each}
			</Tabs.Content>
		</div>

		<!-- Alt gezinme -->
		<nav class="pointer-events-none fixed inset-x-0 bottom-0 z-10">
			<div
				class="pointer-events-auto mx-auto w-full max-w-md border-t bg-background/95 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur"
			>
				<Tabs.List class="grid h-12 w-full grid-cols-3 gap-1 bg-transparent p-0">
					{#each tabs as t (t.id)}
						<Tabs.Trigger
							value={t.id}
							class="h-full rounded-lg data-[state=active]:bg-black data-[state=active]:text-white data-[state=active]:shadow-none"
						>
							{t.label}
						</Tabs.Trigger>
					{/each}
				</Tabs.List>
			</div>
		</nav>
	</Tabs.Root>
</main>
