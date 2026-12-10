<script lang="ts">
	import * as Card from '#lib/components/shadcn/ui/card/index.ts';
	import { Button } from '#lib/components/shadcn/ui/button/index.ts';
	import { FieldGroup, Field, FieldLabel } from '#lib/components/shadcn/ui/field/index.ts';
	import { Input } from '#lib/components/shadcn/ui/input/index.ts';
	import { signInWithEmailAndPassword } from '../client/auth';

	const id = $props.id();

	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;

		loading = true;
		errorMessage = null;

		try {
			const { error } = await signInWithEmailAndPassword(email, password, true, '/redirect');

			if (error) {
				if (error.status === 403) {
					errorMessage = 'Lütfen e-posta adresinizi doğrulayın.';
				} else if (error.status === 401) {
					errorMessage = 'E-posta veya şifre hatalı.';
				} else {
					errorMessage = error.message ?? 'Giriş yapılamadı. Lütfen tekrar deneyin.';
				}
			}
		} catch {
			errorMessage = 'Beklenmeyen bir hata oluştu.';
		} finally {
			loading = false;
		}
	}
</script>

<Card.Root class="mx-auto w-full max-w-sm">
	<Card.Header>
		<Card.Title class="text-2xl">Giriş Yap</Card.Title>
	</Card.Header>
	<Card.Content>
		<form onsubmit={handleSubmit}>
			<FieldGroup>
				<Field>
					<FieldLabel for="email-{id}">E-posta</FieldLabel>
					<Input
						id="email-{id}"
						name="email"
						type="email"
						autocomplete="email"
						placeholder="m@example.com"
						bind:value={email}
						disabled={loading}
						required
					/>
				</Field>
				<Field>
					<FieldLabel for="password-{id}">Şifre</FieldLabel>
					<Input
						id="password-{id}"
						name="password"
						type="password"
						autocomplete="current-password"
						bind:value={password}
						disabled={loading}
						required
					/>
				</Field>

				{#if errorMessage}
					<p class="text-sm text-destructive" role="alert">{errorMessage}</p>
				{/if}

				<Field>
					<Button type="submit" class="w-full" disabled={loading}>
						{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
					</Button>
				</Field>
			</FieldGroup>
		</form>
	</Card.Content>
</Card.Root>
