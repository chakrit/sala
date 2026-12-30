<script lang="ts">
	import { page } from '$app/state'
	import { untrack } from 'svelte'
	import * as links from '$lib/api/links'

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
	const key = untrack(() => retryKey)
	const composing = $derived(page.route.id === links.composeRoute)
</script>

<form method="POST">
	<input type="hidden" name="retryKey" value={key} />
	{#if composing}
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
	{/if}
	<label>
		{composing ? 'Message' : 'Reply'}
		<textarea name="body" rows={composing ? 8 : 4} maxlength="16384" required value={form?.draft?.body ?? ''}></textarea>
	</label>
	{#if form?.error}
		<p role="alert">{form.error}</p>
	{/if}
	<button>{composing ? 'Send message' : 'Send reply'}</button>
	{#if composing}
		<a href={links.inbox()}>Cancel</a>
	{/if}
</form>

<style>
	textarea {
		display: block;
		width: 100%;
		padding: 0.7rem;
		margin-block: 0.35rem 1.25rem;
		border: 1px solid var(--dim);
		border-radius: 0;
		color: var(--black);
		background: transparent;
		font: inherit;
		font-weight: 400;
		resize: vertical;
	}

	a { margin-inline-start: 1.5rem; }
</style>
