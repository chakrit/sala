<script lang="ts">
	import { untrack } from 'svelte'

	type Props = {
		readonly form: { error: string; draft?: { body: string } } | null
		readonly retryKey: string
	}

	let { form, retryKey }: Props = $props()
	// The page polls for messages, and each poll brings a new key. A draft keeps its first.
	const key = untrack(() => retryKey)
</script>

<form method="POST">
	<input type="hidden" name="retryKey" value={key} />
	<label>
		Reply
		<textarea name="body" rows="4" maxlength="16384" required value={form?.draft?.body ?? ''}></textarea>
	</label>
	{#if form?.error}
		<p role="alert">{form.error}</p>
	{/if}
	<button>Send reply</button>
</form>
