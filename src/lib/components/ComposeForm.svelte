<script lang="ts">
	import { inbox } from '$lib/api/links'

	type Draft = {
		readonly recipient?: string
		readonly subject?: string
		readonly body: string
	}

	type Props = {
		readonly form: { error: string; draft?: Draft } | null
		readonly retryKey: string
	}

	let { form, retryKey }: Props = $props()
</script>

<form method="POST">
	<input type="hidden" name="retryKey" value={retryKey} />
	<label>
		Recipient
		<input
			name="recipient"
			autocomplete="off"
			value={form?.draft?.recipient ?? ''}
			maxlength="32"
			pattern="[a-zA-Z0-9_\-]+"
			required
		/>
	</label>
	<label>
		Subject
		<input name="subject" value={form?.draft?.subject ?? ''} maxlength="160" required />
	</label>
	<label>
		Message
		<textarea name="body" rows="8" maxlength="16384" required value={form?.draft?.body ?? ''}></textarea>
	</label>
	{#if form?.error}
		<p role="alert">{form.error}</p>
	{/if}
	<button>Send message</button>
	<a class="cancel" href={inbox()}>Cancel</a>
</form>

<style>
	.cancel { margin-inline-start: 1.5rem; }
</style>
